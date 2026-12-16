import { Router } from "express";
import { listNotifications, markNotificationsRead } from "../controllers/notificationController.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

router.use(requireAuth);
router.get("/", listNotifications);
router.patch("/read", markNotificationsRead);

export default router;
