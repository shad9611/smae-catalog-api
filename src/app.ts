import Fastify from "fastify";

import { env } from "./infrastructure/config/env.js";
import { pool } from "./infrastructure/database/connection.js";
import { registerPlugins } from "./infrastructure/http/plugins.js";
import { registerEditionRoutes } from "./modules/editions/editions.routes.js";
import { registerFoodRoutes } from "./modules/foods/foods.routes.js";
import { registerGroupRoutes } from "./modules/groups/groups.routes.js";
import { registerHealthRoutes } from "./modules/health/health.routes.js";
import { registerNutritionalDataRoutes } from "./modules/nutritional-data/nutritional-data.routes.js";
import { registerPortionRoutes } from "./modules/portions/portions.routes.js";
import { registerPreparedFoodRoutes } from "./modules/prepared-foods/prepared-foods.routes.js";
import { registerSectionRoutes } from "./modules/sections/sections.routes.js";

export async function buildApp() {
  const app = Fastify({
    logger: {
      level: env.NODE_ENV === "development" ? "debug" : "info",
    },
  });

  await registerPlugins(app);

  registerHealthRoutes(app);
  registerEditionRoutes(app);
  registerGroupRoutes(app);
  registerSectionRoutes(app);
  registerFoodRoutes(app);
  registerPortionRoutes(app);
  registerNutritionalDataRoutes(app);
  registerPreparedFoodRoutes(app);

  app.addHook("onClose", async () => {
    await pool.end();
  });

  return app;
}
