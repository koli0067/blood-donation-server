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

const router = Router();

router.get("/", getAllDonationRequests);
router.get("/my", getMyDonationRequests);
router.get("/:id", getDonationRequestById);
router.post("/", createDonationRequest);
router.patch("/:id", updateDonationRequest);
router.patch("/:id/status", updateDonationStatus);
router.patch("/:id/respond", respondToDonationRequest); // <-- এটা যোগ করো
router.delete("/:id", deleteDonationRequest);

export default router;