import { Router } from "express";
import {
  listCountries,
  searchCountries,
  getCountry,
} from "../controllers/countryController.js";

const router = Router();

// Express 5 forwards errors thrown in async handlers to the error
// middleware automatically, so no try/catch is needed here.
router.get("/", listCountries);

// IMPORTANT: "/search" must be declared BEFORE "/:code". Otherwise Express
// would treat the word "search" as a country code.
router.get("/search", searchCountries);

router.get("/:code", getCountry);

export default router;