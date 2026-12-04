import { asc, eq } from "drizzle-orm";
import type { FastifyInstance } from "fastify";

import { db } from "../../infrastructure/database/connection.js";
import { findPublishedFood } from "../catalog-access.js";
import { foodPortions } from "../../infrastructure/database/schema/food_portions.schema.js";
import { measurementUnits } from "../../infrastructure/database/schema/measurement_units.schema.js";
import { normalizeApiV1Route } from "../api-route.js";
import { uuidSchema } from "../route-schemas.js";

const foodParams = {
  type: "object",
  required: ["foodId"],
  properties: { foodId: uuidSchema },
} as const;

export function registerPortionRoutes(app: FastifyInstance): void {
  app.get<{ Params: { foodId: string } }>(
    normalizeApiV1Route("foods/:foodId/portions"),
    {
      schema: {
        tags: ["Portions"],
        summary: "List portions for a food",
        params: foodParams,
      },
    },
    async (request, reply) => {
      if (!(await findPublishedFood(request.params.foodId))) {
        return reply.code(404).send({
          error: "NOT_FOUND",
          message: "The requested food was not found.",
        });
      }

      return db
        .select({
          id: foodPortions.id,
          foodId: foodPortions.foodId,
          suggestedQuantity: foodPortions.suggestedQuantity,
          suggestedQuantityText: foodPortions.suggestedQuantityText,
          unitId: foodPortions.unitId,
          unitOriginal: foodPortions.unitOriginal,
          grossWeightG: foodPortions.grossWeightG,
          grossWeightRoundedG: foodPortions.grossWeightRoundedG,
          netWeightG: foodPortions.netWeightG,
          portionNotes: foodPortions.portionNotes,
          sortOrder: foodPortions.sortOrder,
          unit: {
            code: measurementUnits.code,
            name: measurementUnits.name,
            symbol: measurementUnits.symbol,
          },
        })
        .from(foodPortions)
        .leftJoin(
          measurementUnits,
          eq(foodPortions.unitId, measurementUnits.id),
        )
        .where(eq(foodPortions.foodId, request.params.foodId))
        .orderBy(asc(foodPortions.sortOrder));
    },
  );

  app.get(
    normalizeApiV1Route("measurement-units"),
    {
      schema: {
        tags: ["Portions"],
        summary: "List active measurement units",
      },
    },
    async () =>
      db
        .select()
        .from(measurementUnits)
        .where(eq(measurementUnits.isActive, true))
        .orderBy(asc(measurementUnits.name)),
  );
}
