import { Router } from "express";
import {
  getAllUsers,
  updateUserRole,
  updateUserStatus,
} from "./users.controller";

const router = Router();

router.get("/", getAllUsers);
router.patch("/:id/status", updateUserStatus);
router.patch("/:id/role", updateUserRole);

export default router;