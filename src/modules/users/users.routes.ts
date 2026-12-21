import { Router } from "express";
import {
  getAllUsers,
  updateUserRole,
  updateUserStatus,
  searchDonors,
} from "./users.controller";
import { verifyJWT } from "../../middlewares/verifyJWT";

const router = Router();

router.get("/search", searchDonors);
router.get("/", verifyJWT, getAllUsers);
router.patch("/:id/status", verifyJWT, updateUserStatus);
router.patch("/:id/role", verifyJWT, updateUserRole);

export default router;