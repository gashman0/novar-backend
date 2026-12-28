import "dotenv/config";
import app from "./app.js";
import connectDB from "./config/db.js";
import startWalletPriceUpdateJob from "./utils/wallet-price-update-job.js";
import startInvestmentProcessingJob from "./utils/investment-processing-job.js";
import { initializeGeoIP } from "./config/geoip.js";

const port = process.env.PORT || 5003;

const startServer = async () => {
  // console.log("[STARTUP] Starting InvestNovar backend...");
  // console.log("[STARTUP] NODE_ENV:", process.env.NODE_ENV);
  // console.log("[STARTUP] PORT:", port);
  // console.log("[STARTUP] MONGO_URI exists:", !!process.env.MONGO_URI);

  try {
    // console.log("[STARTUP] Connecting to MongoDB...");

    await connectDB();

    console.log("[STARTUP] MongoDB connection successful.");
    // console.log("[STARTUP] Loading GeoIP database...");

    await initializeGeoIP();

    // console.log("[STARTUP] GeoIP database initialized.");

    // console.log("[STARTUP] Starting wallet price update job...");

    startWalletPriceUpdateJob();

    // console.log("[STARTUP] Wallet price update job started.");

    // console.log("[STARTUP] Starting investment processing job...");

    startInvestmentProcessingJob();

    // console.log("[STARTUP] Investment processing job started.");

    // console.log("[STARTUP] Starting Express server...");

    const server = app.listen(port, "0.0.0.0", () => {
      console.log(`[STARTUP] Server listening on port ${port}`);
    });

    server.on("error", (error) => {
      console.error("[SERVER ERROR]", error);
    });
  } catch (error) {
    console.error("[STARTUP FAILED]", error);
    console.error("[STARTUP STACK]", error.stack);

    process.exit(1);
  }
};

startServer();
