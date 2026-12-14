import { Router } from "express";
import { followTopic, listTopics, unfollowTopic } from "../controllers/topicController.js";
import { optionalAuth, requireAuth } from "../middleware/auth.js";

const router = Router();

router.get("/", optionalAuth, listTopics);
router.post("/:topicId/follow", requireAuth, followTopic);
router.delete("/:topicId/follow", requireAuth, unfollowTopic);

export default router;
