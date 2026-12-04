CREATE TYPE "public"."data_value_status" AS ENUM('known', 'not_determined', 'not_applicable');--> statement-breakpoint
CREATE TYPE "public"."data_value_type" AS ENUM('numeric', 'text', 'boolean');--> statement-breakpoint
CREATE TYPE "public"."edition_food_relation_type" AS ENUM('unchanged', 'modified', 'replaced', 'removed', 'added');--> statement-breakpoint
CREATE TYPE "public"."edition_status" AS ENUM('draft', 'published', 'archived');--> statement-breakpoint
CREATE TYPE "public"."prepared_food_type" AS ENUM('dish', 'fast_food');--> statement-breakpoint
CREATE TABLE "catalog_editions" (
	"id" uuid PRIMARY KEY NOT NULL,
	"edition_number" integer NOT NULL,
	"name" varchar(160) NOT NULL,
	"publication_date" date,
	"publisher" varchar(180),
	"source_isbn" varchar(30),
	"status" "edition_status" DEFAULT 'draft' NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "catalog_import_batches" (
	"id" uuid PRIMARY KEY NOT NULL,
	"edition_id" uuid NOT NULL,
	"file_name" varchar(255),
	"import_type" varchar(40) NOT NULL,
	"status" varchar(30) NOT NULL,
	"rows_total" integer DEFAULT 0 NOT NULL,
	"rows_created" integer DEFAULT 0 NOT NULL,
	"rows_updated" integer DEFAULT 0 NOT NULL,
	"rows_rejected" integer DEFAULT 0 NOT NULL,
	"started_at" timestamp with time zone,
	"finished_at" timestamp with time zone,
	"created_at" timestamp with time zone NOT NULL,
	"error_summary" text
);
--> statement-breakpoint
CREATE TABLE "catalog_import_errors" (
	"id" uuid PRIMARY KEY NOT NULL,
	"batch_id" uuid NOT NULL,
	"row_number" integer NOT NULL,
	"column_name" varchar(120) NOT NULL,
	"field_name" varchar(120),
	"error_code" varchar(80) NOT NULL,
	"message" text NOT NULL,
	"raw_value" text
);
--> statement-breakpoint
CREATE TABLE "catalog_sections" (
	"id" uuid PRIMARY KEY NOT NULL,
	"edition_id" uuid NOT NULL,
	"group_id" uuid NOT NULL,
	"subgroup_id" uuid,
	"code" varchar(80) NOT NULL,
	"title" varchar(200) NOT NULL,
	"printed_page_start" integer,
	"printed_page_end" integer,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"notes" text
);
--> statement-breakpoint
CREATE TABLE "data_definitions" (
	"id" uuid PRIMARY KEY NOT NULL,
	"edition_id" uuid NOT NULL,
	"code" varchar(80) NOT NULL,
	"name" varchar(160) NOT NULL,
	"unit_label" varchar(40),
	"value_type" "data_value_type" DEFAULT 'numeric' NOT NULL,
	"description" text,
	"sort_order" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "food_data_values" (
	"id" uuid PRIMARY KEY NOT NULL,
	"portion_id" uuid NOT NULL,
	"definition_id" uuid NOT NULL,
	"numeric_value" numeric(16, 6),
	"text_value" text,
	"boolean_value" boolean,
	"value_status" "data_value_status" DEFAULT 'known' NOT NULL,
	"original_value_text" varchar(80),
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "food_edition_relations" (
	"id" uuid PRIMARY KEY NOT NULL,
	"source_food_id" uuid NOT NULL,
	"target_food_id" uuid,
	"relation_type" "edition_food_relation_type" NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "food_groups" (
	"id" uuid PRIMARY KEY NOT NULL,
	"edition_id" uuid NOT NULL,
	"code" varchar(60),
	"name" varchar(160) NOT NULL,
	"description" text,
	"sort_order" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "food_portions" (
	"id" uuid PRIMARY KEY NOT NULL,
	"food_id" uuid NOT NULL,
	"suggested_quantity" numeric(12, 4),
	"suggested_quantity_text" varchar(80),
	"unit_id" uuid,
	"unit_original" varchar(100),
	"gross_weight_g" numeric(12, 4),
	"gross_weight_rounded_g" numeric(12, 4),
	"net_weight_g" numeric(12, 4),
	"portion_notes" text,
	"sort_order" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "food_subgroups" (
	"id" uuid PRIMARY KEY NOT NULL,
	"group_id" uuid NOT NULL,
	"code" varchar(60),
	"name" varchar(160) NOT NULL,
	"description" text,
	"sort_order" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
CREATE TABLE "foods" (
	"id" uuid PRIMARY KEY NOT NULL,
	"section_id" uuid NOT NULL,
	"name" varchar(240) NOT NULL,
	"description" text,
	"source_page" integer,
	"source_row_order" integer,
	"source_note" text,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "measurement_units" (
	"id" uuid PRIMARY KEY NOT NULL,
	"code" varchar(50) NOT NULL,
	"name" varchar(100) NOT NULL,
	"symbol" varchar(30),
	"dimension" varchar(40),
	"is_active" boolean DEFAULT true NOT NULL
);
--> statement-breakpoint
CREATE TABLE "section_data_definitions" (
	"section_id" uuid NOT NULL,
	"definition_id" uuid NOT NULL,
	"is_required_column" boolean DEFAULT false NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"printed_label" varchar(160),
	CONSTRAINT "section_data_definitions_pkey" PRIMARY KEY("section_id","definition_id")
);
--> statement-breakpoint
CREATE TABLE "prepared_food_equivalents" (
	"id" uuid PRIMARY KEY NOT NULL,
	"prepared_food_portion_id" uuid NOT NULL,
	"group_id" uuid NOT NULL,
	"subgroup_id" uuid,
	"equivalent_quantity" numeric(12, 4),
	"original_value_text" varchar(40)
);
--> statement-breakpoint
CREATE TABLE "prepared_food_portions" (
	"id" uuid PRIMARY KEY NOT NULL,
	"prepared_food_id" uuid NOT NULL,
	"portion_quantity" numeric(12, 4),
	"portion_quantity_text" varchar(80),
	"unit_id" uuid,
	"portion_label" varchar(160),
	"energy_kcal" numeric(12, 4),
	"protein_g" numeric(12, 4),
	"lipids_g" numeric(12, 4),
	"carbohydrates_g" numeric(12, 4),
	"source_notes" text
);
--> statement-breakpoint
CREATE TABLE "prepared_foods" (
	"id" uuid PRIMARY KEY NOT NULL,
	"section_id" uuid NOT NULL,
	"brand_id" uuid,
	"type" "prepared_food_type" NOT NULL,
	"name" varchar(240) NOT NULL,
	"source_page" integer,
	"source_row_order" integer,
	"notes" text,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "restaurant_brands" (
	"id" uuid PRIMARY KEY NOT NULL,
	"edition_id" uuid NOT NULL,
	"name" varchar(160) NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
ALTER TABLE "catalog_import_batches" ADD CONSTRAINT "catalog_import_batches_edition_id_catalog_editions_id_fk" FOREIGN KEY ("edition_id") REFERENCES "public"."catalog_editions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "catalog_import_errors" ADD CONSTRAINT "catalog_import_errors_batch_id_catalog_import_batches_id_fk" FOREIGN KEY ("batch_id") REFERENCES "public"."catalog_import_batches"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "catalog_sections" ADD CONSTRAINT "catalog_sections_edition_id_catalog_editions_id_fk" FOREIGN KEY ("edition_id") REFERENCES "public"."catalog_editions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "catalog_sections" ADD CONSTRAINT "catalog_sections_group_id_food_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."food_groups"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "catalog_sections" ADD CONSTRAINT "catalog_sections_subgroup_id_food_subgroups_id_fk" FOREIGN KEY ("subgroup_id") REFERENCES "public"."food_subgroups"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "data_definitions" ADD CONSTRAINT "data_definitions_edition_id_catalog_editions_id_fk" FOREIGN KEY ("edition_id") REFERENCES "public"."catalog_editions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "food_data_values" ADD CONSTRAINT "food_data_values_portion_id_food_portions_id_fk" FOREIGN KEY ("portion_id") REFERENCES "public"."food_portions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "food_data_values" ADD CONSTRAINT "food_data_values_definition_id_data_definitions_id_fk" FOREIGN KEY ("definition_id") REFERENCES "public"."data_definitions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "food_edition_relations" ADD CONSTRAINT "food_edition_relations_source_food_id_foods_id_fk" FOREIGN KEY ("source_food_id") REFERENCES "public"."foods"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "food_edition_relations" ADD CONSTRAINT "food_edition_relations_target_food_id_foods_id_fk" FOREIGN KEY ("target_food_id") REFERENCES "public"."foods"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "food_groups" ADD CONSTRAINT "food_groups_edition_id_catalog_editions_id_fk" FOREIGN KEY ("edition_id") REFERENCES "public"."catalog_editions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "food_portions" ADD CONSTRAINT "food_portions_food_id_foods_id_fk" FOREIGN KEY ("food_id") REFERENCES "public"."foods"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "food_portions" ADD CONSTRAINT "food_portions_unit_id_measurement_units_id_fk" FOREIGN KEY ("unit_id") REFERENCES "public"."measurement_units"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "food_subgroups" ADD CONSTRAINT "food_subgroups_group_id_food_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."food_groups"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "foods" ADD CONSTRAINT "foods_section_id_catalog_sections_id_fk" FOREIGN KEY ("section_id") REFERENCES "public"."catalog_sections"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "section_data_definitions" ADD CONSTRAINT "section_data_definitions_section_id_catalog_sections_id_fk" FOREIGN KEY ("section_id") REFERENCES "public"."catalog_sections"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "section_data_definitions" ADD CONSTRAINT "section_data_definitions_definition_id_data_definitions_id_fk" FOREIGN KEY ("definition_id") REFERENCES "public"."data_definitions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prepared_food_equivalents" ADD CONSTRAINT "prepared_food_equivalents_prepared_food_portion_id_prepared_food_portions_id_fk" FOREIGN KEY ("prepared_food_portion_id") REFERENCES "public"."prepared_food_portions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prepared_food_equivalents" ADD CONSTRAINT "prepared_food_equivalents_group_id_food_groups_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."food_groups"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prepared_food_equivalents" ADD CONSTRAINT "prepared_food_equivalents_subgroup_id_food_subgroups_id_fk" FOREIGN KEY ("subgroup_id") REFERENCES "public"."food_subgroups"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prepared_food_portions" ADD CONSTRAINT "prepared_food_portions_prepared_food_id_prepared_foods_id_fk" FOREIGN KEY ("prepared_food_id") REFERENCES "public"."prepared_foods"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prepared_food_portions" ADD CONSTRAINT "prepared_food_portions_unit_id_measurement_units_id_fk" FOREIGN KEY ("unit_id") REFERENCES "public"."measurement_units"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prepared_foods" ADD CONSTRAINT "prepared_foods_section_id_catalog_sections_id_fk" FOREIGN KEY ("section_id") REFERENCES "public"."catalog_sections"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "prepared_foods" ADD CONSTRAINT "prepared_foods_brand_id_restaurant_brands_id_fk" FOREIGN KEY ("brand_id") REFERENCES "public"."restaurant_brands"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "restaurant_brands" ADD CONSTRAINT "restaurant_brands_edition_id_catalog_editions_id_fk" FOREIGN KEY ("edition_id") REFERENCES "public"."catalog_editions"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "catalog_editions_edition_number_unique" ON "catalog_editions" USING btree ("edition_number");--> statement-breakpoint
CREATE INDEX "catalog_import_errors_batch_id_row_number_idx" ON "catalog_import_errors" USING btree ("batch_id","row_number");--> statement-breakpoint
CREATE INDEX "catalog_import_errors_batch_id_column_name_idx" ON "catalog_import_errors" USING btree ("batch_id","column_name");--> statement-breakpoint
CREATE UNIQUE INDEX "catalog_sections_edition_id_code_unique" ON "catalog_sections" USING btree ("edition_id","code");--> statement-breakpoint
CREATE INDEX "catalog_sections_edition_id_sort_order_idx" ON "catalog_sections" USING btree ("edition_id","sort_order");--> statement-breakpoint
CREATE UNIQUE INDEX "data_definitions_edition_id_code_unique" ON "data_definitions" USING btree ("edition_id","code");--> statement-breakpoint
CREATE UNIQUE INDEX "food_data_values_portion_id_definition_id_unique" ON "food_data_values" USING btree ("portion_id","definition_id");--> statement-breakpoint
CREATE INDEX "food_data_values_definition_id_idx" ON "food_data_values" USING btree ("definition_id");--> statement-breakpoint
CREATE UNIQUE INDEX "food_edition_relations_source_target_type_unique" ON "food_edition_relations" USING btree ("source_food_id","target_food_id","relation_type");--> statement-breakpoint
CREATE UNIQUE INDEX "food_groups_edition_id_name_unique" ON "food_groups" USING btree ("edition_id","name");--> statement-breakpoint
CREATE INDEX "food_groups_edition_id_sort_order_idx" ON "food_groups" USING btree ("edition_id","sort_order");--> statement-breakpoint
CREATE INDEX "food_portions_food_id_sort_order_idx" ON "food_portions" USING btree ("food_id","sort_order");--> statement-breakpoint
CREATE UNIQUE INDEX "food_subgroups_group_id_name_unique" ON "food_subgroups" USING btree ("group_id","name");--> statement-breakpoint
CREATE INDEX "food_subgroups_group_id_sort_order_idx" ON "food_subgroups" USING btree ("group_id","sort_order");--> statement-breakpoint
CREATE INDEX "foods_section_id_source_row_order_idx" ON "foods" USING btree ("section_id","source_row_order");--> statement-breakpoint
CREATE INDEX "foods_section_id_name_idx" ON "foods" USING btree ("section_id","name");--> statement-breakpoint
CREATE UNIQUE INDEX "measurement_units_code_unique" ON "measurement_units" USING btree ("code");--> statement-breakpoint
CREATE INDEX "section_data_definitions_section_id_sort_order_idx" ON "section_data_definitions" USING btree ("section_id","sort_order");--> statement-breakpoint
CREATE UNIQUE INDEX "prepared_food_equivalents_portion_group_subgroup_unique" ON "prepared_food_equivalents" USING btree ("prepared_food_portion_id","group_id","subgroup_id");--> statement-breakpoint
CREATE INDEX "prepared_foods_section_id_source_row_order_idx" ON "prepared_foods" USING btree ("section_id","source_row_order");--> statement-breakpoint
CREATE INDEX "prepared_foods_brand_id_name_idx" ON "prepared_foods" USING btree ("brand_id","name");--> statement-breakpoint
CREATE UNIQUE INDEX "restaurant_brands_edition_id_name_unique" ON "restaurant_brands" USING btree ("edition_id","name");