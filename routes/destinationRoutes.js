import { Router } from "express";
import {
  listDestinations,
  setDestination,
  removeDestination,
} from "../controllers/destinationController.js";
import { requireAuthApi } from "../middleware/authMiddleware.js";

const router = Router();

// Every route here needs a logged-in user (answers 401 JSON, not a redirect).
router.use(requireAuthApi);

router.get("/", listDestinations);
router.put("/:code", setDestination);
router.delete("/:code", removeDestination);

export default router;