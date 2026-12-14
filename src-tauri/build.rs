fn main() {
    tauri_build::try_build(tauri_build::Attributes::new().app_manifest(
        tauri_build::AppManifest::new().commands(&[
            "snapshot",
            "preferences",
            "migrate",
            "action",
            "history_view",
            "history_action",
            "card_history",
        ]),
    ))
    .expect("Configuración de Tauri válida");
}
