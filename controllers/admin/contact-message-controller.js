
import mongoose from "mongoose";
import ContactMessage from "../../models/contact-message-model.js";

const allowedStatuses = ["new", "read", "replied", "closed"];

const escapeRegex = (value) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Get all contact messages
export const getAllContactMessages = async (req, res) => {
  try {
    // Pagination
    const page = Math.max(Number(req.query.page) || 1, 1);

    const limit = Math.min(
      Math.max(Number(req.query.limit) || 10, 1),
      100
    );

    const skip = (page - 1) * limit;

    // Search and filters
    const search = String(req.query.search || "").trim();
    const status = req.query.status || "All";
    const enquiryType = req.query.enquiryType || "All";

    const messageFilter = {};

    if (search) {
      const searchRegex = {
        $regex: escapeRegex(search),
        $options: "i",
      };

      messageFilter.$or = [
        { name: searchRegex },
        { email: searchRegex },
        { subject: searchRegex },
      ];

      // Also allow searching by MongoDB message ID
      if (mongoose.isValidObjectId(search)) {
        messageFilter.$or.push({
          _id: new mongoose.Types.ObjectId(search),
        });
      }
    }

    if (status !== "All") {
      if (!allowedStatuses.includes(status)) {
        return res.status(400).json({
          success: false,
          message: "Invalid contact message status.",
        });
      }

      messageFilter.status = status;
    }

    if (enquiryType !== "All") {
      messageFilter.enquiryType = enquiryType;
    }

    // Fetch messages and overall statistics
    const [
      messages,
      totalMessages,
      newMessages,
      readMessages,
      repliedMessages,
      closedMessages,
      filteredTotal,
    ] = await Promise.all([
      ContactMessage.find(messageFilter)
        .select(
          "name email enquiryType subject message status adminEmailStatus customerEmailStatus createdAt updatedAt"
        )
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),

      ContactMessage.countDocuments(),

      ContactMessage.countDocuments({ status: "new" }),

      ContactMessage.countDocuments({ status: "read" }),

      ContactMessage.countDocuments({ status: "replied" }),

      ContactMessage.countDocuments({ status: "closed" }),

      ContactMessage.countDocuments(messageFilter),
    ]);

    const formattedMessages = messages.map((message) => ({
      id: message._id.toString(),
      name: message.name,
      email: message.email,
      enquiryType: message.enquiryType,
      subject: message.subject,
      message: message.message,
      status: message.status,
      adminEmailStatus: message.adminEmailStatus,
      customerEmailStatus: message.customerEmailStatus,
      createdAt: message.createdAt,
      updatedAt: message.updatedAt,
    }));

    return res.status(200).json({
      success: true,

      statistics: {
        totalMessages,
        newMessages,
        readMessages,
        repliedMessages,
        closedMessages,
      },

      pagination: {
        page,
        limit,
        totalMessages: filteredTotal,
        totalPages: Math.ceil(filteredTotal / limit),
        hasNextPage: page * limit < filteredTotal,
        hasPreviousPage: page > 1,
      },

      messages: formattedMessages,
    });
  } catch (error) {
    console.error("Get all contact messages error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve contact messages.",
    });
  }
};

// Get one contact message
export const getContactMessageById = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid contact message ID.",
      });
    }

    const message = await ContactMessage.findById(id).lean();

    if (!message) {
      return res.status(404).json({
        success: false,
        message: "Contact message not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: {
        id: message._id.toString(),
        name: message.name,
        email: message.email,
        enquiryType: message.enquiryType,
        subject: message.subject,
        message: message.message,
        status: message.status,
        adminEmailStatus: message.adminEmailStatus,
        adminEmailId: message.adminEmailId,
        customerEmailStatus: message.customerEmailStatus,
        customerEmailId: message.customerEmailId,
        createdAt: message.createdAt,
        updatedAt: message.updatedAt,
      },
    });
  } catch (error) {
    console.error("Get contact message by ID error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to retrieve contact message.",
    });
  }
};

// Update contact message status
export const updateContactMessageStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid contact message ID.",
      });
    }

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid contact message status.",
      });
    }

    const updatedMessage = await ContactMessage.findByIdAndUpdate(
      id,
      { $set: { status } },
      { new: true, runValidators: true }
    ).lean();

    if (!updatedMessage) {
      return res.status(404).json({
        success: false,
        message: "Contact message not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Contact message status updated successfully.",
      contactMessage: {
        id: updatedMessage._id.toString(),
        status: updatedMessage.status,
        updatedAt: updatedMessage.updatedAt,
      },
    });
  } catch (error) {
    console.error("Update contact message status error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to update contact message status.",
    });
  }
};
