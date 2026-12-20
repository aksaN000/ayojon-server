import "dotenv/config";
import cors from "cors";
import express from "express";
import { clientOrigins } from "./config.js";
import { errorHandler, notFound } from "./middleware/errors.js";
import adminRouter from "./routes/admin.js";
import analyticsRouter from "./routes/analytics.js";
import bookingsRouter from "./routes/bookings.js";
import cronRouter from "./routes/cron.js";
import insightsRouter from "./routes/insights.js";
import siteRouter from "./routes/site.js";
import equipmentRouter from "./routes/equipment.js";
import favoritesRouter from "./routes/favorites.js";
import reviewsRouter from "./routes/reviews.js";
import uploadsRouter from "./routes/uploads.js";
import usersRouter from "./routes/users.js";
import { stripeWebhook } from "./routes/webhook.js";
import { updateBookingStatuses } from "./services/jobs.js";

const app = express();
app.set("trust proxy", 1);

app.use(cors({ origin: clientOrigins(), maxAge: 86400 }));
app.post("/stripe/webhook", express.raw({ type: "application/json" }), stripeWebhook);
app.use("/uploads", express.json({ limit: "7mb" }), uploadsRouter);
app.use(express.json({ limit: "200kb" }));

app.get("/", (_req, res) => {
  res.json({ name: "Ayojon API", status: "running" });
});

app.use("/equipment", equipmentRouter);
app.use("/users", usersRouter);
app.use("/favorites", favoritesRouter);
app.use("/bookings", bookingsRouter);
app.use("/reviews", reviewsRouter);
app.use("/admin", adminRouter);
app.use("/analytics", analyticsRouter);
app.use("/cron", cronRouter);
app.use("/site", siteRouter);
app.use("/insights", insightsRouter);

app.use(notFound);
app.use(errorHandler);

if (!process.env.VERCEL) {
  const port = Number(process.env.PORT ?? 5000);
  app.listen(port, () => console.log(`Ayojon API running on http://localhost:${port}`));
  const { default: cron } = await import("node-cron");
  cron.schedule("*/15 * * * *", () => {
    updateBookingStatuses().catch((error) => console.error("Booking status job failed", error));
  });
}

export default app;
