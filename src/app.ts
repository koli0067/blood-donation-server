import express, { Application, Request, Response } from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import jwt, { type SignOptions } from "jsonwebtoken";
import { env } from "./config/env";
import usersRoutes from "./modules/users/users.routes";
import donationsRoutes from "./modules/donations/donations.routes";
import statsRoutes from "./modules/stats/stats.routes";
import fundingRoutes from "./modules/funds/funding.routes";
import { verifyJWT } from "./middlewares/verifyJWT";

const app: Application = express();

app.use(
  cors({
    origin: env.clientUrl,
    credentials: true,
  })
);
app.use(express.json());
app.use(cookieParser());

app.post("/api/auth/jwt", (req: Request, res: Response) => {
  const { id, email, role } = req.body as {
    id?: string;
    email?: string;
    role?: "admin" | "volunteer" | "donor";
  };

  if (!email) {
    return res.status(400).json({ success: false, message: "Email required" });
  }

  const secret = process.env.JWT_SECRET;
  if (!secret) {
    return res
      .status(500)
      .json({ success: false, message: "JWT_SECRET is not configured" });
  }

  const expiresIn = (process.env.JWT_EXPIRES_IN ||
    "7d") as SignOptions["expiresIn"];
  const token = jwt.sign({ id, email, role }, secret, { expiresIn });

  const isProd = process.env.NODE_ENV === "production";
  res.cookie("token", token, {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? "none" : "lax",
    maxAge: 7 * 24 * 60 * 60 * 1000,
  });

  return res.status(200).json({ success: true, token });
});

app.use("/api/admin/users", usersRoutes);
app.use("/api/admin/donations", donationsRoutes);
app.use("/api/admin/stats", verifyJWT, statsRoutes);
app.use("/api/funding", verifyJWT, fundingRoutes);

app.get("/", (_req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    message: "Blood Donation Server is running",
  });
});

export default app;