
import ContactMessage from "../../models/contact-message-model.js";
import { sendEmail } from "../../services/mail/mail-service.js";
import {
  adminContactEmail,
  customerContactAcknowledgement,
} from "../../services/mail/templates/contact-email.js";

const allowedEnquiryTypes = [
  "General Enquiry",
  "Account Assistance",
  "Deposit Support",
  "Withdrawal Support",
  "Investment Enquiry",
  "Technical Issue",
  "Other",
];

const isValidEmail = (email) =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

export const submitContactMessage = async (req, res) => {
  try {
    const {
      name,
      email,
      enquiryType,
      subject,
      message,
    } = req.body;

    // Validate required fields.
    if (!name || !email || !enquiryType || !subject || !message) {
      return res.status(400).json({
        success: false,
        message: "Please complete all required fields.",
      });
    }

    const cleanName = String(name).trim();
    const cleanEmail = String(email).trim().toLowerCase();
    const cleanSubject = String(subject).trim();
    const cleanMessage = String(message).trim();

    if (
      cleanName.length > 100 ||
      cleanEmail.length > 254 ||
      cleanSubject.length > 150 ||
      cleanMessage.length < 10 ||
      cleanMessage.length > 3000
    ) {
      return res.status(400).json({
        success: false,
        message: "One or more fields have an invalid length.",
      });
    }

    if (!isValidEmail(cleanEmail)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid email address.",
      });
    }

    if (!allowedEnquiryTypes.includes(enquiryType)) {
      return res.status(400).json({
        success: false,
        message: "Please select a valid enquiry type.",
      });
    }

    // Save the enquiry first. Email failures must not erase it.
    const contactMessage = await ContactMessage.create({
      name: cleanName,
      email: cleanEmail,
      enquiryType,
      subject: cleanSubject,
      message: cleanMessage,
    });

    const emailUpdates = {};

    // Notify the admin.
    if (process.env.ADMIN_EMAIL) {
      const adminEmail = adminContactEmail({
        name: cleanName,
        email: cleanEmail,
        enquiryType,
        subject: cleanSubject,
        message: cleanMessage,
      });

        const adminResult = await sendEmail({
        to: process.env.ADMIN_EMAIL,
        subject: adminEmail.subject,
        html: adminEmail.html,
        text: adminEmail.text,
        from: process.env.MAIL_FROM,
        replyTo: cleanEmail,
        });

      emailUpdates.adminEmailStatus = adminResult.success
        ? "sent"
        : "failed";

      emailUpdates.adminEmailId = adminResult.emailId || null;
    } else {
      console.error("ADMIN_EMAIL is not configured.");
      emailUpdates.adminEmailStatus = "failed";
    }

    // Send acknowledgement to the customer.
    const customerEmail = customerContactAcknowledgement({
      name: cleanName,
      subject: cleanSubject,
    });

    const customerResult = await sendEmail({
    to: cleanEmail,
    subject: customerEmail.subject,
    html: customerEmail.html,
    text: customerEmail.text,
    from: process.env.MAIL_FROM,
    replyTo: process.env.REPLY_TO,
    });

    emailUpdates.customerEmailStatus = customerResult.success
      ? "sent"
      : "failed";

    emailUpdates.customerEmailId = customerResult.emailId || null;

    // Record the email delivery results.
    await ContactMessage.findByIdAndUpdate(
      contactMessage._id,
      { $set: emailUpdates },
    );

    return res.status(201).json({
      success: true,
      message: "Your message has been received. Our team will get back to you soon.",
      contactId: contactMessage._id,
    });
  } catch (error) {
    console.error("Contact submission error:", error);

    return res.status(500).json({
      success: false,
      message: "Unable to submit your message right now. Please try again.",
    });
  }
};
