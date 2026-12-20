
import mongoose from "mongoose";
import ContactMessage from "../../models/contact-message-model.js";
import { sendEmail } from "../../services/mail/mail-service.js";

const allowedStatuses = ["new", "read", "replied", "closed"];

const escapeRegex = (value) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Escape HTML to prevent injected HTML in customer-facing emails
const escapeHtml = (value = "") =>
  value.replace(/[&<>"']/g, (character) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };

    return entities[character];
  });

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

        adminReply: message.adminReply || null,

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

// Reply to a contact message
export const replyToContactMessage = async (req, res) => {
  try {
    const { id } = req.params;
    const { message: replyMessage } = req.body;

    // Validate message ID
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid contact message ID.",
      });
    }

    // Validate reply content
    if (
      typeof replyMessage !== "string" ||
      !replyMessage.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide a reply message.",
      });
    }

    const trimmedReply = replyMessage.trim();

    if (trimmedReply.length > 5000) {
      return res.status(400).json({
        success: false,
        message: "Reply cannot exceed 5000 characters.",
      });
    }

    // Find original enquiry
    const contactMessage = await ContactMessage.findById(id);

    if (!contactMessage) {
      return res.status(404).json({
        success: false,
        message: "Contact message not found.",
      });
    }

    // Prepare email subject
    const replySubject = /^re\s*:/i.test(contactMessage.subject)
      ? contactMessage.subject
      : `Re: ${contactMessage.subject}`;

    // Prepare email content
    const safeReply = escapeHtml(trimmedReply).replace(/\n/g, "<br>");

    const html = `
      <div style="font-family: Arial, sans-serif; line-height: 1.7; color: #333;">
        <h2 style="color: #5E0006;">InvestNovar Support</h2>

        <p>Hello ${escapeHtml(contactMessage.name)},</p>

        <p>${safeReply}</p>

        <p>
          Thank you for contacting InvestNovar.
          If you have any further questions, please feel free to reply to this email.
        </p>

        <p>
          Best regards,<br />
          <strong>InvestNovar Support Team</strong>
        </p>
      </div>
    `;

    const text = `Hello ${contactMessage.name},

${trimmedReply}

Thank you for contacting InvestNovar.

Best regards,
InvestNovar Support Team`;

    // Send email using existing Resend utility
    const emailResult = await sendEmail({
      to: contactMessage.email,
      subject: replySubject,
      html,
      text,
    });

    // Stop if email delivery request fails
    if (!emailResult.success) {
      return res.status(502).json({
        success: false,
        message: "Unable to send reply. Please try again.",
      });
    }

    const sentAt = new Date();

    // Save reply and update enquiry status
    contactMessage.adminReply = {
      subject: replySubject,
      message: trimmedReply,
      sentAt,
      emailId: emailResult.emailId || null,
    };

    contactMessage.status = "replied";

    await contactMessage.save();

    return res.status(200).json({
      success: true,
      message: "Reply sent successfully.",

      contactMessage: {
        id: contactMessage._id.toString(),
        status: contactMessage.status,

        adminReply: {
          subject: contactMessage.adminReply.subject,
          message: contactMessage.adminReply.message,
          sentAt: contactMessage.adminReply.sentAt,
          emailId: contactMessage.adminReply.emailId,
        },

        updatedAt: contactMessage.updatedAt,
      },
    });
  } catch (error) {
    console.error("Reply to contact message error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to send contact message reply.",
    });
  }
};
