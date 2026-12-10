# Notas de versión

## 0.70.11 · Revisión móvil de faltas · 2026-12-10

- Revisión visual por caso de faltas y comprobantes, con prioridad, selección de jornadas y aplazamiento sin modificar el registro.
- Recupera el acabado translúcido Liquid Glass y amplía márgenes laterales; el contenido final queda accesible sobre la barra inferior.

## 0.70.10 · Captura móvil guiada · 2026-12-09

- Captura móvil por jornada con navegación fija, área y horario semanales, y acceso directo a responsables al registrar faltas o días sin labores en toda la semana.
- Registro Dual: barras fuera del área desplazable y aviso de faltas dentro del contenido.
- Conserva la edición de escritorio y los datos existentes.

## 0.70.9 · Jornadas sin labores · 2026-12-09

- Captura semanal de falta o sin labores en el Generador y Registro Dual, con controles diferenciados y un motivo para las cuatro jornadas.
- Se amplía el reconocimiento de cierres por vacaciones de la empresa, conservando el código de motivo existente.

## 0.70.8 · Captura de jornadas · 2026-12-01

- Se centra el encabezado EVENTO en la celda de actividades del PDF, conservando la alineación de la descripción.
- Se incorpora la captura de una falta semanal mediante un solo motivo en el Generador y Registro Dual.
- Se incorpora la revisión de justificaciones, comprobantes pendientes y estadísticas independientes de inasistencia.

## 0.70.7 · Ajustes del lector externo · 2026-12-01

- Se mejora la lectura de tablas manuscritas y la conservación de lecturas incompletas.
- Se corrige la presentación de eventos especiales en el Generador: sin sombreado ni horario impreso, con el nombre del evento en Área.

## 0.70.6 · Ajustes del lector externo · 2026-12-01

- Se mejora la revisión visual de documentos externos.

## 0.70.5 · Ajustes del lector externo · 2026-12-01

- Se mejora la identificación de empresas mediante nombres comerciales y razones sociales.
- Se corrige la clasificación de jornadas sin labores.

## 0.70.4 · Ajustes del lector externo · 2026-11-30

- Se amplía la clasificación de jornadas y la identificación de motivos y eventos.
- Se revisan las fechas contradictorias y jornadas incompletas.

## 0.70.3 · Ajustes del lector externo · 2026-11-30

- Se mejora la recuperación de fechas y el manejo de lecturas incompletas.

## 0.70.2 · Ajustes del lector externo · 2026-11-30

- Se mejora la identificación de las tablas y la lectura de fechas y horarios.
- Se conservan los datos no verificables para revisión.

## 0.70.1 · Revisión metodológica del lector externo · 2026-11-24

- Se corrige la numeración de la revisión anterior a **0.70.1**, continuando la secuencia de 0.70.0.
- Se incorpora un aviso visible y permanente en la ventana del lector: «Función en desarrollo. El lector de bitácoras externas sigue en proceso de mejora».
- Se revisa la identificación de jornadas en dos etapas: primero sin hipótesis de año y después con el año de una semana única detectada o seleccionada.
- Se recuperan fechas escritas sin año, por ejemplo `17-11` o `17/11`, únicamente cuando coinciden de manera inequívoca con una semana ya registrada. Encabezados como `BITÁCORA SEMANAL-12` también se aceptan.
- Se aíslan las líneas de horario de las descripciones de actividades para evitar que horas citadas en un relato sean interpretadas como entrada y salida.
- Al seleccionar manualmente una semana, se recuperan jornadas ocultas por fechas incompletas, conservando los cambios manuales realizados.
- Se comprueban los 20 ejemplos de transcripciones anonimizadas disponibles en los dos lotes del proyecto, además de pruebas específicas de selección y ambigüedades.
- Se documenta el alcance del OCR actual y los límites de la evaluación por transcripciones.


## 0.70.0 · Recuperación del lector externo · 2026-11-23

- Se corrige la reconstrucción de texto fragmentado de PDF.js: el fin de línea se aplica después del fragmento actual. Evita separar nombres, empresas y horarios entre renglones.
- Se detectaron fallas en PDF digitales que se aceptaban por cantidad de caracteres aunque faltaran jornadas u horarios. Ahora se solicita una lectura OCR adicional cuando están incompletos.
- Se combinan los datos recuperables del texto digital, OCR general y lectura espacial, por página, sin cruzar semanas de documentos distintos.
- Si falla el OCR adicional y existe texto digital, se conserva la lectura y aparece un aviso para confirmar horarios y fechas.
- La coincidencia de alumnos admite diferencias OCR pequeñas solo cuando existe una coincidencia única suficientemente separada de los otros nombres del padrón.
- Se corrige una pérdida de información: las horas confirmadas permanecen en los metadatos y respaldos, incluso si la semana no tiene todas las jornadas para construir estadísticas.
- La semana seleccionada completa únicamente fechas vacías de jornadas identificadas, sin inventar los días ausentes. Si las fechas del documento contradicen el periodo, se muestra un botón de ajuste explícito.
- Cambiar el estado manualmente a falta, inhábil o sin labores elimina los horarios antiguos para evitar que aparezcan horas en una jornada suspendida.
- Se mejora la selección por lote y se desplaza el lector al inicio al cambiar de documento.
- Pruebas nuevas para lectura incompleta, fusión por página, respaldo de horas, alumnos con OCR imperfecto, selección de semana y recuperación tras errores del motor.


## 0.69.0 · Semanas y estados automáticos · 2026-11-23

- Se asigna automáticamente la semana de Registro Dual a partir de las fechas del documento y el periodo martes-viernes. Si no hay fechas legibles, se admite un número de semana explícito únicamente cuando existe una coincidencia única. Si hay contradicciones, se solicita revisión.
- Se vuelve a comprobar la semana cuando se crea una nueva desde el lector, sin sobrescribir las selecciones manuales existentes.
- Se amplía la detección de «sin labores» y sus equivalentes: no se trabajó, no se laboró, no hubo actividades, sin actividades asignadas, labores suspendidas, cancelación y otras variantes de escritura con o sin acentos.
- Los estados de ausencia, día inhábil y sin labores se diferencian por las frases del documento; las suspensiones locales con horario pueden quedar para revisión.
- Una jornada sin labores no suma las horas que el OCR haya encontrado en la tabla.
- En computadora se usa `sileo.promise()` para presentar el estado de lectura, éxito y error. En dispositivos móviles se conserva el indicador de carga anterior.
- Se corrigen anchos excesivos, desbordamientos, paneles y campos cortados en pantallas pequeñas. Los botones se centran en el lector y el escáner, incluido «Terminar».
- El lector dispone del botón centrado «Terminar todo» para cerrar el lote; si existen documentos pendientes pide confirmación.
- Se agregan pruebas de semanas, equivalentes de estado, carga diferenciada por dispositivo y CSS responsivo.


## 0.68.0 · Rediseño del lector de bitácoras externas · 2026-11-23

- Nuevo estado de carga visible durante la lectura asincrónica de PDF, Word o fotografías: indicador animado, archivo actual y etapa del OCR. Se desactiva al concluir o fallar.
- Pantallas pequeñas: margen superior con respeto a la zona segura, encabezado accesible, formulario antes del original y revisión por jornadas plegables. Mejoras equivalentes de distribución y legibilidad en escritorio.
- El documento original se abre cuando se necesita; desaparecen instrucciones repetidas y textos accesorios.
- Detecta empresas e instituciones del documento y las compara contra las registradas, ignorando acentos y mayúsculas. Permite elegir una empresa del padrón o escribir otra.
- Amplía las variantes de fechas con guiones, puntos, barras y separadores especiales, en orden día-mes-año o año-mes-día.
- Admite horarios de 12 horas (7pm, 7:00PM, 7 p. m.) y 24 horas (07:00, 19:00, 23:00), conservando revisión para intervalos ambiguos.
- Mejora la identificación de faltas, suspensión de labores, días inhábiles y actividades realizadas cuando existe evidencia textual suficiente.
- Se elimina el campo «Área» de captura y del nuevo metadato de bitácoras externas, sin alterar registros anteriores.
- Se retiran los botones y controles de aprendizaje del usuario; el corpus de entrenamiento queda a cargo del mantenimiento del programa.
- Nuevas pruebas para carga asíncrona, reconocimiento de empresa, horas, fechas, estados y disposición móvil.


## 0.67.0 · OCR por coordenadas de columnas y jornadas · 2026-11-23

- Nuevo detector espacial de tablas impresas: localiza cinco bordes verticales, las cuatro jornadas y la inclinación ligera del papel.
- Se asignan palabras a cada celda utilizando cajas de OCR, en lugar de interpretar como una sola línea la transcripción de toda la página.
- Refuerzo selectivo de horarios y fechas: recorte y ampliación de la celda con reconocimiento restringido a números, separadores y AM/PM.
- Las lecturas admiten tanto relojes de 12 horas como de 24 horas; no se infieren meridianos no explícitos.
- Los PDF escaneados de varias páginas se dividen por página en el lector externo, para registrar por separado semanas diferentes.
- Se mantienen los datos y el flujo anterior si la tabla no tiene coordenadas suficientes o la nueva lectura no mejora los campos validados.
- Se agregan pruebas de geometría inclinada, cuatro jornadas, horas de 12/24 h, lectura por columna y múltiples páginas PDF.
- Referencia técnica y caso del PDF recibido: `docs/OCR_TABLAS_COORDENADAS.md`. El original privado no se sube al repositorio.


## 0.66.0 · Segundo lote fotográfico OCR · 2026-11-23

- Se analizaron diez fotografías reales nuevas (6 manuscritas y 4 impresas), elevando a veinte las referencias de los dos primeros lotes. Los originales permanecen fuera del repositorio.
- Se registró `src/data/ocr-training-lote02.json` con casos anonimizados y pruebas del formato observado, sin nombres ni firmas.
- Detección de `10-11`, `17°11°26` y fechas escritas con «del»; el año ausente solo se completa cuando hay una referencia única en el mismo documento.
- Lectura de varios horarios por día: calcula la suma cuando los intervalos son válidos y no se traslapan; conserva los tramos originales en el respaldo.
- Horarios con meridiano ambiguo (como `1:00-2:00` tras una jornada matutina) quedan pendientes de confirmación.
- Las leyendas «No se realizaron actividades» con horarios consignados requieren revisión; «Suspensión de labores» se reconoce como jornada sin labores.
- La interfaz muestra los tramos detectados y su necesidad de revisión en escritorio y móvil.
- Se amplían pruebas de extracción, fechas parciales, jornadas ambiguas y restauración JSON; documentación en `docs/ENTRENAMIENTO_OCR_LOTE02.md`.
- El lote mejora reglas y pruebas del OCR existente; no constituye entrenamiento de pesos de reconocimiento manuscrito (HTR).


## 0.65.0 · Entrenamiento OCR con lote fotográfico 01 · 2026-11-23

- Primera colección observacional de 10 fotografías reales de bitácoras externas, con 6 variantes de diseño y 2 documentos de escritura manuscrita; etiquetas y ejemplos anonimizados en `src/data/ocr-training-lote01.json`.
- Fechas: interpreta `10/11/26`, `17/noviembre/2026`, `01/septiembre/2026` y fechas completas con nombre del día, además de formatos anteriores.
- Horarios: interpreta `9a.m.-3p.m.`, `09:00-14:00`, `Entrada:9:00 am Salida:3:00 pm` y variantes con AM/PM; la salida ambigua `9:00-2:00` permanece sin calcular.
- Jornadas: reconoce «Se suspendieron labores» y «Se suspendieron las labores» como sin labores. Señala fechas que caen fuera de martes a viernes y evita incorporarlas a la jornada equivocada.
- OCR de fotografías: si la primera lectura no identifica suficientes jornadas, realiza una segunda pasada con mejora de contraste y utiliza la que detecta más datos estructurados.
- Se agrega una suite de regresión sobre los diez casos anonimizados y una guía de incorporación de lotes futuros.
- Las fotografías y firmas originales no se incorporan al repositorio público. La colección permite mejorar reglas y verificar regresiones; todavía no entrena un modelo HTR específico de manuscritos.


## 0.64.0 · Escáner adaptable y aprendizaje OCR · 2026-11-23

- Escáner Data Matrix: al encontrar un periodo sin semana registrada, solicita crearla con nombre y fecha límite opcional, y registra la entrega pendiente sin descartar la lectura.
- Alias persistentes por alumno: alta y modificación desde el padrón o la confirmación de lecturas ambiguas. Se requiere confirmación y se rechazan alias que identifiquen a otra persona.
- Normalización de mayúsculas y acentos en nombres y alias para Data Matrix y OCR.
- Bitácoras externas: creación guiada de semanas a partir de las fechas detectadas y confirmación de una lectura fotográfica, PDF o DOCX.
- Modo de aprendizaje independiente: acepta fotografías reales como ejemplos, sin crear ni modificar entregas.\n- Aprendizaje supervisado opcional: guarda hasta 100 ejemplos de campos OCR corregidos y asocia variantes de nombre al alumno y reutiliza correcciones únicas de empresa; se incluyen en el respaldo JSON. No se guarda la imagen original ni se reentrena el motor Tesseract.
- Integración en pantallas móviles y de escritorio; casos automatizados sobre alias, semanas, aprendizaje y restauración.


## 0.63.0 · Lector de bitácoras externas · 2026-11-20

- Lector OCR complementario de Registro Dual sin Data Matrix, accesible desde Escáner y Semana, en escritorio y dispositivos móviles.
- PDF, imágenes/fotografías y Word DOCX. Hasta doce documentos por lote; PDF de hasta 18 MB y 16 páginas, imagen/DOCX de hasta 12 MB.
- Texto directo de PDF y DOCX; OCR español-inglés para imágenes y PDF escaneados, cargado bajo demanda. La captura móvil puede usar la cámara trasera.
- Extracción de alumno, empresa, fechas, jornadas, horarios, horas, áreas y actividades; coincidencias conservadoras con el padrón y la semana, revisión/corrección de transcripción y datos antes de confirmar.
- Si faltan jornadas, se registra la entrega sin estadísticas y se conservan datos parciales; no se inventan horarios, fechas o actividades.
- Respaldo JSON con procedencia `externalReview`, método y campos confirmados; no incluye archivos originales. Consulta del detalle desde la entrega registrada y confirmación antes de reemplazar un registro existente.
- Lector Data Matrix y formatos S5/S6 conservados. Vista responsiva y controles táctiles para teléfono.
- Los manuscritos pueden pasar por OCR general, sin motor HTR especializado; se requiere revisión manual.
- Pruebas para extracción, PDF/DOCX, compatibilidad, persistencia, carga múltiple y experiencia móvil. Guía `docs/LECTOR_BITACORAS_EXTERNAS.md`.
- Publicación con las únicas tres excepciones históricas conocidas, comprobadas por número de tests y archivos de prueba.


## 0.62.2 · Eventos especiales con modalidad única · 2026-11-20

- Corrección de la prueba de regresión de Eventos especiales y endurecimiento de la puerta de publicación: se verifican tanto los archivos de pruebas fallidos como las pruebas individuales. Un error de carga o sintaxis en cualquier suite nueva bloquea el despliegue.

- Se retira el selector «Con labores / Sin labores» del formulario de Eventos especiales en Generador y Registro Dual.
- Las **nuevas** jornadas «Evento especial» usan internamente «Con labores», con los campos habituales de entrada, salida y área.
- El aviso y las validaciones dejan de solicitar una modalidad seleccionable.
- El PDF conserva únicamente la etiqueta **EVENTO**, sin fondo gris. Permanecen el catálogo por plantel, las fases, disciplinas, «Otros» y el campo de lugar o resultado obtenido.
- Los registros históricos S6 con modalidad «Sin labores» siguen siendo legibles. Ningún registro antiguo se reclasifica automáticamente.
- Se agregan pruebas de regresión sobre la selección simplificada y la compatibilidad histórica.
- Se mantiene el control de las tres fallas preexistentes verificadas: `app.test.jsx`, `pa-signatures.test.js` y `pdf.test.js`.


## 0.62.1 · Ajustes de eventos especiales · 2026-11-20

- Se simplifica la advertencia al elegir «Evento especial» y se precisa su aplicación a concursos, encuentros, olimpiadas y actividades académicas, culturales, cívicas, deportivas o de representación institucional. Se retira la frase final «El evento…».
- El selector muestra «Festival Académico de la DGETI», utilizando la abreviatura institucional.
- Se agrega a **todos** los eventos el campo opcional «Lugar o resultado obtenido», con placeholder de ejemplos (1.er lugar, finalista o participación). Si se captura, el Generador lo agrega al texto sugerido, conservando la posibilidad de editar la descripción y su impresión en el PDF.
- Registro Dual permite capturar el resultado, recuperarlo al editar y conservarlo en respaldos JSON. El texto libre no se incluye en Data Matrix S6; no cambia la compatibilidad de los códigos existentes.
- Pruebas adicionales del campo, aviso, evento del catálogo, formato S6 y recuperación de respaldo.
- La publicación mantiene una excepción limitada a las tres fallas históricas identificadas en `app.test.jsx`, `pa-signatures.test.js` y `pdf.test.js`; cualquier falla distinta bloquea el despliegue.


## 0.62.0 · Eventos especiales por plantel · 2026-11-20

- Publicación restringida a las tres fallas preexistentes identificadas en `app.test.jsx`, `pa-signatures.test.js` y `pdf.test.js`. La verificación automatizada comprueba exactamente los archivos y la cantidad de fallas; cualquier regresión nueva bloquea la publicación. Esta excepción no equivale a pruebas completas aprobadas.

- Nuevo estado «Evento especial» en escritorio y móvil, con selector de evento, fase, disciplina y modalidad con/sin labores del alumno; texto editable y «Otros».
- Catálogo independiente en `src/data/special-events.json`, con eventos compartidos, exclusivos por plantel y excepciones.
- El PDF muestra **EVENTO** sin gris, y horario/área solamente si el alumno realizó labores efectivas.
- Data Matrix `BD26|5`/`S6:` para semanas con evento; compatibilidad con `BD26|4`/`S5:` y respaldos previos.
- Captura manual de eventos, estadísticas separadas de faltas y guía de mantenimiento `docs/EVENTOS_ESPECIALES.md`.


## 0.61.1 · Selector de áreas intuitivo · 2026-11-06

- Publicación autorizada con 385 de 388 pruebas aprobadas; las tres fallas conocidas están limitadas a `app.test.jsx`, `pa-signatures.test.js` y `pdf.test.js`. El flujo de publicación verifica que no existan fallas adicionales y la excepción sólo aplica al commit de liberación.

- Se sustituye el autocompletado `datalist` por un selector nativo con flecha, opciones institucionales y «Otra área…» para escritura libre.
- La captura personalizada reemplaza al selector en la misma celda; se puede volver a abrir el menú sin añadir filas ni perder los datos escritos.
- «Aplicar esta área a toda la semana» pasa al desplegable; se confirma antes de sustituir áreas diferentes. En empresas sin catálogo, la acción compacta se llama «Semana».
- El campo mantiene dimensiones actuales y el PDF no cambia. Las áreas históricas y los instructores formadores permanecen independientes.


## 0.61.0 · Áreas por empresa · 2026-11-06

- Publicación autorizada con excepción temporal y restringida al commit de entrega, tras verificar 383 de 386 pruebas aprobadas; las tres fallas restantes corresponden a pruebas previamente conocidas de PDF, firmas y justificación. La excepción no se mantiene para futuros cambios.

- Catálogo de departamentos del COCYTIEG, incluido «Departamento de Archivo», totalmente independiente de los instructores formadores.
- Selector con sugerencias nativas en el campo «Área» y opción «Otra área…» para escribir libremente. Otras empresas siguen aceptando captura manual.
- Acción discreta «4 días» para copiar el área de una jornada a las otras jornadas con labores, con confirmación si hay valores diferentes.
- Preferencia de área separada por empresa y perfil, con migración de los valores anteriores, sin modificar el texto de las bitácoras históricas.
- Dimensiones de campos, cuadrícula, tarjetas, hoja PDF, firmas y respaldos sin cambios.


## 0.60.17 · Ampliación moderada de escritura · 2026-11-06

- **Publicación con excepción de CI:** a petición del responsable se permite desplegar esta entrega pese a tres pruebas automatizadas pendientes (PDF, firmas y selección de justificante). Las pruebas se ejecutan y su resultado se advierte en Actions. Esta excepción solo aplica al commit de liberación; las siguientes publicaciones conservan su bloqueo por pruebas fallidas. No se declara validación completa.

- Se añaden 5 mm de altura útil para actividades, compartidos entre las cuatro jornadas, sin cambiar fuente, columnas ni el formato de una hoja.
- El límite de la tabla se actualiza en el editor interactivo y el motor PDF, dejando la misma separación de 5 mm antes de la sección de firmas; la línea de firma no se desplaza.
- No se modifican el cálculo de interlineado, los contadores existentes, los estados de jornada, los respaldos, la impresión carta ni Registro Dual.
- Se verifica el nuevo límite inferior de la tabla mediante prueba automatizada.


## 0.60.16 · Aislamiento de pruebas en CI · 2026-11-04

- La suite Vitest utiliza un proceso de pruebas a la vez, con archivos aislados, para reducir interferencias al inicializar Canvas, fuentes globales y la interfaz heredada.
- No cambia el renderizador PDF, el formato de bitácora ni las reglas de graduación de la versión 0.60.15.
- Se documenta la configuración de ejecución de las pruebas para reproducir GitHub Actions localmente.

## 0.60.15 · Depuración de eventos especiales · 2026-11-04

- Un evento con datos inválidos ya no deshabilita las graduaciones y los avisos válidos: se descarta individualmente la entrada incorrecta, manteniendo la validación estricta en el editor antes de publicar el JSON.
- El diagnóstico reutiliza las reglas reales de coincidencia de plantel y especialidad; las simulaciones detectan conflictos por identificador.
- El calendario permite seleccionar días de video que cruzan de mes y renueva su vista al cambiar de evento sin alterar las fechas de graduación existentes.
- El editor de mensajes y las efemérides de Debug comparten temporalmente los cambios de graduación para previsualizarlos antes de exportar. Las pruebas no modifican el perfil ni los datos del alumno.
- El flujo móvil de despedida incorpora una recuperación defensiva ante un anfitrión que deja de responder; conserva la reproducción previa al PDF y el flujo de descarga en escritorio.
- Se consolidan reglas visuales repetidas del tema de graduación, manteniendo su apariencia. Se incluyen pruebas de aislamiento de fallos, calendario, edición y recuperación del PDF.
- La despedida sigue activándose **por fecha institucional, plantel y especialidad**, sin comprobar si el alumno genera realmente su última bitácora. Se mantienen el evento de la cuarta generación, sus fechas, video, textos y frecuencias.

## 0.60.13 · Avisos emergentes y despedidas estables · 2026-11-02

- La despedida de última bitácora tiene prioridad sobre anuncios ordinarios, incluso si uno ya estaba abierto. Los mensajes desplazados se conservan pendientes y no se marcan vistos hasta cerrarse.
- Se unifican las continuaciones de solicitudes finales simultáneas para evitar dos despedidas o PDFs bloqueados por callbacks perdidos.
- Los diálogos emergentes y el historial se pueden cerrar con Escape; mantienen el foco dentro de la ventana, restauran el foco previo y bloquean el desplazamiento del fondo.
- El cierre de la despedida móvil se identifica con «Continuar al PDF»; el generador sólo construye el PDF después de que el alumno cierre la felicitación.
- Ajustes responsivos para tableros, ventanas medianas y pantalla completa en móviles, considerando las zonas seguras y la configuración de movimiento reducido.
- El editor de Debug ahora muestra el orden de mensajes y sus prioridades conforme a las reglas reales de destinatarios, fecha, lectura y disparador.
- Se mantienen los avisos PNG, videos, efemérides, easter eggs, registros y bitácoras existentes. Las pruebas reales en iPhone/Android siguen siendo externas al CI.


## 0.60.12 · Avisos PNG y Debug · 2026-11-02

- Los avisos guardados pueden seleccionarse y exportarse en ZIP de hasta 25 PNG por lote. El ZIP respeta el formato y estilo original de cada diseño; los avisos automáticos pueden seguir exportándose en el formato elegido.
- Los botones PNG de los diseños guardados mantienen el estilo y formato que tenía cada aviso al guardarlo; el botón de vista previa permite ensayar otras variantes.
- Debug incorpora un laboratorio aislado de avisos PNG con vista previa real, tres formatos y paletas, fechas y un escenario deliberadamente demasiado largo para verificar errores de espacio.
- El editor de mensajes especiales explica los motivos por los que un evento no aparecería en una simulación, respetando las reglas de fecha, audiencia, activación y repetición.
- Se conservan anuncios automáticos, firmas voluntarias, logos, texto limpio y compatibilidad móvil/escritorio. El motor PDF y Registro Dual no se modifican.


## 0.60.11.1 · Corrección: generación asignada por plantel · 2026-11-02

- Se retira el campo «Generación Dual» de los perfiles de alumno, incluidos formulario y presentación.
- La escuela determina el nombre de generación en el evento institucional de graduación, no en los datos del estudiante. La visualización depende del plantel, especialidad y fechas del evento.
- El CBTis 134 mantiene el mensaje de su cuarta generación para julio de 2027, sin requerir que los alumnos seleccionen una generación.
- Se eliminan la selección de generaciones en Debug, las claves por alumno y el catálogo auxiliar de generaciones; Debug conserva simulaciones de fechas, planteles y especialidades.
- Compatibilidad: no se modifican bitácoras ni registros y un perfil antiguo puede leerse aunque todavía contenga un campo heredado, que deja de utilizarse.
- Se actualizan las pruebas y documentación de la versión anterior.


## 0.60.11 · Graduación dirigida por generación (sustituida por 0.60.11.1) · 2026-11-02

- Se incorpora una generación Dual opcional a cada perfil, conservada en el almacenamiento existente sin migraciones destructivas.
- Las felicitaciones pueden filtrarse por plantel, especialidad y generación. La cuarta generación del CBTis 134 de 2027 sólo se dirige a `cbtis134-dual-4-2027`.
- Un perfil sin generación asignada recibe la despedida general, no una graduación exclusiva de otra cohorte.
- El perfil permite seleccionar una generación publicada; el editor de Debug permite cambiar su clave de destinatarios y simular perfiles, fechas y generaciones distintas.
- Los eventos históricos sin `audience.generations` continúan con su comportamiento anterior.
- Se agregan pruebas de compatibilidad, perfiles, coincidencias y simulación. No cambian los formatos PDF, el registro de entregas ni los hitos de horas.


## 0.60.10 · Despedida y descarga inteligente · 2026-11-02

- En celulares, la última bitácora muestra primero la felicitación disponible; el PDF sólo se genera cuando se cierra ese mensaje. Si el video no carga, el alumno puede cerrar la ventana y continuar sin perder el archivo.
- En computadora la descarga sigue inmediatamente después de validar y generar el PDF; la despedida se abre después, sin competir con el diálogo de recomendaciones.
- El PDF final móvil intenta descargarse automáticamente y conserva una ventana con enlace directo de «Guardar o abrir PDF» y «Compartir PDF» cuando lo permita el navegador.
- Si la felicitación ya fue vista o no está habilitada, se genera el archivo sin imponer esperas.
- Se previenen dobles pulsaciones y se mantiene intacto el formato, historial, Data Matrix, firmas y Registro Dual.
- Se incluyen pruebas para el protocolo de cierre, la selección de dispositivos y la no duplicación de felicitaciones.


## 0.60.9 · Depuración del sistema de eventos · 2026-11-02

- La cola de mensajes ahora guarda el perfil y fecha originales para registrar la lectura correctamente aunque lleguen otros eventos.
- Los avisos pendientes del perfil o día anterior se descartan sin perder un cierre final confirmado.
- Se evita mostrar simultáneamente mensajes de contenido idéntico y se mantiene una sola despedida al generar la última bitácora.
- El historial no permite abrir por primera vez las despedidas de graduación o última bitácora.
- El editor advierte coincidencias entre mensajes activos y se refuerza la validación de prioridades, estado y fechas.
- Se agregan pruebas para duplicados, graduación, historial y cambios de perfil.
- No se modifican bitácoras, datos escolares, generación de PDF ni entregas.


## 0.60.8 · Control de concurrencia en GitHub Pages · 2026-10-31

- Las ejecuciones de publicación de `main` comparten un grupo de concurrencia; no se cancelan publicaciones activas y se evita ejecutar varios despliegues simultáneos por diferencias de SHA.
- Después de `npm test` y `npm run build`, se vuelve a verificar que el commit siga siendo el vigente en `main`. Sólo entonces se sube el artefacto y se habilita el trabajo de despliegue.
- Las verificaciones para pull requests siguen aisladas, sin desplegar el sitio; `workflow_dispatch` conserva la posibilidad de ejecutar el despliegue desde GitHub Actions.
- No cambian las funciones de la versión 0.60.7 ni sus datos; se agrega una prueba estática para evitar regresiones del workflow.
- La corrección mitiga conflictos de publicación, pero no atribuye sin evidencia el fallo anterior a una causa específica.

## 0.60.7 · Despedida de graduación después del PDF final · 2026-10-31

- Se actualiza el mensaje de la cuarta generación en `generator-messages.json` con despedida en primera persona: «Gracias por todo. Un año después, estamos aquí…». La revisión aumenta para reconocer el texto nuevo.
- La graduación conserva su rango de diseño (19–23 de julio de 2027) y sus fechas de video (22–23). La ventana con video ya no se abre al entrar al generador: aparece después de generar exitosamente el PDF de la **última bitácora** y confirmar dicha condición.
- Se agrega `trigger.showOn: "final-bitacora"` como activación reusable para futuras graduaciones. Los eventos históricos sin ese atributo conservan el comportamiento anterior, evitando romper JSON existentes.
- Al generar el PDF final, una graduación que coincide con la fecha, el plantel y la especialidad tiene prioridad sobre la despedida general. No se presentan ambas ni reaparece la genérica si el mensaje de graduación ya fue visto.
- En Debug, seleccionar una fecha activa sólo el tema; se añade «Simular entrega de última bitácora» para abrir la despedida cuando corresponda. El editor de eventos muestra y exporta esta opción para nuevas generaciones.
- Pruebas y documentación sincronizadas; la captura, el PDF y los datos escolares no cambian.

## 0.60.6 · Graduación integrada a Efemérides · 2026-10-31

- La simulación de graduación ahora cambia los colores y superficies de **toda la página de Debug** como los otros efectos por fecha; no utiliza una maqueta del generador ni un panel de graduación.
- Debug usa el motor de graduación actual y fechas recuperadas automáticamente del JSON publicado, incluidas futuras generaciones, otros planteles y eventos de prueba desactivados. Con varios eventos permite seleccionar el que se quiere comprobar.
- El botón existente «Mostrar» y los accesos pequeños de las fechas permiten activar el tema; los días de video abren la felicitación correspondiente. «Limpiar visual» detiene los efectos y restaura la página.
- Se retiran el panel de graduación, la pestaña específica y el botón «Probar graduación» de Vista adaptable. Las pruebas quedan agrupadas en **Efemérides** dentro de Debug completo.
- La simulación no altera los perfiles de alumnos, la fecha real, la memoria de mensajes ni los registros; el funcionamiento de graduación y videos en el generador permanece igual.
- Versión, documentación, FAQ y pruebas actualizados.

## 0.60.5 · Felicitaciones compartidas, bucle y pruebas de graduación · 2026-10-31

- La despedida por última bitácora y la felicitación de cuarta generación usan atributos comunes de celebración: presentación completa, mismo video de YouTube, estilo, bucle y solicitud de audio automático.
- El mensaje de última bitácora señala expresamente su conclusión; el mensaje de cuarta generación menciona ese cierre condicionalmente para no atribuirlo a todos los alumnos.
- El video `YUC4FH3tSOk` usa `loop=1` y `playlist=YUC4FH3tSOk` para reproducirse en bucle hasta cerrar la ventana; el iframe deja de existir al cerrar el aviso.
- Al cargar, el sistema solicita automáticamente `setVolume(90)` y `unMute` mediante la API de YouTube. Si el navegador bloquea el sonido, la reproducción puede mantenerse silenciada; el botón **Activar audio** sigue disponible. Se retira la leyenda explicativa de audio.
- Se evita presentar simultáneamente la felicitación general de última bitácora y el evento de graduación cuando coincide con un día de video.
- Debug incorpora el tema y video de graduación directamente en **Efemérides**, con pruebas de inicio de periodo, jueves y viernes de felicitación, y acciones para repetir o cerrar la simulación.
- Versión, documentación y pruebas de la nueva experiencia actualizadas.

## 0.60.4 · Reproductor, graduación y Vista adaptable · 2026-10-31

- Se evita el desplazamiento horizontal en el diálogo de felicitación mediante límites de anchura, `box-sizing`, dimensionado seguro del reproductor y recorte horizontal del contenedor.
- YouTube continúa intentando reproducirse al abrir la felicitación con `autoplay=1&mute=1`. El control **Activar audio** establece el volumen al 90% únicamente al pulsarlo. Se mantiene la opción de cierre y los controles nativos del video; la reproducción automática puede estar limitada por el navegador.
- El tema de graduación ajusta colores, bordes y superficies del generador existente, sin reemplazar la estructura ni alterar PDF, captura, botones o navegación móvil.
- **Vista adaptable** de Debug añade la página de depuración completa y escenarios específicos: graduación y video, mensajes, editor, efemérides, notificaciones, centro de avisos, campana, PDF y cámara. Los marcos cuentan con anchos de 320, 390, 430, 768, 1024 y 1280 px.
- El escenario de graduación permite abrir repetidamente el mensaje del JSON publicado y comprobar el tema visual sin cambiar la fecha ni información escolar.
- Documentación y pruebas automatizadas de interfaz ampliadas.

## 0.60.3 · Estudio visual de eventos y FAQ actualizado · 2026-10-31

- El Editor de eventos de Debug se divide en siete pasos: eventos, destinatarios, activación, calendario, mensaje, pruebas y publicación. Muestra únicamente los controles relevantes en cada pantalla, con estilo propio del sistema, sin selectores ni calendarios nativos.
- La configuración inicial se toma **automáticamente** de `src/data/generator-messages.json` incluido en la versión; muestra los eventos ya cargados, con sus valores, ID, fecha, planteles, videos y estados de activación. Se evita exigir que el administrador importe nuevamente los datos publicados.
- Se pueden crear, duplicar, modificar, desactivar y eliminar eventos en una **copia de trabajo**, con opción para restaurar el JSON original. Las operaciones no escriben en el servidor.
- Debug permite probar **todos los eventos ya existentes**, incluso borradores desactivados, forzando la vista previa real. El simulador considera fecha, escuela, especialidad, frecuencia y memoria de lectura; permite ensayar el diseño de graduación sin modificar el calendario real ni la información del alumno.
- La publicación sigue siendo manual: descargar o copiar el JSON completo, reemplazar `src/data/generator-messages.json` y hacer commit en GitHub. El editor no tiene permisos de escritura ni publica contenido.
- El FAQ incorpora las notas faltantes de las versiones posteriores a 0.50.0-beta.45, mantiene el historial anterior y presenta la 0.60.3 como versión actual.
- Se amplían las pruebas para verificar la conservación de eventos, la navegación del asistente y la simulación sin efectos secundarios sobre el almacenamiento real.

## 0.60.2 · Graduación, hitos y avisos omitibles · 2026-10-31

- Nuevo activador `graduation`: periodo de inicio a fin para cambiar visualmente el generador y lista de días exactos para mostrar el mensaje de felicitación con video de YouTube. Recuerdo local por día (`once-per-day`); el video se carga silenciado para favorecer la reproducción automática.
- Ejemplo activo dirigido al CBTis No. 134: cuarta generación Dual, del 19 al 23 de julio de 2027, con video `YUC4FH3tSOk` únicamente el jueves 22 y el viernes 23. No se atribuye pertenencia individual a la generación; el filtro verificable es el plantel seleccionado.
- Tema temporal de celebración en escritorio y móvil, con detalles visuales y banner no intrusivo; la vista previa de Debug permite comprobar las fechas y el diseño. La despedida genérica no se duplica cuando aparece el video de graduación.
- Hitos de referencia para 1,000 horas y límite teórico de 1,504, junto a 480/840, en cálculos, estadísticas, vista por alumno, PDF y centro de avisos. No se recortan ni bloquean las horas capturadas.
- Registro Dual permite omitir advertencias. Los avisos urgentes y de seguimiento reaparecen si cambia la semana o la información registrada; los informativos permanecen ocultos hasta cambiar su identificador. No se modifican las entregas.
- Debug amplía el editor guiado con modo graduación, rango y selección múltiple de días para video, visualización del tema; laboratorio de advertencias con omisión, semana siguiente y nueva captura.
- Documentación, versión y pruebas sincronizadas.

## 0.60.1 · Ajustes visuales y editor guiado · 2026-10-31

- Efecto Liquid Glass refinado en navegación superior de Registro Dual y barra inferior de la presentación móvil: desenfoque, refracción suave, botón activo, transiciones y accesibilidad.
- Generador móvil inicia en la pestaña **Inicio** y detecta automáticamente el dispositivo; se eliminan el botón «Vista móvil» y el selector manual de presentaciones para mantener una interfaz coherente.
- El modal con video de YouTube inserta directamente el reproductor con `autoplay=1`, `mute=1` y `playsinline=1`; el navegador puede restringir la reproducción automática, y el sonido puede habilitarse desde los controles.
- Nuevas transiciones sutiles en avisos, con respeto a `prefers-reduced-motion`.
- Debug integra un editor de eventos en cinco pasos con tarjetas de alcance para todos los alumnos Dual, especialidades de todos los planteles, planteles concretos, combinación o selección múltiple; conserva importación, simulación, vista previa, validación y exportación.
- Debug permite escuchar campanadas normal, suave y doble, con indicación de bloqueo de reproducción por el navegador.
- Se mantienen los esquemas JSON, registros escolares, compatibilidad Data Matrix y generación PDF anteriores.

## 0.60.0 · Mensajes, eventos y centro de avisos · 2026-10-31

- Nuevo motor de mensajes configurado en `src/data/generator-messages.json`: presentaciones pestaña, mediana y completa, fechas exactas/anuales o periodos, destinatarios por plantel/especialidad, video YouTube opcional y enlaces HTTPS.
- Memoria de anuncios por identificador, revisión, perfil y frecuencia; los mensajes no se repiten después de vistos conforme a su configuración. Su estado es local y no se envía a un servidor.
- Confirmación opcional de última bitácora en el paso final: después de descargar correctamente el PDF muestra la felicitación de conclusión sin alterar la bitácora.
- El centro de avisos de Registro Dual amplía la campanita a entregas próximas/vencidas, revisiones pendientes, faltas recurrentes, hitos de 480/840 horas, estadísticas incompletas y respaldo local, con filtros, lectura persistente y navegación.
- Campanada local sintetizada, ajustable y sujeta a restricciones de reproducción automática del navegador. No se reproduce un audio externo.
- Catálogo de «Sin labores» ampliado con códigos 25–27 para fumigación, ausencia de responsable y falta de actividades programadas, además de nuevas expresiones para eventos, suspensiones y mantenimiento. Sin cambios al protocolo Data Matrix.
- Debug añade editor visual de configuración, importación de archivo/texto, exportación de JSON, validación, vista previa y simulaciones de condiciones y memoria; laboratorio de alertas con datos ficticios.
- Documentación y pruebas ampliadas. Se conserva el editor original de escritorio y la presentación móvil actual.

## 0.59.1 · Documentación y trazabilidad de la clasificación · 2026-10-31

- Se amplía la guía de clasificación de motivos con catálogo de archivos, propiedades JSON, resolución de coincidencias, prioridad de motivos manuales, código 63 y limitaciones del reconocimiento.
- Se documenta la revisión de casos «Otro motivo» desde la campanita: identificación por alumno/semana/jornada, reclasificación o conservación, y necesidad de verificar la bitácora original.
- Se actualizan las guías vivas de arquitectura, almacenamiento y pruebas para incluir flujo del generador, Data Matrix BD26|4-S5, persistencia de revisiones y matriz de regresiones.
- Se armoniza la documentación de versionado con la secuencia 0.59.x y se sincroniza la versión pública en código, dependencias, README y prueba del generador de avisos.
- Actualización documental: **sin cambio en reglas de clasificación ni en el formato o datos existentes**.

## 0.59.0 · Clasificación de motivos y avisos internos · 2026-10-31

- El editor del alumno reconoce motivos de **Falta** y **Sin labores** por frases configurables en los dos JSON existentes, sin enviar justificaciones a servidores.
- Catálogos ampliados con expresiones para consultas médicas, exámenes, concursos, emergencias, huracanes, fenómenos naturales, cierres de empresas, festividades y días de conmemoración.
- Cuando un texto no tiene coincidencia confiable se registra con el código 63 (**Otro motivo**), sin inventar clasificaciones. El alumno puede seleccionar manualmente otro motivo y mantener su redacción.
- La campanita de **Avisos internos** de Registro Dual muestra los motivos 63 pendientes de cada alumno, semana y jornada. Permite reclasificar según el catálogo correspondiente o marcar **Revisado: conservar Otro motivo**.
- Las revisiones se almacenan en el registro local y sus respaldos JSON, y se reflejan en las estadísticas sin cambiar horas ni estados de entrega.
- Se conserva el Data Matrix BD26|4 / S5 y sus códigos actuales. El Data Matrix no contiene la redacción; la revisión administrativa requiere consultar la bitácora física o PDF.
- Día de Muertos y otras festividades no se convierten automáticamente en día inhábil escolar: el estado de la jornada sigue eligiéndolo el alumno.
- Pruebas del reconocedor, de la persistencia de la revisión y de la compatibilidad estadística.


## 0.58.2-beta.1 · Hitos de 480 y 840 horas de Educación Dual · 2026-10-29

- Se incorpora la pestaña **Datos → Hitos** a la navegación móvil y de escritorio, con accesos desde el Resumen.
- **Primer hito:** 480 horas acumuladas, referencia de servicio social. **Segundo hito:** 840 horas acumuladas, equivalente a 480 horas iniciales más otras 360 como referencia de prácticas profesionales.
- Se calcula la suma histórica individual de jornadas capturadas en todas las semanas, sin usar promedios de empresas ni atribuir horas a semanas sin estadísticas. Un alumno desistido conserva su histórico ya registrado.
- La pantalla presenta contadores de alumnos que alcanzaron cada hito, progreso individual, horas restantes, semanas con datos y acceso al expediente personal. Se distinguen los casos sin jornadas registradas.
- Los filtros de especialidad y empresa se aplican a la lista; el resultado de hitos es histórico y permanece estable al seleccionar una semana o mes en el resto de Estadísticas.
- Se incorpora un **anexo paginado en el PDF estadístico**, con 480/840 h por alumno, totales acumulados y distancia al próximo hito, sin omitir alumnos por tener cero horas.
- Los hitos son indicadores de seguimiento; el reconocimiento y acreditación efectivos dependen de la validación institucional. No se cambia el esquema de datos ni se emite acreditación automática.
- Nueva batería de pruebas de umbrales, filtros, periodos, desistidos y paginación PDF.


## 0.58.1-beta.1 · Refinamiento de Generador Mobile · 2026-10-29

- Barra inferior de cinco pestañas rediseñada como **cápsula flotante Apple Glass**, con contorno redondeado, sombra, fondo translúcido, selección visible y respeto de la zona segura de iOS/Android.
- El ícono genérico de usuario en la cabecera móvil se sustituye por el **Blobatar del perfil activo**, utilizando el mismo componente y nombre que el menú de perfil original. Se sincroniza al cambiar o guardar perfiles sin modificar datos.
- Saludo local según el reloj del dispositivo: **Buenos días** (05:00–11:59), **Buenas tardes** (12:00–18:59), **Buenas noches** (19:00–00:59) y **¿Qué haces aquí? ¡Duérmete!** (01:00–04:59). Se actualiza al regresar a la aplicación y mientras permanezca abierta.
- Restaurados en la sección móvil Más los enlaces a **Aviso de privacidad, Cookies, Condiciones de uso, Accesibilidad y Agradecimientos**. El pie original de escritorio se conserva.
- El formulario, el generador PDF, el almacenamiento, los eventos especiales y Registro Dual no cambian. Incluye pruebas para franjas horarias, avatar, enlaces y compatibilidad.


## 0.58.0-beta.1 · Generador Mobile — Adaptive Glass · 2026-10-29

- Nuevo modo móvil con **Inicio, Capturar, Historial, Perfil y Más**; logotipo oficial, navegación inferior y presentación Apple Glass.
- Modo Automático (760 px), Móvil o Escritorio, con preferencia propia; escritorio y Registro Dual no reciben un rediseño global.
- El mismo formulario y sus validaciones sirven en ambas vistas. Pestañas táctiles para cada jornada, reutilización de historial y raíz React de perfiles, y sin cambios en los esquemas de datos ni en PDF carta y Data Matrix.
- Conservados `Virtual Insanity`, easter eggs de nombres, eventos de calendario, decoraciones, créditos, tutorial, ortografía y avisos originales. Sileo se ubica encima de la pantalla móvil.
- PWA independiente del generador con manifiesto y tamaños de ícono generados desde `Asset_logo.png`; cacheo de recursos propios del generador, conservando Registro Dual.
- Pruebas de compatibilidad de ambos modos y manifiestos. Disponible primero mediante rama y PR, no publicado en `main`.


### Ajuste de Empresas · dos indicadores de horas (0.57.3-beta.1)

- **Nuevo:** «Promedio semanal acumulado por alumno»: para cada empresa se divide el total de horas de cada semana entre sus alumnos con estadísticas registradas esa semana, y **se suman esos promedios semanales**. No se promedia el total histórico entre el número de alumnos ni se cuentan como cero semanas sin datos.
- **Se conserva intacto** «Horas totales por empresa», suma de todas las jornadas de los alumnos, y también el anterior promedio histórico por alumno. Los filtros por semana, mes, empresa y especialidad se aplican por igual.
- En **Datos → Empresas**, la nueva gráfica aparece primero, después la gráfica histórica de horas totales y la de faltas. La tabla comparativa contiene ambos indicadores sin ocultar empresas sin capturas.
- En el **PDF estadístico**, se añade una página de comparación con ambas gráficas; el anexo completo de empresas muestra columnas diferenciadas «TOTAL h» y «PROM. SEM. h», con «Sin datos» cuando no hay semanas evaluables.
- Nuevas pruebas verifican la fórmula con distintas cantidades de alumnos por semana, los filtros y la conservación del acumulado original. Los datos guardados no cambian.


## 0.57.3-beta.1 · Impresión carta, PDF por archivo y empresas completas · 2026-10-26

- **Bitácora lista para imprimir:** los PDF semanales del generador se emiten ahora en **carta horizontal (11 × 8.5 pulgadas, 792 × 612 pt)** con margen físico de seguridad de **8 mm**. La plantilla se escala proporcionalmente y se centra sin cortar el Data Matrix, las firmas ni las tablas. La vista previa adopta la relación de aspecto carta.
- **Registro por foto o PDF:** las dos entradas de archivo del escáner aceptan imágenes y `.pdf`. El PDF se rasteriza solo cuando se selecciona el archivo, se buscan Data Matrix en hasta 16 páginas, se evitan códigos duplicados y se reutiliza la sesión de registro existente. Límite: 18 MB. PDF.js se carga bajo demanda desde proveedores alternativos; la primera lectura de PDF necesita conexión.
- **Empresas sin exclusiones:** estadísticas web y móviles muestran todas las empresas del padrón, incluso si no hay capturas o tienen cero faltas. Una tasa de 0 % solo se muestra cuando hay jornadas computables; sin jornadas se señala falta de datos.
- **Reporte estadístico completo:** la página de gráficos mantiene el resumen visual y se añaden **anexos paginados** (23 empresas por página) con todas las empresas, incluidos valores bajos, ceros y sin capturas. Se ajusta el número real de páginas del PDF.
- **Sin pérdida de datos:** no se modifican esquemas ni respaldos; las lecturas continúan sujetas a la confirmación y validaciones originales.


## Arranque móvil Liquid Glass y caché de inicio · v0.57.2-beta.1

- Registro Dual presenta una pantalla de carga desde el HTML, **antes de React** y sin esperar bibliotecas externas: icono oficial, fondo blanco azulado, reflejo discreto y animación indeterminada sin porcentajes inventados.
- Se desvanece inmediatamente después de montar la aplicación. Si la inicialización tarda 14 segundos, aparece un estado de recuperación con botón «Reintentar»; también se retira si React muestra su pantalla de error.
- Eliminadas las etiquetas de SDK externos que bloqueaban el arranque de Registro Dual. ZXing se descarga solo al usar el escáner y Excel se carga solo al importar listas; la app y el generador web original mantienen sus otras funciones.
- El Service Worker guarda HTML, iconos, manifiesto y archivos JS/CSS del mismo build; conserva la versión activa y una anterior, borrando cachés antiguas tras instalar correctamente la nueva. No se borra LocalStorage ni ningún registro de alumnos.
- Coinciden los colores del lanzamiento de la PWA y del splash. Soporta «reducir movimiento» y «reducir transparencia». El primer uso con internet permite preparar el uso posterior sin conexión; las bibliotecas externas opcionales pueden requerir red.
- Se añaden pruebas del splash estático, transición, error recuperable y recursos precargados. Sin cambios en la versión ni los datos guardados.


## Depuración de textos del Índice Dual · v0.57.2-beta.1

- Retiradas del PDF individual las frases repetitivas de carácter aclaratorio, el pie «USO ESCOLAR INTERNO» y la explicación sobre entrega tardía y «No aplica». El pie identifica ahora únicamente al Registro Dual y su versión.
- Eliminadas esas mismas leyendas de las interpretaciones automáticas, la pantalla de seguimiento nominal y el PDF estadístico.
- Se conserva la **gráfica horizontal 0–100** y sus ponderaciones (cumplimiento 50 %, puntualidad 30 %, regularidad 20 %), así como «Sin evaluación» cuando no hay plazos.
- Sin cambios a los cálculos, los datos, el formato de los registros o la versión.


## Corrección de navegación de Datos · v0.57.2-beta.1

- Sustituida la subbarra móvil de Estadísticas que utilizaba un menú flotante y podía quedar recortada al navegar con animaciones.
- Datos ahora muestra seis pestañas horizontales accesibles: Resumen, Asistencia, Empresas, Grupos, Alumnos e Histórico. Se desplazan lateralmente sin tapar gráficos, sin un segundo modal y con sección activa resaltada.
- Al cambiar de sección, la pestaña seleccionada permanece visible y los filtros aplicados se conservan. El panel de filtros se cierra para ahorrar espacio.
- En escritorio continúa la subnavegación horizontal existente; corregida la herencia de reglas móviles que podía ocultarla con la ventana estrecha.
- Pruebas de navegación, filtros, modo escritorio y estilos móviles. **No hay cambios en los cálculos, respaldos, PDF ni versión.**


## Corrección visual móvil · v0.57.2-beta.1

- Barra superior móvil simplificada: símbolo y nombre Dual, Menú y Guardar, con tamaños táctiles estables. Ayuda e importar JSON siguen disponibles en Herramientas / Accesos rápidos.
- Inicio corregido: etiquetas breves, sin subtítulos de relleno ni solapamiento entre cifra y botones. Título «Inicio»; los datos de alumnos, semanas y última semana quedan separados visualmente.
- En Semanas, los contadores de entregas tienen una columna reservada y no invaden las fechas ni salen de las tarjetas; se retiró texto introductorio innecesario.
- Datos funciona como una pestaña nativa: un solo encabezado, sin segundo logotipo, sin navegación «Volver» repetida ni lemas decorativos; acceso a PDF al pie del resumen.
- Al cambiar de pantalla móvil se restablece la posición de desplazamiento para que los títulos no queden ocultos bajo la cabecera.
- Corrección CSS **solo para `.delivery-layout-mobile`** en `src/delivery-mobile-polish.css`. El diseño clásico de escritorio se mantiene sin cambios.

## Corrección de compatibilidad escritorio · v0.57.2-beta.1

- Recuperado el **diseño web anterior** de Registro de Bitácoras: logotipo horizontal, área principal centrada de hasta 1180 px y cinco tarjetas de Inicio con su historial completo. El diseño móvil A+E conserva sus propias tres tarjetas y tres semanas recientes.
- Eliminada la regla que desplazaba el contenido del escritorio a la derecha para alojar el menú rápido. Ahora el menú es **desplegable bajo demanda** en todos los tamaños y nunca roba ancho al contenido principal.
- Las reglas globales «Apple Glass» quedan restringidas a `.delivery-layout-mobile`, por lo que en escritorio vuelven los colores, densidades y superficies previos.
- Estadísticas distingue las dos presentaciones: escritorio con encabezado clásico, filtros y seis indicadores; teléfono con hero adaptado y navegación tipo app. Las secciones siguen disponibles en ambos.
- Las reglas táctiles ya no fuerzan formatos móviles en computadoras con pantallas táctiles y ventanas amplias.
- Añadidas pruebas de restauración y documentación [`docs/V0572_ESCRITORIO.md`](docs/V0572_ESCRITORIO.md). Sin cambio de esquema, cálculos, exportaciones ni número de versión.


## 0.57.2-beta.1 · Inicio, accesos rápidos y respaldos preventivos · 2026-10-24

- Corrección visual de Inicio: reemplaza tarjetas desiguales y la acción de escaneo duplicada por **tres indicadores proporcionados** (alumnos, semanas, última semana); la última semana usa siempre el periodo más reciente, no la selección previa.
- Inicio muestra únicamente las **tres semanas recientes** y un acceso a «Ver todas». La pantalla Semanas conserva todo el historial.
- Nueva barra lateral **Accesos rápidos**: anclada en escritorio ancho, desplegable con botón «Menú» en móvil y ventanas más estrechas. Incluye navegación a Inicio, Semanas, Datos y Avisos, acceso a escaneo, creación de semana, alumnos, reportes, ayuda y guardado de respaldo.
- Recordatorio **no intrusivo** de copia JSON: después de 24 horas de uso con registros, solo si han pasado al menos 30 minutos desde el último cambio. Tras un respaldo, requiere cambios nuevos y al menos 72 horas; entre avisos transcurren 72 horas. «Recordar después» aplaza 48 horas. Solo aparece en Inicio, Semanas y Herramientas; nunca interrumpe escaneos o formularios.
- Las descargas de respaldo desde la cabecera, la barra lateral, Herramientas y los flujos automáticos emplean la misma señal de respaldo; no se declara que el archivo se haya guardado fuera del navegador, sino que la **descarga se inició**.
- Metadatos de recordatorios almacenados localmente, independientes de los datos académicos y de los respaldos exportados. Sin avisos push, sin telemetría ni cambios al esquema de registros.
- Revisión de responsive, navegación con teclado y documentación en [`docs/V0572_INICIO_Y_RESPALDOS.md`](docs/V0572_INICIO_Y_RESPALDOS.md).


## Corrección de coherencia visual · v0.57.1-beta.1

- El primer hero Editorial Glass quedaba aislado del resto del módulo. Se corrigió mediante un **sistema visual compartido** para todas las pantallas de Registro Dual: Inicio, Semanas, Escáner, Alumnos, Formularios, Reportes, Avisos PNG, configuración, captura manual y Estadísticas.
- El hero de Datos deja atrás el gradiente fuerte y adopta los mismos tonos ambientales suaves, blancos cálidos, bordes y elevaciones que el resto del registro. Se mantiene el resumen y el anillo con cifras reales.
- Logo Dual oficial en cabeceras de escritorio y móvil, superficie glass unificada en menús, tarjetas y modales, controles táctiles accesibles y fallback para movimientos/transparencias reducidas.
- El escáner preserva contraste oscuro en la cámara y los flujos de datos y exportación no cambian.
- Véase [`docs/V0571_UNIFIED_GLASS.md`](docs/V0571_UNIFIED_GLASS.md). Sin nueva migración ni cambio de número de versión.

## 0.57.1-beta.1 · Datos Editorial Glass · 2026-10-24

- Hero de **Datos** rediseñado en estilo **Apple inspirado + editorial premium**: gradiente ambiental aqua, blanco cálido y durazno, capas translúcidas, marcos suaves y tipografía de alta jerarquía, sin depender de librerías visuales externas.
- Conserva el símbolo original Dual en el hero e identifica correctamente la versión del sistema.
- Selector Semanal / Mensual / General en cápsulas, acceso directo a filtros de semana, especialidad y empresa, presentación compacta de filtros aplicados y botón de reportes PDF.
- Tarjeta principal de cumplimiento con porcentaje calculado del mismo servicio existente que alimenta el resto de estadísticas. Anillo SVG con cantidades reales de bitácoras puntuales, tardías y pendientes, miniindicadores de horas, asistencia, faltas y cobertura.
- Si el periodo no tiene entregas aplicables, muestra **— / Sin registros**; si faltan estadísticas de jornadas, asistencia y faltas no se presentan falsamente como 0.
- Accesos editoriales desde Resumen a Asistencia, Empresas, Grupos, Alumnos e Histórico, eliminando la antigua cuadrícula inicial redundante.
- Estilos adaptables desde pantallas pequeñas hasta escritorio, controles táctiles, foco visible y preferencias de movimiento/transparencia reducida.
- Sin modificar el esquema local, el cálculo de las estadísticas, los respaldos ni los PDF de los informes. Documentación en [`docs/V0571_DATOS_EDITORIAL.md`](docs/V0571_DATOS_EDITORIAL.md).


## 0.57.0-beta.1 · Registro Dual adaptable e índice individual · 2026-10-24

- Nueva experiencia móvil **Apple Native + Adaptive Pro** exclusiva del Registro de Bitácoras: cabecera con logo Dual oficial, inicio compacto, navegación inferior y vistas dedicadas de Semanas y Herramientas.
- Selección **Automática / Móvil / Escritorio**, guardada localmente, con detección de tamaño de ventana en tiempo real. Se preservan las pantallas de escáner, formularios, importación de JSON y reportes.
- Estadísticas divididas en **Resumen, Asistencia, Empresas, Grupos, Alumnos e Histórico** mediante un menú lateral para escritorio y panel desplegable en móvil; filtros plegables en teléfonos. Las comparaciones por empresa incluyen menor tasa de faltas y no confunden ausencia de datos con 0 %.
- Reporte individual PDF con **Índice de Seguimiento Dual 0–100**: 50 % cumplimiento de entregas vencidas, 30 % puntualidad y 20 % regularidad de las últimas cuatro semanas vencidas. «Sin evaluación» cuando no hay plazos; valor provisional con menos de cuatro. Las faltas, los motivos de salud y los días inhábiles no afectan el índice.
- PWA independiente de Registro Dual: logotipo oficial suministrado en `public/Assets/registro-dual-icon-original.png`, generación automática de iconos normal, maskable, Apple y favicon; manifiesto aislado del generador principal y precarga de iconos sin conexión.
- Se mantienen el esquema de datos, los respaldos locales existentes, el generador de bitácoras y los registros de semanas anteriores. Documentación de instalación, uso y fórmula en [`docs/V057_REGISTRO_DUAL.md`](docs/V057_REGISTRO_DUAL.md).
- Pruebas de navegación, puntuación transparente, rutas de instalación PWA y generación de iconos.


## 0.56.1-beta.1 · Generador de avisos PNG · 2026-10-23

- La antigua sección de Anuncios se convierte en **Avisos PNG**, un generador de imágenes compartibles con vista previa en vivo y logotipo oficial.
- Los recordatorios automáticos de fechas límite registradas y el aviso de la versión actual pueden descargarse como PNG individual o juntos en un archivo ZIP.
- Se incorporan plantillas para entregas, comunicados, novedades y mensajes personalizados; el editor permite título, subtítulo, mensaje, destinatario, fecha de presentación y pie.
- Tres medidas de salida: **1080 × 1080** (cuadrado), **1080 × 1350** (publicación vertical) y **1080 × 1920** (historia), además de tres estilos visuales.
- Los diseños guardados de versiones anteriores se conservan y pueden convertirse en PNG, editarse o reunirse en un ZIP.
- La interfaz de Inicio enlaza al generador visual, en vez de presentar los comunicados como publicaciones de un tablón interno.
- El renderizado y las descargas de imagen/ZIP se efectúan localmente en el navegador; los respaldos conservan los nuevos campos de diseño sin cambiar de esquema.
- Pruebas de dimensiones PNG, vista previa, logotipo, edición de diseños, recuperación de avisos antiguos, plantillas, descarga individual y lote ZIP.


## 0.56.0-beta.1 · Reportes centralizados, anuncios y estadísticas · 2026-10-23

- Se amplía Reportes con expedientes individuales, listados de alumnos y reportes estadísticos, junto a las tres modalidades existentes. Las clasificaciones nominales enlazan a Reportes con el alumno seleccionado.
- El expediente individual adopta A4 vertical y muestra cada semana con su identificador abreviado real («Semana 20» → «S20»), con matriz, resumen e historial paginado. Mantiene logotipo oficial y datos anteriores.
- Las interpretaciones automáticas de cumplimiento, asistencia, faltas y horas se presentan en Estadísticas y como notas breves en el PDF general.
- El Historial de entregas pendientes muestra exclusivamente alumnos con dos o más entregas vencidas sin entregar. Los totales globales de entregas no se restringen.
- Se ajustan la escala tipográfica, cifras y etiquetas de los indicadores en Estadísticas, incluyendo móviles y tabletas.
- Nueva sección Anuncios: fechas de entrega próximas obtenidas de las semanas existentes, anuncios redactados por el administrador y comunicados de versión, con destinatario opcional, fecha de caducidad, vista previa, edición y eliminación.
- El Inicio muestra accesos a Anuncios y una vista abreviada de avisos próximos. Los anuncios se incluyen en el registro y respaldo local, sin infraestructura de notificaciones remotas.
- Se incluyen pruebas de anuncios y destinatarios, normalización y respaldo, vencimientos, abreviaturas semanales, interpretación y navegación de reportes. No cambia el esquema de datos.


## 0.55.2-beta.1 · Expediente compacto y listas PDF de alumnos · 2026-10-23

- Rediseño del expediente individual en formato A4 horizontal con logotipo oficial en todas las páginas y Blobatar identificativo; resumen de cumplimiento y matriz mensual de estados de entrega.
- Interpretación breve automática según entregas vencidas, pendientes, puntualidad y faltas registradas. Si aún no hay plazos vencidos o datos de jornadas, lo señala sin asignar tasas artificiales.
- Historial de semanas condensado en tablas con entrega, periodo, horas, faltas, labores, origen del registro y clave de estado. Las tablas continúan automáticamente en tantas páginas como sea necesario.
- Se omiten el folio del reporte, la fecha de emisión y la última actualización del expediente individual.
- En la sección **Alumnos** se incorpora la impresión de listados PDF: por orden alfabético, por especialidad o por empresa, con elección de alumnos activos o inclusión de desistidos.
- Los listados incluyen logo, Blobatar, datos académicos, empresa, grupo y situación de Educación Dual, con paginación automática.
- Pruebas de interpretación, matriz histórica, paginación de expedientes, agrupación de alumnos, ordenamiento, casos sin datos y PDF multipágina; se mantiene el esquema de almacenamiento actual.


## 0.55.1-beta.1 · PDF individual y estadísticas móviles · 2026-10-23

- Los expedientes de alumnos se descargan directamente en PDF al seleccionar el nombre en Estadísticas o pulsarlo en un ranking o listado de pendientes; no se carga el expediente extenso como panel en la página.
- Nuevo PDF individual de varias páginas con imagen Blobatar, datos del alumno, cumplimiento y puntualidad, horas, faltas, evolución mensual y detalle de jornadas por semana. El número de páginas se ajusta al historial disponible.
- La página nominal del PDF general también incorpora Blobatar para diferenciar a las personas de los rankings y pendientes.
- Se mejoran las distribuciones de Estadísticas en teléfonos y tabletas, el tamaño de controles táctiles, las tarjetas, los encabezados y el desplazamiento horizontal independiente de las tablas.
- Pruebas de descarga desde selector y listados, paginación del PDF individual, identificación del alumno y ausencia de jornadas, sin modificar el esquema de datos.


## 0.55.0-beta.1 · Expediente histórico individual y firmas P. A. discretas · 2026-10-23

- Se añade **Expediente individual** en las estadísticas de entregas: búsqueda por nombre, selección por ID, acceso desde clasificaciones y desde el historial de pendientes, incluidos alumnos desistidos con registros históricos.
- Cada expediente consulta todas las semanas disponibles e indica datos de alumno, obligaciones vencidas y en plazo, entregas recibidas a tiempo y tarde, pendientes, «No aplica», cumplimiento y puntualidad con denominadores reales.
- Nuevos datos históricos por persona: suma, promedio, mínimo y máximo de horas verificadas, asistencia y jornadas conocidas, motivos de las faltas, evolución mensual de horas y entregas, y detalle desplegable por semana de martes a viernes con motivo y método de registro.
- Las semanas sin datos estadísticos se identifican como desconocidas, nunca como cero horas o cero faltas; los periodos aún no vencidos no incrementan el número de pendientes.
- En las firmas de Autorizó e Instructor formador, se elimina el marco azul de la opción P. A. y se integra como una casilla discreta de la interfaz; el formulario de suplencia también utiliza elementos neutros.
- La leyenda predeterminada se cambia a «P. A. · Por ausencia del titular» y en el documento a «P. A. · Por ausencia del [nombre del titular]». Se conservan los datos históricos de firmantes, campos y respaldos.
- Se incorporan pruebas del cómputo individual, búsqueda, navegación por alumno, semanas duplicadas, datos faltantes, faltas y leyendas P. A.; se preserva la estructura de datos actual.


## 0.54.0-beta.1 · Estadísticas por alumno e historial de pendientes · 2026-10-23

- Cinco nuevas comparaciones nominativas en Estadísticas: menor cumplimiento de entrega, mayor número de faltas registradas, menor número de faltas, mayor puntualidad y más horas verificadas; cada tarjeta explica los periodos o jornadas utilizados.
- Los resultados muestran inicialmente a tres alumnos y permiten desplegar a los demás. Si más de tres comparten el menor número de faltas, se informa el tamaño del empate.
- Se pueden filtrar los datos personales por semana, mes, general, empresa, especialidad y grupo. Un comparador agregado muestra alumnos, periodos vencidos, pendientes, tasa de entrega y faltas por empresa, especialidad o grupo.
- La vista General añade un historial nominal de **entregas vencidas pendientes**, con nombre, empresa, especialidad, grupo, número de semanas y periodo concreto; permite buscar y distinguir uno, dos y tres o más pendientes.
- El historial se actualiza al registrar una entrega y no se presenta como buró de crédito, calificación crediticia ni sanción. Se muestran datos verificables para uso administrativo, con notas para evitar interpretaciones punitivas.
- No se atribuye falta a un alumno sin estadísticas; se excluyen entregas «No aplica» y periodos aún no vencidos; se evita duplicar un mismo alumno-periodo.
- El PDF del panel amplía de cuatro a cinco sus páginas e incluye resumen nominal de cumplimiento, faltas y pendientes. Pruebas automatizadas de filtrado, cómputo, vencimientos, empates, deduplicación y PDF.
- Se mantiene el almacenamiento y el esquema de respaldos existentes.


## 0.53.0-beta.1 · Firmas P. A. por ausencia de · 2026-10-23

- El paso **Responsables** incluye un interruptor «P. A. · Por ausencia de» independiente para **Autorizó** (representante de empresa) y **Instructor formador**.
- Los suplentes se eligen de los mismos listados de representantes o instructores de la empresa. Se permite personalizar nombre y cargo cuando la persona no esté precargada.
- El titular no se sobrescribe al utilizar un suplente. El PDF y la vista previa consignan el nombre y cargo de quien firma, seguido de «P. A. de [titular]».
- El sistema valida que haya nombre y cargo del suplente y que no sean la misma persona titular cuando está activado P. A. Sin activarlo, los registros previos se mantienen intactos.
- Las preferencias se guardan en el perfil, borrador, historial y respaldo de cada bitácora; se borran los P. A. al seleccionar una empresa distinta para evitar atribuciones erróneas.
- Se ajusta el espaciado de las firmas para que los nombres largos no se superpongan en el PDF A4 horizontal, con controles adaptados a teléfono.
- Pruebas de persistencia de perfil, modelo de suplencia, validación, interfaz y render del PDF.


## 0.52.5-beta.1 · Motivos de participación directos · 2026-10-23

- Se simplifican las etiquetas de los nueve motivos académicos incorporados en 0.52.4. Ejemplos: «Prototipos y Emprendimiento · Local», «Festival Académico · Estatal» y «ENAC · Nacional».
- La justificación automática ahora solo indica «Participación en [nombre del evento], fase [local/estatal/nacional]». Se eliminan frases redundantes como «inasistencia por asistir», referencias al horario y explicaciones sobre representación escolar.
- Se preservan los nueve IDs, los códigos 20–28 y las opciones anteriores del catálogo; el editor, el registro manual, las estadísticas y el Data Matrix siguen leyendo correctamente las causas históricas.
- Se amplían las pruebas para verificar las etiquetas cortas, la justificación directa y los códigos estables.


## 0.52.4-beta.1 · Faltas académicas y captura semanal · 2026-10-23

- Nueve causas de falta por asistencia a concursos de la DGETI, cada una con ID y código numérico independiente: Concurso Nacional de Prototipos y Proyectos de Emprendimiento (20 local, 21 estatal, 22 nacional), Festival Académico (23 local, 24 estatal, 25 nacional) y Encuentro Nacional de Arte y Cultura, ENAC (26 local, 27 estatal, 28 nacional).
- Se mantienen todos los motivos preexistentes y su codificación. Los nuevos motivos aparecen en el editor de bitácoras, en la captura manual del registro y en los reportes de causas; pueden viajar en el Data Matrix estadístico S5 sin cambiar su formato.
- Al crear una semana desde Registro de entrega o desde el asistente inicial se puede elegir **Crear y capturar jornadas**. La captura recorre alumno por alumno, permite revisar o modificar las cuatro jornadas y horas, guardar, omitir o salir cuando se desee.
- Una semana abierta también ofrece **Capturar jornadas** para completar o corregir las estadísticas existentes. Solo se incluyen los alumnos a quienes corresponde ese periodo y cuyo estado no es «No aplica».
- Las capturas realizadas en este recorrido se registran con origen `manual`. La edición manual de una entrega de cámara elimina la atribución de lectura por QR para ese registro, conservando la información introducida por el administrador.
- En el asistente inicial, el respaldo de la semana se descarga al terminar el recorrido de captura para incluir las jornadas manuales recién guardadas, no antes de registrarlas.
- Se conserva el esquema de respaldo v9, los registros históricos y los PDF existentes. La captura y sus acciones se adaptan a teléfonos y tabletas.
- Pruebas de IDs, códigos, selección de motivos, Data Matrix, navegación de captura y persistencia manual.


## 0.52.3-beta.1 · Movimiento en Estadísticas · 2026-10-22

- La pantalla Estadísticas incorpora entrada suave del encabezado y los filtros, revelado escalonado de las tarjetas y paneles al aparecer en el área visible.
- Los indicadores numéricos hacen un conteo progresivo hasta el valor verdadero, conservando los decimales, unidades y porcentajes. El valor exacto permanece disponible mediante etiquetas accesibles.
- Gráficas de horas, barras de causas, distribuciones y proporciones se despliegan con transiciones; los cambios de filtros reconstruyen los resultados con una animación discreta.
- Las vistas Horas/Jornadas cambian con una transición corta, sin alterar estados ni recargar datos; los paneles largos se revelan al desplazarse.
- Se respeta la configuración `prefers-reduced-motion`, con presentación estática automática. No se añaden dependencias, se preserva el diseño para teléfono y la generación PDF queda sin cambios.
- Nuevas pruebas verifican el formato exacto de los contadores, la precisión de cifras con unidades y su accesibilidad.


## 0.52.2-beta.1 · Captura móvil y estadísticas consistentes · 2026-10-22

- Se corrigen las tarjetas de alumnos en teléfonos: el botón «Horas y jornadas» deja de ser un icono aislado, las acciones y el selector de estado se acomodan sin desbordamiento y muestran si existen jornadas capturadas.
- La captura manual se ofrece al elegir Entregado a tiempo, Entregado a destiempo o No entregado. «No aplica» sigue sin estadística y solicita confirmación antes de eliminar horas existentes.
- El formulario de jornadas funciona como panel móvil desplazable, con encabezado, campos accesibles, selector de método, teclado numérico para horas y botones de guardado siempre visibles; contempla áreas seguras en iOS y Android.
- Los registros «No entregado» pueden conservar jornadas y horas sin figurar como entregas recibidas. Se admite la lectura de estos registros en respaldos y migraciones sin subir el esquema local v9.
- Se unifican los cálculos del panel y del PDF para horas, jornadas, motivos, utilización y periodos. La cobertura de jornadas utiliza todas las entregas aplicables, y el panel distingue horas registradas de bitácoras no entregadas.
- Se mejora la presentación móvil de filtros, tarjetas, barras, gráficas y métricas históricas, evitando desbordamientos con nombres y valores largos.
- El PDF conserva sus cuatro páginas y etiqueta correctamente las horas pendientes; incluye pruebas del diálogo de captura, persistencia y cálculos.


## 0.51.2-beta.1 · Proporciones y acumulados históricos del Dual · 2026-10-22

- El panel Estadísticas incorpora la proporción de alumnos activos por especialidad y su representación porcentual, incluyendo filtros de especialidad y empresa.
- Nuevo apartado independiente «Acumulado de Educación Dual»: suma de horas de todas las semanas, promedio por alumno con datos, mínimo, máximo, rango y mediana, además de horas históricas por especialidad.
- Las horas de entregas registradas anteriormente se incluyen aunque el alumno haya desistido, siempre que existan estadísticas de jornadas; las semanas repetidas de un mismo alumno no se suman dos veces.
- Las entregas sin dato estadístico no se interpretan como cero horas. Un registro confirmado con cero horas sí se considera al calcular promedio, mínimo, máximo y rango.
- El PDF institucional incorpora una cuarta página con gráficas de proporción por especialidad y horas acumuladas, estadísticas descriptivas y base de cálculo. Las tres páginas anteriores se conservan.
- Se añaden pruebas de acumulación histórica, filtros, deduplicación, datos desconocidos y las cuatro páginas del PDF.
- Numeración solicitada: 0.51.2; se conserva el historial de cambios posterior de las ramas 0.52.x en este archivo.


## 0.52.1-beta.1 · PDF con gráficas y grupo único · 2026-10-22

- El reporte estadístico pasa a tres páginas y utiliza el logotipo oficial del sistema `Asset_logo.png`; desaparece el bloque provisional «BD».
- Nuevas gráficas: barras de entrega, donas de utilización y tipos de jornada, evolución de horas, motivos de faltas y de suspensión, distribución por género, horas diarias, comparativas por empresa y especialidad y medidores de cumplimiento, puntualidad, asistencia y cobertura.
- Los reportes siguen descargándose directamente como PDF mediante Blob, sin abrir impresión.
- En el padrón el campo pasa de «Semestre y grupo» a «Grupo». La importación interpreta valores históricos como `5°A` y conserva solamente `A` sin solicitar el semestre; la migración de registros previos preserva el grupo.
- Pruebas ampliadas de importación, migración y creación del PDF de tres páginas con logo.


## 0.52.0-beta.1 · Registro manual, importación y PDF estadístico · 2026-10-22

- Se corrige el regreso indebido a la configuración inicial al gestionar alumnos; la administración ofrece regreso directo a la sección anterior, sin reiniciar el asistente.
- Las entregas manuales permiten registrar método de elaboración (Generador de Bitácora Dual u otro), estados diarios, horas y códigos de causas; se pueden corregir sin inventar estadísticas de códigos antiguos.
- La utilización del generador se calcula con Data Matrix identificados o confirmación del método al registrar manualmente la entrega. Se descarta la inferencia por datos del padrón.
- Se elimina el apartado individual de Alumnos del panel de estadísticas y se añaden cumplimiento, puntualidad, asistencia, cobertura de datos, promedio de horas y desgloses por especialidad y empresa.
- Las estadísticas generan PDF institucional descargable usando Blob, JPEG y el generador PDF existente. Se elimina la acción Imprimir / PDF.
- Se amplía la importación Excel/CSV para detectar encabezados escolares precedidos por portada, título y celdas combinadas; incluye revisión previa de altas, actualizaciones, duplicados y filas omitidas.
- El padrón almacena semestre y grupo. El esquema local migra de v8 a v9 sin borrar registros históricos; se añaden pruebas de migración y cálculos manuales.
- Se actualizan referencias de versión, documentación y pruebas.


## 0.51.0-beta.1 · Estadísticas de Educación Dual · 2026-10-22

- El Data Matrix conserva BD26|4 y añade un bloque S5 de 10 bytes con los cuatro estados de jornada, minutos y códigos de causas, sin textos de justificaciones ni género.
- Se guardan los identificadores de causas por separado del texto. Los catálogos incorporan códigos numéricos estables.
- El registro acepta Data Matrix anteriores; sus entregas se conservan aunque no tengan estadísticas de jornadas.
- El registro de entrega migra sus datos de v7 a v8 y conserva estadísticas por alumno y semana.
- Nuevo panel de estadísticas con periodos, filtros, jornadas, motivos, distribución de género, uso identificado, CSV e impresión/PDF.
- Género y modalidad de utilización se editan exclusivamente en el padrón del registro; se permite importar género desde Excel.
- Se incluyen pruebas del bloque compacto, retrocompatibilidad y migración.

## 0.50.0-beta.47 · Motivos frecuentes para Sin labores · 2026-10-09

- **Sin labores** incorpora motivos frecuentes opcionales con justificaciones editables y confirmación antes de reemplazar texto personalizado.
- Los 24 motivos se administran en `src/data/non-working-reasons.json`, independiente de los motivos de **Falta**. Incluyen mantenimiento, paro laboral, desastres naturales, huracanes, sismos, eventos y descansos propios de las empresas.
- Se agrega la guía `docs/MOTIVOS_FRECUENTES_SIN_LABORES.md`, se actualizan las preguntas frecuentes y se amplían las pruebas del catálogo y el editor.
- La información de las bitácoras existentes y el PDF no cambia.


## 0.50.0-beta.46 · Catálogo de motivos de falta · 2026-10-08

- Los motivos frecuentes de **Falta** dejan de estar incrustados dentro de `src/legacy/editor.js` y pasan a un catálogo independiente: **`src/data/absence-reasons.json`**.
- Agregar, cambiar, ordenar o retirar un motivo ya no requiere modificar la lógica del editor; el selector consume automáticamente el catálogo.
- Cada entrada mantiene sólo tres datos: `id`, `label` y `text`.
- Se crea **`docs/MOTIVOS_FRECUENTES_FALTA.md`** con instrucciones paso a paso, ejemplos y reglas para IDs, etiquetas, textos, orden y eliminación.
- Se añade una prueba específica del catálogo para detectar IDs duplicados, formatos inválidos, etiquetas vacías y justificaciones demasiado cortas.
- README, índice documental y plan de pruebas enlazan ahora la nueva guía.


## 0.50.0-beta.45 · Nueva identidad de navegación · 2026-10-05

- Se incorpora **`public/Assets/Asset_logo.png`** como nuevo logotipo de navegación.
- El nuevo logotipo aparece en la barra superior del generador, Registro de entrega, Debug, FAQ y páginas legales.
- Se reutiliza el espacio que la beta anterior había dejado reservado, por lo que no cambia la distribución de las barras.
- El logotipo del formato de bitácora/PDF continúa usando **`Edu.png`** y no se modifica.
- `Asset_logo.png` se añade al precaché y al hash del service worker para que los clientes reciban correctamente la nueva identidad y pueda mostrarse sin conexión.
- Se actualizan las pruebas de interfaz para comprobar que la navegación use específicamente `Asset_logo.png`.


## 0.50.0-beta.44 · Navegación y estabilidad de Pages · 2026-10-05

- Se retira temporalmente el logotipo de **Educación Dual** de todas las barras de navegación por cumplimiento de la **Ley Federal de Protección a la Propiedad Industrial**.
- El espacio visual que ocupaba el logotipo se mantiene reservado y vacío para una futura identidad gráfica; no se compacta ni se redistribuye la barra.
- El logotipo empleado dentro del formato de la bitácora/PDF se conserva sin cambios; este ajuste afecta únicamente a navegación.
- Se corrige una condición de carrera del workflow de GitHub Pages: un evento atrasado de un commit anterior podía iniciar después y cancelar la ejecución correspondiente al `main` más reciente debido a `cancel-in-progress: true`.
- Cada SHA usa ahora una ejecución independiente y, en pushes a `main`, el workflow compara `GITHUB_SHA` contra la referencia remota antes de instalar dependencias, ejecutar pruebas, compilar o desplegar.
- Si el commit ya fue sustituido, la ejecución termina limpiamente como obsoleta y no puede publicar una versión anterior.


## 0.50.0-beta.43 · Orden del nombre del alumno · 2026-10-05

- El campo **Nombre completo del alumno** incorpora un recordatorio visible para escribir primero el o los nombres y después los apellidos.
- El aviso incluye un ejemplo correcto e incorrecto para evitar capturas en formato “apellidos, nombres”.
- El mismo recordatorio aparece al editar el nombre dentro del perfil local, ya que ese dato puede reutilizarse automáticamente en nuevas bitácoras.
- La indicación es informativa y accesible mediante `aria-describedby`; no bloquea nombres compuestos ni intenta adivinar automáticamente el orden del nombre.
- Se añade una prueba de interfaz para comprobar que el recordatorio y su relación accesible con el campo estén presentes.


## 0.50.0-beta.42 · Confirmación visual del lector · 2026-10-05

- El lector Data Matrix deja de usar la confirmación nativa del navegador cuando encuentra un nombre parecido pero no una coincidencia exacta.
- La confirmación se reemplaza por una **alerta visual integrada al Registro de entrega**, consistente con el diseño del resto del sistema.
- El modal muestra el nombre leído desde el Data Matrix, la posible persona encontrada, especialidad, empresa, porcentaje aproximado de similitud y la posición de la sugerencia cuando existen varias.
- Las acciones ahora son **Sí, registrar**, **No, siguiente** y **No corresponde**, según el número de coincidencias disponibles.
- Mientras la confirmación está abierta, el lector ignora nuevas lecturas para evitar alertas duplicadas causadas por la cámara continua.
- Al aceptar una coincidencia se conserva el comportamiento existente: se recuerda durante la sesión y la entrega continúa hacia la semana identificada por el Data Matrix.
- Al rechazar todas las sugerencias se mantiene el enfriamiento temporal para evitar que el mismo código vuelva a abrir la alerta inmediatamente.
- Se corrige el entorno de pruebas para que Sileo no deje temporizadores activos después del desmontaje de jsdom; este ajuste no cambia las notificaciones en el navegador real.


## 0.50.0-beta.41 · Estado de alumnos Dual · 2026-10-05

- El Registro de entrega incorpora el estado de alumno **Desistido de Dual** para personas que se retiraron, fueron suspendidas o dejaron de participar en la modalidad.
- La acción de baja deja de ser exclusivamente destructiva: desde **Administrar base** se puede elegir entre **Desistido de Dual** y **Eliminar definitivamente**.
- Marcar a un alumno como desistido conserva su ficha y todas las entregas históricas ya registradas.
- Un alumno desistido deja de aparecer en semanas donde nunca tuvo entrega y deja de contarse como **No entregado** o dentro del porcentaje de cumplimiento de esas semanas.
- El escáner bloquea nuevas entregas de alumnos desistidos y muestra un aviso específico.
- Se incorpora **Reactivar** para devolver a un alumno desistido al estado activo sin perder su historial.
- **Eliminar definitivamente** mantiene el comportamiento destructivo, pero ahora exige confirmación explícita y advierte que también eliminará las entregas históricas.
- Los reportes semanales conservan al desistido únicamente en las semanas donde sí tiene una entrega. El reporte global conserva su fila histórica y usa **D = Desistido** en semanas sin entrega, mientras las entregas anteriores mantienen ✓, ! o el estado que corresponda.
- El CSV añade la columna **Situación dual** y excluye a desistidos de semanas donde no tenían registro.
- El almacenamiento del Registro migra al esquema **v7**; los archivos y datos anteriores se migran como alumnos activos de forma compatible.
- Se añaden pruebas para desistimiento, reactivación, conservación de entregas, exclusión de semanas sin registro y representación en reportes.


## 0.50.0-beta.40 · Edición de fecha límite · 2026-10-05

- En **Registro de entrega**, una semana existente puede seleccionarse desde el historial y después modificar su **fecha y hora límite**.
- La vista de la semana incorpora el botón **Editar límite** con controles de Guardar y Cancelar.
- Al cambiar el límite, las entregas registradas automáticamente por cámara se reclasifican como **Entregado a tiempo** o **Entregado a destiempo** usando su fecha real de registro.
- Las correcciones realizadas manualmente y el estado **No aplica** no se sobrescriben al modificar la fecha límite.
- Las semanas cerradas deben reabrirse antes de editar el límite, para evitar cambios accidentales sobre un periodo finalizado.
- Se añaden pruebas de dominio para mover el límite hacia adelante y hacia atrás y verificar la reclasificación automática.


## 0.50.0-beta.39 · Redacción de justificaciones · 2026-10-04

- Se simplifican los textos de los motivos frecuentes de **Falta** para evitar repetir innecesariamente la frase “jornada de Educación Dual”.
- Las justificaciones conservan suficiente contexto para ser claras y válidas, pero ahora usan expresiones más naturales como “horario de actividades”, “asistir con normalidad” o “traslado hacia la empresa”.
- No cambia el funcionamiento del selector, el almacenamiento, la validación, el PDF ni la compatibilidad con registros anteriores.
- Se actualiza la prueba de interfaz para confirmar que la redacción nueva se inserta correctamente.
- El área **Debug** recupera el diseño visual de las páginas principales del proyecto: barra superior flotante con logotipo, fondo con gradientes suaves, hero amplio, tarjetas redondeadas y footer común, sin modificar sus herramientas ni pruebas.


## 0.50.0-beta.38 · Más motivos frecuentes de falta · 2026-10-04

- Se amplía el selector de **Motivos frecuentes** con **Manifestaciones**, **Desastres naturales** y **Disturbios sociales**.
- Las tres opciones insertan justificaciones completas y editables, con el mismo control de espacio, guardado y protección contra reemplazo accidental ya utilizado por el resto de motivos.
- Se actualizan las pruebas de interfaz para comprobar que los tres nuevos motivos estén disponibles en cada jornada marcada como **Falta**.


## 0.50.0-beta.37 · Motivos frecuentes de falta · 2026-10-04

- Al seleccionar **Falta**, cada jornada muestra un selector opcional de motivos frecuentes para agilizar la redacción de la justificación.
- Se incorporan motivos precargados para cita médica, atención médica, enfermedad, accidente en el trayecto, accidente laboral, emergencia y asuntos familiares, examen de ingreso a la universidad, examen extraordinario, actividad o trámite escolar, trámite personal u oficial, problemas de transporte, motivos personales y motivos sociales.
- Cada motivo inserta una justificación completa y más descriptiva que cumple la validación mínima de texto; el contenido sigue siendo totalmente editable antes de guardar o generar el PDF.
- Los motivos frecuentes no crean campos nuevos ni cambian el esquema de las bitácoras: la justificación continúa almacenándose en el campo normal de actividad, manteniendo compatibilidad con registros, borradores y respaldos anteriores.
- Si el alumno ya escribió una justificación personalizada, el sistema pide confirmación antes de reemplazarla con un motivo precargado.
- La inserción de un motivo respeta el límite dinámico de una sola hoja; si el texto provocara desbordamiento, se conserva el contenido anterior y se muestra el aviso existente de espacio.
- Elegir un motivo frecuente no implica autorización oficial de la falta; el FAQ mantiene la indicación de avisar a Vinculación, empresa y jefe inmediato según corresponda.
- Se añaden pruebas de interfaz para selección de motivos, edición manual y protección contra reemplazo accidental de texto personalizado.


## 0.50.0-beta.36 · Efemérides visuales y debug · 2026-10-04

- Enero incorpora detalles dorados y confeti dorado durante todo el mes, manteniendo el año dinámico de **Nuevo año, nueva bitácora**.
- La efeméride de **Independencia de México** utiliza la bandera real de México ya configurada por el proyecto.
- **Halloween** usa como fondo la imagen **Balle-à-leunettes 11.jpg** de Wikimedia Commons con tratamiento oscuro para conservar legibilidad.
- La temporada de diciembre aumenta la densidad de copos en pantalla.
- El README incorpora acceso directo al área **Debug**.
- El área **Debug** recupera su diseño visual original y elimina textos explicativos redundantes en encabezados y tarjetas; conserva las mismas pruebas, controles, simulador de efemérides, generación de PDF, diagnóstico de cámara y vista adaptable.
- Se amplían las pruebas del calendario para cubrir confeti de enero, mayor cantidad de copos, la bandera de México y la imagen de Halloween.


## 0.50.0-beta.35 · Carrusel de testimonios · 2026-09-30

- La sección **Lo que dicen quienes lo usan** pasa de una sola opinión a un carrusel accesible de testimonios reales.
- Se conserva el testimonio de **Wuendy G.** y se incorporan las opiniones de **José Emiliano J.** y **Ezri M.**, todos estudiantes del Sistema Dual del **CBTis 134**.
- El carrusel incluye navegación mediante flechas, puntos de posición e indicador numérico, manteniendo una sola opinión visible a la vez.
- Los tres testimonios usan **Blobatar** generado a partir del nombre de cada estudiante.
- La versión en español conserva el tono original de las opiniones y corrige únicamente ortografía y puntuación mínima para publicación.
- Las versiones inglesa y alemana incluyen traducciones de los nuevos testimonios e indican expresamente que fueron traducidos del español.
- En alemán, la atribución mantiene el contexto correcto: los estudiantes pertenecen al modelo dual mexicano, no a la formación dual alemana.
- Se amplían las pruebas de la landing para cubrir nombres, citas, estructura del carrusel, controles y estilos.

## 0.50.0-beta.34 · Día de Muertos · 2026-09-29

- Se añaden easter eggs de **Día de Muertos** para el **1 y 2 de noviembre**.
- Ambas fechas comparten una identidad visual propia con cempasúchil, vela y una composición cálida, separada de Halloween.
- **Halloween** permanece exclusivamente el **31 de octubre**.
- Día de Muertos no utiliza un contador de aniversario artificial.
- Se añaden pruebas para verificar ambas fechas y confirmar que no se calcule aniversario.
- El resto de efemérides, temporadas y aniversarios automáticos permanece sin cambios.

## 0.50.0-beta.33 · Efemérides de octubre corregidas · 2026-09-29

- Se eliminan por completo las efemérides del **1 y 2 de octubre**.
- Esas fechas dejan de asociarse al Modelo Mexicano de Formación Dual y dejan de calcular o mostrar aniversarios.
- **31 de octubre** conserva su easter egg de Halloween.
- Se añade una prueba de regresión que exige que el 1 y 2 de octubre no activen ninguna efeméride.
- El resto del calendario y los aniversarios automáticos permanecen sin cambios.
- Se corrige la limpieza del root React del perfil al desmontar la aplicación, evitando errores residuales de CI sin modificar la interfaz ni los datos.

## 0.50.0-beta.32 · Aniversarios automáticos · 2026-09-29

- Enero deja de depender de un año escrito manualmente: **“Nuevo año, nueva bitácora”** muestra siempre el año correspondiente al calendario actual.
- Las efemérides con año histórico calculan automáticamente cuántos años han transcurrido y muestran una insignia como **“58.º aniversario”**.
- El cálculo automático se aplica a las relaciones México-Alemania de **1879**, la **BBiG de 1969**, la Independencia de México de **1810**, las efemérides del Modelo Mexicano de Formación Dual de **2013** y la Revolución Mexicana de **1910**.
- El número cambia por sí solo cada año sin requerir modificaciones en el código ni en los textos.
- Se amplían las pruebas para comprobar el cambio automático entre años consecutivos y los números de aniversario.

## 0.50.0-beta.31 · Efemérides y temporadas · 2026-09-29

- Se añade un motor independiente de efemérides, separado del easter egg **Virtual Insanity**, para mantener la lógica de fechas aislada del editor.
- **Enero** muestra durante todo el mes el detalle discreto **“Nuevo año, nueva bitácora”** con el año calculado automáticamente; el **1 de enero** añade una transición especial del año anterior al nuevo.
- **Diciembre** conserva durante todo el mes una ambientación ligera con pocos copos decorativos; el **24 de diciembre** y el **25 de diciembre** añaden intervenciones propias de Nochebuena y Navidad.
- Se incorporan efemérides para **23 de enero**, **15 de mayo**, **1 y 16 de septiembre**, **1 y 2 de octubre**, **31 de octubre** y **20 de noviembre**.
- Las fechas relacionadas con México y Alemania utilizan las banderas de México y Alemania indicadas desde Wikimedia Commons; los eventos de Formación Dual distinguen visualmente escuela, empresa, Betrieb y Berufsschule según el caso.
- **31 de octubre** se reserva para Halloween.
- Las fechas se calculan expresamente en la zona **America/Mexico_City**, evitando que el cambio de día dependa de la zona horaria del dispositivo.
- Las intervenciones grandes sólo se muestran una vez por fecha en el navegador mediante almacenamiento local; las ambientaciones mensuales permanecen mientras corresponda.
- Los efectos no usan audio, no interfieren con escritura, guardado o PDF y respetan `prefers-reduced-motion`.
- Se añaden pruebas para enero, diciembre, las efemérides puntuales, la zona horaria y las banderas configuradas.

## 0.50.0-beta.30 · Diccionario técnico e institucional · 2026-09-29

- El corrector ortográfico amplía `dictionary-es` con un diccionario propio del proyecto.
- Las palabras de `schools.json` y `companies.json` se incorporan automáticamente, incluyendo nombres de instituciones, empresas, responsables, instructores, cargos, abreviaturas y especialidades.
- Las futuras escuelas o empresas añadidas a los catálogos pasan automáticamente al vocabulario del corrector sin mantener una segunda lista manual.
- Se incorpora vocabulario frecuente de **programación y desarrollo web**, **bases de datos y nube**, **IA y ciencia de datos**, **ciberseguridad y redes**, **contabilidad y finanzas**, **Recursos Humanos**, **e-commerce, ventas y marketing digital**, **diseño/UI-UX**, **gestión de proyectos**, **ofimática** y **Educación Dual**.
- El diccionario técnico acepta términos como React, TypeScript, Docker, PostgreSQL, GitHub, onboarding, ecommerce, chatbot, dataset, Shopify, Data Matrix y terminología institucional del proyecto.
- El vocabulario adicional no sustituye el diccionario español: el corrector sigue detectando faltas comunes fuera de las palabras explícitamente aceptadas.
- Se añaden pruebas para comprobar términos institucionales, vocabulario técnico, deduplicación y detección de faltas reales.

## 0.50.0-beta.29 · Estado No aplica · 2026-09-29

- El Registro de entrega incorpora el cuarto estado **No aplica** para alumnos que no tienen obligación de entregar una bitácora en un periodo determinado.
- **No aplica** se guarda por alumno y semana como un estado real y persiste al cerrar, recargar, exportar o importar el registro.
- El esquema local del registro sube a **v6** y conserva migración automática desde v5 y versiones anteriores.
- El porcentaje de avance excluye a los alumnos marcados como **No aplica**: el cumplimiento se calcula únicamente sobre quienes debían entregar esa semana.
- La vista semanal incorpora contador, filtro y selector manual para **No aplica**.
- El CSV distingue **No aplica** de **No entregado**.
- Los reportes PDF simplificados y semana por semana muestran una cuarta categoría **No aplica**.
- La matriz global representa **No aplica** con un estado neutro separado de entrega, atraso y falta de entrega.
- Se actualizan pruebas de dominio, migración y reportes para comprobar persistencia y cálculo del nuevo estado.

## 0.50.0-beta.28 · Localización alemana contextual · 2026-09-29

- La versión alemana de la landing deja de traducir literalmente **Educación Dual** y adopta terminología propia del sistema alemán de **duale Berufsausbildung**.
- **Bitácora** se contextualiza como **Ausbildungsnachweis (Berichtsheft)**, término utilizado en la formación profesional dual alemana para documentar las actividades de aprendizaje y trabajo.
- **Alumno** pasa a **Auszubildende** y se ajustan referencias a **Ausbildungsbetrieb**, **Berufsschule**, **Ausbilderinnen und Ausbilder** y **Ausbildungskoordination** según el contexto.
- Se revisan hero, ventajas, tiempos, testimonios, sistemas, Data Matrix, flujo, instituciones, privacidad y CTA para evitar una traducción palabra por palabra del contexto mexicano.
- La atribución de Wuendy G. aclara que participa en el modelo dual mexicano, para no presentarla erróneamente como aprendiz del sistema alemán.
- El aviso de idioma alemán aclara que la landing usa terminología alemana contextual, mientras que las aplicaciones operativas siguen en español y responden al contexto de uso mexicano.
- Las pruebas de la landing verifican ahora la presencia de **duale Berufsausbildung**, **Ausbildungsnachweis**, **Berichtsheft** y **Auszubildende**.

## 0.50.0-beta.27 · Landing multilingüe · 2026-09-29

- La landing de `/presentacion/` incorpora versiones completas en **español, inglés y alemán** mediante un selector **ES / EN / DE**.
- El idioma seleccionado se conserva en la URL con `?lang=en` o `?lang=de`, de modo que una versión traducida puede compartirse directamente; español permanece como idioma predeterminado.
- La traducción se limita deliberadamente a la landing. El generador, el registro de entregas y el resto de los sistemas continúan en español.
- Al intentar abrir el generador o el registro de entregas desde las versiones inglesa o alemana, aparece un aviso previo que explica que el sistema completo está en español y permite quedarse en la landing o continuar.
- El selector actualiza también el atributo `lang` del documento y el título de la página.
- El testimonio de **Wuendy G.** reemplaza el monograma por un **Blobatar** determinista generado a partir de su nombre.
- En inglés y alemán, el testimonio se muestra traducido y se indica expresamente que es una traducción del español.
- Se amplían las pruebas de la landing para cubrir idiomas, parámetros de URL, aviso previo y Blobatar.

## 0.50.0-beta.26 · Opiniones de estudiantes · 2026-09-29

- La landing de `/presentacion/` incorpora una nueva sección **Lo que dicen quienes lo usan**.
- La sección se ubica después de la comparación de tiempos para conectar los beneficios explicados con experiencias reales de uso.
- Se añade como primer testimonio la opinión de **Wuendy G.**, alumna del Sistema Dual del **CBTis 134**.
- El testimonio conserva el sentido de la frase original y corrige únicamente redacción y ortografía para su publicación.
- La presentación usa una composición editorial amplia, con atribución clara de nombre, rol e institución, sin calificaciones artificiales ni elementos de reseña inventados.
- La navegación incorpora un acceso directo a **Opiniones**.
- La estructura queda preparada para añadir nuevos testimonios mediante datos reutilizables.
- Se amplía la prueba automatizada de la landing para verificar la presencia de la sección y su atribución.

## 0.50.0-beta.25 · Historial en barra y retorno al PDF · 2026-09-29

- **Bitácoras anteriores** se mueve de la portada a la barra superior para estar disponible sin competir visualmente con el contenido principal.
- El acceso funciona como un menú compacto; en móvil reduce su etiqueta a **Anteriores** y mantiene el contador.
- La lista de semanas aparece como un desplegable flotante desde la barra superior.
- En la revisión de una bitácora guardada, la acción principal cambia de **Abrir para editar** a **Volver a descargar PDF**.
- Esa acción carga la bitácora seleccionada y lleva directamente al **paso 5 · Revisión y PDF**, sin recorrer los pasos 1 a 4.
- La revisión inicial sigue siendo de sólo lectura hasta que la persona elige explícitamente volver al PDF.
- La administración completa del paso 5 conserva las acciones para abrir, duplicar o eliminar registros.
- Se amplía la prueba de interfaz para comprobar la nueva ubicación y el salto directo al paso 5.

## 0.50.0-beta.24 · Acceso discreto al historial · 2026-09-29

- El acceso **Bitácoras anteriores** del inicio deja de mostrarse como una tarjeta ancha y pasa a presentarse como un control secundario compacto.
- En estado cerrado muestra únicamente icono, nombre, contador numérico y desplegable.
- La última semana guardada y la explicación del historial sólo aparecen después de abrir el control.
- El contenido desplegado conserva la consulta rápida de semanas anteriores y el visor de sólo lectura.
- Se mantiene el historial completo del paso 5 para las acciones de administración.
- Se ajusta la prueba de interfaz para verificar que el acceso inicia cerrado y mantiene un contador compacto.

## 0.50.0-beta.23 · Historial accesible desde el inicio · 2026-09-29

- Se agrega un acceso compacto **Bitácoras anteriores** directamente debajo del encabezado principal del generador.
- El bloque está disponible desde que se abre la aplicación, sin tener que avanzar hasta el paso 5.
- Muestra cuántas bitácoras están guardadas y cuál es la semana guardada más reciente.
- Al desplegarlo se pueden consultar todas las semanas conservadas en el navegador.
- Cada registro del acceso inicial incluye **Revisar**, que abre la vista de sólo lectura creada en beta.22.
- Consultar desde el inicio no modifica ni sustituye la bitácora o borrador que esté actualmente en edición.
- La administración completa —abrir para editar, duplicar o eliminar— se mantiene en Registros guardados del paso 5.
- Se reutiliza el mismo renderizador de registros para mantener sincronizados el acceso inicial y el historial de administración.
- Se amplía la prueba de interfaz para comprobar que el contador, la última semana y la consulta desde inicio se actualizan al guardar.
- Se actualizan README y documentación de datos y pruebas.

## 0.50.0-beta.22 · Revisión de bitácoras guardadas · 2026-09-29

- El generador normal incorpora una acción **Revisar** dentro de Registros guardados.
- La revisión abre una vista de sólo lectura y no reemplaza el borrador ni carga automáticamente la bitácora en el formulario.
- La vista muestra periodo, alumno, plantel, especialidad, semestre, grupo, empresa, jornadas, estados, horarios, áreas, actividades y responsables.
- También indica si la firma genérica del alumno estaba activada en ese registro.
- Desde la revisión se puede elegir **Abrir para editar** cuando sí se desea cargar la bitácora guardada en el formulario.
- La lista de registros ahora muestra también el nombre del alumno para distinguir mejor semanas similares.
- Se añade una prueba automatizada que confirma que revisar una bitácora guardada no modifica las jornadas del borrador actual.
- Se actualizan README, documentación de datos y matriz de pruebas para reflejar el nuevo flujo.

## 0.50.0-beta.21 · Documentación y adopción institucional · 2026-09-29

- Se reestructura el README para funcionar como portada real del repositorio: propósito, componentes, funciones, privacidad, desarrollo, estructura y rutas de documentación.
- Se crea `docs/README.md` como índice de documentación viva y se separa la documentación actual del historial acumulativo del CHANGELOG.
- Se añade `docs/IMPLEMENTAR_INSTITUCION.md` con una guía completa para incorporar otra escuela, configurar empresas o adaptar un formato institucional diferente.
- La guía distingue tres niveles de integración: catálogos, reglas/identidad institucional y adaptación completa del formato.
- Se documentan requisitos previos, campos institucionales, firmas, jornadas, PDF, Data Matrix, registro de entrega, pruebas, privacidad y criterios de aceptación.
- `docs/CATALOGOS.md` pasa a documentar formalmente los esquemas de escuelas y empresas, IDs estables, nombres cortos y límites de los datos publicados.
- `docs/ARQUITECTURA.md` se reescribe como descripción de la arquitectura actual, con capas, flujos, invariantes y reglas de compatibilidad.
- `docs/DATOS_Y_CACHE.md` se reorganiza por tipo de almacenamiento, respaldo, migración, Data Matrix y coincidencias aproximadas.
- `docs/PRUEBAS.md` se convierte en una matriz de verificación mantenible para generador, PDF, responsive, registro, escáner, catálogos, persistencia y Data Matrix.
- Se crea `docs/VERSIONADO.md`: todo cambio publicado en `main` debe incrementar versión, actualizar CHANGELOG, sincronizar archivos de versión, mantener documentación viva y ejecutar verificación.
- `CONTRIBUTING.md` incorpora flujo de ramas/PR, Definition of Done, reglas para cambios de formato y requisitos de documentación.
- `SECURITY.md` se amplía con alcance, reporte privado, datos que no deben publicarse y principios para dependencias y persistencia.
- La versión pública queda sincronizada como **0.50.0-beta.21**.

## 0.50.0-beta.20 · Registro de entrega · coincidencias aproximadas y edición · 2026-09-29

- El escáner mantiene primero la coincidencia exacta de nombre, especialidad y empresa.
- Cuando no existe coincidencia exacta, busca **posibles alumnos con diferencias pequeñas en el nombre** mediante distancia de edición.
- Las sugerencias nunca registran una entrega automáticamente: aparece una confirmación con el nombre encontrado y la persona debe indicar si corresponde al alumno.
- En Data Matrix v4 y v3, una sugerencia sólo se considera si especialidad y empresa siguen coincidiendo; esto reduce falsos positivos entre alumnos con nombres parecidos.
- La confirmación de una coincidencia se recuerda durante la sesión de escaneo para no preguntar de nuevo por el mismo código; un rechazo tiene un breve enfriamiento para evitar alertas repetidas mientras la cámara sigue viendo el mismo Data Matrix.
- Se añade acceso directo a **Editar alumno** desde la lista de una semana. La edición existente de Administrar base se conserva y usa el mismo formulario.
- Se agregan pruebas para el caso de una letra de diferencia y para impedir sugerencias cuando especialidad o empresa no corresponden.

## 0.50.0-beta.19 · Presentación del proyecto · Parte 5 · 2026-09-28

- Se corrige la carga de iconos de la landing: ahora se renderizan como **SVG inline dentro de React**, sin depender del componente visual de una librería externa en tiempo de ejecución.
- Se mantienen los iconos en botones, ventajas, sistemas, Data Matrix, flujo, privacidad, open source y colaboración.
- El nuevo componente local de iconos hereda `currentColor`, por lo que conserva correctamente los estados claros/oscuros y las animaciones CSS.
- La landing fuerza la activación del service worker pendiente cuando detecta una nueva versión, evitando quedarse atrapada mostrando una compilación anterior en caché.
- Al cambiar el controlador del service worker, la landing hace una única recarga para tomar los assets de la versión nueva.
- Se conservan React, parallax, progreso de scroll, relojes y microanimaciones con soporte para `prefers-reduced-motion`.

## 0.50.0-beta.18 · Presentación del proyecto · Parte 4 · 2026-09-28

- La landing de `/presentacion/` ahora se renderiza con **React 19** en lugar de HTML estático.
- Se aprovecha `@phosphor-icons/react` para incorporar iconografía consistente en ventajas, sistemas, flujo, Data Matrix, privacidad, colaboración y acciones.
- Se añaden microanimaciones discretas en iconos, flechas, botones y la imagen de ejemplo, sin volver a un diseño recargado.
- El hero incorpora un desplazamiento parallax muy suave controlado por scroll.
- La navegación incluye una barra de progreso de lectura de 2 px.
- Los relojes conservan su animación y la flecha de comparación añade un movimiento sutil.
- El flujo Crear → Entregar → Registrar → Reportar ahora muestra iconos específicos por paso.
- La sección institucional y los apartados de Privacidad/Open source incorporan iconos React reutilizables.
- Todas las animaciones respetan `prefers-reduced-motion`; en ese modo se desactivan parallax, relojes y microinteracciones.
- Se elimina el antiguo `src/presentation.js`; la lógica de animación, service worker y accesibilidad vive ahora en `src/presentation.jsx`.

## 0.50.0-beta.17 · Presentación del proyecto · Parte 3 · 2026-09-28

- Se elimina el monograma **B** de la navegación y se simplifica la identidad visual de la landing.
- La acción principal pasa a ser **Colaborar**, tanto en la navegación como en los principales CTA del proyecto.
- Se añade una sección de comparación temporal con relojes animados:
  - Alumno sin el sistema: **10–20 min aprox.** por bitácora.
  - Alumno con el sistema: **≈ 5 min** con datos precargados.
  - Escuela con registro manual: **1–1.5 h aprox.** por jornada de recepción.
  - Escuela con registro automatizado: **menos de 10 min aprox.** con base preparada y escaneo.
- Los tiempos se presentan explícitamente como **aproximaciones orientativas**, no como benchmark formal ni garantía.
- Se refuerza la autonomía del proyecto: estudiantes, docentes y planteles pueden proponer su escuela, empresa, catálogos o mejoras directamente mediante ramas y pull requests.
- Se mantiene la posibilidad de solicitar apoyo al creador como ruta secundaria.
- Se incorporan iconos lineales discretos en acciones y ventajas, conservando el diseño editorial sobrio.
- El CTA de GitHub prioriza contribuir y deja **Dar estrella** como segunda acción de apoyo.
- Los relojes respetan `prefers-reduced-motion` y quedan estáticos cuando el usuario reduce animaciones.

## 0.50.0-beta.16 · Presentación del proyecto · Parte 2 · 2026-09-28

- La landing pasa a un diseño **image-first**: `asset_landing.png` ocupa el hero desde la primera pantalla y el mensaje aparece directamente sobre la imagen.
- Se elimina gran parte del tratamiento visual basado en tarjetas, brillos y degradados para usar una composición más editorial, sobria y cercana a una página de producto.
- La sección para alumnos destaca creación desde teléfono, PC o iPad, historial local, menor riesgo de errores y datos precargados para evitar repetir información cada semana.
- La sección para escuelas explica estandarización del formato, facilidad para el alumno, prevención de cambios accidentales y control más rápido de entregas.
- La incorporación institucional ofrece dos rutas: colaborar directamente en GitHub mediante ramas y pull requests, o solicitar apoyo al creador para adaptar el flujo del plantel.
- Se añaden secciones explícitas de **Privacidad** y **Open source**.
- Se incorpora un CTA para **dar una estrella al proyecto en GitHub**.
- La navegación, tipografía y espaciado móvil se simplifican para mantener una presentación clara en iPhone, iPad y escritorio.

## 0.50.0-beta.15 · Presentación del proyecto · Parte 1 · 2026-09-28

- Se crea la subpágina **/presentacion/** como landing pública del proyecto Bitácora Dual 2026.
- El hero usa `public/Assets/asset_landing.png` y el mensaje **“Nunca fue tan fácil hacer una bitácora.”**
- La página explica el beneficio tanto para alumnos como para Vinculación y presenta el generador, el Registro de entregas y el sistema complementario de gestión y emisión de constancias.
- Se incorpora una sección dedicada al **Data Matrix**, usando `public/Assets/Asset_cont_matrix.png` como ejemplo real de una bitácora identificada.
- Se muestra el flujo completo: generar, recibir, controlar y reportar.
- Se añade una sección específica **“¿Quieres que tu institución pueda usar este sistema?”** con un proceso de integración por plantel: revisar el procedimiento, configurar catálogos y responsables, probar con una generación y documentar el uso.
- El diseño es responsive, usa safe areas en móvil, animaciones discretas y respeta `prefers-reduced-motion`.
- La landing se incluye como entrada de Vite y queda precargada junto con sus imágenes en el service worker.

## 0.50.0-beta.14 · Registro de entrega · Parte 14 · 2026-09-28

- Se añade el modo **Global de todas** dentro de Reporte de entregas.
- El PDF global usa una tabla tipo control escolar: una fila por alumno y una columna por semana.
- Cada alumno conserva un **mini Blobatar**, nombre, especialidad y empresa en la primera columna.
- Cada semana muestra su número y fecha inicial, con símbolo visual por estado: ✓ Entregado a tiempo, ! Entregado a destiempo y × No entregado.
- El reporte global se genera en A4 horizontal para aprovechar mejor el ancho.
- Cuando existen más de 15 semanas o más de 14 alumnos, la matriz se divide automáticamente en varias páginas sin perder encabezado ni leyenda.
- El encabezado mantiene plantel, generación dual, fecha de creación, versión del sistema y numeración de páginas.

## 0.50.0-beta.13 · Registro de entrega · Parte 13 · 2026-09-28

- Se añade **Reporte de entregas en PDF** con diseño institucional, preparado para imprimir o archivar.
- El reporte ofrece dos modos: **Listado simplificado** de una semana seleccionada y **Semana por semana** con el historial completo.
- Cada alumno aparece con su **Blobatar**, nombre, especialidad, empresa, estado, fecha/hora de registro y origen de la entrega.
- El encabezado del PDF incluye plantel, **generación dual**, fecha de creación, versión del sistema, periodo, fecha límite y estado de la semana.
- Cada sección incluye resumen de **Entregado a tiempo**, **Entregado a destiempo** y **No entregado**, numeración de páginas y total de alumnos de la base.
- Se añade el campo **Generación dual** a la configuración del registro y al archivo portátil JSON.
- El almacenamiento del registro pasa a esquema v5 y migra automáticamente las bases anteriores.
- El reporte se genera completamente en el navegador y no envía datos a un servidor.

## 0.50.0-beta.12 · Registro de entrega · Parte 12 · 2026-09-28

- La barra de filtros añade un selector explícito de **Entrega** con: Todos, Entregados a tiempo, A destiempo y No entregados.
- El filtro de entrega se puede combinar con especialidad, empresa, búsqueda y agrupación.
- Las tarjetas-resumen de los tres estados siguen funcionando como accesos rápidos y permanecen sincronizadas con el mismo filtro.
- El sonido de una lectura válida deja de usar el tono sintetizado y utiliza `public/Assets/asset_chime.mp3`.
- Los avisos de repetido y no coincide conservan sonidos diferenciados para no confundirlos con una entrega aceptada.
- El chime se precarga al abrir el registro y se añade a la caché del service worker para que también esté disponible después de la primera carga.
- Los cuatro filtros se reorganizan como 4 columnas en escritorio, 2 × 2 en móvil intermedio y una sola columna en iPhone estrecho.

## 0.50.0-beta.11 · Registro de entrega · Parte 11 · 2026-09-28

- Los tres estados pueden fijarse también de forma manual por alumno: **Entregado a tiempo**, **Entregado a destiempo** y **No entregado**.
- El cambio manual es explícito y no depende de la hora límite; el escaneo por cámara conserva el cálculo automático a tiempo/destiempo.
- La lista de alumnos puede filtrarse por **especialidad** y por **empresa**, además del estado y la búsqueda por texto.
- Se añade agrupación visual de alumnos por **especialidad** o por **empresa**, con contador por grupo.
- El origen de un registro distingue Cámara, Manual e Importado.
- La navegación de la semana en teléfono conserva iconos visibles y adopta botones compactos para Semanas, CSV, Cerrar/Reabrir y Escanear.
- Se corrige una regla heredada que ocultaba los iconos de la barra superior por debajo de 520 px.
- Los controles de filtro y estado manual están adaptados a iPhone/iPad con selectores de 16 px para evitar zoom automático de Safari.

## 0.50.0-beta.10 · Registro de entrega · Parte 10 · 2026-09-28

- Se corrige el caso identificado como **ZX-205**: el primer error genérico del ciclo de lectura ya no se considera fatal.
- Se reemplaza el bucle interno `reader.scan()` de ZXing por un bucle controlado por la aplicación que usa `reader.decode(video)` y puede recuperarse de fallos transitorios de Safari.
- `NotFoundException`, `ChecksumException`, `FormatException` y mensajes equivalentes se tratan como intentos normales sin código detectado.
- Los errores de fotograma/canvas de iOS se reintentan varias veces antes de mostrar **ZX-207**.
- Un error no reconocido debe repetirse tres veces consecutivas antes de mostrarse como **ZX-205** y el lector continúa intentando recuperarse después del aviso.
- El diseño del escáner en iPhone/iPad se simplifica: cámara más grande, encabezado más corto, barra inferior de una sola fila con **Salir / Foto / Terminar**, resultados ocultos durante el escaneo y errores como tarjeta compacta sobre los controles.
- Los detalles técnicos del error quedan plegados por defecto para evitar saturar la pantalla pequeña.

## 0.50.0-beta.9 · Registro de entrega · Parte 9 · 2026-09-28

- El escáner incorpora **códigos de error estables** para identificar en qué etapa falla el flujo: cámara (`CAM-xxx`), vista de video (`VID-xxx`), lector ZXing/BarcodeDetector (`ZX-xxx` / `BD-xxx`) e imagen (`IMG-xxx`).
- Los errores muestran código, área, etapa, mensaje para el usuario y detalle técnico separado.
- Se añade **Copiar diagnóstico**, que genera un reporte con versión, código, etapa, estado de cámara, stream, dimensiones de video, disponibilidad de ZXing, lector Data Matrix, BarcodeDetector y navegador.
- El diagnóstico no copia el contenido del Data Matrix ni el identificador real del dispositivo; sólo indica si existe un `deviceId`.
- El sistema registra el mismo código en consola para facilitar pruebas remotas.
- Se mejora el reintento de carga de ZXing: si existe un script previo sin global disponible, se reemplaza y se vuelve a cargar desde jsDelivr o unpkg con eventos observables.
- El diagnóstico incluye qué fuente cargó ZXing.

## 0.50.0-beta.8 · Registro de entrega · Parte 8 · 2026-09-28

- Se corrige un fallo de iPhone/iPad donde un error del decodificador podía cerrar inmediatamente un stream de cámara que sí había abierto correctamente.
- El arranque de cámara y el arranque del lector Data Matrix quedan separados: primero se confirma la vista de cámara y después se inicia ZXing.
- Se corrige una condición de carrera de Safari con `loadedmetadata`: los listeners se registran antes de asignar `srcObject` y se acepta `loadedmetadata`, `canplay` o `playing`.
- Si ZXing no está disponible al cargar la página, el registro vuelve a intentar cargarlo dinámicamente desde jsDelivr y luego unpkg.
- Un fallo de ZXing ya no apaga la cámara; la vista permanece activa y se informa por separado que el lector no pudo iniciar.
- La lectura desde imagen usa el mismo mecanismo de recuperación de ZXing.
- Los mensajes distinguen ahora entre **no se pudo abrir la cámara** y **la cámara está activa, pero el lector falló**.

## 0.50.0-beta.7 · Registro de entrega · Parte 7 · 2026-09-28

- El escáner pasa a un flujo **mobile-first** pensado principalmente para iPhone, iPad y otros dispositivos táctiles.
- En iOS la cámara ya no se abre automáticamente al entrar al lector: se activa con un toque explícito en **Activar cámara**, de modo que Safari puede conceder el permiso dentro del gesto del usuario.
- ZXing deja de administrar la apertura de cámara en iOS: el sistema abre primero el stream con `getUserMedia` y ZXing sólo analiza el video ya activo.
- Se usan restricciones de cámara simples con preferencia por la cámara trasera y una segunda tentativa genérica si el dispositivo rechaza `facingMode`.
- Se eliminó la aplicación automática de constraints de enfoque que podía fallar con tracks terminados en Safari/iOS.
- Al enviar Safari al fondo, bloquear el iPhone/iPad o cambiar de app, el stream se detiene de forma segura y pide reactivación al volver.
- Los errores de permiso, cámara ocupada, cámara inexistente e interrupción reciben mensajes diferenciados y botón **Reintentar cámara**.
- **Leer imagen** usa `capture="environment"` en móviles para permitir fotografiar el Data Matrix directamente con la cámara trasera.
- El modo escáner adopta una vista dedicada en móvil: cámara más grande, controles inferiores fijos con safe areas, botones táctiles de 44–48 px y diseño adaptable para orientación vertical/horizontal.
- Los campos usan 16 px en móvil para evitar el zoom automático de Safari al enfocarlos.
- La barra superior se compacta en iPhone/iPad con controles por icono y respeta `safe-area-inset-*`.

## 0.50.0-beta.6 · Registro de entrega · Parte 6 · 2026-09-28

- Se corrige la lectura real del Data Matrix: el lector carga explícitamente el bundle UMD de ZXing Browser, reduce el intervalo entre intentos y solicita enfoque continuo cuando la cámara lo permite.
- El Data Matrix adopta un payload más corto para facilitar la lectura por cámara y aumenta su tamaño físico en el PDF.
- El identificador incluye **nombre + especialidad + empresa + fecha inicial + fecha final** de la bitácora.
- Cada semana del registro guarda ahora su fecha final; los registros anteriores se migran calculándola a partir de la fecha inicial.
- El escáner puede recibir bitácoras de **varias semanas en una sola sesión** y las clasifica automáticamente por el periodo codificado.
- La hora real del escaneo se compara con la fecha y hora límite de la semana identificada, por lo que una entrega antigua queda marcada automáticamente como **Entregado a destiempo**.
- Se permite escanear entregas hacia semanas cerradas para conservar la recepción extemporánea; las correcciones manuales siguen bloqueadas mientras la semana permanezca cerrada.
- Se añade **Leer imagen** como método alterno de prueba/lectura desde una foto o captura del Data Matrix.
- Los Data Matrix de versiones anteriores siguen funcionando: si no incluyen periodo, se asignan a la semana seleccionada.

## 0.50.0-beta.5 · Registro de entrega · Parte 5 · 2026-09-28

Commit guía: `5f38e399`.

- El Subsistema de registro de entrega adopta **Sileo** para confirmaciones breves y conserva avisos dentro de la pantalla cuando requieren una acción del usuario.
- Los mensajes de archivo cargado, alumnos importados, altas, ediciones, eliminaciones, semanas, registros manuales y cierre de escaneo tienen jerarquía y redacción consistentes.
- El lector muestra estados visibles **LECTOR ACTIVO**, **REGISTRADO**, **REPETIDO** y **NO COINCIDE**, con iconos y estados visuales distintos.
- Los errores de cámara se muestran como avisos persistentes y dejan claro que el registro manual continúa disponible.
- El aviso **Nueva versión disponible** se rediseñó con título, texto secundario y el botón **Actualizar ahora**, también dentro de `/registro-entrega/`.
- Se conserva el diseño adaptable y el comportamiento con movimiento reducido.

## 0.50.0-beta.4 · Registro de entrega · Parte 4 · 2026-09-28

Commit guía: `b4900250`.

- El tutorial puede consultarse en cualquier momento como una ventana superpuesta, sin abandonar la semana, configuración o sesión actual.
- Durante el tutorial, el escáner ignora nuevas lecturas y reanuda el flujo al cerrarlo.
- El aviso de actualización del service worker funciona también desde la página independiente del registro.
- README incorpora acceso directo al Subsistema de registro de entrega.
- La FAQ explica qué es el Data Matrix, qué datos contiene, cómo funciona el registro, qué ocurre si cambian especialidad o empresa y por qué no debe taparse.
- El Data Matrix deja de identificar sólo por nombre: ahora codifica **nombre + especialidad + empresa** mediante un formato versionado.
- Los códigos anteriores que sólo contenían nombre siguen siendo compatibles cuando ese nombre no es ambiguo.
- Se aumentó la resolución de generación del Data Matrix y se mantuvo su renderizado sin suavizado para mejorar la lectura.

## 0.50.0-beta.3 · Registro de entrega · Parte 3 · 2026-09-28

Commit guía: `1617a67f`.

- La configuración general del registro se reduce al **plantel**.
- Especialidad y empresa pasan a ser datos individuales de cada alumno.
- El alta manual solicita nombre, especialidad y empresa.
- La importación Excel/CSV reconoce nombre, especialidad y empresa.
- Se elimina **Traer del generador** del alta inicial.
- Se simplifican bienvenida, tutorial y textos para reducir ruido visual.
- Los archivos del esquema anterior se migran conservando escuela, especialidad y empresa.
- La exportación CSV semanal incluye especialidad y empresa por alumno.

## 0.50.0-beta.2 · Registro de entrega · Parte 2 · 2026-09-28

Commit guía: `d9d03505`.

- `registro-entrega` pasa a ser una página independiente y deja de formar parte del menú principal del generador.
- Si todavía no existe una base o semana, la entrada muestra dos tarjetas: **Tutorial** e **Ingresar**.
- Se añade un tutorial interactivo por tarjetas y un flujo de configuración simplificado.
- Se corrige el Data Matrix en el renderizador que realmente genera el PDF del sistema heredado.
- La descarga del PDF se bloquea con un aviso si el identificador no pudo generarse.
- El cuadro industrial del lector compensa el recorte de la cámara para seguir mejor la posición real del Data Matrix.
- Se añaden resumen semanal, porcentaje de avance, filtros por estado, cierre/reapertura y exportación CSV.

## 0.50.0-beta.1 · Registro de entrega · Parte 1 · 2026-09-28

Commit guía: `13e3b214`.

- Se incorpora el primer **Subsistema de registro de entrega**.
- Base local de alumnos con Blobatar, alta manual e importación de XLSX/XLS/CSV.
- Semanas con fecha límite y estados automáticos **Entregado**, **Entregado a destiempo** y **No entregado**.
- Registro de fecha, hora y origen de cada entrega.
- Archivo portátil JSON y copia en almacenamiento local del navegador.
- Escaneo Data Matrix continuo para registrar varias bitácoras sin cerrar la cámara entre lecturas.
- Sonido de lectura, cuadro de detección y tratamiento de códigos desconocidos o repetidos.
- Cola de lecturas que se confirma al terminar la sesión.
- Primera integración del Data Matrix en la bitácora generada y pruebas automatizadas del registro.

## 0.49.0-beta.3 · Anti-fool upgrade · Parte 3

- La sección de firma del alumno se despliega automáticamente sólo la primera vez; después del primer guardado queda plegada y conserva en caché si la firma genérica quedó activada o desactivada.
- El perfil del avatar también recuerda empresa, responsable que autoriza, instructor formador y preferencias recurrentes; el contenido de las jornadas queda fuera del perfil.
- El menú del perfil se simplificó en secciones de Escuela, Dual y Preferencias, con un editor compacto integrado al diseño existente.
- El perfil local del avatar ahora también guarda y permite editar plantel, especialidad, semestre o grado, grupo, horario y área común como información predeterminada.
- Los valores personales de horario y área tienen prioridad al crear nuevas jornadas; cuando no existen, se conservan los presets de cada empresa.
- La ampliación mantiene `bitacora_profile_v1`, conserva perfiles anteriores que sólo tenían nombre y no modifica los registros guardados.
- Nueva opción en **Revisión y PDF** para agregar una firma genérica del alumno cuando todavía no tenga una firma definida.
- La firma usa únicamente el nombre del estudiante y se renderiza en azul tipo tinta; no genera firmas para Vinculación, asesor, empresa ni instructor.
- La preferencia se guarda con el borrador y con cada registro, y aparece tanto en la vista previa como en el PDF.
- Avisos de entrega actualizados para recordar que la firma genérica debe ser aceptada por el plantel o la empresa cuando exista un requisito de firma autógrafa.
- Pruebas automatizadas para la interfaz, persistencia y cambio de render del PDF.

## 0.49.0-beta.2 · Anti-fool upgrate · Parte 2

- Corrector de español en actividades y justificaciones: sugerencias opcionales, una palabra a la vez, sin cambiar el texto automáticamente. Usa nspell en un trabajador separado; el diccionario se carga al pedir la revisión y queda disponible sin conexión tras su descarga.

- Nombre y Blobatar después de Descargar PDF, en una barra más ancha en escritorio. En móvil, logo y ayuda arriba; descarga y perfil juntos debajo, sin estirar la barra por nombres largos.
- Descargar PDF guarda automáticamente la bitácora validada en el historial; repetir la descarga actualiza el mismo registro.
- Bienvenida de primera visita con lenguaje juvenil y botones Ver tutorial / Saltar tutorial. La decisión se recuerda al completar o saltar el recorrido.


## 0.49.0-beta.1 · Anti-fool upgrate · Parte 2

- Registra la semana pide martes, entrada y salida; valida fecha y horario antes de generar o reemplazar jornadas.
- Markdown sigue encendido y puede desactivarse en Más opciones. La edición manual se conserva.
- Registros guardados y Respaldo de información son desplegables; guardar confirma con Sileo y los deja plegados.
- Sileo también cubre avisos breves del sistema. Las confirmaciones y recomendaciones extensas mantienen sus ventanas.
- Ventanas, créditos, cambios de paso y desplegables tienen transiciones breves, con respeto a movimiento reducido.
- Virtual Insanity conserva el audio, movimiento y créditos: se activa con jamiroquai, Virtual Insanity en el nombre o la frase en una actividad. Incluye botón para terminar; se conservan todos los disparadores de créditos.
- Perfil local con Blobatar: recuerda el nombre para nuevas bitácoras, permite cambiarlo u olvidarlo y no recuerda palabras de easter eggs como nombres.
- `shortName` opcional en escuelas y empresas para firmas, con nombre completo como respaldo.
- `instructorEnabledByDefault` por empresa, activo en COCYTIEG; abrir registros respeta la opción guardada.
- FAQ con lenguaje más directo y CONTRIBUTING con botones de edición, campos y ejemplos de cada JSON.


## 0.48.0-beta.2 · Anti-fool upgrate — corrección del rediseño

- Se recuperan el diseño de Beta 0.47, la FAQ, el tutorial guiado, los avisos, créditos e interacción Virtual Insanity.
- Vuelven los controles originales de jornadas, líneas disponibles, historial y responsables de TecNM.
- Se elimina la pantalla Catálogos: la configuración se edita en los JSON del repositorio.
- Sileo queda reservado a una importación de respaldo completada, con carga diferida.
- La vista previa agrupa cambios y evita dibujar cuando está oculta; la resolución del PDF no cambia.
- Se recuperan una sola vez el borrador y el historial de beta.1 sin borrar sus datos de origen.
- Importar conserva los registros actuales y valida el archivo antes de escribir. Regenerar jornadas con actividades pide confirmación.
- React conserva una frontera de compatibilidad con el controlador original. Se revierte la sustitución visual completa de beta.1.


## [0.48.0-beta.1] · Anti-fool upgrate · 2026-09-17

Continúa en beta. El nombre de esta actualización se conserva tal como fue solicitado.

### Añadido

- React + Vite en el generador y en las preguntas frecuentes.
- Editor local de escuelas, empresas, representantes, instructores, horarios, especialidades, semestres y grupos.
- Archivos JSON independientes para modificar los catálogos predeterminados.
- Sileo para notificaciones de acciones, advertencias y deshacer.
- Validación contextual de campos, fechas repetidas, semana de martes a viernes, horas inválidas y justificaciones.
- Respaldo versionado de historial, borrador y catálogos; importación aditiva con confirmación y tratamiento de colisiones de identificadores.
- Búsqueda en el historial y recuperación de eliminaciones mediante Deshacer.
- Recuperación de almacenamiento incompatible sin sobrescribirlo automáticamente.
- Service worker con caché por compilación, aviso de actualización y limpieza limitada a los recursos de la aplicación.
- Pruebas automatizadas y verificación en pull requests antes del despliegue.
- Ruta de mantenimiento `qa/responsive.html` para revisar la aplicación real a 390, 768 y 1024 px.
- Documentación de arquitectura, datos, catálogos, validación y contribuciones.

### Mejorado

- Controles táctiles, campos de 16 px, diseño adaptable, espacios seguros de dispositivos móviles y vista previa ampliable.
- Ayuda por etapa disponible sin bloquear el formulario; navegación libre para corregir datos.
- Autoguardado con aviso de fallo, guardado al ocultar/cerrar la página y migración de las claves de la beta 0.47.
- Cambiar empresa conserva las jornadas existentes y avisa que sus horarios deben revisarse.
- Cambiar semana pide confirmación si existen actividades. Abrir otra bitácora o iniciar una nueva conserva el borrador anterior en el historial.
- Los nombres legales cortos producen una sugerencia, sin bloquearlos.
- Ajuste del ancho de encabezados y nombres en PDF; las palabras largas se dividen dentro de la celda. Se impide exportar cargos que rebasan el espacio de firmas.
- Compilación con recursos de nombre único para evitar versiones antiguas mezcladas.

### Conservado

- Encabezado, A4 horizontal, cuatro jornadas, Markdown básico, firmas y recomendaciones de entrega.
- Empresas, autoridades e instructores precargados, incluidos los del TecNM.
- Ejemplos y contenido académico del FAQ.
- Créditos, foto, enlace de GitHub, frase y nombres ocultos, incluido `uwu`.
- Referencia de Virtual Insanity y audio disponible por activación manual, respetando las preferencias de movimiento. La antigua animación que desplazaba toda la página se sustituye por un panel accesible.

### Cambios de funcionamiento

- La ayuda de primera visita pasa de superposiciones que recorrían la pantalla a instrucciones junto a cada etapa.
- Ya no se inserta una bitácora personal de ejemplo en historiales nuevos. Los historiales anteriores se recuperan.
- El texto que excede el espacio no se elimina ni se rechaza al escribir: se conserva y se bloquea la descarga hasta corregirlo.
- GitHub Pages requiere compilar; abrir `index.html` como archivo ya no ejecuta el programa. Para trabajar localmente usa `npm run dev`.
- Los catálogos locales no se publican ni se sincronizan automáticamente.

## Beta 0.47 y anteriores

La versión anterior contenía el generador en un solo HTML. Incluía el asistente, tutorial guiado, FAQ, catálogo TecNM, horarios por empresa, borrador automático, firmas autógrafas y PDF de una página.

Se conserva el [historial de notas anteriores](docs/release-history.html). El código previo permanece en el historial de Git.
