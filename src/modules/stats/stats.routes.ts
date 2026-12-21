import { Router } from "express";
import { getDashboardStats } from "./stats.controller";
import { verifyJWT } from "../../middlewares/verifyJWT";

const router = Router();

router.get("/", verifyJWT, getDashboardStats);

export default router;