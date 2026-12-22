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
import { verifyJWT } from "../../middlewares/verifyJWT";

const router = Router();

router.get("/", getAllDonationRequests);
router.get("/my", verifyJWT,  getMyDonationRequests);
router.get("/:id", verifyJWT,  getDonationRequestById);
router.post("/", verifyJWT,  createDonationRequest);
router.patch("/:id", verifyJWT, updateDonationRequest);
router.patch("/:id/status", verifyJWT, updateDonationStatus);
router.patch("/:id/respond", verifyJWT, respondToDonationRequest);
router.delete("/:id", verifyJWT, deleteDonationRequest);

export default router;