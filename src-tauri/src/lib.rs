mod update;
use base64::Engine;
use ed25519_dalek::{Signature, VerifyingKey};
use sha2::{Digest, Sha256};
use std::fs;
use std::time::{SystemTime, UNIX_EPOCH};
use tauri::Manager;
use tauri_plugin_sql::{Migration, MigrationKind};

fn decode_base64_flexible(input: &str) -> Result<Vec<u8>, String> {
    let cleaned: String = input
        .chars()
        .filter(|c| !c.is_whitespace())
        .map(|c| match c {
            '-' => '+',
            '_' => '/',
            other => other,
        })
        .collect();
    if cleaned.is_empty() {
        return Err("empty base64".to_string());
    }
    let pad = (4 - (cleaned.len() % 4)) % 4;
    let padded = format!("{}{}", cleaned, "=".repeat(pad));
    base64::engine::general_purpose::STANDARD
        .decode(padded.as_bytes())
        .map_err(|e| format!("invalid base64: {}", e))
}

#[tauri::command]
fn get_martia_device_id(app: tauri::AppHandle) -> Result<String, String> {
    let data_dir = app
        .path()
        .app_data_dir()
        .map_err(|e| format!("app_data_dir error: {}", e))?;
    let _ = fs::create_dir_all(&data_dir);
    let seed_path = data_dir.join("martia_device_seed.dat");

    let seed_bytes: Vec<u8> = match fs::read(&seed_path) {
        Ok(existing) if existing.len() >= 16 => existing,
        _ => {
            let now_nanos = SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .map(|d| d.as_nanos())
                .unwrap_or(0);
            let mut hasher = Sha256::new();
            hasher.update(b"martiaplanner-seed-v1:");
            hasher.update(now_nanos.to_le_bytes());
            hasher.update(std::process::id().to_le_bytes());
            hasher.update(data_dir.to_string_lossy().as_bytes());
            if let Ok(host) = std::env::var("COMPUTERNAME").or_else(|_| std::env::var("HOSTNAME")) {
                hasher.update(host.as_bytes());
            }
            let generated = hasher.finalize().to_vec();
            let _ = fs::write(&seed_path, &generated);
            generated
        }
    };

    let mut id_hasher = Sha256::new();
    id_hasher.update(b"martiaplanner-device-id-v1:");
    id_hasher.update(&seed_bytes);
    id_hasher.update(std::env::consts::OS.as_bytes());
    id_hasher.update(std::env::consts::ARCH.as_bytes());
    if let Ok(host) = std::env::var("COMPUTERNAME").or_else(|_| std::env::var("HOSTNAME")) {
        id_hasher.update(host.as_bytes());
    }
    let digest = id_hasher.finalize();
    // 32-byte SHA-256 digest encoded as Base64URL without padding -> exactly 43 chars
    // Matches Martia License Manager regex: /^MP1-[A-Za-z0-9_-]{43}$/
    let b64url = base64::engine::general_purpose::URL_SAFE_NO_PAD.encode(digest);
    Ok(format!("MP1-{}", b64url))
}

#[tauri::command]
fn verify_martia_license_signature(
    payload_b64: String,
    signature_b64: String,
    public_key_b64: String,
) -> Result<bool, String> {
    let sig_bytes = decode_base64_flexible(&signature_b64)?;
    let pk_bytes = decode_base64_flexible(&public_key_b64)?;

    let sig_arr: [u8; 64] = sig_bytes
        .try_into()
        .map_err(|_| "signature must be 64 bytes".to_string())?;
    let pk_arr: [u8; 32] = pk_bytes
        .try_into()
        .map_err(|_| "public key must be 32 bytes".to_string())?;

    let verifying_key =
        VerifyingKey::from_bytes(&pk_arr).map_err(|e| format!("invalid public key: {}", e))?;
    let signature = Signature::from_bytes(&sig_arr);
    // Exact Martia License Manager signing domain: UTF-8 bytes of "Martia-v1." + payload
    let signing_message = format!("Martia-v1.{}", payload_b64.trim());

    Ok(verifying_key
        .verify_strict(signing_message.as_bytes(), &signature)
        .is_ok())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let migrations = vec![Migration {
        version: 1,
        description: "create_initial_martia_planner_tables",
        sql: "
            CREATE TABLE IF NOT EXISTS activity_categories (
              id TEXT PRIMARY KEY,
              title TEXT NOT NULL,
              is_study INTEGER NOT NULL DEFAULT 0,
              icon TEXT NOT NULL DEFAULT 'BookOpen',
              color TEXT NOT NULL DEFAULT 'indigo',
              sort_order INTEGER NOT NULL DEFAULT 1,
              is_active INTEGER NOT NULL DEFAULT 1
            );
            CREATE TABLE IF NOT EXISTS study_activity_types (
              id TEXT PRIMARY KEY,
              title TEXT NOT NULL,
              description TEXT NOT NULL DEFAULT '',
              badge_color TEXT NOT NULL DEFAULT 'blue',
              sort_order INTEGER NOT NULL DEFAULT 1,
              is_active INTEGER NOT NULL DEFAULT 1
            );
            CREATE TABLE IF NOT EXISTS priority_levels (
              code TEXT PRIMARY KEY,
              group_name TEXT NOT NULL,
              level_num INTEGER NOT NULL,
              label TEXT NOT NULL,
              color_code TEXT NOT NULL,
              sort_rank INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS subjects (
              id TEXT PRIMARY KEY,
              name TEXT NOT NULL,
              grade_level TEXT NOT NULL DEFAULT 'هشتم',
              unit_type_label TEXT NOT NULL DEFAULT 'درس',
              color_code TEXT NOT NULL DEFAULT 'indigo',
              sort_order INTEGER NOT NULL DEFAULT 1,
              is_archived INTEGER NOT NULL DEFAULT 0,
              created_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS subject_units (
              id TEXT PRIMARY KEY,
              subject_id TEXT NOT NULL,
              title TEXT NOT NULL,
              sort_order INTEGER NOT NULL DEFAULT 1,
              is_archived INTEGER NOT NULL DEFAULT 0,
              FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE
            );
            CREATE TABLE IF NOT EXISTS daily_plans (
              id TEXT PRIMARY KEY,
              plan_date TEXT NOT NULL,
              category_id TEXT NOT NULL,
              category_title_snapshot TEXT NOT NULL,
              is_study INTEGER NOT NULL DEFAULT 1,
              subject_id TEXT,
              subject_name_snapshot TEXT,
              unit_id TEXT,
              unit_title_snapshot TEXT,
              study_type_id TEXT,
              study_type_title_snapshot TEXT,
              priority_code TEXT NOT NULL,
              initial_predicted_minutes INTEGER NOT NULL,
              predicted_minutes INTEGER NOT NULL,
              reminder_time TEXT,
              description TEXT NOT NULL DEFAULT '',
              status TEXT NOT NULL DEFAULT 'pending',
              custom_sort_order INTEGER NOT NULL DEFAULT 0,
              created_at TEXT NOT NULL,
              updated_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS performance_logs (
              id TEXT PRIMARY KEY,
              plan_id TEXT NOT NULL UNIQUE,
              actual_minutes INTEGER NOT NULL,
              exercises_count INTEGER,
              learning_quality TEXT,
              completion_status TEXT NOT NULL DEFAULT 'completed',
              notes TEXT NOT NULL DEFAULT '',
              logged_at TEXT NOT NULL,
              updated_at TEXT NOT NULL,
              FOREIGN KEY (plan_id) REFERENCES daily_plans(id) ON DELETE CASCADE
            );
            CREATE TABLE IF NOT EXISTS daily_study_goals (
              id TEXT PRIMARY KEY,
              goal_date TEXT NOT NULL,
              title TEXT NOT NULL,
              goal_type TEXT NOT NULL DEFAULT 'study_minutes',
              target_value INTEGER NOT NULL DEFAULT 120,
              current_value INTEGER NOT NULL DEFAULT 0,
              unit_label TEXT NOT NULL DEFAULT 'دقیقه',
              created_at TEXT NOT NULL
            );
        ",
        kind: MigrationKind::Up,
    },
    Migration {
        version: 2,
        description: "sync_schema_v2_budgets_tombstones_and_columns",
        sql: "
            CREATE TABLE IF NOT EXISTS daily_time_budgets (
              plan_date TEXT PRIMARY KEY,
              budget_minutes INTEGER,
              input_unit TEXT NOT NULL DEFAULT 'hours',
              updated_at TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS sync_tombstones (
              entity_type TEXT NOT NULL,
              entity_id TEXT NOT NULL,
              deleted_at TEXT NOT NULL,
              deleted_by_uid TEXT NOT NULL DEFAULT 'local',
              PRIMARY KEY (entity_type, entity_id)
            );
            ALTER TABLE activity_categories ADD COLUMN activity_group TEXT NOT NULL DEFAULT 'essential';
            ALTER TABLE activity_categories ADD COLUMN impact_weight REAL NOT NULL DEFAULT 1.0;
            ALTER TABLE subjects ADD COLUMN supplementary_books_json TEXT NOT NULL DEFAULT '[]';
            ALTER TABLE daily_plans ADD COLUMN activity_group_snapshot TEXT;
            ALTER TABLE daily_plans ADD COLUMN supplementary_book_snapshot TEXT;
            ALTER TABLE daily_plans ADD COLUMN test_range TEXT;
            ALTER TABLE daily_plans ADD COLUMN target_exercises INTEGER;
            ALTER TABLE daily_plans ADD COLUMN transferred_from_date TEXT;
            ALTER TABLE daily_plans ADD COLUMN transfer_count INTEGER NOT NULL DEFAULT 0;
            ALTER TABLE daily_plans ADD COLUMN transfer_history_json TEXT;
        ",
        kind: MigrationKind::Up,
    }];

    let builder = tauri::Builder::default();
    #[cfg(target_os = "android")]
    let builder = builder.plugin(tauri_plugin_martia_install::init());
    builder
        .plugin(
            tauri_plugin_sql::Builder::default()
                .add_migrations("sqlite:martia_planner.db", migrations)
                .build(),
        )
        .invoke_handler(tauri::generate_handler![
            update::prepare_update,
            update::launch_update,
            update::update_progress,
            update::update_platform,
            performance_alert,
            get_martia_device_id,
            verify_martia_license_signature
        ])
        .run(tauri::generate_context!())
        .expect("error while running MartiaPlanner tauri application");
}

#[tauri::command]
async fn performance_alert(app: tauri::AppHandle, action: String) -> Result<String, String> {
    #[cfg(target_os = "android")]
    {
        use tauri::Manager;
        app.state::<tauri_plugin_martia_install::Installer<tauri::Wry>>().alert(action).await
    }
    #[cfg(not(target_os = "android"))]
    {
        let _ = (app, action);
        Err("android only".into())
    }
}
