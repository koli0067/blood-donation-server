import { Router } from "express";
import {
  getAllUsers,
  updateUserRole,
  updateUserStatus,
  searchDonors,
} from "./users.controller";

const router = Router();

router.get("/", getAllUsers);
router.patch("/:id/status", updateUserStatus);
router.patch("/:id/role", updateUserRole);
router.get("/search", searchDonors);

export default router;