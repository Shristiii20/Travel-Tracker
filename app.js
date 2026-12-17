import express from "express";
import path from "node:path";
import { fileURLToPath } from "node:url";
import healthRoutes from "./routes/healthRoutes.js";
import countryRoutes from "./routes/countryRoutes.js";
import { notFound, errorHandler } from "./middleware/errorMiddleware.js";

// ES modules don't have __dirname, so we rebuild it.
const __dirname = path.dirname(fileURLToPath(import.meta.url));

const app = express();

// Template engine
app.set("view engine", "ejs");
app.set("views", path.join(__dirname, "views"));

// Don't advertise the framework in response headers (Helmet comes later).
app.disable("x-powered-by");

// Body parsers: HTML form posts and JSON bodies.
app.use(express.urlencoded({ extended: true }));
app.use(express.json());

// Serve files from /public (CSS, client JS, images).
app.use(express.static(path.join(__dirname, "public")));

// Routes
app.get("/", (req, res) => {
  res.render("home", { title: "Travel Tracker" });
});
app.use("/health", healthRoutes);
app.use("/api/countries", countryRoutes);

// These two MUST be last: 404 first, then the error handler.
app.use(notFound);
app.use(errorHandler);

export default app;