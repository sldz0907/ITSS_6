import { Router } from "express";
import { createPost, deletePost, getPostById, listPosts, updatePost } from "../controllers/postController.js";
import { optionalAuth, requireAuth } from "../middleware/auth.js";

const router = Router();

router.get("/", optionalAuth, listPosts);
router.get("/:id", optionalAuth, getPostById);
router.post("/", requireAuth, createPost);
router.patch("/:id", requireAuth, updatePost);
router.delete("/:id", requireAuth, deletePost);

export default router;
