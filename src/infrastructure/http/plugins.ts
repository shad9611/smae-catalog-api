import { resolve } from "node:path";

import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import type { FastifyInstance } from "fastify";

export async function registerPlugins(app: FastifyInstance): Promise<void> {
  await app.register(helmet);
  await app.register(cors);
  await app.register(swagger, {
    mode: "static",
    specification: {
      path: resolve(process.cwd(), "docs/openapi.yaml"),
      baseDir: process.cwd(),
    },
  });
  await app.register(swaggerUi, { routePrefix: "/docs" });
}
