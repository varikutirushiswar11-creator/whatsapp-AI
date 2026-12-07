import cors from "cors";
import express from "express";
import helmet from "helmet";
import { env } from "./config/env";
import { errorHandler } from "./middleware/errorHandler";
import { adminRateLimiter, webhookRateLimiter } from "./middleware/rateLimit";
import { adminRouter } from "./routes/admin";
import { healthRouter } from "./routes/health";
import { webhookRouter } from "./services/whatsapp/webhook";

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(
    cors({
      origin:
        env.corsOrigin.trim() === "*"
          ? true
          : env.corsOrigin.split(",").map((s) => s.trim()),
      credentials: true,
    })
  );

  // Capture rawBody for Meta X-Hub-Signature-256 verification
  app.use(
    express.json({
      limit: "1mb",
      verify: (req, _res, buf) => {
        (req as express.Request & { rawBody?: Buffer }).rawBody = buf;
      },
    })
  );

  app.use("/health", healthRouter);
  app.use("/webhook", webhookRateLimiter, webhookRouter);
  app.use("/api/admin", adminRateLimiter, adminRouter);

  app.use(errorHandler);
  return app;
}
