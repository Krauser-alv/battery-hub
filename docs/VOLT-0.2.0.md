# Volt 0.2.0 · Dispositivos primero

Volt abre en **Dispositivos**. La lista muestra el nombre, la fuente y el nivel disponible. **Buscar dispositivos** actualiza las lecturas de XInput y solicita un escaneo de los demás adaptadores. **Añadir un dispositivo** reúne el acceso a la configuración de Bluetooth y los dispositivos ocultos.

El indicador aparece como una tarjeta en la misma vista. La edición individual y las opciones de apariencia y posición se abren al desplegarlas. El panel tiene dos vistas adicionales, **Historial** y **Ajustes**. Arcilla combina crema y terracota en claro, y cacao y durazno en oscuro.

## Consultas de mandos

El intervalo de XInput marca cada cuánto Volt lee la batería de los mandos Xbox compatibles que Windows reporta por XInput. El valor inicial es de 5 segundos. Cuando Volt no detecta mandos, espera como mínimo 10 segundos. Buscar dispositivos pide un nuevo sondeo sin esperar al intervalo automático. Bluetooth y los demás adaptadores tienen su propia frecuencia.

## Actualización y comprobaciones

Las preferencias anteriores se leen conservando la distribución activa, los alias, los atajos y la posición de los widgets. La migración descarta las reglas antiguas. El historial usa el mismo almacenamiento.

Se corrigió la entrada de caracteres nulos en nombres y datos de periféricos. Se limpian al leer los valores de Windows y la escritura en el historial protege también la frontera con SQLite. Una prueba de regresión guarda un nombre con un apóstrofo y un byte nulo y recupera la lectura.

Se verificaron en Windows la pantalla inicial, la finalización de una búsqueda, la migración de una configuración anterior, los cuatro dispositivos de ejemplo en el indicador nativo, Historial, la ayuda de XInput y el guardado del tema. Pasaron 16 pruebas de Rust y cinco de JavaScript. La búsqueda de la prueba de integración no detectó periféricos físicos.

En el paquete portátil, extrae todos los archivos y abre **Abrir-Volt.cmd**. Si actualizas una copia portátil, conserva su carpeta **Volt-data**. El instalador está sin firma.
