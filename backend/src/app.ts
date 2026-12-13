import express from "express";
import cors from "cors";
import healthRouter from "./routes/health.routes.js";
import authRouter from "./routes/auth.routes.js";
import eventRouter from "./routes/event.routes.js";
import bookingRouter from "./routes/booking.routes.js";
import { notFoundHandler } from "./middleware/not-found.middleware.js";
import { errorHandler } from "./middleware/error.middleware.js";

export function createApp() {
  const app = express();
  app.disable("x-powered-by");

  const frontendOrigin = (
    process.env.FRONTEND_ORIGIN ?? "http://localhost:5173"
  ).replace(/\/$/, "");
  app.use(cors({ origin: frontendOrigin }));

  app.use(express.json());

  app.use("/api", healthRouter);
  app.use("/api/auth", authRouter);
  app.use("/api/events", eventRouter);
  app.use("/api/bookings", bookingRouter);

  // Order matters: unmatched routes become 404s, then every error funnels here.
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

const app = createApp();

export default app;
