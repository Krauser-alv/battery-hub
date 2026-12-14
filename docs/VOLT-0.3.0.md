# Volt 0.3.0 para Windows

- **Dispositivos** abre con las tarjetas de batería. **Añadir dispositivo** reúne la búsqueda y el acceso al panel Bluetooth de Windows.
- **Ajustes** incluye el tema de Windows, Claro y Oscuro. El panel usa grises neutros con acentos menta.
- En **Ajustes → Indicador flotante**, **Probar indicador** muestra el Xbox al 76 % y el G733 al 85 % como ejemplo. **Mover** deja arrastrar las pastillas oscuras por la pantalla. Con **Terminar edición**, el indicador vuelve a dejar pasar los clics. El atajo predeterminado es **Ctrl + Alt + B**.
- El G733 se consulta por su receptor USB. Al recibir una lectura válida, aparece en **Dispositivos** y puede entrar al indicador. Si aparece solo en **Añadir dispositivo**, enciende los audífonos, comprueba que se enlazaron al receptor y pulsa **Volver a buscar**.
- Volt muestra **Xbox Wireless Controller** cuando Windows identifica el mando. Omite los mandos virtuales genéricos de Microsoft que Windows entrega como un HID sin identificar.
- El intervalo de XInput determina cada cuántos segundos consulta Volt la batería de los mandos Xbox compatibles. La búsqueda manual solicita una lectura inmediata.

## Comprobación

Windows informó un Xbox Wireless Controller al 76 %. El receptor Logitech `046d:0ab5` respondió a la consulta HID++ con el estado de audífonos no disponibles. Las pruebas del adaptador cubren la conversión del voltaje, las respuestas sin enlace y la agrupación de las colecciones HID de un mismo receptor.

En el paquete portátil, abre **Abrir-Volt.cmd** y deja `WebView2Loader.dll` junto a `volt.exe`. Los datos portátiles quedan en `Volt-data`. Para actualizar una instalación de Windows, ejecuta el nuevo instalador de Volt. Si tienes Volt abierto en la bandeja, cierra esa instancia antes de abrir la nueva.
