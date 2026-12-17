// Plain validation helpers. Each returns { errors, values }:
//   errors: { fieldName: "message" }  (empty object means valid)
//   values: the cleaned input, safe to use or to re-display in the form

import { THEME_IDS } from "./themes.js";

const USERNAME_RE = /^[A-Za-z0-9_]{3,30}$/;
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

const str = (v) => (typeof v === "string" ? v : "");

export function validateRegistration(body) {
  const values = {
    username: str(body.username).trim(),
    email: str(body.email).trim().toLowerCase(),
    fullName: str(body.fullName).trim(),
    password: str(body.password),
    confirmPassword: str(body.confirmPassword),
  };
  const errors = {};

  if (!USERNAME_RE.test(values.username)) {
    errors.username = "Username must be 3-30 characters: letters, numbers or underscore.";
  }
  if (values.email.length > 254 || !EMAIL_RE.test(values.email)) {
    errors.email = "Please enter a valid email address.";
  }
  if (values.fullName.length > 100) {
    errors.fullName = "Name must be 100 characters or fewer.";
  }
  if (values.password.length < 8) {
    errors.password = "Password must be at least 8 characters.";
  } else if (Buffer.byteLength(values.password, "utf8") > 72) {
    // bcrypt only uses the first 72 bytes, so longer passwords are rejected.
    errors.password = "Password must be at most 72 bytes.";
  } else if (!/[A-Za-z]/.test(values.password) || !/[0-9]/.test(values.password)) {
    errors.password = "Password must contain at least one letter and one number.";
  }
  if (!errors.password && values.password !== values.confirmPassword) {
    errors.confirmPassword = "Passwords do not match.";
  }

  return { errors, values };
}

export function validateLogin(body) {
  const values = {
    identifier: str(body.identifier).trim(),
    password: str(body.password),
  };
  const errors = {};
  if (!values.identifier) errors.identifier = "Enter your username or email.";
  if (!values.password) errors.password = "Enter your password.";
  return { errors, values };
}

export function validateAppearance(body) {
  const values = {
    theme: str(body.theme).trim(),
    mapColor: str(body.mapColor).trim(),
  };
  const errors = {};

  if (!THEME_IDS.includes(values.theme)) {
    errors.theme = "Please choose one of the available themes.";
  }
  // Same rule as the database CHECK constraint: a 6-digit hex color.
  if (!/^#[0-9A-Fa-f]{6}$/.test(values.mapColor)) {
    errors.mapColor = "Map color must be a hex color like #51d6c2.";
  }
  values.mapColor = values.mapColor.toLowerCase();

  return { errors, values };
}
