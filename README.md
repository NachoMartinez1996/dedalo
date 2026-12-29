# Dédalo · Estudio de narrativa interactiva

PWA en español para construir proyectos narrativos de videojuegos y otros medios. Autor: Ignacio Martinez. No requiere cuenta, servidor o API de IA. Incluye una demostración original editable, El archivo de la niebla.

## Flujo de trabajo
1. Creá un proyecto y completá su premisa y mundo.
2. Definí actos, personajes, lugares, objetos, facciones, trasfondo y mecánicas.
3. Creá escenas lineales, ambientales, diálogos, misiones, eventos o desenlaces. Elegí la escena inicial. Una transición representa avance lineal; varias permiten alternativas. Los objetivos y disparadores son notas de diseño, no un motor de tiempo real.
4. Opcionalmente definí variables booleanas, numéricas o de texto. Las condiciones son conjunciones (AND), se evalúan antes de entrar en una escena y antes de elegir una transición. Las consecuencias se aplican en el orden definido: primero las de la transición y después las de entrada en el destino. Podés asignar, sumar o invertir un booleano.
5. Simulá recorridos y retrocedé sin modificar el guion. Analizá la coherencia: conectividad estructural, estados (hasta 2500), transiciones no alcanzadas, desenlaces, callejones y aparición de personajes marcados como no vivos (si se asocia una variable booleana).
6. Exportá un proyecto o todo el archivo JSON; importá combinando o reemplazando con copia previa. Exportá un informe Markdown que incluye guion, condiciones y consecuencias. Copiá la biblia narrativa de otro proyecto sin vinculación automática.

Los recorridos no comprobados en un análisis truncado no se consideran imposibles. La auditoría no entiende semánticamente el guion; las alertas son indicios, no veredictos.

## Datos y privacidad
Guardado local por dispositivo (localStorage); borrador automático por proyecto para una escena. Exportá copias regularmente. Firebase y colaboración simultánea todavía no se implementan. No hay datos de contacto privados publicados. GitHub Issues requiere cuenta y conexión; copiar mensajes no requiere cuenta. Los enlaces externos necesitan conexión.

## Desarrollo
Servir mediante HTTP local (`python -m http.server 8000`) o GitHub Pages. `npm test`, `python tools/check_pwa.py .`. Ver PLAN-CIERRE.md.

## Conversaciones (1.1.0)
La pestaña Conversaciones permite editar preguntas, opciones con réplicas, clasificación canónica/regular/mala/personalizada, reacción al silencio y tres desenlaces. Cada conversación tiene paciencia inicial, costes editables, umbral canónico (los valores positivos inferiores llevan al regular; cero termina la conversación), orden aleatorio y temporizador opcional. Las simulaciones son independientes del grafo de escenas: no ejecutan la tetera ni otras mecánicas simultáneas. Retroceder reinicia el temporizador de la pregunta. Se guardan borradores locales. Exportación de conversaciones a Markdown y archivo completo JSON.
La biblia incorpora vínculos de personajes con mapa y listado, y elementos de tipo secreto, relación o nota de autor. No se publican los guiones privados del autor.

## Clasificación narrativa (1.2.0)
En Biblia narrativa → Elementos y datos del universo, creá un dato narrativo o editá cualquier elemento. Cada registro puede tener una categoría independiente: canon explícito, implícito, revelado en rutas alternativas, inferencia, hipótesis o no canónico. Sin clasificar es el estado neutro de los archivos anteriores. Añadí una fuente y asociá los personajes relevantes; filtrá por categoría, personaje o búsqueda. Separá afirmaciones de distinta certeza en datos independientes; la clasificación no modifica la calidad de las respuestas ni la simulación. Se conserva en JSON, en la copia de biblia y en el informe Markdown. La ampliación de biblia conserva datos editados y completa metadatos solo si el contenido coincide.

## Navegación compacta (1.2.1)
La biblia se organiza en secciones plegables de universo, personajes, relaciones y elementos. Las fichas se abren individualmente a ancho completo; las listas extensas muestran 12 registros por página, con búsqueda de personajes y filtros existentes de canon. Actos, escenas, conversaciones, variables, incidencias y listas de vínculos también se pueden plegar o recorrer por páginas. Los mapas centrados en un personaje usan columnas separadas sin superposición de nodos, nombres en varias líneas y desplazamiento dentro del contenedor. Los textos íntegros no se recortan.

## Simulación y coherencia de conversaciones (1.2.2)
Simular detecta si el proyecto tiene escenas, conversaciones o ambas, y muestra el modo correspondiente. Elegí una conversación para probar su paciencia, respuestas, réplica al silencio, orden, temporizador y desenlaces desde la misma pestaña. El editor de conversaciones conserva su acceso directo. Los proyectos mixtos permiten elegir el motor; no enlazan automáticamente escenas y conversaciones. El análisis de coherencia muestra resultados independientes para cada motor: en conversaciones comprueba alcance de preguntas, textos de réplicas y desenlaces alcanzables según los costes y umbrales. Como los costes no son negativos, los desenlaces posibles no dependen del orden aleatorio de preguntas; se comprueban por conjuntos de paciencia sin enumerar permutaciones. El informe Markdown incluye ambos análisis. No sustituye la revisión literaria del canon, ni ejecuta mecánicas externas.

## Parentescos deducidos (v1.3.0)
En **Biblia narrativa → Mapa de relaciones**, elegí un vínculo tipificado (progenitor, hermano, cónyuge, pareja) para generar automáticamente relaciones derivadas: hijos, hermanos que comparten al menos un progenitor, abuelos, nietos, tíos, sobrinos, primos, cuñados, suegros, yernos y nueras. Los vínculos libres anteriores no se convierten en parentesco por palabras o nombres: editá el tipo cuando tengas certeza. Podés editar vínculos y elegir si mostrar las deducciones. Cada resultado identifica los vínculos que lo fundamentan y hereda la clasificación de secreto si una premisa lo es. **No** crea nuevas relaciones explícitas ni modifica escenas o diálogos. Las relaciones familiares se deducen de vínculos confirmados; no se presume que el cónyuge de un progenitor también sea progenitor, ni se deduce padrastro/madrastra, parentesco por una mera pareja o hermandad plena a partir de un único progenitor compartido. El tratamiento masculino, femenino o neutro se configura de manera opcional en cada personaje, sin inferirlo del nombre. El mapa y las exportaciones incluyen las deducciones con justificación.

## Cabos sueltos narrativos (1.4.0)
La pestaña Cabos sueltos permite anotar acontecimientos planteados, tipos, estado (pendiente, deliberadamente abierto o resuelto), desenlace o decisión, fuente, personajes y escenas asociadas. El informe de coherencia contabiliza y lista hilos pendientes; el informe Markdown incluye todos los registros. El seguimiento es editorial, no interpreta automáticamente la semántica de los diálogos; no supone que un final intencionalmente abierto sea un error. Se conserva en JSON y almacenamiento local con compatibilidad retroactiva para archivos sin `threads`.

### Búsqueda de pistas
El botón «Buscar posibles cabos en el guion» examina texto de escenas y conversaciones mediante expresiones regulares para localizar menciones a enfermedades, torneos, promesas, viajes, conflictos y misterios. Los hallazgos son sugerencias revisables, no inferencias semánticas ni canon: pueden proceder de respuestas alternativas, quedar resueltos en otra escena o ser falsos positivos. El autor decide si registra cada pista.


## Recuperación de borradores y archivos (1.4.1)

- Las escenas y conversaciones sin aplicar se guardan junto con el archivo local, sin exigir que los campos estén completos. Se incorporan los borradores anteriores al formato actual sin borrar las claves originales.
- El guardado del registro y la eliminación de su borrador se realizan en una misma escritura confirmada. Si el navegador rechaza la escritura, conservá el cuadro abierto o usá **Exportar archivo con borrador** para guardar el texto que todavía está en memoria.
- **Copias de seguridad → Exportar archivo completo** incluye ambos tipos de borrador y fecha de la copia. Se calcula SHA-256 del contenido; la importación comprueba su integridad antes de modificar los proyectos. Los JSON anteriores siguen siendo compatibles.
- Si se importan dos versiones distintas de un proyecto o borrador, se conservan de forma independiente. Reemplazar conserva los proyectos que tienen borradores pendientes. Si una escena o conversación guardada cambió después de crear su borrador, recuperarla crea una copia del registro en vez de sobreescribirlo.
- Si el archivo local no puede abrirse, se bloquean las escrituras normales y aparece **Descargar archivo de rescate**. Cuando hay registros legibles, se conservan para exportar. Importar una copia válida conserva primero el texto original dañado. Un archivo de rescate preserva los fragmentos dañados para revisión; no garantiza la reconstrucción automática de contenido perdido.
- Desde Copias de seguridad se puede solicitar almacenamiento persistente. El navegador puede negarlo; aun cuando lo conceda, las copias fuera del navegador siguen siendo necesarias.

Las pruebas incluyen rechazo de escritura por cuota, corrupción, reimportación, cambios de otra pestaña y recuperación de borradores incompletos. No requieren cuentas ni servicios remotos.
