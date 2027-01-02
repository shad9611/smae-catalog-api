ALTER TABLE "catalog_sections"
  ALTER COLUMN "group_id" DROP NOT NULL;
--> statement-breakpoint
ALTER TABLE "catalog_sections"
  DROP CONSTRAINT "catalog_sections_group_id_food_groups_id_fk";
--> statement-breakpoint
ALTER TABLE "catalog_sections"
  DROP CONSTRAINT "catalog_sections_subgroup_id_food_subgroups_id_fk";
--> statement-breakpoint
CREATE UNIQUE INDEX "food_subgroups_id_group_id_unique"
  ON "food_subgroups" ("id", "group_id");
--> statement-breakpoint
ALTER TABLE "catalog_sections"
  ADD CONSTRAINT "catalog_sections_subgroup_requires_group_check"
  CHECK ("subgroup_id" IS NULL OR "group_id" IS NOT NULL);
--> statement-breakpoint
ALTER TABLE "catalog_sections"
  ADD CONSTRAINT "catalog_sections_group_id_food_groups_id_fk"
  FOREIGN KEY ("group_id") REFERENCES "food_groups"("id");
--> statement-breakpoint
ALTER TABLE "catalog_sections"
  ADD CONSTRAINT "catalog_sections_subgroup_group_fk"
  FOREIGN KEY ("subgroup_id", "group_id")
  REFERENCES "food_subgroups"("id", "group_id");
--> statement-breakpoint
ALTER TABLE "prepared_food_equivalents"
  DROP CONSTRAINT "prepared_food_equivalents_subgroup_id_food_subgroups_id_fk";
--> statement-breakpoint
ALTER TABLE "prepared_food_equivalents"
  ADD CONSTRAINT "prepared_food_equivalents_subgroup_group_fk"
  FOREIGN KEY ("subgroup_id", "group_id")
  REFERENCES "food_subgroups"("id", "group_id");
--> statement-breakpoint
DROP INDEX "prepared_food_equivalents_portion_group_subgroup_unique";
--> statement-breakpoint
CREATE UNIQUE INDEX "prepared_food_equivalents_portion_group_subgroup_unique"
  ON "prepared_food_equivalents"
  ("prepared_food_portion_id", "group_id", "subgroup_id")
  NULLS NOT DISTINCT;
--> statement-breakpoint
CREATE OR REPLACE FUNCTION "enforce_food_section_group"()
RETURNS trigger
LANGUAGE plpgsql
AS $$
DECLARE
  section_group_id uuid;
BEGIN
  IF TG_TABLE_NAME = 'foods' THEN
    SELECT "group_id"
      INTO section_group_id
      FROM "catalog_sections"
      WHERE "id" = NEW."section_id"
      FOR SHARE;

    IF NOT FOUND OR section_group_id IS NULL THEN
      RAISE EXCEPTION
        'Food records require a catalog section with a group (section_id=%)',
        NEW."section_id"
        USING ERRCODE = '23514';
    END IF;

    RETURN NEW;
  END IF;

  IF NEW."group_id" IS NULL
     AND EXISTS (
       SELECT 1 FROM "foods" WHERE "section_id" = NEW."id"
     ) THEN
    RAISE EXCEPTION
      'A catalog section containing foods cannot have a NULL group (section_id=%)',
      NEW."id"
      USING ERRCODE = '23514';
  END IF;

  RETURN NEW;
END;
$$;
--> statement-breakpoint
CREATE TRIGGER "foods_require_section_group"
  BEFORE INSERT OR UPDATE OF "section_id" ON "foods"
  FOR EACH ROW
  EXECUTE FUNCTION "enforce_food_section_group"();
--> statement-breakpoint
CREATE TRIGGER "catalog_sections_keep_group_for_foods"
  BEFORE UPDATE OF "group_id" ON "catalog_sections"
  FOR EACH ROW
  EXECUTE FUNCTION "enforce_food_section_group"();
