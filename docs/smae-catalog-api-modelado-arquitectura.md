# SMAE Catalog API — Modelado y arquitectura

> **Nota de vigencia:** este documento conserva el modelo y las decisiones de
> diseño anteriores. Algunas capas y procesos descritos aquí son propuestas,
> no código implementado. Para el estado contrastado de la API, sus diagramas,
> el despliegue actual y los pasos para iniciar un cliente web/app, consultar
> la [guía del proyecto y diagramas](./guia-proyecto-y-diagramas.md).
>
> Documento de diseño conceptual y técnico del servicio independiente `smae-catalog-api`.
>
> **Stack:** Node.js · TypeScript · Fastify · PostgreSQL · Drizzle ORM  
> **Alcance:** API REST sin frontend propio. La validación y operación inicial se realiza mediante Postman. NutriTrack consume este servicio para consultar el catálogo SMAE sin duplicar sus datos.

---

## 1. Propósito y límites del servicio

SMAE Catalog administra un catálogo de alimentos versionado por edición. Su responsabilidad es mantener la estructura del catálogo, alimentos, porciones, definiciones nutricionales, valores, equivalencias, comidas preparadas e importaciones atómicas. El API público es de consulta; la carga de datos se reserva a procesos internos de administración/importación.

No administra pacientes, usuarios clínicos, dietas asignadas ni historial de consumo. Esos conceptos pertenecen a NutriTrack.

### Contexto e integración

```mermaid
flowchart LR
    NT[ NutriTrack API ]
    SMAE[SMAE Catalog API]
    PG[(PostgreSQL<br/>SMAE Catalog)]
    NT -->|HTTP / JSON| SMAE
    SMAE --> PG
```

**Regla de integración:** NutriTrack conserva referencias externas estables al catálogo (por ejemplo, identificadores del alimento y de la edición), pero no crea llaves foráneas entre su base de datos y PostgreSQL del catálogo.

---

## 2. Diagrama de clases conceptual

Este diagrama describe los conceptos del negocio, sin representar todavía tablas ni detalles de Drizzle.

```mermaid
classDiagram
direction TB

class CatalogEdition {
  +UUID id
  +int editionNumber
  +string name
  +date publicationDate
  +string publisher
  +string sourceIsbn
  +EditionStatus status
  +string notes
}

class FoodGroup {
  +UUID id
  +string name
  +string description
}

class FoodSubgroup {
  +UUID id
  +string name
  +string description
}

class CatalogSection {
  +UUID id
  +string code
  +string title
}

class MeasurementUnit {
  +UUID id
  +string code
  +string name
  +string symbol
}

class DataDefinition {
  +UUID id
  +string code
  +string name
  +string description
  +string unitLabel
  +DataValueType valueType
}

class SectionDataDefinition {
  +int displayOrder
  +boolean isRequired
}

class Food {
  +UUID id
  +string name
  +string description
  +int sourcePage
  +int sourceRowOrder
}

class FoodEditionRelation {
  +UUID id
  +UUID sourceFoodId
  +UUID targetFoodId
  +EditionFoodRelationType relationType
  +string notes
}

class FoodPortion {
  +UUID id
  +decimal quantity
  +string description
}

class FoodDataValue {
  +UUID id
  +decimal numericValue
  +string textValue
  +boolean booleanValue
  +DataValueStatus valueStatus
  +string originalValueText
}

class RestaurantBrand {
  +UUID id
  +string name
  +string description
}

class PreparedFood {
  +UUID id
  +string name
  +string description
}

class PreparedFoodPortion {
  +UUID id
  +decimal quantity
  +string description
}

class PreparedFoodEquivalent {
  +UUID id
  +decimal equivalentQuantity
  +string originalValueText
}

class ImportBatch {
  +UUID id
  +string fileName
  +string importType
  +ImportStatus status
  +datetime startedAt
  +datetime finishedAt
  +int rowsTotal
  +int rowsCreated
  +int rowsUpdated
  +int rowsRejected
}

class ImportError {
  +UUID id
  +int rowNumber
  +string columnName
  +string fieldName
  +string errorCode
  +string message
  +string rawValue
}

CatalogEdition "1" --> "0..*" FoodGroup : contiene
CatalogEdition "1" --> "0..*" CatalogSection : organiza
CatalogEdition "1" --> "0..*" DataDefinition : define
CatalogEdition "1" --> "0..*" RestaurantBrand : incluye
CatalogEdition "1" --> "0..*" ImportBatch : recibe
CatalogSection "1" --> "0..*" Food : contiene
CatalogSection "1" --> "0..*" PreparedFood : contiene
Food "1" --> "0..*" FoodEditionRelation : origen de
Food "0..1" --> "0..*" FoodEditionRelation : destino de
FoodGroup "1" --> "0..*" FoodSubgroup : agrupa
FoodGroup "1" --> "0..*" CatalogSection : clasifica
FoodSubgroup "0..1" --> "0..*" CatalogSection : subdivide
Food "1" --> "0..*" FoodPortion : ofrece
FoodPortion "1" --> "0..*" FoodDataValue : contiene
DataDefinition "1" --> "0..*" FoodDataValue : define
CatalogSection "1" --> "0..*" SectionDataDefinition : configura
DataDefinition "1" --> "0..*" SectionDataDefinition : se muestra
MeasurementUnit "0..1" --> "0..*" FoodPortion : unidad
RestaurantBrand "1" --> "0..*" PreparedFood : comercializa
PreparedFood "1" --> "0..*" PreparedFoodPortion : ofrece
MeasurementUnit "1" --> "0..*" PreparedFoodPortion : unidad
PreparedFoodPortion "1" --> "0..*" PreparedFoodEquivalent : equivale a
FoodGroup "1" --> "0..*" PreparedFoodEquivalent : grupo obligatorio
FoodSubgroup "0..1" --> "0..*" PreparedFoodEquivalent : subgrupo opcional
ImportBatch "1" --> "0..*" ImportError : reporta
```

### Responsabilidades conceptuales

| Concepto | Responsabilidad |
|---|---|
| CatalogEdition | Identifica una edición inmutable del SMAE y conserva su historia. |
| Food | Registro de alimento propio de una edición, identificado por su sección. La identidad de cada edición es independiente. |
| FoodEditionRelation | Relaciona registros de alimentos de ediciones diferentes para consultar su evolución histórica. |
| FoodGroup / FoodSubgroup | Clasificación alimentaria. |
| FoodPortion | Cantidad de referencia y unidad de un alimento. |
| DataDefinition | Define un dato nutricional o atributo medible. |
| FoodDataValue | Valor concreto de una definición para una porción de alimento. |
| CatalogSection | Agrupa la presentación lógica de datos del catálogo. |
| SectionDataDefinition | Configura qué definiciones pertenecen a cada sección y su orden. |
| MeasurementUnit | Catálogo de unidades de medida. |
| RestaurantBrand | Marca o establecimiento asociado a comidas preparadas. |
| PreparedFood | Alimento o platillo preparado. |
| PreparedFoodPortion | Porción disponible de una comida preparada. |
| PreparedFoodEquivalent | Equivalencia SMAE de una comida preparada. |
| ImportBatch | Ciclo de importación atómica y su resultado. |
| ImportError | Error de validación asociado a la fila y columna de origen para presentarlo al consumidor de la importación. |

---

## 3. Diagrama de entidades de dominio (DDD)

### 3.1 Agregados propuestos

```mermaid
flowchart TB
  subgraph EditionAggregate["Aggregate: CatalogEdition"]
    CE[CatalogEdition<br/>Aggregate Root]
  end

  subgraph History["Cross edition history"]
    FER[FoodEditionRelation]
  end

  subgraph FoodAggregate["Aggregate: Food"]
    F[Food<br/>Aggregate Root]
    FP[FoodPortion]
    FDV[FoodDataValue]
    F --> FP
    FP --> FDV
  end

  subgraph Classification["Classification"]
    FG[FoodGroup]
    FS[FoodSubgroup]
    FG --> FS
  end

  subgraph Definitions["Nutritional Definitions"]
    CS[CatalogSection]
    SDD[SectionDataDefinition]
    DD[DataDefinition]
    CS --> SDD
    SDD --> DD
  end

  subgraph PreparedAggregate["Aggregate: PreparedFood"]
    PF[PreparedFood<br/>Aggregate Root]
    PFP[PreparedFoodPortion]
    PFE[PreparedFoodEquivalent]
    PF --> PFP
    PF --> PFE
  end

  subgraph Operations["Import"]
    IB[ImportBatch<br/>Aggregate Root]
    IE[ImportError]
    IB --> IE
  end

  F -. section reference .-> CS
  CS -. edition reference .-> CE
  FDV -. definition reference .-> DD
  FP -. unit reference .-> MU[MeasurementUnit]
  PFP -. unit reference .-> MU
  PFE -. group reference .-> FG
  PFE -. optional subgroup .-> FS
  PF -. brand reference .-> RB[RestaurantBrand]
```

### 3.2 Raíces de agregado y límites

| Agregado | Raíz | Responsabilidad e invariantes |
|---|---|---|
| Edición | CatalogEdition | Número de edición único; una edición publicada no debe sobrescribirse para representar otra edición. |
| Alimento | Food | Mantiene identidad, porciones y valores nutricionales coherentes. |
| Clasificación | FoodGroup | Mantiene la jerarquía grupo-subgrupo. |
| Definiciones | DataDefinition | Mantiene claves y tipos de dato consistentes; las secciones organizan su presentación. |
| Comida preparada | PreparedFood | Mantiene porciones y equivalencias de una comida preparada. |
| Importación | ImportBatch | Registra estado, conteos y errores de una ejecución. |
| Error de importación | ImportBatch | Conserva errores estructurados aun cuando la transacción de importación se revierta. |

**Referencias entre agregados:** deben almacenarse como identificadores. La consistencia entre agregados se coordina desde los casos de uso o servicios de aplicación, evitando transacciones gigantes que abarquen todo el catálogo.

### 3.3 Objetos de valor sugeridos

- `EditionNumber`: entero positivo y único.
- `NutrientValue`: valor decimal más unidad y definición asociada.
- `Measurement`: cantidad decimal más unidad.
- `FoodReference`: identificador del alimento y, cuando aplique, edición.
- `EquivalentAmount`: cantidad equivalente, validada como positiva.
- `ImportSource`: origen, nombre de archivo y metadatos de la importación.

### 3.4 Reglas de dominio principales

1. Una edición se identifica de forma única y conserva su historia; publicar una nueva edición no debe reemplazar los registros anteriores.
2. Cada edición tiene registros independientes de alimentos, clasificación, porciones y valores. `food_edition_relations` sólo conecta registros distintos para reconstruir cambios históricos; no reutiliza una misma fila `foods` entre ediciones.
3. Las porciones deben tener cantidad positiva y unidad válida.
4. Los valores nutricionales deben asociarse a una definición existente y respetar su tipo y unidad esperada.
5. Una equivalencia de comida preparada requiere `group_id`; `subgroup_id` es opcional y, cuando se informa, debe pertenecer al grupo indicado.
6. Una importación debe conservar su resultado, conteos y errores para permitir trazabilidad, incluso cuando la transacción de datos se revierte.
7. Una importación de catálogo se confirma completa o se revierte completa; el reporte de errores se conserva fuera de esa transacción.
8. No se permiten relaciones FK entre la base PostgreSQL del catálogo y la base de NutriTrack.

---

## 4. Diagrama de módulos y API

```mermaid
flowchart TB
  Client[Postman / NutriTrack API]
  HTTP[Fastify HTTP Layer]
  Validation[Zod Schemas]
  Routes[Route Modules]
  App[Application Services / Use Cases]
  Domain[Domain Model & Rules]
  Repositories[Repository Interfaces]
  Drizzle[Drizzle ORM]
  DB[(PostgreSQL)]

  Client --> HTTP
  HTTP --> Validation
  Validation --> Routes
  Routes --> App
  App --> Domain
  App --> Repositories
  Repositories --> Drizzle
  Drizzle --> DB
```

### 4.1 Módulos funcionales

| Módulo | Responsabilidad | Operaciones principales |
|---|---|---|
| editions | Ediciones | Consultar ediciones publicadas e historial disponible. |
| groups | Grupos alimenticios | Consultar grupos y su jerarquía por edición. |
| subgroups | Subgrupos | Consultar subgrupos por grupo y edición. |
| sections | Secciones y definiciones visibles | Consultar secciones y orden de columnas por edición. |
| foods | Alimentos y relación entre ediciones | Buscar alimentos, clasificación e historial por edición. |
| portions | Porciones y unidades | Consultar porciones por alimento versionado. |
| nutritional-data | Definiciones y valores nutricionales | Consultar definiciones, unidades y valores por alimento/porción. |
| prepared-foods | Marcas, comidas, porciones y equivalencias | Consultar comidas preparadas por edición. |
| imports | Importación del catálogo | Validar, ejecutar, consultar estado y errores por fila/columna. |

### 4.2 Flujo de una petición

```mermaid
sequenceDiagram
  actor Consumer as Postman / NutriTrack
  participant Route as Fastify Route
  participant Schema as Zod
  participant Service as Application Service
  participant Repo as Repository
  participant DB as PostgreSQL

  Consumer->>Route: HTTP request
  Route->>Schema: validate params/query/body
  Schema-->>Route: validated input
  Route->>Service: execute use case
  Service->>Repo: read/write
  Repo->>DB: Drizzle query
  DB-->>Repo: persisted data
  Repo-->>Service: domain result
  Service-->>Route: result
  Route-->>Consumer: HTTP response
```

### 4.3 Rutas de API

Prefijo: `/api/v1`. Los siguientes endpoints `GET` están implementados:

| Recurso | Ruta |
|---|---|
| Ediciones | `/editions` |
| Grupos | `/food-groups` |
| Subgrupos | `/food-subgroups` |
| Secciones | `/sections` |
| Alimentos | `/foods` |
| Porciones | `/foods/:foodId/portions` |
| Definiciones nutricionales | `/data-definitions` |
| Valores nutricionales | `/foods/:foodId/nutritional-data` |
| Unidades | `/measurement-units` |
| Marcas | `/restaurant-brands` |
| Comidas preparadas | `/prepared-foods` |
| Porciones preparadas | `/prepared-foods/:preparedFoodId/portions` |
| Equivalencias | `/prepared-foods/:preparedFoodId/equivalents` |

Las rutas públicas del catálogo son de consulta y sólo devuelven datos de
ediciones publicadas. `/imports` se mantiene fuera de la API hasta definir y
configurar autenticación para el proceso interno.

### 4.4 Contrato OpenAPI

El contrato por módulo vive en [`openapi.yaml`](./openapi.yaml) y Swagger UI se
publica en `/docs`; el documento JSON queda disponible en `/docs/json`. Cada
operación declara sus parámetros de ruta, query o body, formatos, enums y
modelos de respuesta. Los campos decimales (`numeric`) se representan como
strings para conservar su precisión.

El contrato publica únicamente endpoints implementados y anota los parámetros,
filtros, tipos, formatos y respuestas. Las operaciones de importación son
internas y no se exponen hasta definir y configurar su mecanismo de acceso.

---

## 5. Diagrama de base de datos — PostgreSQL

El modelo lógico contempla 17 tablas, incluida `catalog_import_errors`. Cada edición es independiente: alimentos y comidas preparadas pertenecen a secciones versionadas, y grupos, definiciones y marcas también pertenecen a la edición. Sus porciones y valores quedan versionados indirectamente.

```mermaid
erDiagram
  catalog_editions {
    uuid id PK
    int edition_number UK
    varchar name
    date publication_date
    varchar publisher
    varchar source_isbn
    varchar status
    text notes
    timestamptz created_at
    timestamptz updated_at
  }

  food_groups {
    uuid id PK
    uuid edition_id FK
    varchar code
    varchar name
    text description
    int sort_order
  }

  food_subgroups {
    uuid id PK
    uuid group_id FK
    varchar code
    varchar name
    text description
    int sort_order
  }

  catalog_sections {
    uuid id PK
    uuid edition_id FK
    uuid group_id FK
    uuid subgroup_id FK
    varchar code
    varchar title
    int printed_page_start
    int printed_page_end
    int sort_order
    text notes
  }

  measurement_units {
    uuid id PK
    varchar code UK
    varchar name
    varchar symbol
    varchar dimension
    boolean is_active
  }

  data_definitions {
    uuid id PK
    uuid edition_id FK
    varchar code
    varchar name
    varchar unit_label
    varchar value_type
    text description
    int sort_order
  }

  section_data_definitions {
    uuid section_id PK
    uuid definition_id PK
    boolean is_required_column
    int sort_order
    varchar printed_label
  }

  foods {
    uuid id PK
    uuid section_id FK
    varchar name
    text description
    int source_page
    int source_row_order
    text source_note
    timestamptz created_at
    timestamptz updated_at
  }

  food_edition_relations {
    uuid id PK
    uuid source_food_id FK
    uuid target_food_id FK
    varchar relation_type
    text notes
    timestamptz created_at
  }

  food_portions {
    uuid id PK
    uuid food_id FK
    numeric suggested_quantity
    varchar suggested_quantity_text
    uuid unit_id FK
    varchar unit_original
    numeric gross_weight_g
    numeric gross_weight_rounded_g
    numeric net_weight_g
    text portion_notes
    int sort_order
  }

  food_data_values {
    uuid id PK
    uuid portion_id FK
    uuid definition_id FK
    numeric numeric_value
    text text_value
    boolean boolean_value
    varchar value_status
    varchar original_value_text
    timestamptz created_at
    timestamptz updated_at
  }

  restaurant_brands {
    uuid id PK
    uuid edition_id FK
    varchar name
    int sort_order
  }

  prepared_foods {
    uuid id PK
    uuid section_id FK
    uuid brand_id FK
    varchar type
    varchar name
    int source_page
    int source_row_order
    text notes
    timestamptz created_at
    timestamptz updated_at
  }

  prepared_food_portions {
    uuid id PK
    uuid prepared_food_id FK
    numeric portion_quantity
    varchar portion_quantity_text
    uuid unit_id FK
    varchar portion_label
    numeric energy_kcal
    numeric protein_g
    numeric lipids_g
    numeric carbohydrates_g
    text source_notes
  }

  prepared_food_equivalents {
    uuid id PK
    uuid prepared_food_portion_id FK
    uuid group_id FK
    uuid subgroup_id FK
    numeric equivalent_quantity
    varchar original_value_text
  }

  catalog_import_batches {
    uuid id PK
    uuid edition_id FK
    varchar file_name
    varchar import_type
    varchar status
    int rows_total
    int rows_created
    int rows_updated
    int rows_rejected
    timestamptz started_at
    timestamptz finished_at
    timestamptz created_at
    text error_summary
  }

  catalog_import_errors {
    uuid id PK
    uuid batch_id FK
    int row_number
    varchar column_name
    varchar field_name
    varchar error_code
    text message
    text raw_value
  }

  food_groups ||--o{ food_subgroups : contains
  catalog_editions ||--o{ food_groups : contains
  catalog_editions ||--o{ catalog_sections : organizes
  catalog_editions ||--o{ data_definitions : defines
  catalog_editions ||--o{ restaurant_brands : includes
  catalog_editions ||--o{ catalog_import_batches : receives
  catalog_import_batches ||--o{ catalog_import_errors : reports
  food_groups ||--o{ catalog_sections : classifies
  food_subgroups o|--o{ catalog_sections : subdivides
  catalog_sections ||--o{ foods : contains
  catalog_sections ||--o{ prepared_foods : contains
  foods ||--o{ food_edition_relations : source
  foods o|--o{ food_edition_relations : target
  foods ||--o{ food_portions : has
  food_portions ||--o{ food_data_values : has
  data_definitions ||--o{ food_data_values : defines
  measurement_units o|--o{ food_portions : measures
  catalog_sections ||--o{ section_data_definitions : configures
  data_definitions ||--o{ section_data_definitions : displays
  restaurant_brands ||--o{ prepared_foods : owns
  prepared_foods ||--o{ prepared_food_portions : has
  measurement_units o|--o{ prepared_food_portions : measures
  prepared_food_portions ||--o{ prepared_food_equivalents : maps
  food_groups ||--o{ prepared_food_equivalents : required_group
  food_subgroups o|--o{ prepared_food_equivalents : optional_subgroup
```

### 5.1 Consideraciones de integridad

- `catalog_editions.edition_number` debe tener restricción `UNIQUE`.
- Cada edición tiene registros propios de alimentos, grupos, secciones, porciones y valores; no se reutiliza una fila `foods` entre ediciones. `food_edition_relations` compara registros entre ediciones y debe validar que sus extremos pertenezcan a ediciones distintas.
- `section_data_definitions` debe evitar duplicados de `(section_id, definition_id)`.
- `food_data_values` conserva un valor por `(portion_id, definition_id)`. La porción pertenece a un alimento dentro de una sección y edición; las definiciones también pertenecen a una edición. Los servicios deben validar que las ediciones coincidan.
- `prepared_food_equivalents.group_id` es obligatorio y `subgroup_id` opcional. Una validación de dominio o restricción adicional debe asegurar que el subgrupo pertenezca al grupo indicado.
- Las cantidades y equivalencias deben usar `numeric`, no `float`, para evitar errores de precisión decimal.
- Los campos de estado deben implementarse con enums de PostgreSQL o `CHECK`, según la estrategia adoptada.
- No se requiere borrado lógico para datos publicados: la ausencia de un alimento en una edición nueva no elimina sus registros anteriores. La API pública será de consulta y las escrituras se limitarán a procesos internos de carga.
- Cada importación aplica cambios en una única transacción. Si falla una fila, se revierten todas las escrituras; después se persiste el reporte estructurado (fila, columna, campo, código y valor original) fuera de esa transacción para que sobreviva al rollback.

---

## 6. ERD resumido por áreas

Este ERD separa visualmente las áreas del catálogo para facilitar su lectura. El diagrama anterior es la referencia completa de relaciones.

```mermaid
flowchart TB
  subgraph Catalog["Catálogo y clasificación"]
    Edition[catalog_editions]
    Food[foods]
    Relation[food_edition_relations]
    Group[food_groups]
    Subgroup[food_subgroups]
    Portion[food_portions]
    Food --> Relation
    Relation --> Food
    Group --> Subgroup
    Edition --> Group
    Edition --> Section
    Group --> Section
    Subgroup -. opcional .-> Section
    Section --> Food
    Food --> Portion
  end

  subgraph Nutrition["Datos nutricionales"]
    Section[catalog_sections]
    SectionDef[section_data_definitions]
    Definition[data_definitions]
    Value[food_data_values]
    Unit[measurement_units]
    Section --> SectionDef
    Definition --> SectionDef
    Definition --> Value
    Portion --> Value
    Unit --> Portion
  end

  subgraph Prepared["Comidas preparadas"]
    Brand[restaurant_brands]
    PreparedFood[prepared_foods]
    PreparedPortion[prepared_food_portions]
    Equivalent[prepared_food_equivalents]
    Brand --> PreparedFood
    PreparedFood --> PreparedPortion
    PreparedPortion --> Equivalent
    Group --> Equivalent
    Subgroup -. opcional .-> Equivalent
    Unit --> PreparedPortion
  end

  subgraph Traceability["Importación y errores"]
    Batch[catalog_import_batches]
    Error[catalog_import_errors]
    Edition --> Batch
    Batch --> Error
  end
```

---

## 7. Estructura de carpetas recomendada

```text
smae-catalog-api/
├── src/
│   ├── modules/
│   │   ├── health/
│   │   │   └── health.routes.ts
│   │   ├── editions/
│   │   │   ├── editions.routes.ts
│   │   │   ├── editions.schema.ts
│   │   │   ├── editions.service.ts
│   │   │   └── editions.repository.ts
│   │   ├── groups/
│   │   ├── subgroups/
│   │   ├── sections/
│   │   ├── foods/
│   │   ├── portions/
│   │   ├── nutritional-data/
│   │   ├── prepared-foods/
│   │   ├── imports/
│   ├── infrastructure/
│   │   ├── config/
│   │   │   └── env.ts
│   │   ├── database/
│   │   │   ├── schema/
│   │   │   └── connection.ts
│   │   └── http/
│   │       └── plugins.ts
│   ├── shared/
│   │   ├── errors/
│   │   ├── types/
│   │   └── validation/
│   ├── app.ts
│   └── server.ts
├── drizzle/
├── tests/
├── postman/
├── drizzle.config.ts
├── docker-compose.yml
└── package.json
```

Drizzle mantiene las migraciones generadas en la carpeta raíz `drizzle/`; la conexión y los schemas de runtime viven en `src/infrastructure/database/`. La estructura es una guía modular: no obliga a crear archivos vacíos ni a duplicar capas cuando un módulo todavía es pequeño.

---

## 8. Decisiones tomadas para congelar el modelo

1. **Versionado nutricional:** cada `food_data_value` se liga a una porción y a una definición pertenecientes a la misma edición. Los cambios de nutrientes entre ediciones quedan como registros distintos.
2. **Identidad del alimento:** cada edición crea sus propios registros en `foods`. `food_edition_relations` relaciona alimentos de ediciones diferentes para consultar su evolución; no representa una identidad compartida.
3. **Clasificación:** grupos, subgrupos y secciones se versionan. El alimento hereda grupo y subgrupo de su sección, de modo que la clasificación puede variar por edición.
4. **Porciones:** `food_portions` pertenece a un alimento versionado; por tanto, también es propio de la edición. Lo mismo aplica a porciones y equivalencias de comidas preparadas.
5. **Importaciones:** cada lote es atómico. Se validan las filas, se ejecuta la escritura en una transacción única y ante cualquier error se revierten todas las escrituras. Se conservan errores con número de fila, columna, campo, código, mensaje y valor original, fuera de la transacción revertida, para que el consumidor pueda mostrarlos.
6. **Auditoría:** no se incluye tabla de auditoría en este catálogo de consulta. Los cambios publicados se incorporan como nuevas ediciones; la trazabilidad de la carga queda en `catalog_import_batches` y `catalog_import_errors`.
7. **Borrado:** no se usa borrado lógico para retirar un alimento de una edición publicada. Si no aparece en una edición posterior, se omite allí y se mantiene intacto el histórico. Una edición de prueba puede descartarse mientras no se publique ni se exponga como histórica.
8. **Acceso de escritura:** la API expuesta a consumidores será de consulta. Las escrituras se limitan a la carga/importación interna y a herramientas administrativas controladas.

---

## 9. Alcance y advertencias

- Este documento define el modelo de referencia del servicio y contempla 17 tablas.
- El esquema de Drizzle, la migración inicial y el ERD fuente DBML se contrastaron con este modelo.
- Los diagramas describen el diseño; el esquema de Drizzle y sus migraciones son los artefactos ejecutables.
- El API no incorpora lógica de pacientes o dietas de NutriTrack: su límite es el catálogo SMAE.

## 10. Siguiente paso técnico

Documentar los contratos OpenAPI por módulo y volver a contrastar el esquema de Drizzle y el ERD con este modelo ante futuros cambios.
