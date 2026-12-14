use serde::Deserialize;
use sha2::{Digest, Sha256};
use std::{
    fs,
    io::{Read, Write},
    path::PathBuf,
    sync::{
        atomic::{AtomicU8, Ordering},
        Mutex,
    },
    time::Duration,
};
use tauri::{AppHandle, Manager};

const LIMIT: u64 = 256 * 1024 * 1024;
static PROGRESS: AtomicU8 = AtomicU8::new(0);
static READY: Mutex<Option<(String, PathBuf)>> = Mutex::new(None);
static BUSY: Mutex<bool> = Mutex::new(false);

struct Guard;
impl Guard {
    fn acquire() -> Result<Self, String> {
        let mut busy = BUSY.lock().map_err(|_| "busy")?;
        if *busy {
            return Err("busy".into());
        }
        *busy = true;
        Ok(Self)
    }
}
impl Drop for Guard {
    fn drop(&mut self) {
        if let Ok(mut busy) = BUSY.lock() {
            *busy = false;
        }
    }
}

#[derive(Deserialize)]
struct Release {
    tag_name: String,
    draft: bool,
    prerelease: bool,
    assets: Vec<Asset>,
}
#[derive(Deserialize)]
struct Asset {
    name: String,
    state: String,
    browser_download_url: String,
    size: u64,
    digest: Option<String>,
}

// Keep MSI installations on the Windows Installer upgrade path.
#[cfg(windows)]
fn installed_by_msi() -> bool {
    use winreg::{enums::*, RegKey};
    if std::env::current_exe().is_ok_and(|exe| exe.with_file_name("uninstall.exe").exists()) {
        return false;
    }
    for hive in [HKEY_LOCAL_MACHINE, HKEY_CURRENT_USER] {
        if let Ok(root) =
            RegKey::predef(hive).open_subkey(r"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall")
        {
            for key in root.enum_keys().flatten().filter(|k| k.starts_with('{')) {
                if let Ok(entry) = root.open_subkey(key) {
                    if entry
                        .get_value::<String, _>("DisplayName")
                        .is_ok_and(|n| n.eq_ignore_ascii_case("MartiaPlanner"))
                        && entry.get_value::<u32, _>("WindowsInstaller").ok() == Some(1)
                    {
                        return true;
                    }
                }
            }
        }
    }
    false
}

#[tauri::command]
pub fn update_platform() -> &'static str {
    #[cfg(windows)]
    if installed_by_msi() {
        return "msi";
    }
    std::env::consts::OS
}

#[tauri::command]
pub fn update_progress() -> u8 {
    PROGRESS.load(Ordering::Relaxed)
}

fn path(app: &AppHandle, platform: &str) -> Result<PathBuf, String> {
    let dir = app
        .path()
        .app_cache_dir()
        .map_err(|_| "disk")?
        .join("martia-updates");
    fs::create_dir_all(&dir).map_err(|_| "disk")?;
    Ok(dir.join(match platform {
        "msi" => "update.msi",
        "windows" => "update.exe",
        _ => "update.apk",
    }))
}

fn matches_digest(path: &std::path::Path, hash: &str) -> bool {
    let Ok(file) = fs::File::open(path) else {
        return false;
    };
    let mut hasher = Sha256::new();
    let Ok(size) = std::io::copy(&mut file.take(LIMIT + 1), &mut hasher) else {
        return false;
    };
    size <= LIMIT && format!("sha256:{:x}", hasher.finalize()) == hash
}

#[tauri::command]
pub async fn prepare_update(app: AppHandle, version: String) -> Result<(), String> {
    let _guard = Guard::acquire()?;
    *READY.lock().map_err(|_| "busy")? = None;
    PROGRESS.store(0, Ordering::Relaxed);
    let next = semver::Version::parse(&version).map_err(|_| "version")?;
    if !next.pre.is_empty() || !next.build.is_empty() || next <= app.package_info().version {
        return Err("version".into());
    }
    let (repo, prefix) = if option_env!("VITE_APP_EDITION") == Some("demo") {
        ("MartiaPlanner-demo", "MartiaPlanner-Demo")
    } else {
        ("MartiaPlanner", "MartiaPlanner")
    };
    let platform = update_platform();
    let name = match platform {
        "msi" => format!("{prefix}-Windows-Tauri-v{version}.msi"),
        "windows" => format!("{prefix}-Windows-Tauri-Setup-v{version}.exe"),
        "android" => format!("{prefix}-Android-v{version}.apk"),
        _ => return Err("platform".into()),
    };
    // Never accept a URL, executable path or checksum from the webview.
    let client = reqwest::Client::builder()
        .https_only(true)
        .user_agent("MartiaPlanner")
        .connect_timeout(Duration::from_secs(15))
        .timeout(Duration::from_secs(600))
        .build()
        .map_err(|_| "network")?;
    let release: Release = client
        .get(format!(
            "https://api.github.com/repos/EhspGithub/{repo}/releases/latest"
        ))
        .timeout(Duration::from_secs(25))
        .send()
        .await
        .and_then(|r| r.error_for_status())
        .map_err(|_| "network")?
        .json()
        .await
        .map_err(|_| "release")?;
    if release.draft || release.prerelease || release.tag_name != format!("v{version}") {
        return Err("release".into());
    }
    let url = format!("https://github.com/EhspGithub/{repo}/releases/download/v{version}/{name}");
    let asset = release
        .assets
        .into_iter()
        .find(|a| {
            a.name == name
                && a.state == "uploaded"
                && a.browser_download_url == url
                && (1..=LIMIT).contains(&a.size)
        })
        .ok_or("release")?;
    let hash = asset.digest.ok_or("integrity")?;
    let file = path(&app, platform)?;
    let cached =
        fs::metadata(&file).is_ok_and(|m| m.len() == asset.size) && matches_digest(&file, &hash);
    if !cached {
        let mut res = client
            .get(url)
            .send()
            .await
            .and_then(|r| r.error_for_status())
            .map_err(|_| "network")?;
        let temp = file.with_extension("part");
        let mut output = fs::File::create(&temp).map_err(|_| "disk")?;
        let mut size = 0u64;
        while let Some(chunk) = res.chunk().await.map_err(|_| "network")? {
            size += chunk.len() as u64;
            if size > asset.size {
                return Err("integrity".into());
            }
            output.write_all(&chunk).map_err(|_| "disk")?;
            PROGRESS.store((size * 99 / asset.size) as u8, Ordering::Relaxed);
        }
        drop(output);
        if size != asset.size || !matches_digest(&temp, &hash) {
            let _ = fs::remove_file(temp);
            return Err("integrity".into());
        }
        fs::rename(temp, &file).map_err(|_| "disk")?;
    }
    *READY.lock().map_err(|_| "busy")? = Some((hash, file));
    PROGRESS.store(100, Ordering::Relaxed);
    Ok(())
}

#[tauri::command]
pub async fn launch_update(_app: AppHandle) -> Result<String, String> {
    let _guard = Guard::acquire()?;
    let (hash, file) = READY.lock().map_err(|_| "busy")?.take().ok_or("release")?;
    if !matches_digest(&file, &hash) {
        return Err("integrity".into());
    }
    #[cfg(windows)]
    {
        let mut command = if file.extension().is_some_and(|ext| ext == "msi") {
            let root = std::env::var_os("SystemRoot").ok_or("installer")?;
            let mut installer =
                std::process::Command::new(PathBuf::from(root).join(r"System32\msiexec.exe"));
            installer.arg("/i").arg(file);
            installer
        } else {
            std::process::Command::new(file)
        };
        command.spawn().map_err(|_| "installer")?;
        Ok("opened".into())
    }
    #[cfg(target_os = "android")]
    {
        _app.state::<tauri_plugin_martia_install::Installer<tauri::Wry>>()
            .open()
            .await
    }
    #[cfg(not(any(windows, target_os = "android")))]
    Err("platform".into())
}
