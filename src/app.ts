import express, { Application, Request, Response } from "express";
import cors from "cors";
import { env } from "./config/env";
import usersRoutes from "./modules/users/users.routes";
import donationsRoutes from "./modules/donations/donations.routes";
import statsRoutes from "./modules/stats/stats.routes";
import fundingRoutes from "./modules/funding/funding.routes";

const app: Application = express();

app.use(
  cors({
    origin: env.clientUrl,
    credentials: true,
  })
);
app.use(express.json());

app.use("/api/admin/users", usersRoutes);
app.use("/api/admin/donations", donationsRoutes);
app.use("/api/admin/stats", statsRoutes);
app.use("/api/funding", fundingRoutes);

app.get("/", (_req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    message: "Blood Donation Server is running",
  });
});

export default app;