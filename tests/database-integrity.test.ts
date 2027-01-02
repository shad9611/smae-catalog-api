import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";

import { Client } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const testDatabaseUrl = process.env.TEST_DATABASE_URL;

if (process.env.CI === "true" && !testDatabaseUrl) {
  throw new Error("TEST_DATABASE_URL is required in CI to run database integrity tests");
}

const suite = describe.skipIf(!testDatabaseUrl);
const schemaName = `section_integrity_${randomUUID().replaceAll("-", "")}`;
let client: Client | undefined;

function getClient(): Client {
  if (!client) throw new Error("Test database client is not initialized");
  return client;
}

suite("section classification database integrity", () => {
  beforeAll(async () => {
    client = new Client({ connectionString: testDatabaseUrl });
    await getClient().connect();
    await getClient().query(`CREATE SCHEMA "${schemaName}"`);
    await getClient().query(`SET search_path TO "${schemaName}", public`);

    await getClient().query(`
      CREATE TABLE food_groups (id uuid PRIMARY KEY);
      CREATE TABLE food_subgroups (
        id uuid PRIMARY KEY,
        group_id uuid NOT NULL REFERENCES food_groups(id)
      );
      CREATE TABLE catalog_sections (
        id uuid PRIMARY KEY,
        group_id uuid NOT NULL,
        subgroup_id uuid,
        CONSTRAINT catalog_sections_group_id_food_groups_id_fk
          FOREIGN KEY (group_id) REFERENCES food_groups(id),
        CONSTRAINT catalog_sections_subgroup_id_food_subgroups_id_fk
          FOREIGN KEY (subgroup_id) REFERENCES food_subgroups(id)
      );
      CREATE TABLE foods (
        id uuid PRIMARY KEY,
        section_id uuid NOT NULL REFERENCES catalog_sections(id)
      );
      CREATE TABLE prepared_food_portions (id uuid PRIMARY KEY);
      CREATE TABLE prepared_food_equivalents (
        id uuid PRIMARY KEY,
        prepared_food_portion_id uuid NOT NULL REFERENCES prepared_food_portions(id),
        group_id uuid NOT NULL REFERENCES food_groups(id),
        subgroup_id uuid,
        CONSTRAINT prepared_food_equivalents_subgroup_id_food_subgroups_id_fk
          FOREIGN KEY (subgroup_id) REFERENCES food_subgroups(id)
      );
      CREATE UNIQUE INDEX prepared_food_equivalents_portion_group_subgroup_unique
        ON prepared_food_equivalents
        (prepared_food_portion_id, group_id, subgroup_id);
    `);

    const migration = await readFile(
      resolve(
        process.cwd(),
        "drizzle/0001_section_classification_integrity.sql",
      ),
      "utf8",
    );
    await getClient().query(migration);
  });

  afterAll(async () => {
    if (!client) return;
    await getClient().query(`DROP SCHEMA IF EXISTS "${schemaName}" CASCADE`);
    await getClient().end();
  });

  it("allows an unclassified section but rejects a subgroup without a group", async () => {
    await getClient().query(
      "INSERT INTO catalog_sections (id, group_id, subgroup_id) VALUES ($1, NULL, NULL)",
      [randomUUID()],
    );

    await expect(
      getClient().query(
        "INSERT INTO catalog_sections (id, group_id, subgroup_id) VALUES ($1, NULL, $2)",
        [randomUUID(), randomUUID()],
      ),
    ).rejects.toThrow();
  });

  it("rejects a subgroup that belongs to a different group", async () => {
    const groupA = randomUUID();
    const groupB = randomUUID();
    const subgroupA = randomUUID();

    await getClient().query("INSERT INTO food_groups (id) VALUES ($1), ($2)", [
      groupA,
      groupB,
    ]);
    await getClient().query(
      "INSERT INTO food_subgroups (id, group_id) VALUES ($1, $2)",
      [subgroupA, groupA],
    );

    await expect(
      getClient().query(
        "INSERT INTO catalog_sections (id, group_id, subgroup_id) VALUES ($1, $2, $3)",
        [randomUUID(), groupB, subgroupA],
      ),
    ).rejects.toThrow();
  });

  it("requires a group for sections that contain foods", async () => {
    const groupId = randomUUID();
    const sectionId = randomUUID();

    await getClient().query("INSERT INTO food_groups (id) VALUES ($1)", [
      groupId,
    ]);
    await getClient().query(
      "INSERT INTO catalog_sections (id, group_id, subgroup_id) VALUES ($1, $2, NULL)",
      [sectionId, groupId],
    );
    await getClient().query(
      "INSERT INTO foods (id, section_id) VALUES ($1, $2)",
      [randomUUID(), sectionId],
    );

    await expect(
      getClient().query(
        "UPDATE catalog_sections SET group_id = NULL WHERE id = $1",
        [sectionId],
      ),
    ).rejects.toThrow();

    const unclassifiedSection = await getClient().query(
      "INSERT INTO catalog_sections (id, group_id, subgroup_id) VALUES ($1, NULL, NULL) RETURNING id",
      [randomUUID()],
    );
    await expect(
      getClient().query(
        "INSERT INTO foods (id, section_id) VALUES ($1, $2)",
        [randomUUID(), unclassifiedSection.rows[0].id],
      ),
    ).rejects.toThrow();
  });

  it("rejects mismatched prepared-food equivalents and duplicate NULL subgroups", async () => {
    const groupA = randomUUID();
    const groupB = randomUUID();
    const subgroupA = randomUUID();
    const portionId = randomUUID();

    await getClient().query("INSERT INTO food_groups (id) VALUES ($1), ($2)", [
      groupA,
      groupB,
    ]);
    await getClient().query(
      "INSERT INTO food_subgroups (id, group_id) VALUES ($1, $2)",
      [subgroupA, groupA],
    );
    await getClient().query(
      "INSERT INTO prepared_food_portions (id) VALUES ($1)",
      [portionId],
    );

    await expect(
      getClient().query(
        "INSERT INTO prepared_food_equivalents (id, prepared_food_portion_id, group_id, subgroup_id) VALUES ($1, $2, $3, $4)",
        [randomUUID(), portionId, groupB, subgroupA],
      ),
    ).rejects.toThrow();

    await getClient().query(
      "INSERT INTO prepared_food_equivalents (id, prepared_food_portion_id, group_id, subgroup_id) VALUES ($1, $2, $3, NULL)",
      [randomUUID(), portionId, groupA],
    );
    await expect(
      getClient().query(
        "INSERT INTO prepared_food_equivalents (id, prepared_food_portion_id, group_id, subgroup_id) VALUES ($1, $2, $3, NULL)",
        [randomUUID(), portionId, groupA],
      ),
    ).rejects.toThrow();
  });
});
