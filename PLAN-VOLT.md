# Volt · Plan de implementación para GPT-6.2 SOL

**Producto** · Aplicación independiente para Windows 10 y 11 x64 con Tauri 2, Vue 3 y Rust. Volt es un nombre provisional. Interfaz inicial en español de México.

**Resultado esperado** · Una persona que juega con un mando Xbox puede saber cuándo cambiar las pilas sin abandonar la partida. Puede configurar su espacio una vez, alternar entre jugar, trabajar y ver contenido, y recuperar la misma distribución al volver a conectar sus dispositivos.

## 1. Encargo para el agente ejecutor

Ejecuta todas las etapas de este documento en orden y verifica el resultado de cada una. Conserva una lista de avances en el repositorio. Usa una rama local por etapa o commits pequeños y comprobables. Si una prueba requiere hardware ausente, completa las simulaciones, documenta la prueba física pendiente y continúa con las demás funciones. Distingue entre código implementado, pruebas automatizadas y validación física. Entrega el código, un ejecutable para Windows, un instalador y una guía de uso. La publicación remota de Volt queda para una instrucción expresa.

### Punto de partida comprobado

- En el espacio de trabajo original, la carpeta del proyecto es `work/volt` y el registro del intento de compilación es `work/compile.log`. Para trabajar en otro equipo, extrae `Volt-base.zip` en una carpeta propia. Inicializa Git si hace falta. No incluyas en el repositorio configuraciones de sesión, binarios de herramientas, cachés ni datos de usuario.
- Hay un borrador en Vue con Vite, un componente de indicador, modelo de preferencias, inicialización de dos ventanas Tauri y código Rust para consultar hasta cuatro ranuras XInput. Incluye archivos de bloqueo de dependencias. **Todavía no hay una compilación funcional de Volt.** Falta `src/style.css`, importado por `src/main.js`. El enlazador GNU falló al construir los scripts de compilación de Tauri y Volt. La interfaz y la comunicación entre ventanas siguen sin validarse. La carpeta generada `dist` previa era temporal y debe regenerarse.
- La referencia funcional es [Battery Hub con el indicador v4](https://github.com/Krauser-alv/battery-hub/tree/367e4d838630a19d5fb6d5328de7593429291e2e). La versión 4 fue probada por el usuario. Las 621 pruebas de ese proyecto corresponden al fork de Electron. Crea una suite propia para Volt.
- Consulta en el fork `src/main/overlay-model.js`, `overlay.js`, `overlay-preload.js`, `src/renderer/overlay-devices.js` y `test/overlay*.test.js`. Porta reglas y casos de prueba. Mantén separados los repositorios, datos, inicio automático y actualizaciones. Si reutilizas código o recursos, conserva su licencia y atribución, incluida la licencia MIT original cuando corresponda.

## 2. Experiencia de uso

**Primera apertura.** Mostrar los dispositivos activos y su batería. Ofrecer «Probar indicador» con datos de ejemplo identificados, incluso sin hardware. Los ejemplos no se guardan en el historial. Con un mando conectado, el usuario debe poder activar el indicador y colocarlo sin recorrer más de dos pantallas.

**Navegación propuesta**

| Sección | Acción principal | Detalles |
|---|---|---|
| Inicio | Comprobar batería y activar el indicador | Perfil actual, dispositivos activos, conexión, carga, antigüedad de lectura y acceso a vista previa |
| Indicador | Personalizar y mover | Selector Compacto / Detallado / Minimalista, distribución, tamaño, opacidad y modo de edición |
| Perfiles | Cambiar de contexto | Gaming, Trabajo, Multimedia, duplicar, crear, renombrar, restaurar y automatizar |
| Historial | Entender consumo y autonomía | Filtro por dispositivo, sesiones, gráficas, predicción, exportar y borrar |
| Ajustes | Controlar la aplicación | Tema, atajos, avisos, frecuencia, inicio con Windows, bandeja, privacidad y diagnóstico |

Usar el mismo control segmentado y resaltado deslizante para Tema y Estilo que gustó al usuario en v4. Dar vista previa inmediata. Mostrar opciones avanzadas bajo demanda, textos breves y valores actuales. Admitir teclado, escalas de Windows altas, modo claro, oscuro, sistema, alto contraste y reducción de movimiento. Señalar el estado crítico también mediante texto o símbolos.

## 3. Arquitectura y condiciones de rendimiento

- **Rust** controla lecturas, eventos de conexión, reglas, preferencias, geometría, atajos, bandeja e historial. Un único servicio comparte lecturas con todas las vistas. Evitar peticiones a hardware desde cada widget. Separar adaptadores de dispositivos, dominio puro, almacenamiento e integración con Windows.
- **Vue 3** representa los datos y edita opciones. Separar componentes, estado y acceso a Tauri. Reutilizar el renderizador entre la vista previa y el indicador real. Mantener JavaScript del borrador o migrar de forma incremental si facilita las pruebas.
- **Tauri 2** ofrece comandos pequeños y tipados, permisos mínimos por ventana y contenido local. La ventana de indicador recibe solo los datos de presentación y acciones de edición necesarias. Evitar comandos de consola arbitrarios, recursos remotos y acceso general al sistema de archivos.
- **Ventanas**. Una principal y un indicador agrupado inicial. Para widgets independientes, medir primero el coste de varias WebViews. Preferir una capa ligera por monitor ocupado o ventanas nativas pequeñas si el coste por dispositivo resulta alto. No crear una WebView por cada dispositivo guardado. Las áreas transparentes deben dejar pasar clics.
- **Persistencia**. Una fuente de verdad en Rust, esquema versionado, escritura atómica, migraciones y recuperación ante configuración dañada. SQLite local para series de tiempo. Migrar las preferencias preliminares de localStorage si existen. Guardar cambios al soltar o tras una breve pausa, evitando escribir en cada movimiento.

### Objetivos iniciales de ligereza

Estos umbrales son propuestas medibles, no resultados obtenidos. Medir en compilación de producción en el mismo equipo. Incluir procesos WebView2 asociados y registrar versión de Windows, procesador, memoria y resolución.

| Escenario | Objetivo propuesto |
|---|---|
| Reposo en bandeja, sin indicador | CPU promedio ≤ 0.5 % del equipo, memoria privada combinada ≤ 100 MB |
| Indicador estático con cuatro dispositivos | CPU promedio ≤ 1 %, memoria privada combinada ≤ 160 MB |
| Diez widgets distribuidos en dos monitores | Sin una WebView por dispositivo y sin crecimiento sostenido de memoria |
| Respuesta de interfaz | Cambios visuales locales en menos de 150 ms en el percentil 95 |
| Inicio | Ventana utilizable en menos de 3 s en el equipo de referencia |

Medir con 60 s de calentamiento y 5 min por escenario. Comparar también una sesión de juego con y sin indicador. Registrar diferencias frente a v4, cuellos de botella y resultados reales. Evitar animaciones permanentes, sondeo de procesos por dispositivo y redibujado continuo. Si se excede un objetivo, perfilar y optimizar antes de añadir más ventanas.

## 4. Etapas de ejecución

### E0 · Compilación reproducible

- [ ] Inventariar el borrador y guardar un punto de restauración local. Si Git informa propiedad distinta, comprobar la ruta y el propietario. Evitar excepciones globales.
- [ ] Revisar Windows SDK, WebView2, Rust, Node y el enlazador. Preferir la cadena MSVC compatible con Tauri en Windows si está disponible. Si se mantiene GNU, resolver las herramientas y bibliotecas que faltan. No desactivar protecciones de Windows ni modificar el entorno global sin necesidad.
- [ ] Completar estilos y validar dependencias, iconos, permisos y configuración. Asegurar que el frontend se compila antes de Rust y que el binario incorpora el contenido correcto.
- [ ] Ejecutar instalación reproducible, compilación de Vue, formato, comprobaciones de Rust, pruebas y arranque. Registrar comandos exactos. Probar inicio, cierre, minimización, segunda apertura y salida sin procesos huérfanos.

**Salida** · Una compilación local que abre la interfaz y una prueba con datos simulados. Registrar el primer consumo en reposo.

### E1 · Dispositivos y lecturas fiables

- [ ] Crear adaptadores para XInput, batería Bluetooth expuesta por Windows, BLE Battery Service y dispositivos HID compatibles. Priorizar el mando Xbox físico. Inventariar familias del fork y documentar compatibilidad real por modelo y conexión. Añadir mouse, teclado y audífonos representativos. Conservar una vía para nuevos controladores sin modificar la interfaz.
- [ ] Modelar identidad estable, nombre, alias, categoría, fuente, conexión, estado de carga, nivel, precisión, hora y calidad de lectura. Deduplicar un dispositivo visible a través de varias fuentes. Una ranura XInput puede asignarse a otro mando. Si no hay identidad fiable, identificar la preferencia por ranura y permitir corregir la asociación.
- [ ] Con XInput mostrar Crítica, Baja, Media o Completa. Si se ofrecen equivalencias porcentuales, marcarlas como aproximadas. Un mando por cable, una batería desconocida y el 0 % son estados diferentes.
- [ ] Mostrar en el selector solo dispositivos activos con lectura válida de la sesión, incluidos los desmarcados. En la capa flotante aplicar además selección, perfil, regla y filtro «Solo mandos». Ocultar desconectados, dormidos, ocultos o caducados. Un receptor conectado no demuestra que su periférico esté encendido. Conservar preferencias al reconectar y limpiar lecturas obsoletas al reanudar Windows.
- [ ] Usar eventos cuando existan y una frecuencia adaptativa por fuente. Como punto de partida, consultar XInput cada 5 s con actividad y espaciar consultas en reposo. Respetar los límites de los demás dispositivos. Separar «conectado» de «en uso» y documentar qué se puede detectar sin registrar teclas ni entradas personales.

**Salida** · Simular 15 guardados, 2 activos y 1 marcado. Deben aparecer 2 en el selector y 1 en pantalla. Apagar, reactivar y cambiar de ranura sin perder la selección ni duplicar el dispositivo.

### E2 · Recuperar la experiencia v4 completa

- [ ] Ventana transparente siempre encima, sin foco, sin icono en la barra de tareas y con clics que atraviesan el indicador. Priorizar juegos en ventana sin bordes. Documentar que la pantalla completa exclusiva puede impedir superposición. No inyectar código en juegos.
- [ ] Compacto muestra icono y nivel. Detallado añade nombre. Minimalista muestra icono y marca de estado. Incluir carga, aviso crítico, orientación horizontal o vertical y tamaños de 80 %, 100 %, 125 % y 150 %.
- [ ] Opacidad de 10 a 100 %. Predeterminado propuesto para Gaming de 50 % y 100 % cuando baja la batería. Umbrales globales y por dispositivo, recuperación con histéresis y avisos sin repeticiones por cada lectura.
- [ ] Atajo global configurable, inicialmente Ctrl + Alt + B. Informar si está ocupado. «Mover indicador» activa edición durante 15 s con contorno, cuenta atrás, salida con Escape y restauración de clics al terminar. Agregar «Restablecer posición» y una opción de esquina sin arrastrar.
- [ ] Modo automático de pantalla completa opcional. Distinguirlo de las reglas por juego de E5. Un video a pantalla completa también puede activarlo.

**Salida** · Probar con una partida en modo sin bordes. Mostrar, ocultar, desplazar y cambiar el estilo sin quitar el foco al juego durante el uso normal.

### E3 · Posición inteligente y widgets independientes

Aplicar la misma función de geometría al grupo y a cada widget. Cubrir las seis reglas en pruebas automatizadas y físicas.

| Requisito | Implementación y prueba |
|---|---|
| Bordes magnéticos | Usar 8 píxeles de atracción. A 8 se pega, a 9 queda libre. Calcular en un único sistema de coordenadas y comprobar el resultado con escalas mixtas. |
| Esquinas | Limitar durante el arrastre, al soltar y al redimensionar. El rectángulo completo debe quedar dentro del área útil. |
| Varios monitores | Elegir el monitor bajo el cursor, conservar el punto de agarre, admitir orígenes negativos, monitores verticales y distintas escalas. Poder cruzar un borde compartido sin quedar atrapado. |
| Crecimiento inteligente | Anclar derecha e inferior cuando corresponda. Al añadir filas crecer hacia arriba, al añadir columnas hacia la izquierda. Recalcular al cambiar estilo, tamaño, fuente y cantidad de dispositivos. |
| Barra de tareas | Calcular con el área de trabajo real de cada monitor, también con barra lateral, superior u oculta. Recalcular al cambiar la configuración de Windows. |
| Memoria | Persistir identidad del monitor, anclas X/Y, separación y posición relativa libre por perfil y widget. Ante desconexión, trasladar a una pantalla disponible y recordar el lugar original para el regreso. |

Para cada eje, limitar el origen entre el inicio del área útil y el final menos el tamaño del widget. Si el contenido no cabe, reorganizar en filas o columnas y ofrecer una vista resumida con contador. Nunca recortar silenciosamente dispositivos. Evitar desplazamientos por redondeo al cambiar de escala.

- [ ] «Agrupar» y «Separar» permiten mezclar un grupo con widgets sueltos y mover cada uno a un monitor distinto. Ofrecer alineación, restablecimiento y tratamiento de solapamientos. Conservar las posiciones individuales al volver a agrupar.
- [ ] Capturar el puntero solo en edición. Limitar el movimiento en tiempo real, liberar captura al cancelar y restaurar el paso de clics tras suspensión o pérdida de foco.

**Salida** · Probar las cuatro esquinas, un monitor a la izquierda, escalas 100/125/150/200 %, cambio de resolución, retirada y retorno del segundo monitor. Repetir con uno, cuatro y quince dispositivos simulados.

### E4 · Personalización, temas y perfiles

- [ ] Editar color de fondo, texto y estados, tipografía local, tamaño, icono por categoría o dispositivo, opacidad, forma, espaciado y contraste. Proporcionar vista previa, deshacer, restablecer y duplicar. Mantener legibilidad con nombres largos.
- [ ] Temas intercambiables mediante tokens compartidos. Incluir Sistema, Claro, Oscuro y al menos un diseño personalizado. Importar y exportar JSON versionado validado con límites de tamaño. Rechazar rutas arbitrarias, scripts, HTML y estilos ejecutables.
- [ ] Perfiles completos con selección, widgets, posiciones, tema, alertas y automatizaciones. Cambio manual inmediato. Recordar el último perfil y ofrecer duplicar, editar y eliminar con recuperación del perfil base.

| Perfil inicial | Configuración sugerida, editable |
|---|---|
| Gaming | Mandos, compacto, 50 % de opacidad, alerta al 100 %, esquina superior derecha |
| Trabajo | Mouse, teclado y audífonos, detallado, avisos discretos |
| Multimedia | Audífonos y mando, minimalista, esquina inferior, aviso antes de interrumpir la reproducción |

**Salida** · Cambiar entre perfiles y reiniciar. Cada distribución recupera su aspecto y posición. Exportar un tema, importarlo en un perfil nuevo y verificar equivalencia visual.

### E5 · Automatizaciones locales

- [ ] Editor «Cuando / Entonces» para aplicación ejecutándose, ventana activa o pantalla completa. Elegir ejecutable, perfil, dispositivos, monitor y prioridad. Permitir pausar reglas y probar el resultado antes de guardarlo.
- [ ] Usar detección local de ventanas o procesos, sin leer memoria de juegos ni registrar títulos, entradas o actividad innecesaria. No transmitir la lista de programas. Mantener el historial de reglas apagado por defecto.
- [ ] Precedencia propuesta de mayor a menor: elección manual temporal, regla específica por aplicación, regla de pantalla completa, perfil base. Resolver empates de forma estable. Aplicar una pausa breve para evitar parpadeos con Alt + Tab y restaurar el perfil anterior al salir.
- [ ] Ejemplo verificable. Al abrir un juego configurado, mostrar únicamente el mando y los audífonos elegidos que estén activos. Si se apaga el mando desaparece. Al cerrar el juego vuelve Trabajo sin cambiar sus preferencias. Mostrar qué regla controla la vista.

**Salida** · Probar dos juegos simultáneos, un reproductor a pantalla completa, Alt + Tab, cierre inesperado, prioridad manual, pausa y reapertura.

### E6 · Historial, consumo y predicciones honestas

- [ ] Guardar localmente sesiones y cambios de nivel con marca UTC, fuente, carga y calidad. Agrupar lecturas idénticas. Excluir ejemplos, desconexiones, suspensión, carga y cambios de pila del cálculo de descarga. Permitir marcar «Cambié las pilas» y corregir sesiones.
- [ ] Mostrar curva de nivel, tiempo activo, consumo por hora cuando tenga sentido, duración por carga o juego de pilas y comparación de sesiones. Filtros por dispositivo y periodo. Exportación CSV, borrado por dispositivo, desactivación del historial y retención configurable, inicialmente 90 días.
- [ ] Para porcentajes continuos, usar una tasa robusta por tiempo activo, descartando saltos y ciclos incompletos. Para XInput, aprender la duración real de cada tramo a partir de transiciones y ciclos comparables. No extrapolar de porcentajes ficticios ni de una sola lectura.
- [ ] Mostrar intervalos de tiempo, confianza y motivo cuando falten datos. Como umbral inicial para XInput, exigir al menos tres ciclos comparables con transiciones observadas antes de predecir. Un apagado voluntario no confirma batería agotada. Separar estimación hasta «Crítica» de estimación hasta apagado y omitir esta última sin datos fiables.
- [ ] Validar con reproducción de sesiones separando temporalmente entrenamiento y evaluación. Informar error absoluto mediano, cobertura del intervalo y cantidad de sesiones válidas por fuente. Si la predicción es inestable, mostrar «Aprendiendo» o «Sin estimación». No prometer que el mando aguantará una partida.

**Salida** · Probar descarga normal, niveles escalonados, pilas nuevas, conexión USB, lecturas erróneas, sesiones cortas y datos insuficientes. Borrar historial debe eliminar también predicciones derivadas.

### E7 · Distribución y control de calidad

- [ ] Inicio con Windows opcional, instancia única, bandeja con mostrar, ocultar, perfiles, edición y salir. Cerrar el panel puede minimizar a bandeja. Salir debe liberar atajos, ventanas, archivos y procesos auxiliares.
- [ ] Pruebas unitarias Rust para adaptadores, anclaje, perfiles, reglas y predicción. Pruebas Vue para selección, edición y persistencia. Integración con dispositivos simulados, eventos de Windows y pruebas manuales con hardware disponible.
- [ ] Verificar instalación, desinstalación y actualización sin interferir con Battery Hub. Identidad propia, icono, carpeta de datos, ejecutable y canal de actualizaciones. Evitar enlaces o actualizadores que instalen el proyecto original.
- [ ] Generar un paquete para Windows x64, instalador y sumas SHA-256. Identificar claramente compilaciones sin firma y el requisito de WebView2. Probar en una cuenta limpia y documentar limitaciones.
- [ ] Entregar README en español, guía de desarrollo, arquitectura, licencias, matriz de compatibilidad, mediciones de rendimiento y registro de pruebas. Añadir un resumen de uso de una página con atajos y recuperación de un indicador perdido.

## 5. Modelo de datos mínimo

| Entidad | Datos y relaciones |
|---|---|
| Dispositivo | Identidad estable, alias, capacidades, fuente, categoría, icono y criterio de asociación |
| Lectura | Dispositivo, instante, conexión, nivel nativo, precisión, carga y validez |
| Sesión | Inicio, fin, tiempo activo, causa de cierre, ciclo de pilas y lecturas asociadas |
| Perfil | Nombre, tema, selecciones, umbrales, distribución y preferencias |
| Widget | Perfil, dispositivos, modo agrupado o individual, monitor, anclas, posición relativa y tamaño |
| Tema | Versión, colores, tipografía, iconos, bordes y transparencias |
| Regla | Condición, aplicación elegida, prioridad, acción, alcance y estado |

## 6. Criterio final de entrega

La aplicación debe permitir jugar con el panel principal cerrado, ver solo los dispositivos elegidos y activos, reorganizarlos sin perderlos fuera del escritorio, automatizar perfiles, personalizar diseños y consultar estadísticas fiables. Entregar cada etapa con evidencia, las limitaciones vigentes y rutas a los archivos. No declarar la versión completa si faltan perfiles, automatizaciones, widgets independientes o pruebas de predicción. El usuario decidirá posteriormente el nombre definitivo y la publicación del repositorio.
