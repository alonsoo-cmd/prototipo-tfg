# Casos de uso · Edurance

Casos de uso de la aplicación del TFG. Complementan a las historias de usuario (HU): las HU indican **qué** quiere cada usuario y los casos de uso detallan **cómo** es la interacción paso a paso en los flujos más complejos, con sus alternativas y errores.

## Diagrama

![Diagrama de casos de uso](diagrama-casos-de-uso.svg)

El diagrama se genera a partir de [`diagrama-casos-de-uso.puml`](diagrama-casos-de-uso.puml). GitHub no dibuja PlantUML, así que tras cada cambio hay que volver a exportar el SVG:

- **VS Code** (extensión PlantUML): `Cmd + Shift + P` → «PlantUML: Export Current Diagram» → `svg`.
- **Terminal:** `plantuml -tsvg diagrama-casos-de-uso.puml`

## Índice

| CU | Nombre | Actor principal | Actores secundarios | HU relacionadas | Estado |
|---|---|---|---|---|---|
| [CU-01](CU-01-registro-y-rol-entrenador.md) | Registrarse y obtener el rol de entrenador | Visitante | Administrador | HU01, HU02, HU52 | 🟡 Borrador |
| [CU-02](CU-02-establecer-preparacion.md) | Establecer una preparación entrenador–atleta | Atleta | Entrenador | HU11, HU13, HU14 | 🟡 Borrador |
| [CU-03](CU-03-planificar-semana.md) | Planificar una semana de entrenamiento | Entrenador | — | HU38, HU39, HU40, HU41, HU42, HU43, HU44, HU45, HU56, HU57 | 🟡 Borrador |
| [CU-04](CU-04-registrar-entrenamiento-y-diario.md) | Registrar el entrenamiento del día y el diario | Atleta | — | HU16, HU17, HU18, HU19, HU20, HU22, HU24 | 🟡 Borrador |
| [CU-05](CU-05-supervisar-atleta-y-alertas.md) | Supervisar a un atleta y recibir alertas de molestias | Entrenador | Sistema (temporizador) | HU33, HU34, HU35, HU36, HU37 | 🟡 Borrador |
| [CU-06](CU-06-sincronizar-con-strava.md) | Sincronizar un entrenamiento con Strava | Atleta | Strava (sistema externo) | HU21 | 🟡 Borrador |

## Plantilla

Cada caso de uso sigue la misma estructura:

| Campo | Contenido |
|---|---|
| ID y nombre | Identificador `CU-NN` y nombre en infinitivo |
| Actores | Principal (quien inicia el caso de uso) y secundarios |
| HU relacionadas | Trazabilidad con las historias de usuario |
| Precondiciones | Qué tiene que cumplirse antes de empezar |
| Postcondiciones | Qué queda cumplido al terminar con éxito |
| Flujo principal | Pasos numerados, alternando actor y sistema |
| Flujos alternativos | Numerados por el paso del que se desvían (4a, 6b…) |
| Excepciones | Errores y casos límite |

## Leyenda de estado

- 🟡 Borrador: pendiente de revisión.
- 🟢 Revisado: validado por Alonso.
