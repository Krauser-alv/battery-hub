# Volt 0.4.0 para Windows

Las vistas Dispositivos, Añadir dispositivo y Ajustes siguen el diseño del fork de Battery Hub. Una ventana estrecha mueve la navegación arriba y ajusta la cuadrícula, la lista y los controles. Se conserva la identidad de Volt.

- **Dispositivos** muestra los periféricos añadidos, el nivel disponible y la edad de su lectura. La gráfica y la estimación de tiempo hasta batería baja se muestran cuando el historial local aporta datos suficientes.
- **Añadir dispositivo** busca al entrar y permite repetir la búsqueda. Los periféricos compatibles se añaden directamente y dejan de aparecer como pendientes. En los demás HID, **Configurar** ofrece un escaneo local de 30 segundos, la selección del valor y su calibración. Si no hay un informe de entrada compatible, puedes guardar una lectura manual. El escaneo escucha colecciones HID del fabricante. No consulta informes de características ni escribe en los dispositivos.
- **Ajustes** mantiene **Mostrar dispositivos conectados**, la prueba del indicador y **Mover**. Las casillas del indicador se basan en la misma lista de dispositivos de Rust que alimenta la ventana flotante. Los equipos conectados con una lectura pendiente siguen visibles en el selector. Los filtros **Solo mandos** y **Modo de juego automático** se explican en esa sección.

La migración de una configuración anterior incluye los dispositivos detectados, los identificadores guardados o presentes en el historial, los periféricos Bluetooth conocidos por Windows y las ranuras XInput. Los periféricos se muestran cuando entregan nuevamente una lectura.

El idioma de la interfaz es español. La actualización se distribuye como instalador y ZIP portátil.
