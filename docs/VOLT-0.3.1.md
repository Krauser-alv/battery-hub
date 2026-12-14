# Volt 0.3.1 para Windows

Volt deja fuera las entradas de Windows que solo tienen el nombre genérico «Dispositivo de juego compatible con HID». Los mandos identificados conservan su nombre. Los tres estilos del indicador usan los iconos del fork de Battery Hub. El estilo detallado conserva el nombre completo del Xbox Wireless Controller y del G733 a tamaño normal. Un nivel que proviene de los cuatro rangos de XInput lleva el signo `≈`.

## Ajustes

- **Apariencia** permite cambiar el tema, la densidad, el orden y el movimiento de las tarjetas. El orden manual admite arrastre y botones para subir o bajar.
- **Indicador flotante** permite cambiar entre Detallado, Compacto y Minimalista, ajustar su orientación, tamaño y opacidad, filtrar dispositivos y mover o separar sus pastillas. El modo juego muestra el flotante si la ventana activa abarca la pantalla. El atajo configurable se puede desactivar.
- **Notificaciones** reúne los avisos que aparecen dentro de Volt. Se pueden habilitar las transiciones de carga, batería baja y lecturas antiguas. Estas últimas usan el historial local y admiten excepciones por dispositivo.
- **Bandeja del sistema** puede mostrar un icono por dispositivo o una lista desde el menú de Volt. **Inicio y detección** controla el arranque en bandeja, las frecuencias para mandos XInput y otros periféricos, e incluye el historial y el diagnóstico local.

**Probar indicador** muestra lecturas de ejemplo y lo indica en Ajustes. El flotante representa esas lecturas con los mismos estilos que usa para los dispositivos conectados.

Los iconos de Volt se generan con `scripts/Build-HudIcons.ps1` a partir de los mismos trazos que usa Vue. La aplicación sigue dibujando las ventanas flotantes con Win32.

## Comprobación en Windows

Una búsqueda con los periféricos conectados devolvió el Xbox Wireless Controller al 74 % y el G733 Gaming Headset al 85 %. La entrada genérica, que Windows enviaba con un doble espacio en el nombre, quedó fuera. También se verificaron la vista de prueba, los tres estilos, el modo de edición y los controles de modo juego, atajo y bandeja. Pasaron veinte pruebas de Rust y cinco de JavaScript.
