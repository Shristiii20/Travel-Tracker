import { Router } from "express";
import {
  showRegister, register, showLogin, login, logout,
} from "../controllers/authController.js";
import { redirectIfAuthenticated, requireAuth } from "../middleware/authMiddleware.js";

const router = Router();

router.get("/register", redirectIfAuthenticated, showRegister);
router.post("/register", redirectIfAuthenticated, register);

router.get("/login", redirectIfAuthenticated, showLogin);
router.post("/login", redirectIfAuthenticated, login);

// Logout is POST (not GET) so a random link or image tag can't log you out.
router.post("/logout", requireAuth, logout);

export default router;
