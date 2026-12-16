import { Router } from "express";
import {
  createComment,
  deleteComment,
  listComments,
  toggleAcceptComment,
  toggleHelpfulComment,
} from "../controllers/commentController.js";
import { optionalAuth, requireAuth } from "../middleware/auth.js";

const router = Router();

router.get("/posts/:postId/comments", optionalAuth, listComments);
router.post("/posts/:postId/comments", requireAuth, createComment);
router.delete("/comments/:id", requireAuth, deleteComment);
router.patch("/comments/:id/accept", requireAuth, toggleAcceptComment);
router.post("/comments/:id/helpful", requireAuth, toggleHelpfulComment);

export default router;
