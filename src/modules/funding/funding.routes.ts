import { Router } from "express";
import {
  createCheckoutSession,
  getAllFundings,
  verifyFundingPayment,
} from "./funding.controller";

const router = Router();

router.get("/", getAllFundings);
router.get("/verify", verifyFundingPayment);
router.post("/create-checkout-session", createCheckoutSession);

export default router;