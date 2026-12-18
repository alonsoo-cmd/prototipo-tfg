# Plan de implementación — Edurance (prototipo TFG)

- **Fecha de la revisión:** 16 de noviembre de 2026
- **Alcance:** corrección de fallos + rediseño visual (minimalista, sin aspecto de "web generada por IA")
- **Estado del código revisado:** rama `main` con cambios sin confirmar (ver Fase 0). Los números de línea se refieren a ese estado y pueden moverse.

## Cómo leer este plan

- Las fases van en orden. Cada una se puede fusionar por separado.
- Esfuerzo: **S** (menos de 1 h), **M** (1-3 h), **L** (más de 3 h). Son estimaciones.
- Cada tarea indica el archivo y cómo comprobar que está hecha.
- Marca `[x]` según avances.

## Decisiones (✅ aprobadas el 16 nov 2026: todas según la propuesta)

| # | Decisión | Decidido | Afecta a |
|---|---|---|---|
| D1 | Calendario de la preparación | Inicio el **lunes 14 sep 2026**. Así la semana 12 es 30 nov – 6 dic y termina el día de la Media Maratón. | 1.2 |
| D2 | "Hoy" del prototipo | Fecha fija de demostración (**4 nov 2026**, semana 8), no la fecha real. Los datos son estáticos y así la demo no cambia según el día. | 1.2 |
| D3 | Página "Buscar entrenador" | Darle una entrada visible (ahora no se puede llegar a ella). La alternativa es borrarla. | 1.6 |
| D4 | Color de acento único | **Lima** (ya es el del logo y el menú). El azul de los botones desaparece. | 4.1 |
| D5 | Tipografía | Una sola sans (DM Sans) + **JetBrains Mono** para cifras. Se elimina Manrope. | 4.2 |
| D6 | Navegación con URL (`#/diario`) | Hacerlo: ahora recargar devuelve siempre a Inicio y el botón "atrás" no funciona. | 2.5 |

---

## Fase 0 — Asegurar el trabajo actual (S) · HACER PRIMERO

**Problema:** hay unos 20 archivos modificados y unas 20 rutas nuevas sin confirmar en `main` (entre ellas `src/state/`, `src/domain/`, `src/routes/AppRoutes.jsx` y `src/components/journal/`). Si se pierde el disco, se pierde esa parte. Además, cada `push` a `main` despliega en AWS.

> **Actualización 16 nov:** el estado ya se confirmó y subió en `cbb2e74 "Actualización"`, que además incluyó ~35 archivos de `.playwright-mcp/`.

- [x] 0.1 Añadir `.playwright-mcp/` a `.gitignore` y sacarla del repositorio con `git rm -r --cached .playwright-mcp`.
- [x] 0.2 ~~Confirmar el estado actual en un commit propio~~: ya hecho en `cbb2e74`.
- [x] 0.3 Crear la rama `rediseno` y trabajar ahí. No se despliega nada hasta fusionar en `main`.

**Comprobación:** `git status` limpio y `git branch --show-current` devuelve `rediseno`.

---

## Fase 1 — Fallos funcionales y de datos

### 1.1 El scroll no vuelve arriba al cambiar de página (S)
- **Visto:** tras bajar en Inicio y pulsar Diario, la página abre con el título cortado (`scrollY` se queda en 145).
- **Archivo:** `src/routes/App.jsx`.
- **Cambio:** `useEffect(() => window.scrollTo(0, 0), [page, role])`.
- [x] Hecho · **Comprobación:** bajar en cualquier página, navegar y ver el título completo.

### 1.2 Fechas incoherentes: hay cinco calendarios distintos (M)
- **Visto:**
  - Inicio y Diario dicen "Lunes 21 oct", pero el 21 oct 2026 es miércoles.
  - En Datos, la cabecera "Semana 12 · 18 — 24 nov" contiene filas del 9 al 15 nov.
  - El modal del diario dice "Lunes 16 nov" (fecha real) para el entreno que Inicio sitúa el 21 oct.
  - La preparación acaba el 24 nov y la carrera objetivo es el 6 dic.
- **Origen:** cada archivo calcula las fechas con su propia fecha base.

| Archivo | Línea | Fecha base |
|---|---|---|
| `src/components/ui/WeekTimeline.jsx` | 24-25 | semana 8 = 21 oct 2026 |
| `src/pages/athlete/Diary.jsx` | 18 | semana 8 = 21 oct 2026 |
| `src/pages/coach/preparation/preparationUtils.js` | 7 | semana 8 = 21 oct 2026 |
| `src/pages/coach/preparation/preparationUtils.js` | 62 | semana 1 = 8 sep **2025** |
| `src/pages/coach/preparation/preparationUtils.js` | 72 | año "2026" escrito a mano |
| `src/data/trainingHistory.js` | 120 | semana 1 = 24 ago 2026 |
| `src/data/groupHistory.js` | 9 | semana 1 = 24 ago 2026 |

- **Cambio:**
  - [x] Crear `src/domain/calendar.js` con `PREPARATION_START`, `DEMO_TODAY`, `weekMonday(n)`, `weekRange(n)`, `currentWeek()` y `today()` (según D1 y D2).
  - [x] Sustituir las siete líneas de la tabla por esas funciones.
  - [x] Sustituir `new Date()` por `today()` en `Dashboard.jsx:46`, `Diary.jsx:125`, `DataPage.jsx:34`, `dataStats.js:80`, `trainingHistory.js:45` y `groupHistory.js:11`. No tocar `DatePicker.jsx` ni `CoachExperienceSection.jsx` (ahí la fecha real es correcta). *(7 dic → 17 dic: el selector de fechas objetivo pasa al hoy del prototipo en la 5.3b; CoachExperienceSection sigue con la fecha real.)*
  - [x] Quitar el `8` fijo de `useAppState.js` (`useState(8)`) y de las llamadas `getWeekDateRange(…, 8)` en `DataSection.jsx:134` y `DiaryAveragesModal.jsx:42`.
- **Comprobación:** la semana 12 muestra 30 nov – 6 dic en Inicio, Diario, Datos y Preparaciones, y todos los "Lunes" caen en lunes.
  - [x] Además: otros `8` fijos (`PreparationPage`, `CoachHome`, `PhasesSummaryModal`, valores por defecto de `WeekTimeline`), las 12 semanas del plan copiaban `date: 21…27` de la semana modelo, y los textos de reserva `'oct'`/`OCT`. Se elimina `formatWorkoutDate` (no se usaba).

### 1.3 Plantillas con ritmos imposibles (S)
- **Visto:** "Rodaje · 34 min · 11,5 km" (2:57/km), "Tirada larga · 32 min · 14,9 km" (2:09/km), "Cuestas · 52 min · 3,8 km".
- **Origen:** `src/data/workoutTemplates.js:28-32` genera minutos y kilómetros por separado.
- **Cambio:** calcular los km a partir de los minutos y un ritmo por tipo (por ejemplo rodaje 5:00/km, series 4:00/km, bici 2:15/km).
- [x] Hecho · **Comprobación:** ningún ritmo de carrera por debajo de 3:00/km en Entrenamientos.

### 1.4 Historial de ejemplo poco creíble (M)
- **Visto:** rodaje suave a 166 ppm y series a 149 ppm; todas las semanas 7/7 completadas; mismas notas y mismo RPE cada semana; competición todos los sábados con RPE 10.
- **Archivo:** `src/data/trainingHistory.js`.
- **Cambio:**
  - [x] FC media según el tipo de sesión (rodaje < umbral < series < competición).
  - [x] Alguna sesión "a medias" o "no realizada" por semana.
  - [x] Competición solo en semanas de competición.
  - [x] Dos o tres notas distintas por tipo.
- **Comprobación:** en Datos, ningún rodaje tiene más FC que unas series de la misma semana.
  - [x] Además: competiciones en las semanas 5 (10 km), 8 (cross universitario) y 12 (Media Maratón, domingo); RPE por tipo; la tirada larga es la sesión más larga; las sesiones no realizadas tienen 0 km y las sesiones a medias, el 55 %. `groupHistory.js` usa la misma regla de estados.
  - [x] Pendiente menor: Datos dice "Incompleto" y el resto de la app "A medias".

### 1.5 El editor de plantillas guarda formularios vacíos (S)
- **Visto:** al pulsar "Guardar entrenamiento" sin rellenar nada se crea "Entrenamiento · 0 min · 0 km · 0 TR".
- **Archivo:** `src/components/workouts/WorkoutEditor.jsx` (función `submit`).
- **Cambio:** tipo obligatorio y duración mayor que 0 (salvo Descanso), con mensaje de error como el del bienestar en Inicio.
- [x] Hecho · **Comprobación:** guardar vacío muestra el error y no crea la tarjeta.

### 1.6 "Buscar entrenador" es inaccesible (S-M, según D3)
- **Visto:** `activePlan` empieza en `true` y en todo el código solo existe `setActivePlan(true)` (`Diary.jsx:76`). Nunca se llega a `FindCoach`, ni al formulario de solicitud, ni al aviso de solicitud enviada.
- **Cambio propuesto:** enlace "Buscar entrenador" en Perfil → Preparación, o un interruptor "Sin preparación" en el modo demostración.
- [x] Hecho · **Comprobación:** se llega a la página con el ratón, se envía una solicitud y aparece el aviso.
  - Decisión (16 nov): un atleta solo puede tener un entrenador, así que "Buscar entrenador" solo existe en el modo **Sin preparación** (interruptor del modo demostración, rol Atleta). No hay enlace en Perfil.
  - Sin preparación: Inicio y Diario muestran "Empieza una preparación" y el menú añade "Buscar entrenador". Con una solicitud enviada, Inicio muestra "Esperando a <entrenador>" y no se puede pedir otra.
  - Volver a activar la preparación limpia la solicitud y sale de "Buscar entrenador".

### 1.7 Botones que no hacen nada (S)

| Archivo | Línea | Elemento |
|---|---|---|
| `src/components/layout/Sidebar.jsx` | 53 | botón `···` junto al nombre |
| `src/components/layout/Topbar.jsx` | 4 | Notificaciones (muestra un "2") |
| `src/pages/athlete/FindCoach.jsx` | 15-16 | filtros Ubicación y Especialidad |
| `src/pages/athlete/FindCoach.jsx` | — | el buscador por nombre no filtra |
| `src/pages/athlete/FindCoach.jsx` | — | "Ver perfil" abre el formulario de solicitud |
| `src/components/modals/ActivityForm.jsx` | 92, 103, 104 | detectados buscando en el código, sin abrir el modal: revisar |

- **Cambio:** darles función o quitarlos. Un botón muerto en una defensa se nota.
- [x] FindCoach: directorio de 10 entrenadores (`src/data/coaches.js`) en Madrid, Móstoles y Alcorcón con especialidad 1.500 m, 10K o Maratón. Buscador por nombre (sin distinguir tildes), filtros de ubicación y especialidad, recuento y "Quitar filtros".
- [x] FindCoach: "Ver perfil" abre una ficha (experiencia, atletas, cómo planifica, formación) con "Solicitar preparación".
- [x] ActivityForm eliminado. "Registrar en el diario" (o "Editar registro del diario") en el detalle de sesión abre el mismo `JournalModal` de Inicio y Diario, para la semana y el día de esa sesión. Las sesiones futuras no se pueden registrar.
- [x] Quitados el botón `···` del menú y la campana de notificaciones (con su "2" falso). Decisión del 16 nov: no se implementan notificaciones en el prototipo.

### 1.8 Panel del entrenador (Atletas) con datos contradictorios (M)
- **Archivo:** `src/pages/coach/CoachHome.jsx`.
- [x] Las cifras "6 / 6 / 1" están escritas a mano: calcularlas desde `coachAthletes` y `preparations`.
- [x] Línea 51: "12 DE 12 SEMANAS" usa `weeks.length`. Debe ser "semana actual de total".
- [x] Lucía Fernández tiene preparación activa y, a la vez, una solicitud "Nueva" para la misma carrera. Cambiar la solicitante por alguien sin preparación.
- [x] Todas las filas de atleta abren Preparaciones sin seleccionar al atleta pulsado.
- [x] La tabla de asistencia usa otros nombres (Carlos Díaz, Luis Herrero, Marta Ruiz) que no están en la lista de atletas.
- [x] La solicitud dice "me gustaría empezar en septiembre" y está fechada en noviembre.
- [x] Además: la solicitud es ahora de Clara Romero (10 km · 17 ene 2027), en `src/data/preparationRequest.js`; el contador y la etiqueta "Nueva" cambian al aceptar o rechazar; la asistencia no marca días futuros; quedaban dos `setSelectedWeek(8)` en `PreparationPage.jsx`.
- [x] Pendiente: en `initialState.js` la entrenadora de Alex es Lucía Fernández, que en el rol entrenador es atleta de Alex.

### 1.9 Formato de números mezclado (S)
- **Visto:** "Media: 7.0" junto a "3,5 km"; "11.5 km" en Entrenamientos y "11,5 km" en Preparaciones; "4.5 km" en el resumen práctico.
- **Cambio:** usar siempre `format()` de `src/utils/format.js`.
  - [x] `src/pages/shared/data/DataSection.jsx:129` (`toFixed`)
  - [x] `src/pages/coach/WorkoutsPage.jsx` (métricas de la tarjeta)
  - [x] Resumen práctico de `PreparationPage.jsx`
  - [x] `src/pages/athlete/Diary.jsx:193` (reemplazo manual de punto por coma)
  - [x] Además: `Dashboard.jsx`, `SessionDetailModal.jsx`, `PhasesSummaryModal.jsx`, `LoadCharts.jsx`. `format(valor, 1)` fija un decimal (7 → «7,0»).
- **Comprobación:** buscar `\d\.\d` en pantalla no da resultados en cifras.

### 1.10 Inicio según el rol (S)
- [x] `Sidebar.jsx`: en el rol entrenador se filtra `Dashboard`, así que no hay forma de volver a Inicio salvo con el selector de demostración.
- [x] `Dashboard.jsx:67-68`: "Hola, Alex" está escrito a mano (usar el nombre del perfil) y el subtítulo es el mismo para atleta, grupo y entrenador.
  - Decisión (16 nov, opción B): el entrenador también entrena. "Mi entrenamiento" incluye Inicio, con su entreno de hoy y su bienestar, como el atleta.
  - El modo "Sin preparación" también existe para el entrenador: además de "Buscar entrenador", puede "Crear mi propia preparación", que la crea y abre "Mi preparación" en Preparaciones. Sin preparación propia, Atletas y Preparaciones no la cuentan ni la listan.
  - `currentUser` en `initialState.js` es la única fuente del nombre y las iniciales (menú, barra superior, Inicio y Perfil).

### 1.11 Detalles menores (S)
- [x] `JournalModal.jsx:341`: el TRIMP dice "hombre (k = 1,92)" aunque el perfil pone género "No especificado". Indicar que es el valor por defecto.
- [x] Preparaciones: "12 semanas · Media maratón · 12 semanas planificadas" repite el dato.
- [x] Preparaciones: el título habla de "últimos 7 días" y la descripción de "últimas 7 sesiones".
  - TRIMP: `sex: null` en el perfil es la única fuente (Perfil muestra "No especificado") y el diario dice "sexo sin especificar (k = 1,92 por defecto)". El glosario explica el valor por defecto. `trimpCoefficient()` en `domain/training.js`.
  - Plan semanal: "Media maratón · 6 dic 2026 · 12 semanas"; "X de Y semanas planificadas" solo si faltan semanas.
  - Últimos 7 días: se filtra por fecha (29 oct – 4 nov) y las medias de FC y WT ignoran las sesiones sin datos (antes las no realizadas contaban como 0 ppm).
  - Entrenadora de Alex: Elena Santos (directorio). Con autopreparación, Perfil muestra "Entrenador: Autopreparación"; sin preparación, "Sin preparación activa".

### 1.12 Sustituir el TRIMP por el % de la FC máxima (hecho, 16 nov)
- [x] Decisión: el TRIMP desaparece de toda la app. Donde se muestra una sesión aparece el **% de la FC máxima** (FC media ÷ FC máxima del perfil), solo informativo. Los totales semanales y la gráfica de carga lo pierden sin sustituto, porque un porcentaje no se suma.
- [x] Color por zonas de FC (Z1 50-60 % … Z5 >90 %): gradiente continuo de verde (bajo) a rojo (alto). `src/domain/heartRate.js` y `src/components/ui/HrPercent.jsx`.
- [x] Modal del diario: tarjeta "Intensidad respecto a tu FC máxima" con valor, zona y barra de color. También en las tarjetas del Diario, sus estadísticas, las medias, el detalle de sesión, Datos (columna y resumen semanal), "Últimos 7 días" y Preparaciones. Cada atleta del entrenador tiene su propia FC máxima en `coachAthletes.js`.
- [x] ~~Pendiente: los resúmenes semanales de Inicio (`WeeklySummary`) y del Diario (`WeeklyLoad`) tienen las cifras escritas a mano~~ (17 nov): se calculan con `weekIntensitySummary` (`src/data/trainingHistory.js`) a partir del mismo historial que Datos. Baja = Z1 + Z2, Media = Z3, Alta = Z4; solo cuentan los días ya registrados.

---

## Fase 2 — Modales, móvil y accesibilidad

### 2.1 Cuatro modales no usan `ModalShell` (M)
- **Visto:** el editor de plantillas no tiene `role="dialog"` y no se cierra con Escape.

| Archivo | Línea |
|---|---|
| `src/components/workouts/WorkoutEditor.jsx` | 42 |
| `src/components/modals/DiaryAveragesModal.jsx` | 49 |
| `src/pages/coach/preparation/PreparationModals.jsx` | 11 y 37 |

- [x] Envolverlos en `ModalShell`. `JournalModal.jsx` ya lo hace bien por su cuenta: se puede dejar o migrar.

### 2.2 `ModalShell` no gestiona el foco (M)
- **Visto:** con "Revisar solicitud" abierto, el foco se queda en el botón de detrás y la página de fondo sigue desplazándose.
- **Archivo:** `src/components/modals/ModalShell.jsx`.
- [x] Llevar el foco al modal al abrir y devolverlo al cerrar (la lógica ya existe en `JournalModal.jsx:88`).
- [x] Atrapar el tabulador dentro del modal.
- [x] Bloquear el scroll del `body` mientras esté abierto.
- [x] Pasar `labelledBy` desde `AppModals.jsx` (la propiedad existe y no se usa).
- **Comprobación:** abrir un modal con teclado, tabular sin salir de él, Escape y el foco vuelve al botón.

### 2.3 Barra superior en móvil (S)
- **Visto (375 px):** con etiquetas largas ("Preparaciones", "Entrenamientos") la miga de pan se monta sobre el icono de notificaciones.
- **Archivo:** `src/vivid.css` (bloque `@media (max-width: 1024px)`).
- [x] `.breadcrumb { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; }` o mostrar solo el nombre de la página por debajo de 760 px.

### 2.4 Botones demasiado pequeños para el dedo (M)
- **Medido a 375 px (controles de menos de 32 px):** Datos 35 de 40, Preparaciones 61 de 133, Entrenamientos 10 de 24.
- [x] Altura mínima de 40-44 px en botones, selectores y pestañas por debajo de 760 px. *(7 dic: criterio por debajo de 760 px (el mismo corte que el resto del diseño móvil): todo control se pulsa en al menos 40 px de alto, y en 44 px los botones (`.button`) y el ☰. Campos, selectores, pestañas, botones de rol, «Sin preparación», «Usar plantilla»/«Copiar» y los `summary` crecen de verdad (`min-height`); lo que se ve pequeño a propósito (ⓘ, flechas de semana y de mes, enlaces de texto, píldoras de estado y de «Quitar», × de modales y avisos, días del selector de fecha) mantiene su aspecto y amplía solo el área que se pulsa con un `::after` invisible y centrado de 40 × 40 como mínimo, sin pisar a sus vecinos (8 px entre filas del calendario, popover de 304 px, la ⓘ de las etiquetas crece hacia arriba). Medido con un script de Playwright que sondea el área real con `elementFromPoint` (cuenta también los controles anidados): de 1-71 controles < 40 px por vista a 0 en 35 vistas y modales a 375 (y a 760), salvo el pulgar de los `input type=range`; scrollWidth 375 en todas. Escritorio igual que antes: 828 controles comparados con HEAD a 1440 sin diferencias. Desbordamientos arreglados: la tabla detallada y el calendario de Datos se desplazan en horizontal dentro de un marco que, solo cuando no cabe, entra en el tabulador (`role=region` con nombre) y se mueve con las flechas; el calendario con días de 124 px en los que las sesiones ya no se montan; Sin preparación (la tarjeta medía 430 px fijos); filas de los modales de fases y de semanas en una columna, con «Ir a semana» a la derecha; Perfil a una columna por debajo de 480 px (correo y fecha enteros). El punto de estado del calendario de Datos pasa a decorativo (era un control de 8 px dentro de otro botón): el estado se cambia desde la píldora de la tabla o el diario; la sesión del calendario recupera el anillo de `:focus-visible`.)*
- [x] Pendiente (ya existía, 5.3): con el tabulador no se llega a los días del selector de fecha dentro de un modal (el popover va en un portal fuera de ModalShell). *(17 dic: resuelto en la 5.3b.)*
- [x] Pendiente (ya existía): en escritorio la columna estrecha del calendario de Datos es la del lunes, no la de Semana. *(17 dic: resuelto en la 5.2e.)*

### 2.5 Navegación sin URL (M, según D6)
- **Visto:** la página activa vive solo en memoria (`useAppState.js`).
- [x] Sincronizar `page` y `role` con `location.hash`. Con hash no hace falta tocar CloudFront. *(7 dic: formato `#/<rol>/<página>` con slugs en español sin tildes (`#/atleta/diario`, `#/entrenador/preparaciones`), en una sola tabla junto a `PAGES` en `navigation.js`; se admiten mayúsculas y barra final, que se reescriben en la forma canónica. Cada navegación (menú, enlaces internos, selector de rol) añade una entrada al historial solo si el hash cambia, así que atrás y adelante recorren las páginas y al recargar se vuelve a la misma. Hash vacío o inválido, o página que no existe para el rol o el modo (Atletas en el rol de atleta, Buscar entrenador con preparación activa) → la página por defecto del rol, o `#/atleta/inicio`, con replace. Atrás cierra el modal y el menú móvil, devuelve el scroll arriba y lleva el foco al h1 de la página. No van en el hash los modales, el atleta seleccionado en Preparaciones, la semana ni «Sin preparación» (por eso al recargar Buscar entrenador se vuelve a Inicio). `document.title` «<Página> · Edurance» («Edurance — Gestión deportiva» en Inicio). Sin dependencias nuevas.)*

### 2.6 `index.html` (S)
- [x] Añadir favicon y `<meta name="description">`. *(7 dic: `public/favicon.svg` reproduce la marca del menú (`.brand-mark`): cuadro lima (`--accent`) con radio 12/30 de su lado y girado −7°, con la «e» de Georgia Bold en `--nav-bg` convertida a trazado (sin fuentes); la letra va a 1,5 veces su proporción del menú para que se lea a 16 px, y el comentario del SVG indica el token de cada color. `apple-touch-icon.png` de 180 × 180 renderizado del mismo SVG con fondo `--bg` (iOS pinta de negro lo transparente). `<meta name="description">` de 144 caracteres y `theme-color` al valor de `--bg` (`#f3f5f2`); `<head>` en varias líneas. Los 404 de la consola desaparecen: el navegador pide `/favicon.svg` (200) y ya no `/favicon.ico`.)*

**Sin problemas detectados:** no hay desbordamiento horizontal a 375 px en ninguna de las 9 vistas, la consola no muestra errores y la validación del bienestar funciona.

---

## Fase 3 — Sistema de diseño (base del rediseño)

**Medido en el CSS actual:** más de 900 colores hex distintos, 31 degradados, 78 `box-shadow`, 16 radios de borde distintos y solo 6 colores como variable. `styles.css` contiene tres temas verdes sucesivos y `vivid.css` los pisa (`.button.primary` se define 5 veces).

- [x] 3.1 (S) Pasar Prettier a `styles.css` (está minificado en líneas enormes) y confirmarlo en un commit aparte, sin más cambios. *(17 nov: Prettier 3.3.3 como dependencia de desarrollo; de 257 a 4.824 líneas. El CSS compilado solo cambia en espacios dentro de `font` con `var()`.)*
- [x] 3.2 (M) Crear `src/styles/tokens.css`: *(17 nov: hecho con los valores actuales; se carga antes que el resto. Los nombres antiguos (`--muted-ink`, `--blue`, `--lime`, `--coral`) quedan como alias hasta 3.3/3.4. Arregladas `--muted-color` y `--border-color`, que se usaban sin estar definidas.)*
  - Color: `--ink`, `--ink-soft`, `--bg`, `--surface`, `--line`, `--accent`, `--accent-ink`.
  - Estado: `--ok`, `--warn`, `--bad` (completado, a medias, no realizado).
  - Tipo de sesión: 7 colores, solo para el calendario.
  - Radios: `--r-sm: 6px`, `--r-lg: 12px`, `--r-pill: 999px`.
  - Sombra: una sola, para modal, popover y toast.
- [x] 3.3 (L) Fusionar las capas de tema: *(17 nov: `vivid.css` borrado y su contenido al final de `styles.css`. Eliminadas 230 declaraciones anuladas por reglas posteriores y 90 reglas vacías; ya no queda ningún par selector + propiedad fijado dos veces. Comparado el estilo calculado de 18 pantallas (vistas y modales de los tres roles) a 1440 y 375 px: sin diferencias. `.button.primary` pasa de 11 a 3 apariciones, todas con propiedades distintas.)* por cada selector repetido, dejar solo el valor final y borrar `vivid.css` cuando quede vacío. Hacerlo componente a componente, comprobando en el navegador.
- [x] 3.4 (L) Sustituir los hex por variables. *(17 nov: 1.396 usos y 802 colores → 0 hex fuera de `tokens.css` y 21 dentro. Cada color pasa a un color base o a una mezcla con blanco/negro en pasos del 10 % (`--accent-t40`, `--bad-s70`…, 173 tonos derivados con `color-mix`, sin hex). Cambio de color: mediana 1,2 ΔE, 95 % por debajo de 5. Las 13 categorías de entrenamiento quedan en 7 familias de color. Quitados los alias antiguos.)*
- [x] 3.5 (S) Dejar dos radios y quitar degradados y sombras decorativas. *(17 nov: radios → `--r-sm`, `--r-lg`, `--r-pill` (más `50%` para los círculos). Degradados: 14 decorativos pasan a color plano; quedan 4 que son escalas de intensidad (bienestar, molestias, % FC máx). Sombras: 59 → 27 declaraciones con 5 valores distintos (`--shadow` para lo que flota, `--shadow-sm` para tiradores y pestañas activas, `--ring` para el foco, foco de tirador y la marca del menú activo). Los anillos de selección de 1 px pasan a `outline`.)*

**Comprobación (objetivos):**

| Métrica | Ahora | Objetivo |
|---|---|---|
| Colores hex distintos | más de 900 | 25 o menos, todos en `tokens.css` |
| Degradados | 31 | 0 |
| `box-shadow` | 78 | 5 o menos |
| Radios distintos | 16 | 3 |

---

## Fase 4 — Rediseño visual

### 4.1 Un solo acento (M, según D4)
- [x] Botón principal en tinta (`--ink`) con texto blanco. El azul `#5278df` desaparece. *(18 nov: `--action` y sus 8 tonos eliminados de `tokens.css`; hover con `--ink-s80`. Enlaces, selector de fecha, pestañas de semana y chip de atleta seleccionado también en tinta. El foco visible pasa de coral a tinta, y a lima dentro del menú.)*
- [x] Lima solo para la marca, el elemento activo del menú y un dato destacado por pantalla. *(Los avatares fuera del menú pasan a gris; rótulos y cifras en verde u oliva, a tinta. En Inicio el dato destacado es la columna Total del resumen semanal.)*
- [x] Coral solo para avisos (cambios sin guardar, alertas). *(Quitado de la barra del título de Inicio, del borde del menú activo, de la escala «Mal descanso» y de las tarjetas. Se mantiene en molestias/lesiones, errores, acciones de eliminar y la etiqueta de cambios sin guardar, que pasa de ámbar a coral. Retoques tras la revisión: la barra de descartar del diario y el texto de la etiqueta de cambios sin guardar, también en coral.)*
- [x] Quitar los fondos morado (perfil del entrenador), verde y ámbar de los paneles. *(Paneles de Perfil, secciones de Preparaciones, tarjetas de días y de entrenamiento pintadas por posición (`nth-child`), tarjetas de acceso de Inicio y avisos: todo a superficie o `--bg-t60`. El color de los tipos de sesión se queda en el calendario y las plantillas, ahora con la misma familia en Inicio y en Diario. Antes «Gym + Rodaje» usaba `--warn`, que es un color de estado.)*
- [x] Pendiente fuera del CSS: `LoadCharts.jsx`, `main.jsx`, `JournalFields.jsx` y `DiaryAveragesModal.jsx` tienen colores hex en línea (la Fase 3 solo cubrió el CSS). *(7 dic: 0 colores literales en `src/` fuera de `tokens.css`; también `PreparationPage.jsx`, `ChartsSection.jsx`, `heartRate.js` y el degradado de `JournalModal.css`. La escala de intensidad (% FC máx. y bienestar) pasa a `src/domain/intensity.js`, anclada a `--ok`/`--warn`/`--bad` con `color-mix` en oklch: algo menos saturada (ΔE 2-9 según zona), con la cifra del diario a ≥ 3,8:1 sobre su fondo. Tokens nuevos `--warn-s70` y `--bad-t20`, con `color-mix`. Las líneas y los ejes de las gráficas de carga pasan a tinta y tinta suave. Los colores de tipo de sesión de las gráficas salen de `workoutColor`: los mismos que en el calendario y las plantillas. En la burbuja, el nombre del tipo va en blanco con una muesca de su color.)*
- [x] Para la 5.2: la burbuja de las gráficas de carga se posiciona en unidades del viewBox: a 375 y en los últimos días a 1440 queda recortada por la derecha (ya pasaba). *(17 dic: resuelto en la 5.2a.)*
- [x] Para la 5.2: las etiquetas Test/Competición dentro de la gráfica de carga usan el color de la barra sobre blanco (3,8:1 a 12 px) y el del primer tipo del día. *(17 dic: resuelto en la 5.2a.)*
- [x] Para la 5.2: Rodaje y Long run comparten casi el mismo verde (paleta del calendario). *(17 dic: resuelto en la 5.2a con `--session-long`.)*

### 4.2 Tipografía (M, según D5)
- [x] Instalar las fuentes con `@fontsource` y quitar el `@import` de Google Fonts de `styles.css` (bloquea el render). *(7 dic: `@fontsource/dm-sans` y `@fontsource/jetbrains-mono` 5.3.1, importados en `main.jsx` solo con el subconjunto latin y los pesos en uso: DM Sans 400-800 y Mono 400, 600 y 700. Manrope desaparece de todo el CSS y del estilo en línea de `main.jsx`. CSS de 148,53 a ~151 kB; se añaden ~140 kB de woff2.)*
- [x] Cifras (km, minutos, ritmos, % FC máx., ppm) en JetBrains Mono con `font-variant-numeric: tabular-nums`. *(Dos tokens en `tokens.css`: `--font-sans` y `--font-mono`. En mono solo la cifra: tablas de Datos y Últimos 7 días, ejes de las gráficas, días y resumen de Inicio, estadísticas y resumen del Diario, totales y registro de Preparaciones, plantillas, fisiología del Perfil, % FC máx., modal del diario, medias y detalle de sesión. Títulos, texto corrido, unidades y textos mixtos («RPE», «de», «Media: …») siguen en sans.)*
- [x] Quitar `Inter` de la lista de fuentes de reserva. *(Reservas: `system-ui, sans-serif` y `ui-monospace, monospace`.)*
- [x] Pendiente (ya existía): a 375 px la tabla detallada de Datos queda cortada porque `.detailed-training-table-wrap` tiene `overflow: hidden`; se arregla en 2.4. *(7 dic: `overflow-x: auto`; se desplaza dentro de su marco, enfocable con el tabulador cuando no cabe.)*

### 4.3 Inicio del atleta (M)
- **Archivo:** `src/pages/shared/Dashboard.jsx`.
- [x] Quitar las tarjetas Diario / Datos / Atletas (repiten el menú lateral). *(7 dic: fuera de `Dashboard.jsx` y su CSS de `Dashboard.css` y `styles.css`.)*
- [x] Usar ese espacio para información real: días hasta el objetivo, km hechos frente a planificados esta semana y última sesión registrada. *(Franja con tres datos, cada uno con rótulo y cifra en mono. En Atleta: 32 días hasta la Media Maratón Madrid (6 dic 2026), 19,5 de 56,4 km con barra en tinta y la última sesión con tipo, km, min y % FC máx. La última sesión es de un día anterior a hoy, o de hoy si hay registro real. Un solo historial por rol en Inicio y en el resumen semanal del Diario (el del grupo en Grupo, con zonas vía `sessionZones`), así que Inicio, Diario y Datos dan la misma cifra (Grupo: 22,6 km en la semana 8). Grupo no muestra «Días hasta el objetivo»: el grupo no tiene objetivo propio en los datos.)*
- [x] El círculo de "Entreno de hoy": convertirlo en anillo de progreso semanal o en un bloque normal. *(Bloque normal: tarjeta con tipo, descripción, minutos y km y «Detalles del entreno». El progreso semanal ya está en la cifra de km.)*
- [x] No repetir aquí la tabla semanal completa que ya está en Diario: dejar hoy y mañana. *(Filas de hoy y mañana con su fecha real (`calendar.js`) y enlace «Ver la semana completa en Diario →». Si hoy es domingo, mañana es el lunes de la semana siguiente si existe. Inicio usa siempre la semana de hoy. Se mantiene el resumen semanal con el Total en lima, cuya columna pasa de 230 a 260 px porque el Total salía cortado.)*
- [x] Pendiente (datos de la 1.4): el historial individual no sigue el plan del entrenador (hoy, 4 nov, el plan dice Test y el historial Rodaje 6 km; la semana 8 del historial suma 52,5 km y el plan 56,4). Lo mismo en Preparaciones: el tablero muestra tipo y km del plan, y el historial de los atletas el historial fijo (semana 8: Ma Series 7 km frente a Umbral 7,5 km). *(17 dic: resuelto en la 5.2c. El historial de los atletas del entrenador va en la 5.2d.)*
- [x] Pendiente (datos de la 1.4): en groupHistory.js las sesiones no realizadas guardan los km y minutos del plan (1-Miércoles, 7-Viernes), en contra de la regla de la 1.4. *(17 dic: resuelto en la 5.2b.)*

### 4.4 Panel del entrenador (S)
- [x] Sustituir las tres tarjetas de cifras por una línea de resumen ("6 atletas · 1 solicitud pendiente"). *(7 dic: bajo el `h1`, en lugar del subtítulo fijo: «5 atletas · 6 preparaciones en curso, incluida la tuya · 1 solicitud pendiente», con las cifras en mono. El 5 no cuenta al propio entrenador; las preparaciones solo aparecen si difieren de los atletas (con «Sin preparación» queda «5 atletas · 1 solicitud pendiente»), y sin solicitud dice «sin solicitudes pendientes». Fuera `.coach-stats` y `.stat-card`.)*
- [x] Arriba, lo que requiere acción: solicitudes y atletas con sesiones no realizadas. *(Bloque «Requiere acción» bajo la cabecera con la solicitud pendiente («Revisar solicitud»), las alertas de molestias (movidas dentro, en coral y con `role="alert"`) y los atletas con ✕ en la semana de hoy, con cuántas, qué días y «Ver preparación». Si no hay nada, «Nada pendiente esta semana.». Un único origen para la tabla de asistencia, el bloque y Preparaciones (historial, resumen de 7 días y estado del tablero): `src/data/groupAttendance.js` y `athleteTrainingLogs` con los `demoLogs` de `coachAthletes.js` (semana 8: Diego ✕ lunes, Sara ✕ martes y ½ miércoles, Javier ½ lunes); antes la tabla salía de un hash. El panel «Solicitudes de preparación» queda como historial y solo aparece cuando la solicitud ya tiene respuesta. Al aceptar o rechazar, el foco va al título del bloque.)*

### 4.5 Iconos (M)
- **Visto:** glifos Unicode (⌂ ▦ ◌ ○ ♧ ▣ ⌕), emojis (👟 ×4, 📓, 📊, 💡, ⚡, ℹ️) y SVG mezclados. El ♧ se usa para Atletas y para Notificaciones.
- [x] Instalar `lucide-react` y sustituirlos todos. Empezar por `src/routes/navigation.js`. *(7 dic: 4.5a hecha: lucide-react 1.88.0 en navigation.js, menú, barra superior, componentes de ui/, modales, diario y editor; criterio en `src/components/ui/Icon.jsx` (16 px junto a texto y en botones pequeños, 18 px en menú, ☰ y cerrar modal; trazo 1.75; currentColor; aria-hidden con texto al lado; desplegables con ChevronDown que gira 180°). Las opciones de estado del diario pasan de ◐/× a ½/✕. El bloque prefers-reduced-motion va al final de styles.css. 7 dic: 4.5b hecha: páginas de `src/pages/` con el mismo criterio. ArrowUpRight solo para abrir un detalle o modal, ArrowRight para ir a otra página, ExternalLink para enlaces externos, CalendarRange como ilustración de preparación, ChartBar para «Ver medias» y TriangleAlert en coral (`--alert-s80`) para los avisos. Los «× Quitar» quedan como «Quitar» y, en Grupo, ✅⚠️❌ pasan a ✓ ½ ✕. Quedan como texto ✓ ½ ✕, ⓘ y el × de multiplicar.)*
- [x] Pendiente (ya existía): transiciones de movimiento que prefers-reduced-motion no cubre en JournalModal.css (158, 169, 173), WeekTimeline.css (48-82), DataPage.css (59-74, 407) y Dashboard.css (82-117); añadir esos selectores al bloque reduce (5.3). *(18 dic: resuelto en la 5.3d con una regla global al final del bloque reduce.)*

### 4.6 Rótulos en mayúsculas (S)
- [x] Quitar los que repiten la miga de pan o el título ("INICIO · ATLETA", "ENTRENADOR · PREPARACIONES", "ENTRENADOR · BIBLIOTECA"). *(7 dic: criterio: fuera los rótulos que solo repiten la miga, el rol, el título al que acompañan o el menú. Se quitan 18: los tres citados, «VISTA ENTRENADOR • PREPARACIÓN DE EJEMPLO», «ANÁLISIS DE LA PREPARACIÓN», «CUENTA», «DIRECTORIO», «PREPARACIÓN ACTIVA • EJEMPLO» del Diario, «PREPARACIÓN ACTIVA» de Inicio, «RESUMEN», «CONTROL GRUPAL», «PREPARACIÓN PRÁCTICA», «PREPARACIÓN TEÓRICA», «PLANIFICACIÓN» y, en modales, el del editor de entrenamientos, «MEDIAS DEL DIARIO», «SOLICITUD DE PREPARACIÓN · …» y «SOLICITUD ENVIADA». Con ellos se van el espacio que dejaban y el CSS sin uso (`.page-heading .eyebrow`, `.bullet`): el `h1` queda a la misma altura en todas las páginas (33 px a 1440, 24 px a 375; antes Inicio iba más abajo que el resto) y el `h2` de los modales sin rótulo, a 30 px, donde antes estaba el rótulo.)*
- [x] Mantener los que aportan un dato ("SEMANA 8 · BII · ACUMULACIÓN"). *(Se quedan los que dan semana, fase, fecha, recuento o estado, y los que hacen de título único de su bloque: «SEMANA 8 · BII · ACUMULACIÓN», «PREPARACIÓN ACTIVA · SEMANA 8 DE 12», «PREPARACIÓN ACTIVA · 12 SEMANAS · 1 OBJETIVO», «PLANIFICAR · día fecha», el día y la fecha del diario y del detalle de sesión, «SOLICITUD RECIBIDA · hace…», «PERFIL DEL ENTRENADOR · VERIFICADO», «SIN PREPARACIÓN», «SOLICITUD PENDIENTE», «MÁS DETALLES · OPCIONAL», «NUEVA PREPARACIÓN» (el `h2` es solo el nombre) y los de bloque «BIENESTAR DE HOY», «SALUD», «MOLESTIAS», «HISTÓRICO DE LA PREPARACIÓN» y «ÚLTIMOS 7 DÍAS». Mismo estilo; tamaño y jerarquía, en la 4.7.)*

### 4.7 Jerarquía (M)
- [x] `h1` de 24 a 28-32 px. *(7 dic: 4.7a. Escala en `tokens.css`: 12 xs · 13 sm · 14 md · 15 base · 16 lg · 17 xl (h3) · 20 2xl (h2) · 30 3xl (h1; 26 por debajo de 760 px) · 36 display (para la 4.7b). Todos los `h1` de página miden lo mismo (`--text-h1`, line-height 1.15, mismo peso): 30 px a 1440 y 26 px a 375 (antes 23, 24 o 28 según la página), y no parten en tres líneas a 375 (el de Diario deja la etiqueta de fase debajo). Un solo tamaño para los `h2` de panel y de modal (20 px; antes 14-21) y los `h3` un paso por debajo (17 px).)*
- [x] Una cifra grande por panel; el resto, secundario. *(7 dic: 4.7b. Una cifra protagonista por panel, la que responde a su pregunta principal, a `--text-display` (36 px también a 375) en tinta, con la cifra en mono y la unidad en sans 16 px y tinta suave; la del % FC máx. del modal del diario lleva el color de su zona, como `HrPercent` en el resto (contraste 3,96:1 en Z1 y 7,01:1 en Z5 sobre el fondo de la tarjeta). El resto de cifras del panel, a 17 px o menos, y nada por debajo de 12. Las tablas (Datos, resumen semanal, asistencia) no llevan cifra grande y el Total en lima sigue siendo el único dato destacado. Protagonistas: Inicio, días hasta el objetivo (en Grupo, los km de la semana); Diario, los km de los últimos 7 días; Preparaciones, los km de las dos tiras de totales; Perfil, la FC máxima; detalle de sesión, la distancia; medias del diario, una por bloque (distancia, FC en reposo y media WT). Estilo común en `styles.css` («Cifra protagonista (4.7b)»); todas las cifras en tokens, sin `font-size` en px. «Últimos 7 días» del Diario usa ahora el mismo historial por rol que el resumen semanal, Inicio y Datos (29 oct – 4 nov, sin días futuros) y coincide con Datos > Últimos 7 días: Atleta 47,6 km · 248 min · 75 %, Grupo 56,4 km · 297 min · 70 %; antes daba 0 porque solo contaba los registros guardados.)*
- [x] Texto principal a 14-15 px en escritorio. Mantener el mínimo de 12 px. *(7 dic: 4.7a. El texto principal pasa a 14 px (subtítulos de cabecera, descripciones de tarjetas, filas y celdas de tablas, notas, texto de modales, glosario y campos); lo secundario (`.eyebrow`, unidades, fechas, etiquetas, leyendas, chips) se queda a 12-13. 0 textos por debajo de 12 px en las 9 vistas y los modales, a 1440 y 375 (antes 1-39 por vista): la «i» del glosario y los ✓ ½ ✕ del calendario y de los indicadores de estado pasan a 12 px, y los `<small>` sin tamaño propio no bajan de 12. En las columnas estrechas (tablero del Diario, tarjetas de Entrenamientos a 375, donde la descripción baja a 13) las palabras largas se parten con guion.)*

### 4.8 Biblioteca de entrenamientos (S)
- **Archivo:** `src/pages/coach/WorkoutsPage.jsx`.
- [x] La tarjeta muestra el tipo dos veces ("RODAJE" y "Rodaje"): añadir un campo `name` a las plantillas o quitar el rótulo. *(7 dic: campo `name`; en los ejemplos es la descripción corta que ya existía y, sin nombre (plantillas antiguas o creadas sin escribirlo, que lo guardan vacío), se muestra el tipo vía `templateName` en `src/domain/workoutTemplate.js`. Tarjeta: rótulo del tipo con su color de familia (no sale si el nombre es el propio tipo) + nombre + un resumen solo si dice algo distinto (bloques de series, ejercicios o bloques de acondicionamiento del tipo actual; si no, la descripción salvo que repita el nombre) + métricas con solo la cifra en `.num`, sin «0 km» en los tipos sin distancia ni «0 min» (Descanso no lleva línea de métricas; `TemplateMetrics.jsx`). Un único botón por tarjeta, con nombre accesible «Ver «nombre» · tipo». El editor tiene el campo «Nombre» al principio y el título del modal muestra el nombre; en modo ver no repite la descripción si coincide con él. A 375 px la rejilla pasa a dos columnas (antes tres, y «Competición» se salía) y el rótulo y el título se parten con guion; sin desbordamiento horizontal. La paleta y el selector de plantillas de Preparaciones muestran el nombre bajo el tipo (en la paleta, cortado con puntos suspensivos) y las mismas métricas; el editor de día mantiene «tipo · día», como el tablero, Inicio y el Diario.)*
- [x] "Eliminar" visible en todas las tarjetas: moverlo al detalle. *(7 dic: «Eliminar» sale solo en el detalle (modo ver), como botón secundario en coral (`--alert-s70`, 6,09:1 sobre blanco) a la izquierda de Editar y Cerrar. Al eliminar se cierra el modal, aparece el mismo Toast con «Deshacer» y el foco vuelve a la rejilla: tarjeta siguiente, si no la anterior y si no el título de la página. «Deshacer» la devuelve a su sitio (y a su página) y la enfoca. Por debajo de 480 px los botones del detalle van en dos líneas (Eliminar arriba a la izquierda; Editar y Cerrar debajo) y su anillo de foco se ve entero. Se acabó el «Eliminar» que tapaba el rótulo a 375.)*
- [x] Pendiente (ya existía): «Ver» una plantilla abre el editor vacío; `WorkoutsPage.jsx:75` pasa `editing.day || editing` y las plantillas tienen `day: 'Plantilla'`. *(7 dic: el estado de edición guarda `{ id, template, mode }` y el editor recibe la plantilla, así que «Ver» abre ya sus datos reales (comprobado con Rodaje, Series cortas, Gimnasio y Acondicionamiento). De paso, el título al crear ya no dice «· Plantilla».)*

### 4.9 Preparaciones (L, opcional)
- **Visto:** la página mide unos 7.000 px de alto en móvil.
- [ ] Dividirla en pestañas: Resumen práctico, Plan semanal y Objetivos.
  *(18 dic: aplazada por decisión del usuario; queda pendiente fuera de este rediseño)*

---

## Fase 5 — Cierre

- [x] 5.1 `npm run build` sin avisos y comparar el tamaño del CSS con el actual. *(7 dic: build sin avisos (Vite 8.1.5, también en los commits intermedios). CSS: `main` 130,9 kB / 26,0 kB gzip → `rediseno` 153,2 kB / 25,2 kB gzip (+17 % bruto, −3 % gzip): el bruto crece por los `var()` y `color-mix` de los tokens de la Fase 3; la Fase 4 lo baja 1,7 kB y la 2.4 suma 1,75 kB. JS: 419,8 → 442,1 kB (+5 %, lucide-react). Fuentes locales: 8 woff2 (136 kB) en lugar de Google Fonts, y 8 woff de fallback (176 kB) que los navegadores no piden. `vite preview` de 15 rutas sin errores ni respuestas >= 400.)*
- [ ] Pendiente opcional: CSS sin uso (63 clases, ~139 reglas, ~11,6 kB, sobre todo en `styles.css`: wellness, injury-figure, phase-table, managed-preparation, practical-day, coach-day, ai-upload, strava…) y 23 custom properties de `tokens.css` sin ningún `var()`. Quitarlo por bloques con capturas antes/después.
- [x] 5.2 Repaso completo: 9 vistas × (escritorio 1440 px, móvil 375 px). *(17 dic: Inventario: 45 defectos (10 altos, 19 medios, 16 bajos) en las 9 vistas a 1440, 1024, 761 y 375 px; capturas 52-* en .playwright-mcp/. Decisión del usuario (17 dic): se arreglan los altos y medios, salvo los nombres de tipo en inglés (D23); en los datos de ejemplo manda el plan del entrenador (el historial se genera a partir de él).)* *(17 dic: cerrada: de los 45 defectos encontrados en las 9 vistas a 1440, 1024, 761 y 375 px, arreglados los 10 altos y los medios (salvo D23) en 5.2a-5.2f; los bajos y D23 quedan abajo, en la lista de pendientes.)*
- [x] 5.2a Gráficas de carga (D01-D05, D21) *(17 dic: las dos gráficas de carga se dibujan en píxeles de pantalla al ancho real de su marco (`ResizeObserver`) y a 240 px de alto, sin `min-width`: el texto mide 12 px de verdad (antes 6,4) y los ejes van en tinta suave o tinta (≥ 5,12:1). A 375 px los 30 días no caben con barras de 6 px, así que se desplazan dentro del marco, que empieza por el final (hoy visible) y entra en el tabulador como la tabla de Datos (2.4). La burbuja va en píxeles del marco, al lado del día y siempre dentro (antes se salían entre 5 y 22 de 30, según el ancho), con la fecha «Mié 4 nov» (`dayDate` en `calendar.js`). Test y Competición llevan una muesca del color de su tipo y el nombre en tinta suave, por encima de las líneas y las barras; si los nombres no caben (Grupo a 761 y 375) queda solo la muesca, y la leyenda incluye siempre esos tipos. La tirada larga pasa a `--session-long` (verde más oscuro, ΔE 21,7 frente a Rodaje) y Acondicionamiento a `--session-easy-t60` (más claro, ΔE 15,3) en gráficas, calendario, plantillas y tablero; Bicicleta sigue con el color de Rodaje. Títulos «Carga interna» y «Carga externa acumulada», sin «(Mensual)», y «máx.» en la leyenda.)*
- [x] 5.2e Datos: tabla, calendario y textos (D16-D20, D22) *(17 dic: en el calendario de Datos los siete días miden igual (143 px a 1440, 122 como mínimo) y la columna Semana va al final; antes la estrecha era la del lunes y las sesiones se salían de su día. Cabe entero desde 1223 px con el menú a la vista y entre 1009 y 1024 px, donde el menú se oculta; en el resto se desplaza en horizontal dentro de su marco, como en la 2.4. Títulos «Noviembre de 2026»; hoy lleva un aro fino en tinta y `aria-current="date"`; las semanas sin sesiones ponen «—» en los totales. «Últimos 7 días» con fechas «Jue 29 oct» (`dayDate`), «Total acumulado» en la primera columna, WT medio en la suya y ⓘ de WT en la cabecera. Fuera el rótulo «DATOS DE EJEMPLO», que repetía la píldora de la barra superior, y cabecera «km» en la tabla. El resumen de Inicio usa los rótulos del Diario («Baja · Media · Alta · Total», «Kilómetros», «Minutos») y «% minutos», con la columna aún en 260 px y el Total entero.)*
- [x] 5.2b Datos del grupo (D06-D10; D10 se completa con el plan por fases de la 5.2d) *(17 dic: el historial de Grupo se genera del plan del entrenador de cada semana (`createGroupHistory` con `coachWeeks`), con la regla de estados de la 1.4: no realizado 0 km y 0 min, sin RPE ni FC; a medias, el 55 %. FC y RPE según el tipo de sesión, con el método de `trainingHistory.js` y variación determinista. El descanso no tiene estado, RPE ni FC, no se puede marcar y no cuenta en «Tipos de entrenamiento». El grupo no registra bienestar, HRV ni FCR: el WT sale «—» (antes «0 / 50») y el modal de Medias recibe el historial por rol (`historyForRole`). La semana 8 de Grupo da 22,6 km · 133 min en Inicio, Diario, Datos y Medias (Medias daba 19,5 km · 102 min), y Últimos 7 días, 46,4 km · 242 min · 79 % en Diario y Datos (antes 56,4 km · 297 min · 70 %). «Carga interna» de Grupo pinta el RPE de cada sesión, sin líneas HRV/FCR. El historial de Grupo acaba hoy: Datos ya no muestra sus sesiones futuras (el plan sigue en Diario). «Tú (modo grupo)» en Asistencia sale del mismo historial. El % FC máx. del total semanal se calcula sin redondear antes la FC, como en Medias (en Atleta baja 1 punto en algunas semanas: la 8, de 75 a 74 %). Las gráficas de carga y «Tiempo en zonas» muestran un estado vacío si no hay sesiones en el periodo y la fase.)*
- [x] Pendiente (para la 5.2c): con «Todo el periodo», Datos de Atleta suma lo planificado en la semana 8 (52,5 km frente a 19,5); excluir lo futuro de los totales. *(17 dic: resuelto en la 5.2c.)*
- [x] Pendiente (para la 5.2c/5.2d): trainingLogs se comparte con los atletas: marcar ✕ en el Diario de Grupo añade ✕ a Lucía y Sara en Requiere acción. *(17 dic: resuelto en la 5.2c.)*
- [x] 5.2c Historial individual a partir del plan (D11, D12) *(17 dic: un solo generador (`createTrainingHistory`) saca el historial individual y el de Grupo del plan de cada semana, con la regla de estados de la 1.4 y un `salt` por rol, para que Grupo tenga su propia variación determinista de estados, RPE y FC; si el plan cambia, el historial lo sigue. Hoy (4 nov) queda pendiente en todas las vistas hasta que se registra, y los días futuros no tienen registro: ningún total suma lo pendiente ni lo futuro, y Datos acaba hoy también en Atleta. Los registros del diario mandan sobre el ejemplo en su día, y si el estado lo pone el usuario solo sale su nota. El tablero del Diario lee el estado de ese historial y marca hoy con un aro en tinta, el rótulo «Hoy» y `aria-current="date"`; la fila «Hoy» de Inicio muestra lo registrado con su símbolo ✓ ½ ✕. El entrenador tiene su propio plan (`ownWeeks`), el de «Mi preparación» y sus Inicio, Diario y Datos, independiente del de Lucía. Los registros de Alex ya no llegan a los atletas del entrenador (`athleteHistory`). «Deshacer» en Preparaciones se vacía al cambiar de atleta. Cifras, iguales en todas las vistas de cada rol: Atleta y Entrenador, semana 8, 13 de 56,4 km · 75 min, y Últimos 7 días, 36,8 km · 184 min · 79 %; Grupo, 10,3 de 56,4 km · 62 min · 77 %, y 39,6 km · 201 min · 80 % (con la 5.2b, 22,6 km y 46,4 km, porque contaba hoy como hecho).)*
- [x] Pendiente (para la 5.2d): los atletas del entrenador conservan hoy como registrado (Lucía: tablero «Test 9,6 km ✓» y registro «Rodaje 6 km»). *(17 dic: resuelto en la 5.2d.)*
- [x] Pendiente (para la 5.2d, ya existía): al volver a Preparaciones, Diego, Sara, Javier y Ana toman el plan de Lucía y se pierde lo editado (otherPlans es local). *(17 dic: resuelto en la 5.2d.)*
- [ ] Pendiente (menor, ya existía): los registros del diario son comunes a Atleta, Grupo y Entrenador.
- [x] Pendiente (menor, ya existía): Preparaciones redondea la FC antes de calcular el % (PreparationPage.jsx:139). *(17 dic: comprobado en la 5.2d, ya estaba resuelto: la FC media solo se redondea al mostrarla.)*
- [x] Pendiente (baja): el selector de fecha muestra «Noviembre De 2026» (.date-picker-header strong con capitalize). *(17 dic: resuelto en la 5.3b.)*
- [x] 5.2d Datos del entrenador, plan por fases y perfil (D13-D15, D37, D44; completa D10) *(17 dic: cada persona tiene su plan por fases en el estado global (`src/data/trainingPlans.js`, `plans` en `useAppState.js`), y su historial sale de él con su propio `salt` y su FC máxima. El plan de la Media Maratón de Madrid va de 36 a 43 km en BI, de 50 a 58 en BII, 40 en BIII (descarga) y 42 en la semana de la carrera (antes, 56,4 km las 12 semanas); Test solo en las semanas 4 y 8, y competición en la 5 (10 km), la 8 (cross) y la 12 (Media Maratón, domingo 6 dic). Los demás siguen un plan según su objetivo: Diego, 10K (15 nov 2026); Sara, 5K (22 nov 2026); Javier, maratón (21 feb 2027), y Ana, media de Málaga (7 mar 2027; antes el 8, que es lunes), con las duraciones ajustadas para acabar en su carrera (9, 10, 23 y 25 semanas desde el 14 sep). Los planes se conservan al salir de Preparaciones y son independientes entre sí. Hoy queda pendiente en los atletas salvo que tengan registro. Asistencia muestra bajo cada estado la sesión de esa persona («Sin sesión» si su plan ya ha acabado), con los mismos ✕ y ½ en la semana 8. Las notas de ejemplo son 4 o 5 por tipo y ninguna pareja de historiales sale copiada (como máximo, 3 estados ½ o ✕ y 2 de 5 notas de los últimos 7 días iguales). Todas las preparaciones tienen su objetivo (D14) y el Perfil del entrenador dice «Mi preparación · Autopreparación». La tarjeta «Preparación activa» dice «12 de 23 semanas planificadas» cuando faltan semanas, y el modal Semanas no cuenta el descanso como entrenamiento. Perfil: LT1 152 ppm (76 %) a 4:50/km, LT2 178 ppm (89 %) a 4:05/km y VAM a 3:35/km. A 760 px o menos, el aviso de otra semana se apila y ya no se sale de la página. Cifras, iguales en todas las vistas de cada rol: Atleta y Entrenador, semana 8, 13 de 56,4 km, y Últimos 7 días, 35,9 km · 195 min · 75 %; Grupo, 10,3 de 56,4 km, y 39,5 km · 211 min · 76 %.)*
- [x] 5.2f Sistema de diseño, Sin preparación, Atletas y Preparaciones (D24, D28, D30, D31) *(17 dic: el rótulo «Actual» y el borde de la semana seleccionada van en tinta (13,15:1; antes en verde, que es el color de «completado»), y «✓ Verificado» en Buscar entrenador, en tinta suave (7,18:1). La semana seleccionada muestra el foco de teclado con el mismo aro que el resto de la app. En Sin preparación y en «Esperando a…» el `h1` sale de la tarjeta y queda a la altura de las demás páginas (99 px a 1440 y 90 a 375; antes, entre 400 y 439), con la tarjeta debajo. En Atletas, la lista tiene 5 filas, como el contador, y la preparación propia va aparte bajo «Tu preparación»: 5 + 1 = «6 preparaciones en curso, incluida la tuya». Asistencia muestra a los 5 atletas, también a Ana Gómez, y explica que «Tú (modo grupo)» es el registro propio en modo Grupo. En Preparaciones, «Ver desglose BX · BI · BII» pasa a «Ver semanas y fases». Este botón, «Ver todos los entrenamientos» y «Registrar entrenamiento» (Inicio) abren un modal y llevan ArrowUpRight; el criterio de flechas queda completo en `Icon.jsx`.)*
- [ ] Pendiente (menor, ya existía): al iniciar una preparación de menos de 12 semanas, la tarjeta dice «12 SEMANAS» y debajo la duración real (PreparationPage.jsx:237-259: copiar solo las semanas elegidas).
- Pendientes de la 5.2 que no se arreglan por decisión del usuario (17 dic: los bajos y D23):
  - [x] D19 (resto) Datos › Calendario: las semanas futuras y los días fuera del periodo se ven igual que los demás, sin atenuar. *(18 dic: resuelto en R2. Los días sin datos posibles van atenuados con el fondo de la aplicación (`--bg`), igual que las celdas sin día; el número sigue en tinta suave (4,67:1). Son los anteriores al periodo o al inicio del historial y los posteriores a hoy o al fin del mes: con «Últimos 30 días», del 1 al 4 de octubre y del 5 al 30 de noviembre, y con «Septiembre», del 1 al 13. Hoy ya llevaba su aro y las semanas sin sesiones su «—» desde la 5.2e. Las sesiones de Descanso dicen «—» en vez de «0 km · 0 min»; un no realizado sigue en 0.)*
  - [x] D23 Toda la app: tipos de sesión en inglés («Long run», «Gym + Rodaje»). *(18 dic: resuelto en R1. «Long run» y «Long run / tirada larga» pasan a «Tirada larga»; «Gym + Rodaje», a «Gimnasio + rodaje», y «Gym A/B», a «Gimnasio A/B». Plantillas, plan, historial, gráficas y detalle de sesión usan el mismo nombre. La clave interna sigue en `workoutColor` (long, gym…), y los colores de sesiones, leyendas y gráficas son idénticos a HEAD en 42 vistas (Atleta, Grupo y Entrenador a 1440 y 375). Como plantilla y plan comparten ahora el nombre, el editor del plan muestra «Número de cambios» en la tirada larga del domingo, igual que la plantilla.)*
  - [x] D25 Diario y Preparaciones: el histórico de semanas arranca con la primera tarjeta cortada por la izquierda. *(18 dic: resuelto en R3. La tira ya no se centra en la semana elegida: se alinea al borde con la anterior a la elegida, si caben las dos, o con la elegida sola. La primera tarjeta queda entera a 6 px del borde en Atleta, Grupo y Entrenador a 1440, 1024 y 375 px; antes asomaba cortada entre 71 y 166 px, y a 375 px parecía una tarjeta en blanco. Se realinea también al cambiar de atleta en Preparaciones con la misma semana. Se descartó `scroll-snap`: al tabular chocaba con `revealFocused` y el anillo de foco se salía hasta 65 px. Con teclado, el anillo se ve entero en las 23 paradas (Tab y Mayús+Tab), con y sin movimiento reducido. Queda: al elegir la semana 12 (la última), la tira llega a su final y la anterior asoma cortada por la izquierda, con la elegida entera; no se puede evitar sin un relleno al final de la tira.)*
  - [x] D26 Inicio (1440 y 1024): «Entreno de hoy» y «Rellenar diario» van centrados en vertical y dejan un hueco arriba. *(18 dic: resuelto en R3. La columna izquierda va arriba (`align-self: flex-start`): el hueco sobre «Entreno de hoy» pasa de 71 a 23 px, y con dos molestias, de 134 a 23 px, en Atleta y Entrenador. A 375 px, igual que antes.)*
  - [x] D27 Inicio y Diario: el salto de línea del texto del Descanso sale como «encuentras · bien rodar…», y sus métricas, como «— —». *(18 dic: resuelto en R2. El texto pasa a «Pies y, si te encuentras bien, rodar suave/bici», sin salto de línea, y las métricas del Descanso, a una sola «—» en Inicio y en el Diario; también en el tablero de Preparaciones, que decía «0 min · 0 km».)*
  - [x] D29 Tras atrás/adelante o editar el hash, el h1 muestra un recuadro de foco grueso. *(18 dic: resuelto en la 5.3a, K29.)*
  - [x] D32 (resto) Preparaciones › últimos 7 días: la ⓘ de «Ritmo medio» baja de línea, «Mal descanso» ocupa dos y un día no realizado dice «— min/km». *(18 dic: resuelto en R4. La ⓘ va pegada a la última palabra del rótulo (`TermLabel`, en toda la app; solo cambia dónde se parte una etiqueta que ya no cabía): a 1440 «Ritmo medio ⓘ» queda «Ritmo / medio ⓘ», porque la columna mide unos 90 px. La cifra va al pie de su celda, así que con un rótulo de dos líneas («Mal descanso», «Ritmo medio») las cifras de la fila siguen a la misma altura: antes a 29-39 px del borde según la celda, ahora a 39 en actividad y 37 en bienestar. La cifra no se parte: a 1280 «5:12 min/km» no cabe en 78 px y baja la unidad. Sin dato, «—» sin unidad: un no realizado decía «— min/km», y en «Todos los entrenamientos», «— km · — min · Ritmo — min/km · FC — ppm». «RPE 0/10» no sale: sin RPE ya decía «—».)*
  - [x] D33 Modal Semanas y fases: «Ir a semana» se desalinea en la semana seleccionada, «Cerrar resumen» va a la izquierda y el rótulo mezcla mayúsculas y minúsculas. *(18 dic: resuelto en R4. «Ir a semana» va en una columna fija de 116 px: a 1440 y 1024 px, en el mismo sitio en las 12 semanas (antes se movía 61 px en la seleccionada); a 760 px o menos, en una segunda línea fija con «Semana seleccionada» a su izquierda. Un título largo va en una línea con «…» y no llega al botón; a 320 px «Semana N» y su píldora caben enteros. «Cerrar» a la derecha al pie, como en el resto de modales (antes «Cerrar resumen» a la izquierda), y rótulo «PREPARACIÓN ACTIVA · 12 SEMANAS» (4.6).)*
  - [x] D34 Modal Semanas (Entrenador): la píldora de estado cambia de columna según el largo de la fase y no hay «Cerrar» al pie. *(18 dic: resuelto en R4. Filas en columnas fijas (título · estado de 92 px · km y min · entrenamientos): la píldora va en la misma columna en las 12 semanas (antes entre 130 y 183 px del borde) y, a 760 px o menos, a la derecha del título y arriba aunque este ocupe dos líneas. «Cerrar» al pie, también en «Todos los entrenamientos»; Enter en él o Escape devuelven el foco a «Semana N · ver todas».)*
  - [x] D35 Modal Medias: la ⓘ de «% FC máx medio» baja de línea. *(18 dic: resuelto en R4, con D32: «% FC máx / medio ⓘ», y las cifras de la fila al pie de su caja, en Atleta y Grupo.)*
  - [x] D36 Modal Detalle de sesión: rótulo «Miércoles · 4 NOV» con mayúsculas mezcladas y hora inventada («09:00»). *(18 dic: resuelto en R2. El rótulo sigue el formato del modal del diario («MIÉRCOLES 4 NOV»), también desde Datos, que decía «Lunes · 2 de noviembre» y ahora «LUNES 2 NOV»: la fecha de los registros es la de la tabla (`formatDate`). Fuera la hora de la línea de estado («· 09:00», y «· —» en lo realizado) y el campo `time` de todos los datos y plantillas: el prototipo no registra horas.)*
  - [x] D38 Perfil (1440): «Marcas personales» queda vacía, sin texto de estado vacío, y «Perfiles deportivos» deja media fila libre. *(18 dic: resuelto en R3. Estado vacío «Aún no has añadido marcas personales. Elige una prueba y pulsa «Añadir prueba».», que desaparece al añadir una. Los parámetros fisiológicos ocupan dos filas a la izquierda, y a su derecha van Marcas y Perfiles deportivos, uno encima de otro y cada uno a su altura. A 1440 px, Marcas pasa de 350 a 200 px de alto, ya no queda media fila libre y la página es 149 px más corta. A 760 px o menos sigue en una columna.)*
  - [x] D39 Entrenamientos: distancias invertidas («Series largas» 4 × 800 m y «Series cortas» 5 × 1000 m). *(18 dic: resuelto en R2. Las largas son 5 × 1000 m (53 min · 10,5 km, rec. 2 min) y 4 × 2000 m (60 min · 12,5 km, rec. 2 min 30 s), y las cortas, 10 × 400 m (45 min · 8,4 km, rec. 75 s) y 12 × 200 m (38 min · 7 km, rec. 60 s): las mismas cifras que las sesiones Series del plan, con RPE de 7 a 9. La distancia se guarda en metros sin unidad, como la guarda el editor: «Distancia · metros» ya no sale vacío (en HEAD tampoco se rellenaba), y la tarjeta y el diario añaden «m». Ninguna sesión del plan ni del historial usa estas plantillas.)*
  - [x] D40 Menú: «Buscar entrenador» parte en dos líneas cuando está activo. *(18 dic: resuelto en R3. El texto ocupa el hueco libre y el chevron se le acerca (a la vista, unos 7 px), sin que se mueva en el resto de filas. Con el menú de 236 px, el hueco del texto pasa de 129 a 139 px, y «Buscar entrenador» en negrita mide 137. Con el menú de 210 px (1025-1280 px) las filas miden 178 px y el texto partía en dos líneas aunque no estuviera activo. Ahí el texto del menú baja a 14 px y los huecos a 7 px, en todos los roles; el icono sigue alineado con «MENÚ». Todas las filas miden 44 px a 1440, 1280, 1180, 1100, 1025 y 1024 px en Atleta y Entrenador sin preparación.)*
  - [x] D41 Cifras protagonistas en JetBrains Mono: la coma decimal deja huecos («35 , 9»). *(18 dic: resuelto en R3. La coma de la cifra protagonista sale de DM Sans 700: una `@font-face` «Coma cifra» con `unicode-range: U+002C` y el token `--font-figure`, sin tocar el JSX. Usa el mismo woff2 que ya cargaba la app, así que no hay descarga nueva. El texto no cambia y el lector de pantalla lee el número entero («Distancia 9,6 km»). A 36 px la coma pasa de 21,6 a 8,9 px en Inicio de Grupo, Diario, Preparaciones, Medias y Detalle de sesión; Datos no tiene cifras protagonistas con coma. Las cifras secundarias, también la «de 56,4 km» de Inicio de Grupo, siguen con la coma de la mono. Efecto lateral: en Preparaciones, la franja de totales de la semana ocupa menos filas (de 294 a 244 px de alto a 1024 y 375 px).)*
  - [x] D42 (resto) Datos › tabla: la media de RPE del total semanal se parte en dos líneas en algunas semanas. *(18 dic: resuelto en R2. «Media: 5,0» y «Media: … ppm» no se parten (16 px de alto; antes 34 en la semana 7 a 1440 y en todas a 375). Las notas cortadas ya llevaban en `title` el texto completo, que además está entero en el DOM.)*
  - [x] D43 Diario › tablero: el pie del día dice «6,0 km» y la tarjeta «6 km»; en Descanso, «0,0 km». *(18 dic: resuelto en R2. El pie usa `format()` sin decimal fijo, como la tarjeta («6 km», «10 km», «11,8 km»), y el Descanso dice «—».)*
  - [x] D45 Preparaciones › paleta de plantillas: dos nombres se cortan por 2 y 6 px; el resto, de 16 a 119 px. *(18 dic: resuelto en R4. El nombre ocupa hasta dos líneas (`line-clamp`) y solo entonces se corta con «…»; ensanchar la tarjeta no bastaba, porque se cortaban 11 de 15. Ahora no se corta ninguno a 1440, 1024 y 375 px; la tarjeta sigue en 180 px de ancho y pasa de 86 a 101 de alto. Se mantienen el `title` con el nombre completo y el arrastre con ratón. De paso, las 30 plantillas de ejemplo repetían 15 nombres (la segunda vuelta de tipos tomaba la misma descripción): ahora los 30 son distintos en Entrenamientos y en la paleta. Nada del plan ni del historial usa esos nombres.)*
- [x] 5.3 Repaso con teclado: menú, un modal, guardar el diario.
  *(17 dic: Repaso: 31 defectos (7 altos, 19 medios, 5 bajos) con teclado en 15 vistas y 16 modales a 1440 y 375; el diario se rellena, guarda y descarta entero con teclado. Decisión del usuario (17 dic): se arreglan altos y medios; los bajos quedan pendientes.)*
  *(18 dic: hecha en seis subpasos (5.3a-5.3f), cada uno verificado por separado con teclado y ratón a 1440 y 375 y con la consola limpia: resueltos los 7 altos y los 19 medios, y además K29, de los bajos.)*
  - [ ] Pendiente (baja): K13, K28 y K31 del repaso.
  - [x] K30 «Ir a semana» va dentro de un `summary` (dos controles anidados). *(18 dic: resuelto en R4. El botón sale del `summary` y se pinta sobre su línea, en el mismo sitio. Nombre accesible «Ir a semana N». Con teclado: Tab va del `summary` a su «Ir a semana»; Enter y Espacio abren y cierran la semana o, en el botón, la eligen y cierran el modal con el foco de vuelta en «Resumen de fases». El clic en el `summary` ya no puede elegir la semana.)*
  - [ ] Pendiente (baja): tras «Añadir molestia» el foco va al selector de zona en Inicio (5.3e) y al «Quitar» de la molestia nueva en el diario (5.3f); conviene igualarlos.
  - [ ] Pendiente (baja, ya en HEAD): al crear una preparación desde Iniciar preparación, el foco cae en `body`.
  - [ ] Pendiente: sin probar con lector de pantalla, Safari ni Firefox (todo se comprobó en Chrome).
- [x] 5.3a Menú y navegación (K01-K03, K16, K19, K29) *(17 dic: hasta 1024 px el menú cerrado queda fuera del tabulador (`visibility: hidden` desde que se cierra; solo se anima la apertura, y no con movimiento reducido): a 375 px había 8 paradas invisibles en Atleta, 7 en Grupo y 11 en Entrenador, y ahora ninguna. El ☰ lleva `aria-expanded` y `aria-controls`; al abrir, el foco va al botón × «Cerrar menú», nuevo y primero del menú, y Tab y Shift+Tab se quedan dentro, con el `main` en `inert` y el fondo sin desplazarse; Escape, × o un clic en el fondo cierran y devuelven el foco al ☰. Si la ventana pasa de 1024 px con el menú abierto, se cierra y el foco va a la entrada activa. Al cambiar de página o de rol desde el menú (también en escritorio), con un enlace interno o con atrás/adelante, el foco va al h1, y también al cerrar «Solicitud registrada»; la carga inicial no lo mueve. Los títulos que reciben el foco por programa (h1 y h2) no llevan recuadro. «Saltar al contenido» es la primera parada, solo se ve con foco y lleva al h1; es un botón, así que no toca el hash.)*
- [x] 5.3b Selector de fecha y lista desplazable (K05, K06) *(17 dic: el selector de fecha sigue el patrón «Date Picker Dialog» del APG. Al abrir, el foco va al día elegido o a hoy; las flechas mueven por días, Inicio/Fin al lunes y al domingo, RePág/AvPág de mes y con Mayús de año; Enter o Espacio eligen y cierran; Escape cierra sin cambiar y sin cerrar el modal; Tab y Shift+Tab se quedan en el calendario (botones de mes, día y pie), y al cerrar el foco vuelve al botón, que anuncia también la fecha elegida. Rejilla con `grid`/`row`/`gridcell`, nombre de fecha completa, `aria-selected` y `aria-current="date"` en hoy; un solo día en el tabulador. Dentro de un modal el popover se pinta en su caja (lo que queda fuera de un `aria-modal` no existe para un lector de pantalla) y retiene él mismo el tabulador, así que `ModalShell` no cambia. Ya no se cierra al desplazar: sigue al botón y solo se cierra si el botón sale de la ventana; su alto se mide en vez de estimarse. «Hoy» y el mínimo son el hoy del prototipo (D2, 4 nov 2026): las tres fechas objetivo (Iniciar preparación, Solicitar preparación y Objetivos) llevan `min`, los días anteriores salen deshabilitados, el teclado no pasa de ahí y el mes anterior queda `aria-disabled`. Cabecera «Noviembre de 2026». Se mantienen los 40 × 40 y el popover de 304 px por debajo de 760 px. La lista de «Ver todos los entrenamientos» (3.912 px en un hueco de 585) es, cuando no cabe, una región con nombre en el tabulador que se recorre con flechas, AvPág, Inicio y Fin; también la de semanas, que usa el mismo modal. Comprobado solo con teclado a 1440 y 375 en los tres usos, consola limpia.)*
- [x] 5.3c Datos y pestañas (K04, K23, K24, K26) *(18 dic: en la tabla de Datos la fila ya no recibe el foco ni se anuncia como botón (llevaba dentro otro, la píldora de estado, y Enter y Espacio no hacían nada); la celda de fecha es un botón real («Ver sesión del lunes 2 nov · Gym + Rodaje», 42 px de alto a 375) que abre el detalle con Enter o Espacio, y Escape devuelve el foco a él; el clic en toda la fila sigue abriéndola y la píldora sigue siendo su propio botón. Datos/Gráficas, Tabla/Calendario y Semanal/Mensual (Medias) cambian cada una un panel, así que son pestañas del APG con activación automática (cambiar de panel es inmediato): `tablist`/`tab`/`tabpanel`, `aria-selected`, `aria-controls` a un único panel nombrado por la pestaña elegida, solo la elegida en el tabulador, flechas en bucle e Inicio/Fin. La tira de semanas (Diario y Preparaciones) no controla un panel propio sino la semana de toda la página, y es una lista larga que se desplaza: pasa a botones con `aria-pressed` en un `role=group`. Los 30 días de la carga interna son un grupo con una sola parada (empieza en hoy): flechas e Inicio/Fin mueven por días y desplazan el marco, cada día se nombra con lo que dice la burbuja (fecha, sesiones, km, min y WT/HRV/FCR, o RPE y FC en Grupo), la burbuja sale también con el foco de teclado, dentro de la tarjeta, e Intro o Espacio abren la sesión; el marco de esa gráfica ya no es región enfocable (habría dos paradas seguidas) y la carga externa conserva la suya. La asistencia de Atletas a 375 es una región desplazable con nombre, como la tabla de Datos (2.4). `useTabs` y `useHorizontalOverflow` en `src/components/ui/keyboard.js`. Comprobado solo con teclado, y con ratón, a 1440 y 375 en Atleta, Grupo y Entrenador, consola limpia.)*
- [x] 5.3e Avisos y foco que se pierde (K07, K15, K20, K21) *(18 dic: el aviso con «Deshacer» dura 10 s (antes 6; WCAG 2.2.1) y su tiempo se para mientras tiene el foco o el ratón encima y se reanuda al salir (con al menos 2 s); el resto de avisos sigue en 2,8 s con la misma pausa. En el DOM va justo después del punto de foco (en pantalla sigue fijo abajo): tras la lista de objetivos, dentro del día del plan que se acaba de cambiar o tras las acciones de la semana al pegar una semana; así «Deshacer» queda a 1 Tab en objetivos (antes 106), a 2 en el plan (antes 21) y a 10 en Entrenamientos. Soltar un bloque sobre el aviso no lo aplica al día que lo contiene. Si el aviso se va con el foco dentro, este pasa a un sitio lógico (h1 de Entrenamientos, «Deshacer» o «Copiar semana» del plan, h2 de objetivos) y, al deshacer, a lo recuperado; nunca a `body`. Anillo de foco en blanco dentro del aviso. Los controles que desaparecen o se deshabilitan al usarlos dejan el foco en un destino lógico, nunca en `body`: Quitar objetivo y Quitar molestia, al «Quitar» siguiente o anterior y, si no queda ninguno, al título del bloque o al selector de zona; Añadir molestia y Añadir objetivo, al campo inicial; Semana anterior en la 1 (y siguiente en la última), a la otra flecha; Volver a semana actual, a esa semana en la tira; Editar entrenamiento, al campo «Nombre» con su etiqueta a la vista; en los títulos del perfil, Aceptar, Cancelar y Escape van a su «Editar», Eliminar al «Editar» vecino o al campo de añadir, y Añadir título a ese campo; Quitar filtros, a la búsqueda. Los destinos llevan `scroll-margin-bottom` (`--toast-clearance`) para que el aviso no los tape a 375. «Buscar atletas» lleva el foco al h2 «Atletas disponibles» (sin recuadro). Los 30 bloques arrastrables de la paleta salen del tabulador (pasan a `div` arrastrables y su marco no es parada; de 30 paradas inútiles a 0) y desde el teclado se usa «Usar plantilla…» en cada día; arrastrar con ratón sigue igual. `useFocusAfter` en `src/components/ui/keyboard.js`. Comprobado solo con teclado, y con ratón, a 1440 y 375, consola limpia.)*
- [x] 5.3d Foco visible y movimiento reducido (K08-K12, K14, K27) *(18 dic: todo anillo de foco en tinta (lima sobre el menú) y de 12:1 o más frente a su fondo (9,1:1 el lima del menú). Tiradores de bienestar y de dolor con anillo de tinta de 3 px en sombra (`--focus-ring`), cada navegador en su regla (juntas, el navegador descartaba la de dolor); el deslizador vacío pasa a opacidad 1 con el foco: de sin indicador o 2,55:1 a 12,8-13,4:1 sobre el panel y 5:1 o más frente a la pista. La opción marcada de «¿Has realizado el entrenamiento?» pasa de 1,17:1 a 13,15:1; los campos de formulario (diario, editor, perfil, objetivos), de 1,63:1 a 13:1; «Buscar entrenador» y «Subir foto», de ningún indicador a 12-13:1 en su caja y en el avatar. Los contenedores con scroll ya no cortan el anillo: hueco de 6 px en el menú y la tira de semanas, anillo hacia dentro en Hoy/Mañana, la rejilla del plan y las fichas de atleta, y al tabular se muestra entero lo que solo asomaba (`revealFocused`); en los modales queda sitio bajo los campos del pie, y por debajo de 620 px las fichas de atleta caben en su tira (287 px como mucho, con puntos suspensivos). Con movimiento reducido, una regla global deja las transiciones y animaciones en 0 s (de 184 entradas con duración a 0, también en los tiradores) y el desplazamiento que pide JavaScript es inmediato (`scrollBehavior`); 0 s y no 0,01 ms porque transition-property vale «all» por defecto y el menú a 375 perdía el foco al abrirse. Sin movimiento reducido, todo igual que antes. Capturas sin foco iguales a HEAD a 1440 y 375. Comprobado solo con teclado, consola limpia.)*
- [x] 5.3f Diario y remates (K17, K18, K22, K25) *(18 dic: aviso común de cambios sin guardar (`DiscardChanges.jsx`: `useDiscardGuard` y `DiscardBar`) en el diario, el editor de entrenamiento (plan y plantillas) e Iniciar preparación: con cambios, Escape, Cancelar, × o clic fuera (donde cierra) muestran «Tienes cambios sin guardar» con «Seguir editando» y «Descartar cambios»; sin cambios se cierra como antes. La primera frase es la misma y la pregunta depende del sitio: «¿Quieres descartar este registro?», «…los cambios?» o «…esta preparación?». Al seguir editando, o con un segundo Escape, el foco vuelve al campo de antes con lo escrito intacto, o al «Cancelar» si el aviso salió de él; nunca a `body`. En el diario, tras «Añadir molestia» el foco va al «Quitar» de la molestia nueva. El diario bloquea el scroll del fondo como `ModalShell` (antes, a 1440, la rueda lo movía de 14 a 115 px) y al cerrar la posición no salta; no pasa a `ModalShell` porque un clic fuera no lo cierra. Los botones de asistencia de Grupo › Diario se llamaban «Hecho», «A medias» o «Marcar»; ahora llevan día y estado: «Martes 3 nov: hecho», «Miércoles 4 nov: sin marcar», «Jueves 5 nov: descanso», «Viernes 6 nov: aún no». Diario, editor, Iniciar preparación y aviso del diario idénticos a HEAD píxel a píxel a 1440 y 375. Comprobado con teclado y ratón, consola limpia.)*
- [ ] Pendiente (menor): la carga externa acumulada solo da sus valores al pasar el ratón; los km y minutos de cada sesión están en la Tabla.
- [ ] 5.4 Fusionar `rediseno` en `main` (esto despliega en AWS) y comprobar la web publicada.

---

## Orden recomendado

| Orden | Bloque | Por qué |
|---|---|---|
| 1 | Fase 0 | Sin esto, todo lo demás tiene riesgo de pérdida. |
| 2 | 1.1, 1.5, 1.9, 2.3 | Fallos rápidos y visibles. |
| 3 | 1.2, 1.3, 1.4, 1.8 | Coherencia de datos: es lo que más resta credibilidad en una defensa. |
| 4 | 1.6, 1.7, 1.10, 2.1, 2.2 | Flujos y modales. |
| 5 | Fase 3 | Base técnica del rediseño. |
| 6 | Fase 4 | Rediseño. Va después de los tokens para no hacerlo dos veces. |
| 7 | 2.4, 2.5, 2.6, Fase 5 | Pulido y despliegue. |

## Qué mantener tal cual

- Menú lateral navy con lima y el logotipo.
- Estados con símbolo además de color (✓ ½ ✕).
- Glosario con el icono ⓘ.
- Mínimo tipográfico de 12 px, `:focus-visible` y `prefers-reduced-motion`.
- "Deshacer" tras eliminar una plantilla.
- La estructura del modal del diario (`JournalModal.jsx`): es el mejor resuelto.

## Qué se ha revisado y qué no

- **Revisado en el navegador:** Inicio (atleta, grupo y entrenador), Diario (atleta y grupo), Datos (tabla y gráficas), Perfil, Atletas, Preparaciones, Entrenamientos; modales de diario, editor de plantilla y revisión de solicitud; las 9 vistas a 375 px.
- **Revisado solo en el código:** Buscar entrenador y sus modales (no se puede llegar desde la interfaz), botones de `ActivityForm`.
- **Sin revisar:** detalle de sesión, resumen de fases, medias del diario, modales de nueva preparación y nueva semana, arrastrar y soltar, pestaña Calendario de Datos, contraste de color.
- **Sin pruebas automáticas:** el proyecto no tiene script de tests, así que todo se comprueba a mano.
