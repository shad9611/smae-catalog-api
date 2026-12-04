import { and, asc, eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";

import { db } from "../../infrastructure/database/connection.js";
import { catalogEditions } from "../../infrastructure/database/schema/catalog_editions.schema.js";
import { foodGroups } from "../../infrastructure/database/schema/food_groups.schema.js";
import { foodSubgroups } from "../../infrastructure/database/schema/food_subgroups.schema.js";
import { normalizeApiV1Route } from "../api-route.js";
import { uuidSchema } from "../route-schemas.js";

const editionQuery = {
  type: "object",
  required: ["editionId"],
  properties: { editionId: uuidSchema },
  additionalProperties: false,
} as const;

const groupQuery = {
  type: "object",
  required: ["groupId"],
  properties: { groupId: uuidSchema },
  additionalProperties: false,
} as const;

export function registerGroupRoutes(app: FastifyInstance): void {
  app.get<{ Querystring: { editionId: string } }>(
    normalizeApiV1Route("food-groups"),
    {
      schema: {
        tags: ["Groups"],
        summary: "List food groups for an edition",
        querystring: editionQuery,
      },
    },
    async (request) =>
      db
        .select({ group: foodGroups })
        .from(foodGroups)
        .innerJoin(
          catalogEditions,
          eq(foodGroups.editionId, catalogEditions.id),
        )
        .where(
          and(
            eq(foodGroups.editionId, request.query.editionId),
            eq(catalogEditions.status, "published"),
          ),
        )
        .orderBy(asc(foodGroups.sortOrder), asc(foodGroups.name))
        .then((rows) => rows.map(({ group }) => group)),
  );

  app.get<{ Querystring: { groupId: string } }>(
    normalizeApiV1Route("food-subgroups"),
    {
      schema: {
        tags: ["Groups"],
        summary: "List subgroups for a food group",
        querystring: groupQuery,
      },
    },
    async (request) =>
      db
        .select({ subgroup: foodSubgroups })
        .from(foodSubgroups)
        .innerJoin(foodGroups, eq(foodSubgroups.groupId, foodGroups.id))
        .innerJoin(
          catalogEditions,
          eq(foodGroups.editionId, catalogEditions.id),
        )
        .where(
          and(
            eq(foodSubgroups.groupId, request.query.groupId),
            eq(catalogEditions.status, "published"),
          ),
        )
        .orderBy(asc(foodSubgroups.sortOrder), asc(foodSubgroups.name))
        .then((rows) => rows.map(({ subgroup }) => subgroup)),
  );
}
