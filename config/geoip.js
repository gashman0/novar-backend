
import maxmind from "maxmind";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

let countryLookup = null;

export const initializeGeoIP = async () => {
  try {
    const databasePath = path.resolve(
      __dirname,
      "../data/GeoLite2-Country.mmdb",
    );

    countryLookup = await maxmind.open(databasePath);

    console.log("[GEOIP] GeoLite2 Country database loaded successfully.");

    return true;
  } catch (error) {
    console.error("[GEOIP] Failed to load country database:", error);
    throw error;
  }
};

export const getCountryCode = (ipAddress) => {
  if (!countryLookup) {
    throw new Error("GeoIP database has not been initialized.");
  }

  if (!ipAddress) return null;

  const result = countryLookup.get(ipAddress);

  return result?.country?.iso_code || result?.registered_country?.iso_code || null;
};
