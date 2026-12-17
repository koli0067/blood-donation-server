import { Router } from "express";
import {
  createDonationRequest,
  deleteDonationRequest,
  getAllDonationRequests,
  getMyDonationRequests,
  updateDonationRequest,
  updateDonationStatus,
} from "./donations.controller";

const router = Router();

router.get("/", getAllDonationRequests);
router.get("/my", getMyDonationRequests);
router.post("/", createDonationRequest);
router.patch("/:id", updateDonationRequest);
router.patch("/:id/status", updateDonationStatus);
router.delete("/:id", deleteDonationRequest);

export default router;