import { Router } from "express";
import {
  addTask,
  createPlan,
  deletePlan,
  getPlanById,
  listMyPlans,
  removeSavedPost,
  removeTask,
  savePostToPlan,
  updatePlan,
  updateSavedPostNote,
  updateTask,
} from "../controllers/planController.js";
import { requireAuth } from "../middleware/auth.js";

const router = Router();

router.use(requireAuth);

router.get("/", listMyPlans);
router.get("/:id", getPlanById);
router.post("/", createPlan);
router.patch("/:id", updatePlan);
router.delete("/:id", deletePlan);

router.post("/:id/tasks", addTask);
router.patch("/:id/tasks/:taskId", updateTask);
router.delete("/:id/tasks/:taskId", removeTask);

router.post("/:id/saved-posts", savePostToPlan);
router.patch("/:id/saved-posts/:postId", updateSavedPostNote);
router.delete("/:id/saved-posts/:postId", removeSavedPost);

export default router;
