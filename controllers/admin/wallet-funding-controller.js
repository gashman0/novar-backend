
import mongoose from "mongoose";
import { randomUUID } from "crypto";

import Wallet from "../../models/wallet-model.js";
import Transaction from "../../models/transactions-model.js";
import userModel from "../../models/user-model.js";
import getCryptoPrice from "../../utils/get-crypto-price.js";

const SUPPORTED_ASSETS = ["BTC", "ETH", "USDT", "BNB", "SOL"];

const ASSET_PRECISION = {
  BTC: 8,
  ETH: 8,
  USDT: 6,
  BNB: 8,
  SOL: 8,
};

const MAX_FUNDING_USD = 1_000_000_000;

const DEFAULT_DESCRIPTION = "Manual wallet funding by admin.";

// ==========================================
// HELPERS
// ==========================================

const isValidUSD = (amount) => {
  return (
    typeof amount === "number" &&
    Number.isFinite(amount) &&
    amount > 0 &&
    amount <= MAX_FUNDING_USD &&
    Math.round(amount * 100) / 100 === amount
  );
};

const escapeRegex = (value) => {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

const getCryptoAmount = (amountUSD, priceUSD, asset) => {
  const precision = ASSET_PRECISION[asset];

  return Number(
    (amountUSD / priceUSD).toFixed(precision)
  );
};

const getFundingResult = (transaction, wallet) => {
  const asset = transaction.asset;
  const assetData = wallet?.assets?.[asset];

  return {
    transactionId: transaction.transactionId,
    asset,
    amount: transaction.amount,
    amountUSD: transaction.amountUSD,
    priceUSD: transaction.priceUSD,
    assetBalance: assetData?.balance ?? 0,
    assetValueUSD: assetData?.valueUSD ?? 0,
    totalBalanceUSD: wallet?.totalBalanceUSD ?? 0,
  };
};

const getMarketPrices = async () => {
  const { prices, fetchedAt } = await getCryptoPrice();

  for (const asset of SUPPORTED_ASSETS) {
    const price = prices?.[asset];

    if (
      typeof price !== "number" ||
      !Number.isFinite(price) ||
      price <= 0
    ) {
      throw new Error(
        `Invalid market price received for ${asset}.`
      );
    }
  }

  return { prices, fetchedAt };
};

// ==========================================
// SEARCH CUSTOMERS
// ==========================================

export const searchFundingCustomers = async (req, res) => {
  try {
    const search = String(req.query.search || "").trim();

    if (search.length < 2) {
      return res.status(200).json({
        success: true,
        customers: [],
      });
    }

    const safeSearch = escapeRegex(search);

    const customers = await userModel
      .find({
        $or: [
          {
            name: {
              $regex: safeSearch,
              $options: "i",
            },
          },
          {
            email: {
              $regex: safeSearch,
              $options: "i",
            },
          },
        ],
      })
      .select("name email")
      .sort({ name: 1 })
      .limit(10)
      .lean();

    return res.status(200).json({
      success: true,
      customers: customers.map((customer) => ({
        id: customer._id.toString(),
        name: customer.name,
        email: customer.email,
      })),
    });
  } catch (error) {
    console.error("Search funding customers error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to search customers.",
    });
  }
};

// ==========================================
// GET FUNDING CONVERSION QUOTE
// ==========================================

export const getWalletFundingQuote = async (req, res) => {
  try {
    const asset = String(
      req.query.asset || ""
    ).toUpperCase();

    const amountUSD = Number(req.query.amountUSD);

    if (!SUPPORTED_ASSETS.includes(asset)) {
      return res.status(400).json({
        success: false,
        message: "Unsupported wallet asset.",
      });
    }

    if (!isValidUSD(amountUSD)) {
      return res.status(400).json({
        success: false,
        message:
          "Enter a valid USD amount with no more than two decimal places.",
      });
    }

    const { prices, fetchedAt } = await getMarketPrices();

    const priceUSD = prices[asset];

    const cryptoAmount = getCryptoAmount(
      amountUSD,
      priceUSD,
      asset
    );

    if (
      !Number.isFinite(cryptoAmount) ||
      cryptoAmount <= 0
    ) {
      return res.status(400).json({
        success: false,
        message:
          "The funding amount is too small to convert into this asset.",
      });
    }

    return res.status(200).json({
      success: true,
      quote: {
        asset,
        amountUSD,
        priceUSD,
        cryptoAmount,
      },
      fetchedAt,
    });
  } catch (error) {
    console.error("Wallet funding quote error:", error);

    return res.status(500).json({
      success: false,
      message:
        "Unable to retrieve the current conversion quote.",
    });
  }
};

// ==========================================
// FUND CUSTOMER WALLET
// ==========================================

export const fundCustomerWallet = async (req, res) => {
  let session;

  try {
    const adminId = req.admin?.id;

    const {
      userId,
      asset,
      amountUSD,
      description,
    } = req.body;

    // --------------------------------------
    // VALIDATION
    // --------------------------------------

    if (
      !adminId ||
      !mongoose.Types.ObjectId.isValid(adminId)
    ) {
      return res.status(401).json({
        success: false,
        message: "Admin authentication required.",
      });
    }

    if (
      !userId ||
      !mongoose.Types.ObjectId.isValid(userId)
    ) {
      return res.status(400).json({
        success: false,
        message: "A valid customer must be selected.",
      });
    }

    const selectedAsset = String(
      asset || ""
    ).toUpperCase();

    if (!SUPPORTED_ASSETS.includes(selectedAsset)) {
      return res.status(400).json({
        success: false,
        message: "Unsupported wallet asset.",
      });
    }

    if (!isValidUSD(amountUSD)) {
      return res.status(400).json({
        success: false,
        message:
          "Enter a valid USD amount with no more than two decimal places.",
      });
    }

    const fundingDescription =
      typeof description === "string" &&
      description.trim()
        ? description.trim().slice(0, 250)
        : DEFAULT_DESCRIPTION;

    const idempotencyKey = req.get("Idempotency-Key");

    if (
      typeof idempotencyKey !== "string" ||
      idempotencyKey.length < 16 ||
      idempotencyKey.length > 128 ||
      !/^[a-zA-Z0-9_-]+$/.test(idempotencyKey)
    ) {
      return res.status(400).json({
        success: false,
        message: "A valid Idempotency-Key header is required.",
      });
    }

    // --------------------------------------
    // CHECK EXISTING FUNDING REQUEST
    // --------------------------------------

    const existingTransaction = await Transaction.findOne({
      idempotencyKey,
      type: "InvestNovar_credit",
    }).lean();

    if (existingTransaction) {
      const sameRequest =
        existingTransaction.user.toString() === userId &&
        existingTransaction.asset === selectedAsset &&
        existingTransaction.amountUSD === amountUSD;

      if (!sameRequest) {
        return res.status(409).json({
          success: false,
          message:
            "This idempotency key was already used for another funding request.",
        });
      }

      const existingWallet = await Wallet.findOne({
        user: userId,
      }).lean();

      return res.status(200).json({
        success: true,
        message: "This funding request has already been processed.",
        duplicate: true,
        funding: getFundingResult(
          existingTransaction,
          existingWallet
        ),
      });
    }

    // --------------------------------------
    // CONFIRM CUSTOMER EXISTS
    // --------------------------------------

    const customer = await userModel
      .findById(userId)
      .select("_id")
      .lean();

    if (!customer) {
      return res.status(404).json({
        success: false,
        message: "Customer not found.",
      });
    }

    // --------------------------------------
    // FETCH CURRENT MARKET PRICES
    // --------------------------------------

    const { prices, fetchedAt } = await getMarketPrices();

    const selectedPrice = prices[selectedAsset];

    const cryptoAmount = getCryptoAmount(
      amountUSD,
      selectedPrice,
      selectedAsset
    );

    if (
      !Number.isFinite(cryptoAmount) ||
      cryptoAmount <= 0
    ) {
      return res.status(400).json({
        success: false,
        message:
          "The funding amount is too small to convert into this asset.",
      });
    }

    // --------------------------------------
    // START DATABASE TRANSACTION
    // --------------------------------------

    session = await mongoose.startSession();

    let fundingResult;

    await session.withTransaction(async () => {
      // Check for an existing request again.
      const duplicate = await Transaction.findOne({
        idempotencyKey,
        type: "InvestNovar_credit",
      }).session(session);

      if (duplicate) {
        const error = new Error(
          "This funding request has already been processed."
        );

        error.statusCode = 409;

        throw error;
      }

      // Find or create customer wallet.
      let wallet = await Wallet.findOne({
        user: userId,
      }).session(session);

      if (!wallet) {
        const [newWallet] = await Wallet.create(
          [{ user: userId }],
          { session }
        );

        wallet = newWallet;
      }

      // Ensure selected asset data exists.
      if (!wallet.assets[selectedAsset]) {
        wallet.assets[selectedAsset] = {
          balance: 0,
          valueUSD: 0,
          priceUSD: 0,
        };
      }

      // ------------------------------------
      // CREDIT CUSTOMER WALLET
      // ------------------------------------

      const currentBalance =
        wallet.assets[selectedAsset].balance || 0;

      wallet.assets[selectedAsset].balance = Number(
        (currentBalance + cryptoAmount).toFixed(
          ASSET_PRECISION[selectedAsset]
        )
      );

      // ------------------------------------
      // RECALCULATE WALLET VALUATIONS
      // ------------------------------------

      let totalBalanceUSD = 0;

      for (const supportedAsset of SUPPORTED_ASSETS) {
        const assetData = wallet.assets[supportedAsset];

        const balance = assetData.balance || 0;
        const price = prices[supportedAsset];

        assetData.priceUSD = price;

        assetData.valueUSD = Number(
          (balance * price).toFixed(2)
        );

        totalBalanceUSD += assetData.valueUSD;
      }

      wallet.totalBalanceUSD = Number(
        totalBalanceUSD.toFixed(2)
      );

      await wallet.save({ session });

      // ------------------------------------
      // CREATE TRANSACTION RECORD
      // ------------------------------------

      const transactionId = `ADM-${randomUUID()}`;

      const [transaction] = await Transaction.create(
        [
          {
            user: userId,
            admin: adminId,
            transactionId,
            idempotencyKey,
            type: "InvestNovar_credit",
            asset: selectedAsset,
            amount: cryptoAmount,
            amountUSD,
            priceUSD: selectedPrice,
            status: "completed",
            description: fundingDescription,
            completedAt: new Date(),
          },
        ],
        { session }
      );

      fundingResult = {
        transactionId: transaction.transactionId,
        asset: selectedAsset,
        amount: cryptoAmount,
        amountUSD,
        priceUSD: selectedPrice,
        assetBalance: wallet.assets[selectedAsset].balance,
        assetValueUSD: wallet.assets[selectedAsset].valueUSD,
        totalBalanceUSD: wallet.totalBalanceUSD,
      };
    });

    // --------------------------------------
    // SUCCESS RESPONSE
    // --------------------------------------

    return res.status(200).json({
      success: true,
      message: "Customer wallet funded successfully.",
      duplicate: false,
      funding: fundingResult,
      marketPricesFetchedAt: fetchedAt,
    });
  } catch (error) {
    console.error("Admin wallet funding error:", {
      message: error.message,
      code: error.code,
      stack: error.stack,
    });

    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
    }

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message:
          "This funding request has already been processed.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Unable to fund customer wallet.",
    });
  } finally {
    if (session) {
      await session.endSession();
    }
  }
};
