import { Router } from "express";
import { listReportedPosts, reportPost, setPostVisibility } from "../controllers/reportController.js";
import { requireAdmin, requireAuth } from "../middleware/auth.js";

const router = Router();

router.post("/posts/:postId/reports", requireAuth, reportPost);
router.get("/moderation/reports", requireAuth, requireAdmin, listReportedPosts);
router.patch("/moderation/posts/:postId/visibility", requireAuth, requireAdmin, setPostVisibility);

export default router;
