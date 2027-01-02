import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

import { Client } from "pg";

const databaseUrl = process.env.TEST_DATABASE_URL;

if (!databaseUrl) {
  throw new Error("TEST_DATABASE_URL es obligatorio para validar las migraciones");
}

const client = new Client({ connectionString: databaseUrl });

async function assertExists(description: string, query: string): Promise<void> {
  const result = await client.query<{ exists: boolean }>(query);
  if (!result.rows[0]?.exists) {
    throw new Error(`Validación de migración fallida: ${description}`);
  }
  console.log(`✓ ${description}`);
}

async function main(): Promise<void> {
  await client.connect();

  try {
    const initialMigration = await readFile(
      resolve(process.cwd(), "drizzle/0000_loose_gwen_stacy.sql"),
      "utf8",
    );
    const integrityMigration = await readFile(
      resolve(
        process.cwd(),
        "drizzle/0001_section_classification_integrity.sql",
      ),
      "utf8",
    );

    console.log("Aplicando migración inicial sobre PostgreSQL vacío...");
    await client.query(initialMigration);

    console.log("Aplicando migración de integridad...");
    await client.query(integrityMigration);

    await assertExists(
      "catalog_sections.group_id permite NULL",
      `SELECT EXISTS (
        SELECT 1
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'catalog_sections'
          AND column_name = 'group_id'
          AND is_nullable = 'YES'
      ) AS exists`,
    );

    await assertExists(
      "FK compuesta de catalog_sections creada",
      `SELECT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'catalog_sections_subgroup_group_fk'
          AND contype = 'f'
      ) AS exists`,
    );

    await assertExists(
      "CHECK de subgroup requiere group creado",
      `SELECT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'catalog_sections_subgroup_requires_group_check'
          AND contype = 'c'
      ) AS exists`,
    );

    await assertExists(
      "FK compuesta de prepared_food_equivalents creada",
      `SELECT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conname = 'prepared_food_equivalents_subgroup_group_fk'
          AND contype = 'f'
      ) AS exists`,
    );

    await assertExists(
      "índice compuesto de food_subgroups creado",
      `SELECT EXISTS (
        SELECT 1 FROM pg_indexes
        WHERE schemaname = 'public'
          AND indexname = 'food_subgroups_id_group_id_unique'
      ) AS exists`,
    );

    await assertExists(
      "índice unique de equivalentes usa NULLS NOT DISTINCT",
      `SELECT EXISTS (
        SELECT 1
        FROM pg_index i
        JOIN pg_class idx ON idx.oid = i.indexrelid
        JOIN pg_namespace n ON n.oid = idx.relnamespace
        WHERE n.nspname = 'public'
          AND idx.relname = 'prepared_food_equivalents_portion_group_subgroup_unique'
          AND i.indisunique
          AND i.indnullsnotdistinct
      ) AS exists`,
    );

    await assertExists(
      "trigger foods_require_section_group creado",
      `SELECT EXISTS (
        SELECT 1 FROM pg_trigger
        WHERE tgname = 'foods_require_section_group'
          AND NOT tgisinternal
      ) AS exists`,
    );

    await assertExists(
      "trigger catalog_sections_keep_group_for_foods creado",
      `SELECT EXISTS (
        SELECT 1 FROM pg_trigger
        WHERE tgname = 'catalog_sections_keep_group_for_foods'
          AND NOT tgisinternal
      ) AS exists`,
    );

    console.log("Migraciones completas aplicadas y verificadas correctamente.");
  } finally {
    await client.end();
  }
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
