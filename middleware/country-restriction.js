import { getCountryCode } from "../config/geoip.js";

const BLOCKED_COUNTRIES = new Set(
  (process.env.BLOCKED_COUNTRIES || "")
    .split(",")
    .map((country) => country.trim().toUpperCase())
    .filter(Boolean),
);

const COUNTRY_CODE_REGEX = /^[A-Z]{2}$/;

export const countryRestriction = (req, res, next) => {
  // Allow CORS preflight requests through.
  if (req.method === "OPTIONS") {
    return next();
  }

  try {
    // Use the configured test IP in development.
    // Production always uses the actual request IP.
    const visitorIP =
      process.env.NODE_ENV === "production"
        ? req.headers["cf-connecting-ip"]
        : process.env.GEOIP_TEST_IP || req.ip;

    const countryCode = getCountryCode(visitorIP)?.toUpperCase();

    console.log("[GEOIP DEBUG]", {
      environment: process.env.NODE_ENV,
      visitorIP: req.ip,
      visitorIPs: req.ips,
      socketIP: req.socket.remoteAddress,

      forwardedFor: req.headers["x-forwarded-for"],
      cfConnectingIP: req.headers["cf-connecting-ip"],
      realIP: req.headers["x-real-ip"],

      countryCode,
    });

    // Fail closed if a visitor's country cannot be identified.
    if (!countryCode || !COUNTRY_CODE_REGEX.test(countryCode)) {
      return res.status(403).json({
        success: false,
        message: "Unable to verify your location.",
        code: "LOCATION_UNVERIFIED",
      });
    }

    // Block visitors from restricted countries.
    if (BLOCKED_COUNTRIES.has(countryCode)) {
      return res.status(403).json({
        success: false,
        message: "Access to InvestNovar is unavailable in your region.",
        code: "COUNTRY_RESTRICTED",
      });
    }

    return next();
  } catch (error) {
    console.error("[GEOIP] Country restriction error:", error);

    return res.status(503).json({
      success: false,
      message: "Location verification is temporarily unavailable.",
      code: "LOCATION_CHECK_UNAVAILABLE",
    });
  }
};
