import { env } from "./config/env";
import { createApp } from "./app";
import { logger } from "./utils/logger";

const app = createApp();

app.listen(env.port, () => {
  logger.info("LifeSolve AI backend listening", {
    port: env.port,
    aiProvider: env.aiProvider,
    whatsappMode: env.whatsappMode,
  });
});
