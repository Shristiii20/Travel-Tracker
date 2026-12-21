import { Router } from "express";
import {
  index, showNew, create, show, showEdit, update, destroy,
} from "../controllers/tripController.js";
import { requireAuth } from "../middleware/authMiddleware.js";

const router = Router();

// Every trip page needs a logged-in user.
router.use(requireAuth);

router.get("/", index);
router.get("/new", showNew);      // must come BEFORE "/:id", or "new" would be read as an id
router.post("/", create);

router.get("/:id", show);
router.get("/:id/edit", showEdit);
router.post("/:id", update);
router.post("/:id/delete", destroy);

export default router;