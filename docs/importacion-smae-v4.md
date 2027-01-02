# Importación inicial SMAE v4

## Estado

La importación todavía no escribe en PostgreSQL. El primer paso implementado
es la inspección reproducible y de solo lectura del libro fuente. No se debe
crear el mapeo de columnas ni ejecutar escrituras hasta revisar las hojas,
encabezados y filas reales del XLSX.

## Fuente

- Archivo: \`docs/SISTEMA_MEXICANO_DE_EQUIVALENTES_SMAE.xlsx\`
- SHA-256 verificado en el servidor de despliegue: \`6342b696a3639d485dd5f097029b2d17cb9845abb76d98f955e14fed7a622a59\`

## Inspección

Requiere Python 3.10 o posterior. El lector usa exclusivamente la biblioteca
estándar de Python; no instala paquetes ni modifica el XLSX o la base de datos.

\`\`\`bash
pnpm smae:inspect
\`\`\`

Para ampliar las muestras:

\`\`\`bash
python3 scripts/read-smae-workbook.py docs/SISTEMA_MEXICANO_DE_EQUIVALENTES_SMAE.xlsx --sample-rows 30
\`\`\`

El resultado incluye nombre de cada hoja, dimensión declarada, filas no vacías,
rangos combinados y celdas de las primeras filas con sus coordenadas. Los
valores se conservan como texto para no perder precisión decimal ni formato
de origen.

## Modelo de destino confirmado

El importador debe respetar el esquema Drizzle existente:

1. \`catalog_editions\`
2. \`food_groups\` y \`food_subgroups\`
3. \`catalog_sections\`
4. \`measurement_units\`
5. \`data_definitions\` y \`section_data_definitions\`
6. \`foods\`, \`food_portions\` y \`food_data_values\`
7. \`restaurant_brands\`, \`prepared_foods\`,
   \`prepared_food_portions\` y \`prepared_food_equivalents\`
8. \`catalog_import_batches\` y \`catalog_import_errors\`

Los alimentos heredan grupo y subgrupo desde su sección. Los valores
nutricionales se relacionan con una porción y una definición. Los números
decimales deben conservarse como cadenas decimales y persistirse en columnas
PostgreSQL \`numeric\`, nunca mediante \`float\`.

## Contrato de importación pendiente de completar tras inspeccionar el XLSX

- Mapear explícitamente hoja y encabezado de origen a cada entidad/campo.
- Conservar página, orden de fila, etiqueta y texto original cuando existan.
- Definir claves naturales estables para grupos, subgrupos, secciones,
  alimentos, porciones y definiciones.
- Resolver unidades contra \`measurement_units\`; no inventar unidades ni
  convertir valores sin una regla documentada.
- Distinguir valor conocido, no determinado y no aplicable; una celda vacía
  nunca se interpreta automáticamente como cero.
- Validar referencias, duplicados, límites de columnas, filas incompletas y
  consistencia entre grupos/subgrupos.
- Calcular SHA-256 del libro y registrar procedencia y conteos en el lote.

## Seguridad y publicación

La implementación final debe ofrecer \`--dry-run\` sin escrituras, y la carga
real debe requerir una confirmación explícita. Toda escritura de catálogo se
ejecutará en una única transacción. Si la validación o inserción falla, se
revierte el catálogo y los errores se guardan después del rollback en un lote
fallido. La edición permanece en estado \`draft\` hasta superar verificaciones
de conteos e integridad; solo entonces se publica.

No se debe apuntar el primer ensayo a producción. La validación inicial se
hará en una base PostgreSQL aislada y desechable.
