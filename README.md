# Volt para Windows

Volt muestra la batería de un mando Xbox y otros periféricos en un indicador que se puede colocar sobre aplicaciones y juegos en ventana sin bordes. El proyecto usa Rust, Tauri 2 y Vue 3. Desde Volt 0.1.1, Rust dibuja el indicador flotante con Win32 y el panel de configuración usa Vue sobre WebView2. El panel, el indicador y los datos de Volt tienen identidad independiente.

## Primer uso

1. Abre **Añadir dispositivo**. Pulsa **Añadir** para guardar un periférico compatible. Con **Configurar** puedes calibrar un dispositivo HID que emita su batería en un informe compatible.
2. Abre **Dispositivos** para ver las lecturas que sigues, la última actualización y el historial disponible. Al actualizar desde una versión anterior, Volt conserva los periféricos que reconoce y aquellos registrados en el historial.
3. En **Ajustes → Indicador flotante** puedes elegir los dispositivos que incluye, probarlo con dos lecturas de ejemplo y arrastrarlo al lugar que quieras. **Posición y visibilidad** reúne la orientación y el anclaje.
4. Usa **Ctrl + Alt + B** para mostrar u ocultar el indicador. Puedes cambiar el atajo en **Ajustes**.
5. Cierra el panel para dejar Volt en la bandeja. Usa **Salir de Volt** para cerrar también el indicador.

**Frecuencia de lectura.** Con el ajuste de 5 segundos, Volt consulta por XInput la batería de los mandos Xbox detectados aproximadamente cada 5 segundos. Si no detecta ningún mando, usa al menos 10 segundos entre consultas. Bluetooth se consulta por separado.

**Historial.** Se guarda localmente y conserva 90 días de forma predeterminada. Selecciona un dispositivo para consultar su curva, exportar sus lecturas o marcar un cambio de pilas. Puedes desactivar el guardado en **Ajustes → Historial y diagnóstico**.

**Actualización desde 0.1.x.** La distribución y las preferencias del perfil activo se conservan al abrir la configuración guardada. Volt 0.2.0 presenta una sola configuración del indicador y retira las reglas por aplicación.

## Windows

- Windows 10 u 11, x64, con Microsoft Edge WebView2 Runtime. El instalador usa el modo por usuario.
- La superposición depende de la composición de escritorio. Utiliza el modo ventana sin bordes para jugar. En pantalla completa exclusiva el juego puede cubrirla.
- La aplicación y el instalador de desarrollo se distribuyen sin firma si se compilan con los pasos descritos aquí.
- Los datos se guardan en la carpeta local de la aplicación de Windows bajo la identidad dev.krauser.volt. La ruta se puede consultar en **Ajustes → Historial y diagnóstico**.
- En el paquete portátil, conserva `WebView2Loader.dll` junto a `volt.exe` y abre **Abrir-Volt.cmd**. El argumento `--portable` guarda los ajustes e historial en `Volt-data` junto al ejecutable.

## Desarrollo

Instala Node.js 22 (22.12 o posterior), Rust estable, las herramientas de compilación de Visual Studio con C++ y Windows SDK, y WebView2. Para el objetivo MSVC usa Rust x64 para Windows y ejecuta:

```powershell
npm ci
npm test
npm run build
cargo fmt --manifest-path src-tauri/Cargo.toml -- --check
cargo check --locked --manifest-path src-tauri/Cargo.toml
cargo test --locked --manifest-path src-tauri/Cargo.toml
npm exec tauri -- build --target x86_64-pc-windows-msvc --bundles nsis --ci --no-sign
```

Para ejecutar el binario de desarrollo con los recursos locales compilados, usa `npm run desktop`. Vite también puede servir una vista previa web con simulación mediante `npm run dev`. Las lecturas, bandeja y ventanas requieren el ejecutable de Windows.

Consulta [arquitectura y compatibilidad](docs/ARQUITECTURA.md), el [registro de verificación de 0.1.0](docs/VERIFICACION.md), las [mediciones de 0.1.1](docs/OPTIMIZACION-HUD.md) y [el plan de Astra](PLAN-VOLT.md). Las adaptaciones de comportamiento v4 conservan la atribución de Battery Hub en [LICENSE-BATTERY-HUB](LICENSE-BATTERY-HUB).

Consulta los [cambios y la guía de Volt 0.4.0](docs/VOLT-0.4.0.md).
