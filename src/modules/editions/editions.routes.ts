import { asc, eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";

import { db } from "../../infrastructure/database/connection.js";
import { catalogEditions } from "../../infrastructure/database/schema/catalog_editions.schema.js";
import { normalizeApiV1Route } from "../api-route.js";

export function registerEditionRoutes(app: FastifyInstance): void {
  app.get(
    normalizeApiV1Route("editions"),
    {
      schema: {
        tags: ["Editions"],
        summary: "List published catalog editions",
      },
    },
    async () =>
      db
        .select()
        .from(catalogEditions)
        .where(eq(catalogEditions.status, "published"))
        .orderBy(asc(catalogEditions.editionNumber)),
  );
}
