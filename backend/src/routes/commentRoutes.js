import { Router } from "express";
import { createComment, deleteComment, listComments } from "../controllers/commentController.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

router.get("/posts/:postId/comments", listComments);
router.post("/posts/:postId/comments", requireAuth, createComment);
router.delete("/comments/:id", requireAuth, deleteComment);

export default router;
