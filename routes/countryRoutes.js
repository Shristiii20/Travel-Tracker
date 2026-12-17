import { Router } from "express";
import { listCountries, getCountry } from "../controllers/countryController.js";

const router = Router();

// Express 5 forwards errors thrown in async handlers to the error
// middleware automatically, so no try/catch is needed here.
router.get("/", listCountries);
router.get("/:code", getCountry);

export default router;