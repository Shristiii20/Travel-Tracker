import * as Stats from "../models/statsModel.js";

// GET /dashboard
export async function showDashboard(req, res) {
  const stats = await Stats.getSummary(req.user.id);
  res.render("dashboard", { title: "Dashboard", active: "dashboard", stats });
}
