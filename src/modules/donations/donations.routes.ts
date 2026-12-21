import { Router } from "express";
import {
  createDonationRequest,
  deleteDonationRequest,
  getAllDonationRequests,
  getDonationRequestById,
  getMyDonationRequests,
  respondToDonationRequest,
  updateDonationRequest,
  updateDonationStatus,
} from "./donations.controller";
import { requireSession } from "../../middleware/require-session";
import { verifyJWT } from "../../middlewares/verifyJWT";

const router = Router();

router.get("/", getAllDonationRequests);
router.get("/my", verifyJWT, requireSession, getMyDonationRequests);
router.get("/:id", verifyJWT, requireSession, getDonationRequestById);
router.post("/", verifyJWT, requireSession, createDonationRequest);
router.patch("/:id", verifyJWT, requireSession, updateDonationRequest);
router.patch("/:id/status", verifyJWT, requireSession, updateDonationStatus);
router.patch("/:id/respond", verifyJWT, requireSession, respondToDonationRequest);
router.delete("/:id", verifyJWT, requireSession, deleteDonationRequest);

export default router;