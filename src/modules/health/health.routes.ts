import type { FastifyInstance } from "fastify";

import { pool } from "../../infrastructure/database/connection.js";

export function registerHealthRoutes(app: FastifyInstance): void {
  app.get(
    "/health",
    {
      schema: {
        tags: ["Health"],
        summary: "Check API liveness",
        response: {
          200: {
            type: "object",
            properties: {
              status: { type: "string" },
            },
            required: ["status"],
          },
        },
      },
    },
    async () => ({ status: "ok" }),
  );

  app.get(
    "/health/ready",
    {
      schema: {
        tags: ["Health"],
        summary: "Check API and database readiness",
        response: {
          200: {
            type: "object",
            properties: {
              status: { type: "string" },
              database: { type: "string" },
            },
            required: ["status", "database"],
          },
          503: {
            type: "object",
            properties: {
              status: { type: "string" },
              database: { type: "string" },
            },
            required: ["status", "database"],
          },
        },
      },
    },
    async (_request, reply) => {
      try {
        await pool.query("SELECT 1");
        return { status: "ok", database: "connected" };
      } catch (error) {
        app.log.error({ err: error }, "Database readiness check failed");
        return reply.code(503).send({
          status: "error",
          database: "unavailable",
        });
      }
    },
  );
}
