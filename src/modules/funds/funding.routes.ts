import { Router } from "express";
import {
  createCheckoutSession,
  getAllFundings,
  verifyFundingPayment,
} from "./funding.controller";
import { verifyJWT } from "../../middlewares/verifyJWT";

const router = Router();

router.get("/", verifyJWT, getAllFundings);
router.get("/verify", verifyJWT, verifyFundingPayment);
router.post("/create-checkout-session", verifyJWT, createCheckoutSession);

export default router;