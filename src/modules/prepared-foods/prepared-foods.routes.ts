import { and, asc, count, eq, getTableColumns, ilike } from "drizzle-orm";
import type { FastifyInstance } from "fastify";

import { db } from "../../infrastructure/database/connection.js";
import { catalogEditions } from "../../infrastructure/database/schema/catalog_editions.schema.js";
import { catalogSections } from "../../infrastructure/database/schema/catalog_sections.schema.js";
import { foodGroups } from "../../infrastructure/database/schema/food_groups.schema.js";
import { foodSubgroups } from "../../infrastructure/database/schema/food_subgroups.schema.js";
import { measurementUnits } from "../../infrastructure/database/schema/measurement_units.schema.js";
import { preparedFoodEquivalents } from "../../infrastructure/database/schema/prepared_foods/prepared_food_equivalents.schema.js";
import { preparedFoodPortions } from "../../infrastructure/database/schema/prepared_foods/prepared_food_portions.schema.js";
import { preparedFoods } from "../../infrastructure/database/schema/prepared_foods/prepared_foods.schema.js";
import { restaurantBrands } from "../../infrastructure/database/schema/prepared_foods/restaurant_brands.schema.js";
import { findPublishedPreparedFood } from "../catalog-access.js";
import { normalizeApiV1Route } from "../api-route.js";
import {
  getPagination,
  paginated,
  paginatedQuerySchema,
  uuidSchema,
} from "../route-schemas.js";

type PreparedFoodQuery = {
  editionId: string;
  page?: number;
  pageSize?: number;
  q?: string;
  type?: "dish" | "fast_food";
  sectionId?: string;
  brandId?: string;
};

const preparedFoodParams = {
  type: "object",
  required: ["preparedFoodId"],
  properties: { preparedFoodId: uuidSchema },
} as const;

export function registerPreparedFoodRoutes(app: FastifyInstance): void {
  app.get<{ Querystring: PreparedFoodQuery }>(
    normalizeApiV1Route("prepared-foods"),
    {
      schema: {
        tags: ["Prepared foods"],
        summary: "Search prepared foods in an edition",
        querystring: {
          type: "object",
          required: ["editionId"],
          properties: {
            editionId: uuidSchema,
            ...paginatedQuerySchema.properties,
            q: { type: "string", minLength: 1, maxLength: 240 },
            type: { type: "string", enum: ["dish", "fast_food"] },
            sectionId: uuidSchema,
            brandId: uuidSchema,
          },
          additionalProperties: false,
        },
      },
    },
    async (request) => {
      const { page, pageSize, offset } = getPagination(request.query);
      const filters = [
        eq(catalogSections.editionId, request.query.editionId),
        eq(catalogEditions.status, "published"),
      ];
      if (request.query.sectionId) {
        filters.push(eq(preparedFoods.sectionId, request.query.sectionId));
      }
      if (request.query.brandId) {
        filters.push(eq(preparedFoods.brandId, request.query.brandId));
      }
      if (request.query.type) {
        filters.push(eq(preparedFoods.type, request.query.type));
      }
      if (request.query.q) {
        filters.push(ilike(preparedFoods.name, `%${request.query.q}%`));
      }
      const where = and(...filters);

      const [rows, totals] = await Promise.all([
        db
          .select({ preparedFood: preparedFoods })
          .from(preparedFoods)
          .innerJoin(
            catalogSections,
            eq(preparedFoods.sectionId, catalogSections.id),
          )
          .innerJoin(
            catalogEditions,
            eq(catalogSections.editionId, catalogEditions.id),
          )
          .where(where)
          .orderBy(
            asc(catalogSections.sortOrder),
            asc(preparedFoods.sourceRowOrder),
            asc(preparedFoods.name),
          )
          .limit(pageSize)
          .offset(offset),
        db
          .select({ totalItems: count() })
          .from(preparedFoods)
          .innerJoin(
            catalogSections,
            eq(preparedFoods.sectionId, catalogSections.id),
          )
          .innerJoin(
            catalogEditions,
            eq(catalogSections.editionId, catalogEditions.id),
          )
          .where(where),
      ]);
      const total = totals[0];
      if (!total) {
        throw new Error("Unable to count prepared food search results.");
      }

      return paginated(
        rows.map(({ preparedFood }) => preparedFood),
        page,
        pageSize,
        total.totalItems,
      );
    },
  );

  app.get<{ Querystring: { editionId: string } }>(
    normalizeApiV1Route("restaurant-brands"),
    {
      schema: {
        tags: ["Prepared foods"],
        summary: "List restaurant brands in an edition",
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
        .select({ brand: restaurantBrands })
        .from(restaurantBrands)
        .innerJoin(
          catalogEditions,
          eq(restaurantBrands.editionId, catalogEditions.id),
        )
        .where(
          and(
            eq(restaurantBrands.editionId, request.query.editionId),
            eq(catalogEditions.status, "published"),
          ),
        )
        .orderBy(asc(restaurantBrands.sortOrder), asc(restaurantBrands.name))
        .then((rows) => rows.map(({ brand }) => brand)),
  );

  app.get<{ Params: { preparedFoodId: string } }>(
    normalizeApiV1Route("prepared-foods/:preparedFoodId/portions"),
    {
      schema: {
        tags: ["Prepared foods"],
        summary: "List portions for a prepared food",
        params: preparedFoodParams,
      },
    },
    async (request, reply) => {
      if (!(await findPublishedPreparedFood(request.params.preparedFoodId))) {
        return reply.code(404).send({
          error: "NOT_FOUND",
          message: "The requested prepared food was not found.",
        });
      }

      return db
        .select({
          ...getTableColumns(preparedFoodPortions),
          unit: {
            code: measurementUnits.code,
            name: measurementUnits.name,
            symbol: measurementUnits.symbol,
          },
        })
        .from(preparedFoodPortions)
        .leftJoin(
          measurementUnits,
          eq(preparedFoodPortions.unitId, measurementUnits.id),
        )
        .where(
          eq(
            preparedFoodPortions.preparedFoodId,
            request.params.preparedFoodId,
          ),
        );
    },
  );

  app.get<{
    Params: { preparedFoodId: string };
    Querystring: { portionId?: string };
  }>(
    normalizeApiV1Route("prepared-foods/:preparedFoodId/equivalents"),
    {
      schema: {
        tags: ["Prepared foods"],
        summary: "List equivalents for a prepared food",
        params: preparedFoodParams,
        querystring: {
          type: "object",
          properties: { portionId: uuidSchema },
          additionalProperties: false,
        },
      },
    },
    async (request, reply) => {
      if (!(await findPublishedPreparedFood(request.params.preparedFoodId))) {
        return reply.code(404).send({
          error: "NOT_FOUND",
          message: "The requested prepared food was not found.",
        });
      }

      const filters = [
        eq(preparedFoodPortions.preparedFoodId, request.params.preparedFoodId),
      ];
      if (request.query.portionId) {
        filters.push(eq(preparedFoodPortions.id, request.query.portionId));
      }

      return db
        .select({
          id: preparedFoodEquivalents.id,
          preparedFoodPortionId: preparedFoodEquivalents.preparedFoodPortionId,
          groupId: preparedFoodEquivalents.groupId,
          subgroupId: preparedFoodEquivalents.subgroupId,
          equivalentQuantity: preparedFoodEquivalents.equivalentQuantity,
          originalValueText: preparedFoodEquivalents.originalValueText,
          group: foodGroups.name,
          subgroup: foodSubgroups.name,
        })
        .from(preparedFoodEquivalents)
        .innerJoin(
          preparedFoodPortions,
          eq(
            preparedFoodEquivalents.preparedFoodPortionId,
            preparedFoodPortions.id,
          ),
        )
        .innerJoin(
          preparedFoods,
          eq(preparedFoodPortions.preparedFoodId, preparedFoods.id),
        )
        .innerJoin(
          catalogSections,
          eq(preparedFoods.sectionId, catalogSections.id),
        )
        .innerJoin(
          foodGroups,
          eq(preparedFoodEquivalents.groupId, foodGroups.id),
        )
        .leftJoin(
          foodSubgroups,
          eq(preparedFoodEquivalents.subgroupId, foodSubgroups.id),
        )
        .where(
          and(...filters, eq(foodGroups.editionId, catalogSections.editionId)),
        )
        .orderBy(asc(foodGroups.sortOrder), asc(foodSubgroups.sortOrder));
    },
  );
}
