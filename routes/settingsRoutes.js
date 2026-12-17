import { Router } from "express";
import { showSettings, updateAppearance } from "../controllers/settingsController.js";
import { requireAuth } from "../middleware/authMiddleware.js";

const router = Router();

// Every settings route needs a logged-in user.
router.use(requireAuth);

router.get("/", showSettings);
router.post("/appearance", updateAppearance);

export default router;
