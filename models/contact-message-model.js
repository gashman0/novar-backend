
import mongoose from "mongoose";

const contactMessageSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },

    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 254,
    },

    enquiryType: {
      type: String,
      required: true,
      trim: true,
    },

    subject: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },

    message: {
      type: String,
      required: true,
      trim: true,
      maxlength: 3000,
    },

    status: {
      type: String,
      enum: ["new", "read", "replied", "closed"],
      default: "new",
      index: true,
    },

    adminEmailStatus: {
      type: String,
      enum: ["pending", "sent", "failed"],
      default: "pending",
    },

    adminEmailId: {
      type: String,
      default: null,
    },

    customerEmailStatus: {
      type: String,
      enum: ["pending", "sent", "failed"],
      default: "pending",
    },

    customerEmailId: {
      type: String,
      default: null,
    },

    // Admin reply information
    adminReply: {
      subject: {
        type: String,
        default: null,
      },

      message: {
        type: String,
        default: null,
      },

      sentAt: {
        type: Date,
        default: null,
      },

      emailId: {
        type: String,
        default: null,
      },
    },
  },
  {
    timestamps: true,
  }
);

contactMessageSchema.index({ createdAt: -1 });

export default mongoose.model("ContactMessage", contactMessageSchema);
