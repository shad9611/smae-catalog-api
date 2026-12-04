import { asc, eq, and } from "drizzle-orm";
import type { FastifyInstance } from "fastify";

import { db } from "../../infrastructure/database/connection.js";
import { catalogEditions } from "../../infrastructure/database/schema/catalog_editions.schema.js";
import { catalogSections } from "../../infrastructure/database/schema/catalog_sections.schema.js";
import { dataDefinitions } from "../../infrastructure/database/schema/data_definitions.schema.js";
import { foodDataValues } from "../../infrastructure/database/schema/food_data_values.schema.js";
import { foodPortions } from "../../infrastructure/database/schema/food_portions.schema.js";
import { foods } from "../../infrastructure/database/schema/foods.schema.js";
import { findPublishedFood } from "../catalog-access.js";
import { normalizeApiV1Route } from "../api-route.js";
import { uuidSchema } from "../route-schemas.js";

type NutritionalDataParams = { foodId: string };
type NutritionalDataQuery = { portionId?: string };

export function registerNutritionalDataRoutes(app: FastifyInstance): void {
  app.get<{
    Params: NutritionalDataParams;
    Querystring: NutritionalDataQuery;
  }>(
    normalizeApiV1Route("foods/:foodId/nutritional-data"),
    {
      schema: {
        tags: ["Nutritional data"],
        summary: "Get nutritional values for a food and portion",
        params: {
          type: "object",
          required: ["foodId"],
          properties: { foodId: uuidSchema },
        },
        querystring: {
          type: "object",
          properties: { portionId: uuidSchema },
          additionalProperties: false,
        },
      },
    },
    async (request, reply) => {
      if (!(await findPublishedFood(request.params.foodId))) {
        return reply.code(404).send({
          error: "NOT_FOUND",
          message: "The requested food was not found.",
        });
      }

      const filters = [
        eq(foodPortions.foodId, request.params.foodId),
        eq(catalogEditions.status, "published"),
      ];
      if (request.query.portionId) {
        filters.push(eq(foodPortions.id, request.query.portionId));
      }

      const rows = await db
        .select({
          portion: foodPortions,
          valueId: foodDataValues.id,
          numericValue: foodDataValues.numericValue,
          textValue: foodDataValues.textValue,
          booleanValue: foodDataValues.booleanValue,
          valueStatus: foodDataValues.valueStatus,
          originalValueText: foodDataValues.originalValueText,
          definitionId: dataDefinitions.id,
          code: dataDefinitions.code,
          name: dataDefinitions.name,
          unitLabel: dataDefinitions.unitLabel,
          valueType: dataDefinitions.valueType,
        })
        .from(foodPortions)
        .innerJoin(foods, eq(foodPortions.foodId, foods.id))
        .innerJoin(catalogSections, eq(foods.sectionId, catalogSections.id))
        .innerJoin(
          catalogEditions,
          eq(catalogSections.editionId, catalogEditions.id),
        )
        .leftJoin(foodDataValues, eq(foodDataValues.portionId, foodPortions.id))
        .leftJoin(
          dataDefinitions,
          and(
            eq(foodDataValues.definitionId, dataDefinitions.id),
            eq(dataDefinitions.editionId, catalogSections.editionId),
          ),
        )
        .where(and(...filters))
        .orderBy(asc(foodPortions.sortOrder), asc(dataDefinitions.sortOrder));

      const portions = new Map<
        string,
        {
          portion: (typeof rows)[number]["portion"];
          values: Array<{
            definitionId: string;
            code: string;
            name: string;
            unitLabel: string | null;
            valueType: string;
            numericValue: string | null;
            textValue: string | null;
            booleanValue: boolean | null;
            valueStatus: string;
            originalValueText: string | null;
          }>;
        }
      >();

      for (const row of rows) {
        let portionData = portions.get(row.portion.id);
        if (!portionData) {
          portionData = { portion: row.portion, values: [] };
          portions.set(row.portion.id, portionData);
        }

        if (row.definitionId) {
          portionData.values.push({
            definitionId: row.definitionId,
            code: row.code ?? "",
            name: row.name ?? "",
            unitLabel: row.unitLabel,
            valueType: row.valueType ?? "numeric",
            numericValue: row.numericValue,
            textValue: row.textValue,
            booleanValue: row.booleanValue,
            valueStatus: row.valueStatus ?? "known",
            originalValueText: row.originalValueText,
          });
        }
      }

      return {
        foodId: request.params.foodId,
        portions: [...portions.values()],
      };
    },
  );

  app.get<{ Querystring: { editionId: string } }>(
    normalizeApiV1Route("data-definitions"),
    {
      schema: {
        tags: ["Nutritional data"],
        summary: "List data definitions for an edition",
        querystring: {
          type: "object",
          required: ["editionId"],
          properties: { editionId: uuidSchema },
          additionalProperties: false,
        },
      },
    },
    async (request) =>
      db
        .select({ definition: dataDefinitions })
        .from(dataDefinitions)
        .innerJoin(
          catalogEditions,
          eq(dataDefinitions.editionId, catalogEditions.id),
        )
        .where(
          and(
            eq(dataDefinitions.editionId, request.query.editionId),
            eq(catalogEditions.status, "published"),
          ),
        )
        .orderBy(asc(dataDefinitions.sortOrder), asc(dataDefinitions.name))
        .then((rows) => rows.map(({ definition }) => definition)),
  );
}
