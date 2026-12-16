import { Router } from "express";
import {
  createPost,
  deletePost,
  getPostById,
  getSimilarPosts,
  listPosts,
  togglePostLike,
  updatePost,
} from "../controllers/postController.js";
import { optionalAuth, requireAuth } from "../middleware/auth.js";

const router = Router();

router.get("/similar", optionalAuth, getSimilarPosts);
router.get("/", optionalAuth, listPosts);
router.get("/:id", optionalAuth, getPostById);
router.post("/", requireAuth, createPost);
router.patch("/:id", requireAuth, updatePost);
router.delete("/:id", requireAuth, deletePost);
router.post("/:id/like", requireAuth, togglePostLike);

export default router;
