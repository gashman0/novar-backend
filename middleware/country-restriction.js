const BLOCKED_COUNTRIES = new Set(
  (process.env.BLOCKED_COUNTRIES || "")
    .split(",")
    .map((country) => country.trim().toUpperCase())
    .filter(Boolean),
);

const COUNTRY_CODE_REGEX = /^[A-Z]{2}$/;

import { getCountryCode } from "../config/geoip.js";

export const countryRestriction = (req, res, next) => {
  // Allow CORS preflight requests through.
  if (req.method === "OPTIONS") {
    return next();
  }

  // Allow local development requests without a public IP.
  if (
    process.env.NODE_ENV !== "production" &&
    (req.ip === "::1" || req.ip === "127.0.0.1")
  ) {
    return next();
  }

  try {
    const visitorIP = req.ip;

    const countryCode = getCountryCode(visitorIP)?.toUpperCase();

    console.log("[GEOIP DEBUG]", {
      visitorIP,
      visitorIPs: req.ips,
      socketIP: req.socket.remoteAddress,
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

    if (BLOCKED_COUNTRIES.has(countryCode)) {
      return res.status(403).json({
        success: false,
        message: "Access to InvestNovar is unavailable in your region.",
        code: "COUNTRY_RESTRICTED",
      });
    }

    next();
  } catch (error) {
    console.error("[GEOIP] Country restriction error:", error);

    return res.status(503).json({
      success: false,
      message: "Location verification is temporarily unavailable.",
      code: "LOCATION_CHECK_UNAVAILABLE",
    });
  }
};
