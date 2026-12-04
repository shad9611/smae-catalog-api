import { buildApp } from "./app.js";
import { env } from "./infrastructure/config/env.js";

async function start(): Promise<void> {
  const app = await buildApp();

  try {
    await app.listen({ host: env.HOST, port: env.PORT });
  } catch (error) {
    app.log.error({ err: error }, "No se pudo iniciar el servidor");
    await app.close();
    process.exitCode = 1;
  }
}

void start();
