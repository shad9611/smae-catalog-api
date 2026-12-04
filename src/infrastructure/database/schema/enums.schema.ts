import { pgEnum } from "drizzle-orm/pg-core";

export const editionStatusEnum = pgEnum("edition_status", [
  "draft",
  "published",
  "archived",
]);

export const dataValueStatusEnum = pgEnum("data_value_status", [
  "known",
  "not_determined",
  "not_applicable",
]);

export const dataValueTypeEnum = pgEnum("data_value_type", [
  "numeric",
  "text",
  "boolean",
]);

export const editionFoodRelationTypeEnum = pgEnum(
  "edition_food_relation_type",
  ["unchanged", "modified", "replaced", "removed", "added"],
);

export const preparedFoodTypeEnum = pgEnum("prepared_food_type", [
  "dish",
  "fast_food",
]);
