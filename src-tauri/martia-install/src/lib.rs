use tauri::{
    plugin::{Builder, PluginHandle, TauriPlugin},
    Manager, Runtime,
};

pub struct Installer<R: Runtime>(PluginHandle<R>);

impl<R: Runtime> Installer<R> {
    pub async fn alert(&self, action: String) -> Result<String, String> {
        let args = std::collections::BTreeMap::from([("action".to_string(), action)]);
        self.0.run_mobile_plugin_async::<String>("performanceAlert", args)
            .await.map_err(|_| "notification".to_owned())
    }

    pub async fn open(&self) -> Result<String, String> {
        self.0
            .run_mobile_plugin_async::<String>(
                "install",
                std::collections::BTreeMap::<String, String>::new(),
            )
            .await
            .map_err(|_| "installer".to_owned())
    }
}

pub fn init<R: Runtime>() -> TauriPlugin<R> {
    Builder::new("martia-install")
        .setup(|app, api| {
            let handle = api.register_android_plugin("app.martia.install", "InstallerPlugin")?;
            app.manage(Installer(handle));
            Ok(())
        })
        .build()
}
