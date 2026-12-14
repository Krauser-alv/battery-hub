# Arquitectura y compatibilidad de Volt

## Flujo de datos

- El servicio Rust consulta las cuatro ranuras XInput y consolida un segundo sondeo de Bluetooth, mandos HID y receptores USB Logitech G733. Vue recibe una instantánea con dispositivos y estado. Las lecturas válidas de la sesión deciden qué dispositivos se pueden seleccionar.
- Las fuentes Bluetooth comparten una identidad por dirección. Windows suele exportar el nivel en el nodo PnP. Volt acepta esa propiedad únicamente si el dispositivo base indica un enlace activo. Para BLE consulta 0x180F / 0x2A19 en equipos emparejados y conectados. Los mandos HID se consultan mediante RawGameController si entregan un BatteryReport inalámbrico.
- XInput identifica ranuras. Los alias y los filtros que apuntan a una ranura siguen a esa ranura. Si Windows la reasigna, revisa el alias o la selección. Cuando coinciden mandos Xbox en XInput y las otras fuentes, Volt prioriza XInput para evitar duplicados. Esta heurística puede ocultar un segundo mando Xbox expuesto solo por una fuente distinta.
- El grupo y los widgets sueltos usan el área útil y las coordenadas físicas de cada monitor. Las posiciones guardan anclas o una fracción del espacio disponible. El flujo de arrastre convierte el punto de agarre al DPI del monitor de destino. Si el monitor se retira, se usa la pantalla principal y se conserva la identidad original.
- Rust dibuja una ventana Win32 por grupo o widget separado. Cada ventana ocupa únicamente sus propios límites físicos. Windows compone su imagen con alfa por píxel. En modo normal, el indicador deja pasar clics y evita tomar el foco. En edición, el botón primario inicia el arrastre y Esc o el temporizador restauran el paso de clics. [Ventanas con capas en Win32](https://learn.microsoft.com/en-us/windows/desktop/winmsg/window-features)
- Cerrar el panel en modo bandeja libera su WebView tras el plazo de guardado. Una ventana nativa invisible conserva los eventos de Windows y el atajo. El panel se abre bajo demanda. Solo el panel y su vista previa usan WebView2. El indicador nativo reutiliza el modelo de presentación y recalcula su imagen cuando cambian las lecturas, el aspecto o el tamaño. [Recomendaciones de rendimiento de WebView2](https://learn.microsoft.com/en-us/microsoft-edge/webview2/concepts/performance)
- Las preferencias usan JSON con escritura temporal y sustitución atómica. Cuando el sistema bloquea el reemplazo, Volt guarda y recupera las preferencias mediante una transacción SQLite. Los temas importados admiten los campos de la versión 1 y valores de una lista fija. El indicador atiende el arrastre en Win32 y carece de una superficie IPC de navegador.
- El panel ofrece una sola configuración del indicador. Al leer la versión 1 de las preferencias, se descartan las reglas antiguas y se conserva la distribución que estaba seleccionada. El servicio de batería consulta XInput y los adaptadores de periféricos sin vigilar procesos ni ventanas de otras aplicaciones.
- SQLite de Windows almacena cambios de nivel y extiende lecturas consecutivas iguales. Se abren segmentos nuevos tras ausencias, aumento de carga, cambios de pila o cambio de fuente. Para XInput, la predicción exige transiciones observadas a Crítica en al menos tres ciclos comparables. Las tasas porcentuales usan medianas por ciclo y descartan saltos y ciclos incompletos. Las métricas retrospectivas entrenan con sesiones anteriores a las evaluadas.

## Compatibilidad

| Familia o conexión | Integración disponible | Estado de comprobación |
| --- | --- | --- |
| Xbox por XInput | Cuatro ranuras, cuatro niveles, distinción USB y nivel desconocido | Decodificación y datos simulados. Hardware pendiente |
| Mouse y teclado BLE | Battery Service estándar en periféricos emparejados y conectados que respondan a lectura | Adaptador incluido. Modelos físicos pendientes |
| Audífonos Bluetooth clásico | Propiedad de batería de Windows, incluido nodo manos libres cuando se puede asociar al dispositivo base | Adaptador incluido. Modelos físicos pendientes |
| Controladores HID inalámbricos | BatteryReport de Windows.Gaming.Input cuando el controlador y el driver lo exponen | Adaptador incluido. Modelos físicos pendientes |
| Logitech G733 por receptor USB | HID++ nativo para `046d:0ab5`, `046d:0afe` y `046d:0b1f`. Convierte el voltaje según el modelo | Receptor físico `0ab5` detectado y consultado. Conversión probada con datos de las tres variantes. Lectura física con los audífonos enlazados pendiente |
| Otros receptores USB de marca | Dependen de las fuentes que exponga Windows | Los demás protocolos del fork siguen pendientes |

La edad de lectura indica cuándo Volt consultó la fuente. Un dispositivo conectado no implica uso activo ni que Windows haya recibido un informe nuevo de la batería. El modo BLE consulta solo dispositivos con vínculo activo y acepta una lectura válida actual.

## Alcance de la v4

Volt 0.3.0 usa el estilo de pastillas del fork. Conserva el selector de dispositivos activos, el filtro Solo mandos, los modos horizontal y vertical, los umbrales, la opacidad inteligente, el atajo, la edición con límite temporal, el modo automático de pantalla completa, el anclaje magnético, el área útil y el crecimiento hacia dentro. La licencia de la referencia está en el proyecto.
