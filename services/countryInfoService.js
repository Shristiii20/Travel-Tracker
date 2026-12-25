
import { TtlCache } from "../utils/ttlCache.js";

/**
 * External API integrations:
 * - REST Countries v5: country facts (API key required)
 * - Open-Meteo: weather forecasts
 *
 * Features:
 * - Server-side API requests
 * - TTL caching
 * - Request timeouts
 * - Response validation
 * - Graceful failure handling
 */

const HOUR = 60 * 60 * 1000;

const infoCache = new TtlCache(24 * HOUR);
const weatherCache = new TtlCache(15 * 60 * 1000);

// Environment configuration
const restCountriesUrl = () =>
  process.env.REST_COUNTRIES_URL ||
  "https://api.restcountries.com/countries/v5";

const restCountriesApiKey = () =>
  process.env.REST_COUNTRIES_API_KEY;

const openMeteoUrl = () =>
  process.env.OPEN_METEO_URL ||
  "https://api.open-meteo.com/v1";

const timeoutMs = () =>
  Number(process.env.API_TIMEOUT_MS) || 10000;

// ---------------------------------------------------------------------
// Shared API request helper
// ---------------------------------------------------------------------

async function fetchJson(url, headers = {}) {
  const controller = new AbortController();

  const timer = setTimeout(
    () => controller.abort(),
    timeoutMs()
  );

  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: "application/json",
        ...headers,
      },
    });

    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }

    const body = await res.json();

    // Some APIs return HTTP 200 even when the request fails.
    if (body?.success === false || body?.error === true) {
      throw new Error(
        body.errors?.[0]?.message ||
        body.reason ||
        "API request failed"
      );
    }

    return body;
  } finally {
    clearTimeout(timer);
  }
}

// ---------------------------------------------------------------------
// Coordinate validation
// ---------------------------------------------------------------------

function validCoordinates(lat, lng) {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180
  );
}

// ---------------------------------------------------------------------
// Country facts — REST Countries v5
// ---------------------------------------------------------------------

export async function getCountryInfo(code) {
  code = String(code).trim().toUpperCase();

  if (!/^[A-Z]{2}$/.test(code)) {
    return null;
  }

  const cached = infoCache.get(code);

  if (cached) return cached;

  try {
    const apiKey = restCountriesApiKey();

    if (!apiKey) {
      throw new Error(
        "REST_COUNTRIES_API_KEY is missing from .env"
      );
    }

    const baseUrl = restCountriesUrl().replace(/\/+$/, "");

    const url =
      `${baseUrl}/codes.alpha_2/${encodeURIComponent(code)}`;

    const body = await fetchJson(url, {
      Authorization: `Bearer ${apiKey}`,
    });

    // Reject demo data.
    if (body?.data?._demo) {
      throw new Error(
        "Demo API key detected. Please use your own API key."
      );
    }

    // Validate the new v5 response structure.
    const objects = body?.data?.objects;

    if (!Array.isArray(objects) || objects.length === 0) {
      throw new Error("No country data returned");
    }

    // Ensure the returned country matches the requested code.
    const c = objects.find(
      (item) => item?.codes?.alpha_2 === code
    );

    if (!c || !c.names?.common) {
      throw new Error(
        "Invalid or mismatched country data"
      );
    }

    // Select the primary capital.
    const capitals = Array.isArray(c.capitals)
      ? c.capitals
      : [];

    const capital =
      capitals.find(
        (item) => item?.attributes?.primary === true
      ) ?? capitals[0];

    const point = capital?.coordinates;

    const coords = validCoordinates(
      point?.lat,
      point?.lng
    )
      ? {
          lat: point.lat,
          lng: point.lng,
        }
      : null;

    // Convert v5 data into the existing frontend format.
    const info = {
      officialName:
        c.names?.official ??
        c.names?.common ??
        null,

      capital: capital?.name ?? null,

      coords,

      population: Number.isFinite(c.population)
        ? c.population
        : null,

      area: Number.isFinite(c.area?.kilometers)
        ? c.area.kilometers
        : null,

      subregion: c.subregion ?? null,

      languages: Array.isArray(c.languages)
        ? c.languages
            .map((language) => language?.name)
            .filter(Boolean)
        : [],

      currencies: Array.isArray(c.currencies)
        ? c.currencies
            .filter((currency) => currency?.name)
            .map((currency) =>
              currency.symbol
                ? `${currency.name} (${currency.symbol})`
                : currency.name
            )
        : [],

      timezones: Array.isArray(c.timezones)
        ? c.timezones
        : [],
    };

    // Cache only validated responses.
    infoCache.set(code, info);

    console.log(
      `[countryInfo] ${code}: loaded successfully`
    );

    return info;

  } catch (err) {
    console.warn(
      `[countryInfo] ${code}: ${err.message}`
    );

    return null;
  }
}

// ---------------------------------------------------------------------
// Weather — Open-Meteo
// ---------------------------------------------------------------------

function describe(code) {
  if (code === 0)
    return { label: "Clear sky", icon: "☀️" };

  if (code === 1)
    return { label: "Mainly clear", icon: "🌤️" };

  if (code === 2)
    return { label: "Partly cloudy", icon: "⛅" };

  if (code === 3)
    return { label: "Overcast", icon: "☁️" };

  if (code === 45 || code === 48)
    return { label: "Fog", icon: "🌫️" };

  if (code >= 51 && code <= 57)
    return { label: "Drizzle", icon: "🌦️" };

  if (
    (code >= 61 && code <= 65) ||
    code === 66 ||
    code === 67
  )
    return { label: "Rain", icon: "🌧️" };

  if (
    (code >= 71 && code <= 77) ||
    code === 85 ||
    code === 86
  )
    return { label: "Snow", icon: "❄️" };

  if (code >= 80 && code <= 82)
    return { label: "Rain showers", icon: "🌦️" };

  if (code >= 95 && code <= 99)
    return { label: "Thunderstorm", icon: "⛈️" };

  return { label: "Unknown", icon: "🌡️" };
}

// Format forecast dates without timezone shifts.
const weekday = (isoDate) =>
  new Date(`${isoDate}T12:00:00Z`)
    .toLocaleDateString("en-GB", {
      weekday: "short",
      timeZone: "UTC",
    });

// Avoid displaying NaN or misleading zero values.
const round = (n) =>
  Number.isFinite(n) ? Math.round(n) : "—";

export async function getWeather({ lat, lng } = {}) {
  // Validate coordinates before calling toFixed().
  if (!validCoordinates(lat, lng)) {
    return null;
  }

  const la = lat.toFixed(2);
  const lo = lng.toFixed(2);

  const key = `${la},${lo}`;

  const cached = weatherCache.get(key);

  if (cached) return cached;

  const params = new URLSearchParams({
    latitude: la,
    longitude: lo,

    current:
      "temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code",

    daily:
      "weather_code,temperature_2m_max,temperature_2m_min",

    timezone: "auto",
    forecast_days: "5",
    temperature_unit: "celsius",
    wind_speed_unit: "kmh",
  });

  try {
    const baseUrl = openMeteoUrl().replace(/\/+$/, "");

    const body = await fetchJson(
      `${baseUrl}/forecast?${params}`
    );

    const cur = body?.current;
    const daily = body?.daily;

    // Validate weather response.
    if (
      !cur ||
      !Number.isFinite(cur.temperature_2m) ||
      !Array.isArray(daily?.time) ||
      daily.time.length === 0 ||
      !Array.isArray(daily.weather_code) ||
      !Array.isArray(daily.temperature_2m_max) ||
      !Array.isArray(daily.temperature_2m_min)
    ) {
      throw new Error("Invalid weather response");
    }

    const weather = {
      current: {
        temp: round(cur.temperature_2m),

        feelsLike: round(cur.apparent_temperature),

        humidity: round(cur.relative_humidity_2m),

        wind: round(cur.wind_speed_10m),

        ...describe(cur.weather_code),
      },

      days: daily.time.map((date, i) => ({
        day: i === 0 ? "Today" : weekday(date),

        max: round(daily.temperature_2m_max[i]),

        min: round(daily.temperature_2m_min[i]),

        ...describe(daily.weather_code[i]),
      })),
    };

    weatherCache.set(key, weather);

    console.log(
      `[weather] ${key}: loaded successfully`
    );

    return weather;

  } catch (err) {
    console.warn(
      `[weather] ${key}: ${err.message}`
    );

    return null;
  }
}
