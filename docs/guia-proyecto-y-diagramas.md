# SMAE Catalog — guía del proyecto y diagramas

> Estado de la documentación: contrastada con el código, el contrato OpenAPI,
> la migración inicial y `docker-compose.yml` del repositorio disponible.
>
> **Importante:** este repositorio contiene la API y su modelo de datos. No
> contiene código de una web ni de una app móvil. Las propuestas para esos
> clientes se identifican como propuestas y no como funcionalidades existentes.

## 1. Resumen y alcance actual

SMAE Catalog expone por HTTP un catálogo versionado por edición. Los
consumidores consultan ediciones publicadas, clasificación, secciones,
alimentos, porciones, datos nutricionales, unidades y comidas preparadas.

| Área | Estado comprobado |
|---|---|
| API REST | Implementada con Node.js, TypeScript y Fastify. Las rutas públicas actuales son de lectura. |
| Contrato HTTP | OpenAPI en [`openapi.yaml`](./openapi.yaml), Swagger UI en `/docs` y contrato JSON en `/docs/json`. |
| Persistencia | PostgreSQL, acceso mediante Drizzle ORM y migraciones en `drizzle/`. |
| Validación de parámetros | Esquemas JSON de Fastify y utilidades compartidas de paginación/UUID. |
| Importación | Existen tablas para lotes y errores, pero no hay flujo de importación conectado ni endpoints de importación registrados. |
| Web y app | No hay frontend ni aplicación móvil en este repositorio. Deben ser clientes separados de la API. |
| Contenedores | El Compose actual inicia únicamente PostgreSQL. La API se ejecuta por separado con Node.js. |
| Redis, almacenamiento de archivos y ambientes desplegados | No están configurados en este repositorio. |

La API no administra pacientes, usuarios clínicos, dietas ni consumo. Si la app
necesita esos conceptos, pertenecen al backend de la aplicación y no deben
convertirse automáticamente en tablas de este catálogo.

## 2. Cómo está construido el servicio

### Stack y comandos disponibles

- Node.js `>=22`, TypeScript y Fastify 5.
- PostgreSQL 17 en desarrollo local, con `pg` y Drizzle ORM.
- Swagger/OpenAPI para describir la API; Helmet y CORS se registran como plugins.
- Vitest para pruebas.

Comandos definidos en `package.json`:

| Objetivo | Comando |
|---|---|
| Instalar dependencias | `pnpm install` |
| Iniciar PostgreSQL local | `docker compose up -d postgres` |
| Iniciar API en desarrollo | `pnpm dev` |
| Compilar | `pnpm build` |
| Verificar tipos | `pnpm typecheck` |
| Ejecutar pruebas | `pnpm test` |
| Generar migración desde cambios de schema | `pnpm db:generate` |
| Aplicar migraciones | `pnpm db:migrate` |
| Abrir Drizzle Studio | `pnpm db:studio` |

Configurar `DATABASE_URL` para la conexión PostgreSQL. En desarrollo local,
el Compose declara `smae_catalog`, usuario `postgres`, contraseña `postgres` y
puerto `5432`; esas credenciales son únicamente valores locales de desarrollo,
no una configuración de producción. La API escucha por defecto en
`0.0.0.0:3000`. Las variables `NODE_ENV`, `HOST` y `PORT` también están
definidas en `src/infrastructure/config/env.ts`.

El Compose no aplica migraciones ni inicia la API. Ejecutar por separado
`pnpm db:migrate` y `pnpm dev`. La documentación Swagger está en
`http://localhost:3000/docs`.

### Estructura existente

```text
src/
├── app.ts                         # crea Fastify y registra plugins/rutas
├── server.ts                      # inicia el servidor HTTP
├── modules/                       # rutas HTTP por recurso
│   ├── editions/
│   ├── foods/
│   ├── groups/
│   ├── health/
│   ├── nutritional-data/
│   ├── portions/
│   ├── prepared-foods/
│   └── sections/
├── infrastructure/
│   ├── config/
│   ├── database/                  # conexión y schemas Drizzle
│   └── http/                      # plugins Fastify
└── shared/                        # errores, tipos y validación compartida
drizzle/                            # migraciones y snapshots
docs/openapi.yaml                   # contrato HTTP
tests/                              # pruebas actuales de app y rutas
```

En el código actual, los handlers de rutas consultan Drizzle directamente; no
hay una capa de casos de uso, entidades de dominio, interfaces de repositorio
ni adaptadores hexagonales separados. El modelo de dominio que sigue es una
propuesta de diseño derivada de la lógica y los datos actuales.

## 3. Contrato y funcionalidades disponibles

Todas las rutas de catálogo requieren filtrar por una edición cuando aplica y
excluyen ediciones cuyo estado no sea `published`. La búsqueda paginada usa
`page` (por defecto `1`) y `pageSize` (por defecto `20`, máximo `100`). Los
valores PostgreSQL `numeric` se exponen como cadenas decimales para evitar
pérdida de precisión.

| Método y ruta | Capacidad |
|---|---|
| `GET /health` | Estado de disponibilidad del proceso HTTP. |
| `GET /api/v1/editions` | Ediciones publicadas, ordenadas por número. |
| `GET /api/v1/food-groups?editionId=...` | Grupos de una edición publicada. |
| `GET /api/v1/food-subgroups?groupId=...` | Subgrupos del grupo publicado indicado. |
| `GET /api/v1/sections?editionId=...` | Secciones y definiciones de columnas; admite filtros `groupId` y `subgroupId`. |
| `GET /api/v1/foods?editionId=...` | Búsqueda paginada por `q`, `sectionId`, `groupId` y `subgroupId`. |
| `GET /api/v1/foods/{foodId}/portions` | Porciones y unidad de medida, si existe. |
| `GET /api/v1/data-definitions?editionId=...` | Definiciones de datos de una edición publicada. |
| `GET /api/v1/foods/{foodId}/nutritional-data` | Datos agrupados por porción; `portionId` es opcional. |
| `GET /api/v1/measurement-units` | Unidades activas. |
| `GET /api/v1/restaurant-brands?editionId=...` | Marcas de una edición publicada. |
| `GET /api/v1/prepared-foods?editionId=...` | Búsqueda paginada con filtros `q`, `type`, `sectionId` y `brandId`. |
| `GET /api/v1/prepared-foods/{preparedFoodId}/portions` | Porciones de comida preparada. |
| `GET /api/v1/prepared-foods/{preparedFoodId}/equivalents` | Equivalencias SMAE; admite filtro `portionId`. |

La ruta para detalle con `foodId` o `preparedFoodId` devuelve `404` cuando el
recurso no existe en una edición publicada. Las operaciones de escritura y
administración no forman parte del contrato público actual.

## 4. Diagrama de casos de uso

El actor principal existente es cualquier consumidor HTTP autorizado a alcanzar
la API; no hay autenticación configurada en el código mostrado. El cliente web
o móvil propuesto consumiría esos mismos casos de uso.

```mermaid
flowchart LR
  Consumer["Consumidor del catálogo<br/>(web, app o integración)"]
  Operator["Operador del catálogo<br/>(futuro; no expuesto)"]

  subgraph SMAE["SMAE Catalog API"]
    UC1(["Consultar ediciones publicadas"])
    UC2(["Explorar grupos y secciones"])
    UC3(["Buscar alimentos"])
    UC4(["Consultar porciones"])
    UC5(["Consultar datos nutricionales"])
    UC6(["Buscar comidas preparadas"])
    UC7(["Consultar equivalencias"])
    UC8(["Comprobar disponibilidad"])
    UC9(["Importar y validar una edición<br/>(no implementado)"])
  end

  Consumer --> UC1
  Consumer --> UC2
  Consumer --> UC3
  Consumer --> UC4
  Consumer --> UC5
  Consumer --> UC6
  Consumer --> UC7
  Consumer --> UC8
  Operator -. futuro .-> UC9
```

**Responsabilidades de los actores**

- **Consumidor:** escoger una edición publicada, enviar filtros/identificadores
  válidos y presentar la información del catálogo. La API no guarda preferencias
  ni selecciones del consumidor.
- **Operador (propuesto):** preparar y validar una nueva edición mediante un
  proceso interno con controles de acceso. No existe un endpoint para esa tarea.
- **SMAE Catalog API:** validar la forma de la solicitud, limitar resultados,
  leer los datos versionados y devolver respuestas JSON.
- **PostgreSQL:** persistir catálogo, relaciones entre ediciones y metadatos de
  importación. Redis y almacenamiento de archivos no son actores del sistema
  actual.

## 5. Diagrama de actividades y reglas del proceso

El flujo representa la navegación de consulta que la app puede iniciar con las
rutas ya existentes. Cada llamada al servidor es independiente; el cliente
conserva temporalmente la selección de edición, filtros e IDs.

```mermaid
flowchart TD
  Start([Inicio]) --> LoadEditions["Solicitar ediciones publicadas"]
  LoadEditions --> Editions{"¿Hay una edición disponible?"}
  Editions -- No --> Empty["Mostrar catálogo no disponible"]
  Editions -- Sí --> SelectEdition["Seleccionar edición"]
  SelectEdition --> Browse["Consultar grupos y secciones"]
  Browse --> Search["Buscar alimentos con filtros"]
  Search --> Results{"¿Hay resultados?"}
  Results -- No --> NoResults["Mostrar estado sin resultados"]
  Results -- Sí --> Choose["Seleccionar alimento"]
  Choose --> Portions["Consultar porciones"]
  Portions --> Nutrition["Consultar valores nutricionales"]
  Nutrition --> Detail["Mostrar datos de alimento y porción"]
  Detail --> More{"¿Realizar otra consulta?"}
  NoResults --> More
  More -- Sí --> Search
  More -- No --> End([Fin])
  Empty --> End
```

**Reglas comprobadas en la implementación**

1. Las consultas de catálogo se filtran por ediciones con estado `published`;
   las ediciones no publicadas no deben mostrarse en la experiencia de lectura.
2. Los grupos, definiciones, marcas, alimentos preparados y secciones se
   consultan en el contexto de la edición correspondiente.
3. La búsqueda de alimentos admite coincidencia parcial sin distinguir
   mayúsculas/minúsculas sobre el nombre (`q`) y filtros por sección, grupo y
   subgrupo.
4. Los resultados paginados tienen tamaño predeterminado de 20 y máximo de 100.
5. Las porciones pueden no tener unidad normalizada; la unidad asociada es
   opcional. La API también conserva texto original de cantidades.
6. El dato nutricional se vincula a una porción y a una definición. Su estado
   puede ser `known`, `not_determined` o `not_applicable`; por ello, un valor
   ausente no equivale automáticamente a cero.
7. El cliente debe conservar el valor decimal como decimal/string, no convertir
   en punto flotante para presentarlo o recalcularlo sin una política definida.
8. No se debe mostrar una equivalencia de comida preparada como una cantidad
   personalizada/calculada: la API entrega la equivalencia catalogada.

**Importación:** el esquema persiste lotes y errores; no se encontró lógica
ejecutable para validar archivos, confirmar transacciones o almacenar esos
registros desde la API. Una actividad de importación es trabajo futuro, no una
funcionalidad disponible.

## 6. Diagrama de clases conceptual

Conceptos del negocio, sin convertir el diagrama en tablas. Las cardinalidades
reflejan el modelo actual de datos; `DataDefinition` describe un atributo
medible y `SectionDataDefinition` configura su presentación en una sección.

```mermaid
classDiagram
direction LR

class EdicionCatalogo {
  numero
  nombre
  estado
}
class GrupoAlimentario {
  nombre
  orden
}
class SubgrupoAlimentario {
  nombre
  orden
}
class SeccionCatalogo {
  codigo
  titulo
  orden
}
class DefinicionDato {
  codigo
  nombre
  tipo
  unidad
}
class ConfiguracionColumna {
  etiqueta
  esRequerida
  orden
}
class Alimento {
  nombre
  descripcion
}
class RelacionEntreEdiciones {
  tipo
  notas
}
class Porcion {
  cantidadSugerida
  pesoBruto
  pesoNeto
}
class UnidadMedida {
  codigo
  nombre
  simbolo
}
class ValorNutricional {
  valor
  estado
  textoOriginal
}
class MarcaRestaurante {
  nombre
}
class ComidaPreparada {
  tipo
  nombre
}
class PorcionPreparada {
  cantidad
  etiqueta
  energia
}
class EquivalenciaSMAE {
  cantidad
}
class LoteImportacion {
  nombreArchivo
  estado
  conteos
}
class ErrorImportacion {
  fila
  columna
  codigo
  mensaje
}

EdicionCatalogo "1" --> "0..*" GrupoAlimentario : organiza
GrupoAlimentario "1" --> "0..*" SubgrupoAlimentario : contiene
EdicionCatalogo "1" --> "0..*" SeccionCatalogo : publica
GrupoAlimentario "1" --> "0..*" SeccionCatalogo : clasifica
SubgrupoAlimentario "0..1" --> "0..*" SeccionCatalogo : subdivide
EdicionCatalogo "1" --> "0..*" DefinicionDato : define
SeccionCatalogo "1" --> "0..*" ConfiguracionColumna : muestra
DefinicionDato "1" --> "0..*" ConfiguracionColumna : se configura
SeccionCatalogo "1" --> "0..*" Alimento : contiene
Alimento "1" --> "0..*" Porcion : ofrece
Porcion "1" --> "0..*" ValorNutricional : cuantifica
DefinicionDato "1" --> "0..*" ValorNutricional : define
UnidadMedida "0..1" --> "0..*" Porcion : mide
Alimento "1" --> "0..*" RelacionEntreEdiciones : origen
Alimento "0..1" --> "0..*" RelacionEntreEdiciones : destino
EdicionCatalogo "1" --> "0..*" MarcaRestaurante : incluye
MarcaRestaurante "0..1" --> "0..*" ComidaPreparada : identifica
SeccionCatalogo "1" --> "0..*" ComidaPreparada : contiene
ComidaPreparada "1" --> "0..*" PorcionPreparada : ofrece
UnidadMedida "0..1" --> "0..*" PorcionPreparada : mide
PorcionPreparada "1" --> "0..*" EquivalenciaSMAE : tiene
GrupoAlimentario "1" --> "0..*" EquivalenciaSMAE : clasifica
SubgrupoAlimentario "0..1" --> "0..*" EquivalenciaSMAE : precisa
EdicionCatalogo "1" --> "0..*" LoteImportacion : recibe
LoteImportacion "1" --> "0..*" ErrorImportacion : reporta
```

Las relaciones entre ediciones se almacenan entre registros de alimento
versionados. No implican que una misma instancia de alimento cambie de edición.

## 7. Diagrama de clases de dominio (propuesta)

No hay clases de dominio explícitas en el código actual. El siguiente diseño
sirve como vocabulario para extraer lógica del handler si el negocio requiere
reglas más complejas; no obliga a convertir cada registro de persistencia en
una entidad rica.

```mermaid
classDiagram
direction TB

class CatalogEdition {
  <<Aggregate Root>>
  EditionId id
  EditionNumber number
  EditionStatus status
  publish()
}
class Food {
  <<Aggregate Root>>
  FoodId id
  EditionId editionId
  FoodName name
}
class FoodPortion {
  PortionId id
  Measurement suggestedAmount
  Weight grossWeight
  Weight netWeight
}
class FoodDataValue {
  DataDefinitionId definitionId
  DataValue value
  DataValueStatus status
}
class FoodGroup {
  <<Aggregate Root>>
  GroupId id
  EditionId editionId
}
class FoodSubgroup {
  SubgroupId id
  GroupId groupId
}
class CatalogSection {
  SectionId id
  EditionId editionId
  GroupId groupId
  SubgroupId subgroupId
}
class DataDefinition {
  <<Aggregate Root>>
  DataDefinitionId id
  EditionId editionId
  DataValueType valueType
}
class PreparedFood {
  <<Aggregate Root>>
  PreparedFoodId id
  SectionId sectionId
  PreparedFoodType type
}
class PreparedFoodPortion {
  PortionId id
  Measurement amount
}
class PreparedFoodEquivalent {
  GroupId groupId
  SubgroupId subgroupId
  EquivalentAmount amount
}
class FoodEditionRelation {
  FoodId source
  FoodId target
  RelationType type
}
class ImportBatch {
  <<Aggregate Root futuro>>
  ImportBatchId id
  EditionId editionId
  ImportStatus status
}
class ImportError {
  RowNumber row
  ErrorCode code
}
class Measurement {
  <<Value Object>>
  decimal quantity
  UnitId unit
}
class DataValue {
  <<Value Object>>
  decimal numericValue
  string textValue
  boolean booleanValue
}

CatalogEdition "1" --> "0..*" FoodGroup
CatalogEdition "1" --> "0..*" CatalogSection
CatalogEdition "1" --> "0..*" DataDefinition
CatalogSection "1" --> "0..*" Food
CatalogSection "1" --> "0..*" PreparedFood
Food "1" *-- "0..*" FoodPortion
FoodPortion "1" *-- "0..*" FoodDataValue
FoodDataValue --> DataDefinition
FoodGroup "1" --> "0..*" FoodSubgroup
FoodEditionRelation --> Food : source/target IDs
PreparedFood "1" *-- "0..*" PreparedFoodPortion
PreparedFoodPortion "1" *-- "0..*" PreparedFoodEquivalent
PreparedFoodEquivalent --> FoodGroup
PreparedFoodEquivalent --> FoodSubgroup
FoodPortion --> Measurement
PreparedFoodPortion --> Measurement
FoodDataValue --> DataValue
ImportBatch "1" *-- "0..*" ImportError
```

**Límites sugeridos (por validar antes de implementar):**

- `CatalogEdition` controla transiciones de estado; las ediciones ya
  publicadas deben tratarse como referencias históricas inmutables en los
  procesos de carga.
- `Food` mantiene sus porciones y datos de valor por porción, evitando mezclar
  los datos nutricionales de ediciones diferentes.
- `PreparedFood` mantiene sus porciones y equivalencias.
- `Measurement`, `DataValue`, `EditionNumber` y `EquivalentAmount` son
  candidatos a objetos de valor. Las validaciones exactas de positividad,
  escala/unidad y coherencia de tipo deben confirmarse contra la fuente SMAE:
  no están implementadas como clases de dominio.
- No crear un agregado de importación utilizable hasta definir el formato de
  entrada, las reglas de validación, el acceso, la política transaccional y el
  mecanismo para almacenar el archivo.

## 8. Diagrama de componentes y arquitectura hexagonal

El lado izquierdo es lo que está conectado hoy. El área discontinua es una
separación hexagonal propuesta, todavía no implementada. Por tanto, la API
actual es modular por rutas, pero **no está implementada como arquitectura
hexagonal**.

```mermaid
flowchart LR
  Client["Consumidor HTTP"]
  subgraph Current["Implementación actual"]
    Fastify["Fastify + plugins"]
    Routes["Módulos de rutas"]
    Drizzle["Drizzle ORM"]
    PG[("PostgreSQL")]
    OpenAPI["OpenAPI / Swagger"]
    Fastify --> Routes
    Routes --> Drizzle
    Drizzle --> PG
    OpenAPI -. describe .-> Fastify
  end
  Client --> Fastify

  subgraph Proposed["Separación hexagonal propuesta"]
    InPort["Puerto de entrada<br/>casos de uso"]
    App["Aplicación<br/>consultar catálogo"]
    Domain["Dominio"]
    OutPort["Puerto de salida<br/>CatalogRepository"]
    HttpAdapter["Adaptador HTTP"]
    PgAdapter["Adaptador PostgreSQL"]
    HttpAdapter --> InPort
    InPort --> App
    App --> Domain
    App --> OutPort
    OutPort -. implementado por .-> PgAdapter
  end
  Routes -. evolución posible .-> HttpAdapter
  PgAdapter -. persistencia .-> PG
```

Para una app de consulta, conservar la API como frontera es suficiente para
empezar. La extracción de puertos/adaptadores se justifica cuando aparezcan
casos de uso con reglas, escrituras o distintas fuentes de datos; no es un
requisito para que un cliente consuma las rutas actuales.

## 9. Diagrama de secuencia

Muestra el flujo real de búsqueda y detalle nutricional en dos solicitudes.
Los handlers de ruta hacen la consulta a Drizzle; no se dibujan servicios o
repositorios que no existen.

```mermaid
sequenceDiagram
  actor App as Cliente web/app
  participant API as Fastify / ruta
  participant DB as Drizzle + PostgreSQL

  App->>API: GET /api/v1/editions
  API->>DB: seleccionar ediciones publicadas
  DB-->>API: ediciones
  API-->>App: JSON

  App->>API: GET /api/v1/foods?editionId=&q=&page=
  API->>API: validar query y normalizar paginación
  API->>DB: filtrar edición publicada, nombre y clasificación
  DB-->>API: alimentos y total
  API-->>App: items + pagination

  App->>API: GET /api/v1/foods/{foodId}/nutritional-data?portionId=
  API->>DB: comprobar alimento publicado
  alt alimento inexistente o no publicado
    API-->>App: 404 NOT_FOUND
  else alimento publicado
    API->>DB: leer porciones, definiciones y valores
    DB-->>API: valores por porción
    API-->>App: JSON con valores y estado
  end
```

## 10. Diagrama entidad-relación (PostgreSQL actual)

El diagrama es una vista de las 17 tablas definidas en la migración inicial.
La migración y los schemas Drizzle son la fuente ejecutable; este diagrama no
propone nuevas tablas ni restricciones.

```mermaid
erDiagram
  catalog_editions ||--o{ food_groups : tiene
  food_groups ||--o{ food_subgroups : contiene
  catalog_editions ||--o{ catalog_sections : publica
  food_groups ||--o{ catalog_sections : clasifica
  food_subgroups o|--o{ catalog_sections : subdivide
  catalog_editions ||--o{ data_definitions : define
  catalog_sections ||--o{ section_data_definitions : configura
  data_definitions ||--o{ section_data_definitions : aparece
  catalog_sections ||--o{ foods : contiene
  foods ||--o{ food_portions : tiene
  measurement_units o|--o{ food_portions : mide
  food_portions ||--o{ food_data_values : cuantifica
  data_definitions ||--o{ food_data_values : define
  foods ||--o{ food_edition_relations : origen
  foods o|--o{ food_edition_relations : destino
  catalog_editions ||--o{ restaurant_brands : incluye
  catalog_sections ||--o{ prepared_foods : contiene
  restaurant_brands o|--o{ prepared_foods : identifica
  prepared_foods ||--o{ prepared_food_portions : tiene
  measurement_units o|--o{ prepared_food_portions : mide
  prepared_food_portions ||--o{ prepared_food_equivalents : traduce
  food_groups ||--o{ prepared_food_equivalents : clasifica
  food_subgroups o|--o{ prepared_food_equivalents : precisa
  catalog_editions ||--o{ catalog_import_batches : registra
  catalog_import_batches ||--o{ catalog_import_errors : reporta

  catalog_editions {
    uuid id PK
    int edition_number UK
    varchar name
    edition_status status
    date publication_date
  }
  food_groups {
    uuid id PK
    uuid edition_id FK
    varchar code
    varchar name
    int sort_order
  }
  food_subgroups {
    uuid id PK
    uuid group_id FK
    varchar code
    varchar name
    int sort_order
  }
  catalog_sections {
    uuid id PK
    uuid edition_id FK
    uuid group_id FK
    uuid subgroup_id FK
    varchar code
    varchar title
    int sort_order
  }
  data_definitions {
    uuid id PK
    uuid edition_id FK
    varchar code
    varchar name
    data_value_type value_type
  }
  section_data_definitions {
    uuid section_id PK
    uuid definition_id PK
    boolean is_required_column
    int sort_order
  }
  foods {
    uuid id PK
    uuid section_id FK
    varchar name
    int source_page
    int source_row_order
  }
  food_edition_relations {
    uuid id PK
    uuid source_food_id FK
    uuid target_food_id FK
    edition_food_relation_type relation_type
  }
  food_portions {
    uuid id PK
    uuid food_id FK
    numeric suggested_quantity
    uuid unit_id FK
    numeric gross_weight_g
    numeric net_weight_g
  }
  food_data_values {
    uuid id PK
    uuid portion_id FK
    uuid definition_id FK
    numeric numeric_value
    text text_value
    boolean boolean_value
    data_value_status value_status
  }
  measurement_units {
    uuid id PK
    varchar code UK
    varchar name
    varchar symbol
  }
  restaurant_brands {
    uuid id PK
    uuid edition_id FK
    varchar name
  }
  prepared_foods {
    uuid id PK
    uuid section_id FK
    uuid brand_id FK
    prepared_food_type type
    varchar name
  }
  prepared_food_portions {
    uuid id PK
    uuid prepared_food_id FK
    uuid unit_id FK
    numeric portion_quantity
    numeric energy_kcal
  }
  prepared_food_equivalents {
    uuid id PK
    uuid prepared_food_portion_id FK
    uuid group_id FK
    uuid subgroup_id FK
    numeric equivalent_quantity
  }
  catalog_import_batches {
    uuid id PK
    uuid edition_id FK
    varchar import_type
    varchar status
    int rows_total
    int rows_rejected
  }
  catalog_import_errors {
    uuid id PK
    uuid batch_id FK
    int row_number
    varchar error_code
    text message
  }
```

La migración sí define, entre otros, unicidad del número de edición, códigos
por edición para secciones y definiciones, nombre de grupo por edición,
nombre de subgrupo por grupo y valor por pareja porción/definición. No todas
las reglas de negocio descritas en el modelo conceptual están garantizadas
por restricciones SQL: revisar el schema antes de asumir una validación de
base de datos.

## 11. Diagrama de despliegue

Representa únicamente el desarrollo local declarado en el repositorio. No hay
Dockerfile para la API, proxy, Redis, almacenamiento de objetos ni topología
de producción documentada.

```mermaid
flowchart LR
  User["Desarrollador / consumidor local"]
  Client["Postman u otro cliente HTTP"]
  subgraph Host["Equipo de desarrollo"]
    API["Proceso Node.js<br/>Fastify :3000<br/>pnpm dev"]
    Compose["Docker Compose"]
    DB[("PostgreSQL 17<br/>contenedor :5432<br/>volumen persistente")]
    Compose --> DB
    API -->|"DATABASE_URL"| DB
  end
  User --> Client
  Client -->|"HTTP :3000"| API
```

| Componente | Existe en la configuración actual | Responsabilidad |
|---|---|---|
| API Node.js/Fastify | Sí, se ejecuta como proceso local fuera de Compose | Servir rutas REST y Swagger. |
| PostgreSQL 17 | Sí, servicio `postgres` en Compose | Persistir catálogo. |
| Volumen `smae_postgres_data` | Sí | Conservar datos del contenedor. |
| Redis | No | No forma parte del sistema actual; no agregar sin requisito de caché/colas claro. |
| Almacenamiento de archivos | No | No existe carga de archivos conectada a importaciones. |
| Web/app desplegada | No | Debe definirse y desplegarse como cliente independiente. |
| Ambientes staging/producción | No documentados | Requieren variables, secretos, TLS, políticas de migración, monitoreo y respaldo antes de implementar. |

## 12. Forma recomendada de comenzar la app

### Primera entrega propuesta: cliente de consulta

1. **Confirmar el alcance de producto:** aplicación móvil, web adaptable o
   ambas; perfil de usuario; y si el objetivo es solo consultar catálogo o
   también crear planes/consumos. Este repositorio solo resuelve la consulta
   del catálogo.
2. **Hacer un recorrido de datos en Postman** con `/health`, `/editions`,
   `/food-groups`, `/sections`, `/foods`, `/{foodId}/portions` y
   `/{foodId}/nutritional-data`. Usar IDs devueltos por la respuesta anterior,
   siempre dentro de la misma edición.
3. **Definir el MVP de pantallas:** selección de edición, exploración/búsqueda,
   filtros, resultados, detalle de alimento, selector de porción y panel de
   valores nutricionales. La sección de comidas preparadas puede ser otra
   ruta de navegación usando las operaciones existentes.
4. **Crear el cliente como proyecto separado** y consumir `docs/openapi.yaml`
   como contrato. No acoplar la app a PostgreSQL ni reutilizar schemas Drizzle
   en el cliente.
5. **Manejar estados explícitos:** carga, error de red, lista vacía, edición
   sin resultados, recurso no encontrado y datos nutricionales no determinados.
6. **Acordar URL por ambiente** y CORS para los orígenes reales de web/app
   antes de conectar clientes desplegados. No usar credenciales locales fuera
   de la máquina de desarrollo.
7. **Verificar con un conjunto de datos publicado real** que UUIDs, navegación
   por edición, paginación y precisión decimal se presentan correctamente.

### Decisiones que conviene cerrar antes de construir

- ¿La primera entrega es móvil, web o ambas? ¿Qué plataformas y dispositivos
  deben soportarse?
- ¿La app solo consulta el catálogo SMAE o incluirá funcionalidades de
  pacientes, dietas y registro de consumo? Estas últimas requieren otro límite
  de dominio/backend.
- ¿Los resultados nutricionales se mostrarán por porción seleccionada o se
  necesita cálculo/conversión de cantidades? La API actual entrega datos
  catalogados y no calcula nutrientes.
- ¿Se requiere uso sin conexión? No hay sincronización ni API de descarga
  incremental implementadas.
- ¿Qué mecanismo de autenticación, privacidad, monitoreo y despliegue se exige
  para ambientes compartidos?

## 13. Fuentes y límites de esta documentación

- Contrato de la API: [`openapi.yaml`](./openapi.yaml).
- Modelo técnico anterior: [`smae-catalog-api-modelado-arquitectura.md`](./smae-catalog-api-modelado-arquitectura.md).
- Esquemas ejecutables: `src/infrastructure/database/schema/`.
- Migración PostgreSQL inicial: `drizzle/0000_loose_gwen_stacy.sql`.
- Configuración de servicios local: `docker-compose.yml` y `package.json`.
- No se encontró una carpeta/proyecto web, frontend o móvil dentro del
  repositorio; por eso esta guía no documenta pantallas ya implementadas ni
  comportamientos web inexistentes.
