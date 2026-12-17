import "dotenv/config";
import cors from "cors";
import express from "express";
import { clientOrigins } from "./config.js";
import { errorHandler, notFound } from "./middleware/errors.js";
import adminRouter from "./routes/admin.js";
import bookingsRouter from "./routes/bookings.js";
import equipmentRouter from "./routes/equipment.js";
import favoritesRouter from "./routes/favorites.js";
import reviewsRouter from "./routes/reviews.js";
import usersRouter from "./routes/users.js";
import { stripeWebhook } from "./routes/webhook.js";

const app = express();

app.use(cors({ origin: clientOrigins() }));
app.post("/stripe/webhook", express.raw({ type: "application/json" }), stripeWebhook);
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

app.use(notFound);
app.use(errorHandler);

if (!process.env.VERCEL) {
  const port = Number(process.env.PORT ?? 5000);
  app.listen(port, () => console.log(`Ayojon API running on http://localhost:${port}`));
}

export default app;
