# Estado de implementación y verificación

Versión 0.1.0. La referencia fue el paquete de Astra y el código de Battery Hub v4. Volt usa una identidad y almacenamiento propios.

| Etapa | Implementación | Evidencia y alcance |
| --- | --- | --- |
| E0 | Vue, recursos, permisos por ventana y compilación de producción | Vite y Rust compilan. El ejecutable abre el panel y SQLite en Windows. |
| E1 | XInput, propiedad PnP de Bluetooth, BLE Battery Service y BatteryReport de mandos HID | Pruebas de cuatro niveles XInput, USB, estado desconocido y cero. La simulación de 15 guardados, 2 activos y 1 marcado cubre el selector. Queda validar Xbox y periféricos físicos. |
| E2 | Indicador compacto, detallado y minimalista, tamaños, resaltado, ajuste de opacidad, bandeja, atajo y edición | El panel cambió el estilo de la ventana real. La automatización comprobó la entrada y salida del modo edición y el límite de permisos del indicador. Falta confirmar el atajo y el paso de clics durante una partida. |
| E3 | Anclas y escala, ajuste al área útil, widgets separados y capa por monitor | Casos unitarios de atracción a 8 px lógicos, esquinas, escalas 100/125/150/200 %, límites de área útil y vuelta al monitor guardado. Diez widgets se cargaron en dos monitores (6 y 4). Falta probar arrastre físico entre escalas mixtas y reconexión. |
| E4 | Temas y perfiles, importación y exportación JSON, alias y umbrales | Se comprobó duplicación de perfiles, recuperación del diseño tras reiniciar y rechazo de temas con propiedades desconocidas o valores ejecutables. |
| E5 | Reglas por proceso, ventana activa y pantalla completa, pausas y prioridad | Una regla se activó a partir de un proceso en ejecución. Huecos de prueba en juegos simultáneos, pantalla completa de vídeo y Alt + Tab. |
| E6 | Historial SQLite, sesiones, CSV, retención y estimaciones por fuente | Se verificó que los ejemplos quedan fuera de la base. Pruebas de ciclos XInput, tasa porcentual, carga, datos insuficientes y borrado. Las pruebas de predicción usan sesiones sintéticas. |
| E7 | Paquete portátil, instalador NSIS, SHA-256 y guía | El paquete portátil abrió en Windows. El instalador se generó y se comprobó su contenido. El entorno aislado rechazó ejecutar el iniciador NSIS con el error 623. Instalación, desinstalación y actualización en una cuenta limpia quedan pendientes. |

## Entorno y comandos

Se usó Windows x64, compilación 26300, 16 procesadores lógicos, Microsoft Edge WebView2 159.0.4402.55 y dos pantallas de 1920 × 1080 a 100 %. Se usó Node 22.23.5, Rust 1.100.1 GNU, GNU Binutils y GCC de MSYS2 para recursos, el enlazador LLD de Rust y NSIS 3.13. El ejecutable y el instalador carecen de firma.

- `npm ci` y `npm run build`.
- `npm test`. Cinco pruebas del modelo Vue, selección, presentación de batería, temas y CSV.
- `cargo fmt --manifest-path src-tauri/Cargo.toml -- --check`.
- `cargo check --manifest-path src-tauri/Cargo.toml`.
- `cargo build --release --manifest-path src-tauri/Cargo.toml`.
- `cargo test --release --manifest-path src-tauri/Cargo.toml`. Doce pruebas aprobadas.
- `npm exec tauri -- bundle --bundles nsis --ci --no-sign`.
- Para GNU se añadió GCC y Binutils al PATH, se usó el enlazador incluido en la instalación de Rust y se pasó `RUSTFLAGS=-C link-arg=-fuse-ld=lld`. NSIS se ejecutó con el compilador x64 de MSYS2, usando los recursos y complementos que descarga Tauri.
- 7-Zip abrió el instalador y extrajo `volt.exe` y `WebView2Loader.dll`. El marcador de tipo de paquete es la diferencia prevista entre el ejecutable portátil y el del instalador.

## Límites del entorno

El entorno aislado rechazó registrar el atajo predeterminado y restringe las operaciones del instalador y la carpeta de datos predeterminada. El modo portátil guardó y recuperó la configuración al reiniciar. El respaldo SQLite también guardó y recuperó las preferencias tras reiniciar en la ruta predeterminada del entorno. No había mandos ni periféricos de batería disponibles. Se requiere una partida en ventana sin bordes y hardware real para confirmar latencia de lectura, foco, interacción, desconexión y predicciones en sesiones reales. La matriz de compatibilidad especifica las fuentes y los protocolos pendientes.

## Rendimiento de producción

Las mediciones de CPU y memoria incluyen el proceso de Volt y los WebView2 descendientes. Se registraron 60 segundos de calentamiento y aproximadamente 300 segundos por escenario. La prueba activa usó cuatro dispositivos de ejemplo, una capa de indicador y el panel cerrado. Los dos escenarios optimizados corrieron en el mismo equipo. Los datos incluyen la configuración de depuración local que se usó para automatizar la interfaz.

| Escenario | CPU media del equipo | Memoria privada media | Pico de memoria |
| --- | ---: | ---: | ---: |
| Bandeja antes de liberar el panel | 0.010 % | 203.16 MiB | 269.87 MiB |
| Indicador antes de liberar el panel | 0.000 % | 252.09 MiB | 253.86 MiB |
| Bandeja con panel liberado | 0.000 % | 3.91 MiB | 4.06 MiB |
| Indicador con cuatro ejemplos y panel liberado | 0.267 % | 268.93 MiB | 541.68 MiB |

La CPU quedó dentro de los objetivos observados en ambos escenarios. La bandeja cumplió el objetivo de memoria. El indicador activo superó la meta de 160 MB. La prueba de diez widgets verificó dos capas para dos monitores, con seis widgets en una capa y cuatro en la otra. La estabilidad de memoria con esa distribución sigue pendiente.

Los cinco arranques observados hasta que el panel mostró contenido tardaron entre 2.35 y 6.96 s, con una mediana de 3.86 s. Estas medidas incluyen la detección mediante el arnés. La meta de 3 s no se alcanzó de forma consistente. En 30 cambios del estilo, la vista previa obtuvo un p95 de 441 ms en el primer ejercicio y 14 ms después de dejar estabilizar la vista. Se midió el cambio local hasta el segundo cuadro de animación. Falta comparar con Battery Hub v4 durante una partida.

Los datos por muestra están en `docs/mediciones`. El script `scripts/Measure-Volt.ps1` permite repetir los escenarios sin usar el arnés de la interfaz.

La compilación entregada añadió una señal de reapertura entre instancias. Se comprobó que abrir Volt por segunda vez reabre el panel desde la bandeja y que el proceso sale con código 0. La comprobación breve de esta compilación registró 4.11 MiB en bandeja y 204.18 MiB con el indicador de prueba. La tabla conserva las series de cinco minutos de la optimización del panel.
