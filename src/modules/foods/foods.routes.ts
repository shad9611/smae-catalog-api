import { and, asc, count, eq, ilike } from "drizzle-orm";
import type { FastifyInstance } from "fastify";

import { db } from "../../infrastructure/database/connection.js";
import { catalogEditions } from "../../infrastructure/database/schema/catalog_editions.schema.js";
import { catalogSections } from "../../infrastructure/database/schema/catalog_sections.schema.js";
import { foods } from "../../infrastructure/database/schema/foods.schema.js";
import { normalizeApiV1Route } from "../api-route.js";
import {
  getPagination,
  paginated,
  paginatedQuerySchema,
  uuidSchema,
} from "../route-schemas.js";

type FoodQuery = {
  editionId: string;
  page?: number;
  pageSize?: number;
  q?: string;
  sectionId?: string;
  groupId?: string;
  subgroupId?: string;
};

export function registerFoodRoutes(app: FastifyInstance): void {
  app.get<{ Querystring: FoodQuery }>(
    normalizeApiV1Route("foods"),
    {
      schema: {
        tags: ["Foods"],
        summary: "Search foods in an edition",
        querystring: {
          type: "object",
          required: ["editionId"],
          properties: {
            editionId: uuidSchema,
            ...paginatedQuerySchema.properties,
            q: { type: "string", minLength: 1, maxLength: 240 },
            sectionId: uuidSchema,
            groupId: uuidSchema,
            subgroupId: uuidSchema,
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
        filters.push(eq(foods.sectionId, request.query.sectionId));
      }
      if (request.query.groupId) {
        filters.push(eq(catalogSections.groupId, request.query.groupId));
      }
      if (request.query.subgroupId) {
        filters.push(eq(catalogSections.subgroupId, request.query.subgroupId));
      }
      if (request.query.q) {
        filters.push(ilike(foods.name, `%${request.query.q}%`));
      }

      const where = and(...filters);
      const [items, totals] = await Promise.all([
        db
          .select({ food: foods })
          .from(foods)
          .innerJoin(catalogSections, eq(foods.sectionId, catalogSections.id))
          .innerJoin(
            catalogEditions,
            eq(catalogSections.editionId, catalogEditions.id),
          )
          .where(where)
          .orderBy(
            asc(catalogSections.sortOrder),
            asc(foods.sourceRowOrder),
            asc(foods.name),
          )
          .limit(pageSize)
          .offset(offset),
        db
          .select({ totalItems: count() })
          .from(foods)
          .innerJoin(catalogSections, eq(foods.sectionId, catalogSections.id))
          .innerJoin(
            catalogEditions,
            eq(catalogSections.editionId, catalogEditions.id),
          )
          .where(where),
      ]);
      const total = totals[0];
      if (!total) throw new Error("Unable to count food search results.");

      return paginated(
        items.map(({ food }) => food),
        page,
        pageSize,
        total.totalItems,
      );
    },
  );
}
