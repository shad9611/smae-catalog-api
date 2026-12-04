import { and, eq } from "drizzle-orm";

import { db } from "../infrastructure/database/connection.js";
import { catalogEditions } from "../infrastructure/database/schema/catalog_editions.schema.js";
import { catalogSections } from "../infrastructure/database/schema/catalog_sections.schema.js";
import { foods } from "../infrastructure/database/schema/foods.schema.js";
import { preparedFoods } from "../infrastructure/database/schema/prepared_foods/prepared_foods.schema.js";

export async function findPublishedFood(foodId: string): Promise<boolean> {
  const [food] = await db
    .select({ id: foods.id })
    .from(foods)
    .innerJoin(catalogSections, eq(foods.sectionId, catalogSections.id))
    .innerJoin(
      catalogEditions,
      eq(catalogSections.editionId, catalogEditions.id),
    )
    .where(and(eq(foods.id, foodId), eq(catalogEditions.status, "published")))
    .limit(1);

  return food !== undefined;
}

export async function findPublishedPreparedFood(
  preparedFoodId: string,
): Promise<boolean> {
  const [food] = await db
    .select({ id: preparedFoods.id })
    .from(preparedFoods)
    .innerJoin(catalogSections, eq(preparedFoods.sectionId, catalogSections.id))
    .innerJoin(
      catalogEditions,
      eq(catalogSections.editionId, catalogEditions.id),
    )
    .where(
      and(
        eq(preparedFoods.id, preparedFoodId),
        eq(catalogEditions.status, "published"),
      ),
    )
    .limit(1);

  return food !== undefined;
}
