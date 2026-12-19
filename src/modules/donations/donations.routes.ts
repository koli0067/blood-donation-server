import { Router } from "express";
import {
  createDonationRequest,
  deleteDonationRequest,
  getAllDonationRequests,
  getDonationRequestById,
  getMyDonationRequests,
  respondToDonationRequest, // <-- এটা যোগ করো
  updateDonationRequest,
  updateDonationStatus,
} from "./donations.controller";
import { requireSession } from "../../middleware/require-session";

const router = Router();

router.get("/", getAllDonationRequests);
router.get("/my", getMyDonationRequests);
router.get("/:id", getDonationRequestById);
router.post("/", requireSession, createDonationRequest);
router.patch("/:id", requireSession, updateDonationRequest);
router.patch("/:id/status", requireSession, updateDonationStatus);
router.patch("/:id/respond", requireSession, respondToDonationRequest);
router.delete("/:id", requireSession, deleteDonationRequest);

export default router;