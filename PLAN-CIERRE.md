# Plan de cierre — Dédalo

## 1.0.0
- [x] Proyectos múltiples, actos, escenas lineales, diálogo, misiones, narrativa ambiental, eventos de sistema y desenlaces.
- [x] Biblia narrativa de personajes, relaciones, voz, motivación, elementos del mundo y mecánicas; copia entre proyectos.
- [x] Variables, reglas de entrada, condiciones y consecuencias por transición, simulación y retroceso.
- [x] Análisis estructural y de estados alcanzables, desenlaces, bloqueos y aparición de personajes marcados como no vivos.
- [x] Guardado local, borrador de escena, JSON con validación previa y combinación, informe Markdown.
- [x] Componentes PWA-Standards: tema, instalación, compartir QR, contacto, actualización y preparación sin conexión, descripción de manifiesto y versión.
- [ ] Integración de Firebase opcional, reglas por usuario y sincronización. No habilitar facturación.
- [ ] Biblia compartida mediante referencias vivas y colaboración (actualmente copia independiente).
- [ ] Gráfico interactivo de nodos y conexiones, edición visual de orden, formato de diálogo y exportación de guion configurable.
- [ ] Condiciones agrupadas OR/AND, disparadores independientes de escenas, mayor expresividad de mecánicas y narrativa emergente.
- [ ] Auditorías semánticas manuales, rutas testigo, análisis de estados más detallado.
- [ ] Validar con un proyecto real del usuario (Atención Hirviendo) y antes de Global Game Jam Rosario; no se incluyó su guion sin los archivos de origen.
- [ ] Validación funcional de navegador y Android/iOS, reapertura offline, actualización entre versiones y accesibilidad.
- [ ] Autorizar canales directos de contacto si corresponde.

Decisiones: local-first, sin API de IA, estados explícitos mediante variables; la simulación recorre escenas y transiciones, no ejecuta un juego completo. Los actos pueden reordenarse; los objetivos y disparadores son notas de diseño. El análisis explora hasta 2500 estados y no prueba imposibilidad si alcanza el límite. Un personaje no vivo no implica necesariamente un error (puede ser un recuerdo).

Comprobaciones iniciales: 7 pruebas unitarias correctas; control estático PWA, sintaxis JS y verificación de IDs HTML correctos. El navegador local de pruebas no está disponible. Pendiente validar el flujo funcional en navegador y en dispositivos reales.

## 1.1.0
- [x] Editor especializado de conversaciones, réplicas, silencio y desenlaces; calidad canónica, regular, mala y personalizada.
- [x] Paciencia configurable, orden aleatorio independiente de preguntas y respuestas, temporizador opcional, simulación con retroceso y exportación Markdown.
- [x] Vínculos de personajes y mapa para repartos pequeños; tipos Secreto narrativo y Nota de autor.
- [x] Validación de dos guiones reales mediante archivos JSON privados (no forman parte del repositorio).
- [ ] Integrar conversaciones en el grafo general de escenas, motor de mecánicas simultáneas, seguimiento de pistas con referencias a escenas, exportación específica para Construct y edición de vínculos existentes.
- [ ] Verificar el flujo de edición en Android y navegador real.

## 1.1.1
- [x] Resumen de importación con recuento independiente de proyectos, escenas y conversaciones, compatible con archivos anteriores.

## 1.1.2
- [x] Mapa de vínculos filtrable por personaje, incluyendo fichas sin conexiones; listado de reparto completo.
- [x] Importación opcional para ampliar la biblia de proyectos coincidentes, sin duplicarlos ni sobrescribir diálogos o fichas editadas.

## 1.2.0
- [x] Seis categorías de canon independientes de la calidad de una respuesta, estado sin clasificar, datos narrativos, fuente y personajes relacionados.
- [x] Filtro por categoría, personaje y búsqueda; acceso desde cada ficha.
- [x] Compatibilidad con archivos anteriores, exportación JSON y Markdown, copia y ampliación sin sobrescribir información editada.

## 1.2.1
- [x] Secciones plegables, fichas compactas y paginación en listas extensas; búsqueda de personajes.
- [x] Distribución de relaciones sin colisión de cajas, nombres multilínea y contenedor de desplazamiento.
- [ ] Verificación visual en navegador real y dispositivos; las pruebas unitarias verifican geometría y paginación.

## 1.2.2
- [x] Simulación de conversaciones desde Simular, selector en proyectos mixtos, sin exigir escena inicial.
- [x] Auditoría de paciencia, respuestas/silencio y desenlaces alcanzables; informe exportado y resultados por conversación.
- [x] Pruebas de equivalencia con enumeración de rutas cortas, casos sin preguntas, orden aleatorio y proyectos mixtos.

## 1.3.0
- [x] Tipificación editable y compatible con vínculos libres existentes: progenitor/a, hermano/a, cónyuge, pareja.
- [x] Deducciones de parentescos (hijos, hermanos por progenitor común, abuelos, nietos, tíos, sobrinos, primos, cuñados, suegros y yernos/nueras), reversibilidad y procedencia visible.
- [x] Tratamientos gramaticales opcionales sin inferir género por nombres. Herencia de secretos; sin modificar escenas, guiones ni guardar deducciones como afirmaciones del autor.
- [x] Filtro de inferencias en mapa, listado explicativo, edición de vínculos y exportación Markdown.
- [ ] Registrar desde la interfaz los vínculos verificables de los personajes reales del usuario; los datos de navegador no existen en el repositorio y no se sobrescriben.
- [ ] Edición formal de parentescos adoptivos, por afinidad o familias reconstituidas; parentescos de más de tres generaciones y advertencias de contradicciones.
- [ ] Pruebas manuales de navegador y móvil para el mapa con 38+ personajes.

## 1.4.0
- Registro editorial de cabos sueltos, evidencias, personajes y escenas asociadas, con estados pendiente / abierto deliberadamente / resuelto.
- No se realiza detección semántica automática; la auditoría destaca pendientes registrados y no presume que un hilo abierto sea un error.


## 1.4.1

- Reparación del detector de pistas: los escapes de las expresiones regulares estaban duplicados. Detecta salud, competencia y otros patrones, incluidas palabras acentuadas y saltos de línea.
- Migración de borradores antiguos, transacción local de archivo/borrador, bloqueo de sobreescritura si la clave cambió en otra pestaña, recuperación con versiones independientes y rescate ante errores.
- Copias JSON fechadas con borradores y SHA-256, compatibilidad con copias previas; protección de almacenamiento solicitada por la persona.
- Pruebas de regresión sobre almacenamiento ficticio y guion de prueba de Chromium con la interfaz real. No se modificaron ni se verificaron datos personales de usuarios.
