import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { env } from "./config/environment.js";
import { sessionMiddleware } from "./config/session.js";
import healthRoutes from "./routes/healthRoutes.js";
import countryRoutes from "./routes/countryRoutes.js";
import destinationRoutes from "./routes/destinationRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import settingsRoutes from "./routes/settingsRoutes.js";
import tripRoutes from "./routes/tripRoutes.js";
import { showDashboard } from "./controllers/dashboardController.js";
import { showMap } from "./controllers/mapController.js";
import { showCountries } from "./controllers/countriesPageController.js";
import { showStats } from "./controllers/statsController.js";
import { showCountry } from "./controllers/countryDetailController.js";
import { loadCurrentUser, requireAuth } from "./middleware/authMiddleware.js";
import { notFound, errorHandler } from "./middleware/errorMiddleware.js";

// ES modules don't have __dirname, so we rebuild it.
const __dirname = path.dirname(fileURLToPath(import.meta.url));

const app = express();

// Behind a hosting proxy (Render, etc.) the app sees HTTP; this makes
// Express trust the proxy's "X-Forwarded-Proto: https" so secure cookies work.
if (env.isProduction) app.set("trust proxy", 1);

// Template engine
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

// Don't advertise the framework in response headers (Helmet comes later).
app.disable("x-powered-by");

// Body parsers: HTML form posts and JSON bodies.
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// Static files come BEFORE sessions so CSS/JS requests don't hit the database.
app.use(express.static(path.join(__dirname, "public")));

// Serve Chart.js from node_modules (no CDN needed, which also keeps a strict
// Content-Security-Policy possible later).
app.use("/vendor/chart.js", express.static(path.join(__dirname, "node_modules/chart.js/dist")));

// Sessions, then load the logged-in user (available as req.user / currentUser).
app.use(sessionMiddleware);
app.use(loadCurrentUser);

// Routes
app.get("/", (req, res) => {
  res.render("home", { title: "Travel Tracker" });
});
app.get("/dashboard", requireAuth, showDashboard);
app.get("/map", requireAuth, showMap);
app.get("/countries", requireAuth, showCountries);
app.get("/countries/:code", requireAuth, showCountry);
app.get("/stats", requireAuth, showStats);
app.use("/trips", tripRoutes);
app.use("/settings", settingsRoutes);
app.use("/health", healthRoutes);
app.use("/api/countries", countryRoutes);
app.use("/api/destinations", destinationRoutes);
app.use("/", authRoutes);

// These two MUST be last: 404 first, then the error handler.
app.use(notFound);
app.use(errorHandler);

export default app;