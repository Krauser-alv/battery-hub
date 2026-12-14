# Volt 0.1.1 · Indicador nativo y memoria

Los 268.93 MiB documentados en Volt 0.1.0 sumaban la memoria privada de Volt y los WebView2 descendientes. El indicador usaba una WebView con el panel cerrado. En Volt 0.1.1, Rust dibuja el indicador y Windows compone sus ventanas con alfa por píxel. El panel de Vue conserva su WebView2 y la libera al cerrar. [Ventanas con capas en Win32](https://learn.microsoft.com/en-us/windows/desktop/winmsg/window-features)

## Mediciones

Se usó Windows x64, compilación 26300, dos monitores de 1920 × 1080 y la compilación de producción. Se midió el árbol de procesos de Volt, incluidos los WebView2 presentes. El escenario comparable tuvo cuatro lecturas de ejemplo y el panel cerrado. Se calentó durante 60 segundos y se muestreó durante al menos 300 segundos.

| Escenario | Duración | Memoria privada media | Pico | CPU media del equipo |
| --- | ---: | ---: | ---: | ---: |
| Volt 0.1.0 · Cuatro lecturas y panel cerrado | 300 s | 268.93 MiB | 541.68 MiB | 0.267 % |
| Volt 0.1.1 · Cuatro lecturas y panel cerrado | 300.01 s | **7.56 MiB** | **7.7 MiB** | 0 % |
| Volt 0.1.1 · Diez widgets en dos monitores y panel cerrado | 30.12 s | 7.83 MiB | 7.87 MiB | 0 % |
| Volt 0.1.1 · Cuatro lecturas y panel abierto | 30.11 s | 201.99 MiB | 203.48 MiB | 0 % |

El escenario comparable quedó por debajo de 160 MB incluso en el pico. Todas sus muestras registraron cero procesos WebView2. Las pruebas de diez widgets y panel abierto fueron observaciones breves. El consumo con el panel abierto superó 160 MB.

## Verificación funcional

- Pasaron 15 pruebas de Rust y cinco de JavaScript. Las nuevas pruebas del renderizador cubren alfa premultiplicado, bordes transparentes y dibujo con colores y tipografía personalizados.
- En Windows se verificaron las tres presentaciones, el cambio de tema y opacidad, las banderas de paso de clics y de ventana sin foco, la entrada y salida de edición, diez widgets en dos monitores y la acción de ocultar. El panel se cerró mientras el indicador seguía visible. Abrir Volt de nuevo recuperó el panel y la aplicación salió con código 0.
- Se validaron el ZIP portátil y el contenido del instalador NSIS sin firma. Quedan fuera de esta prueba el arrastre físico con escalas mixtas, una partida a pantalla completa y la instalación en una cuenta limpia.

Los JSON de las mediciones están en docs/mediciones. El script scripts/Measure-Volt.ps1 reproduce la toma de muestras.
