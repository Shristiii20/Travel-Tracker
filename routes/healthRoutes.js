import { Router } from "express";
import { testConnection } from "../config/database.js";

const router = Router();

// GET /health: used by you (and later by the hosting platform) to check
// that the server AND the database are alive.
router.get("/", async (req, res) => {
  try {
    const info = await testConnection();
    res.json({
      success: true,
      data: {
        status: "ok",
        database: info.db,
        serverTime: info.server_time,
        uptimeSeconds: Math.round(process.uptime()),
      },
    });
  } catch (err) {
    console.error("Health check failed:", err.message);
    // 503 = Service Unavailable. Don't expose the real error to the client.
    res
      .status(503)
      .json({ success: false, error: { message: "Database unreachable" } });
  }
});

export default router;