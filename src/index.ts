import "dotenv/config";
import cors from "cors";
import express from "express";
import { clientOrigins } from "./config.js";

const app = express();

app.use(cors({ origin: clientOrigins() }));
app.use(express.json({ limit: "200kb" }));

app.get("/", (_req, res) => {
  res.json({ name: "Ayojon API", status: "running" });
});

if (!process.env.VERCEL) {
  const port = Number(process.env.PORT ?? 5000);
  app.listen(port, () => console.log(`Ayojon API running on http://localhost:${port}`));
}

export default app;
