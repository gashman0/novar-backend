
const escapeHtml = (value = "") =>
  String(value).replace(/[&<>"']/g, (char) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    };

    return entities[char];
  });

export const adminContactEmail = ({
  name,
  email,
  enquiryType,
  subject,
  message,
}) => {
  const safeName = escapeHtml(name);
  const safeEmail = escapeHtml(email);
  const safeType = escapeHtml(enquiryType);
  const safeSubject = escapeHtml(subject);
  const safeMessage = escapeHtml(message);

  return {
    subject: `New Contact Enquiry: ${subject}`,

    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; color: #333;">
        <h2 style="color: #5E0006;">New Contact Enquiry</h2>

        <p>You have received a new message through the InvestNovar contact form.</p>

        <div style="background: #f8f5f0; padding: 20px; border-radius: 8px;">
          <p><strong>Name:</strong> ${safeName}</p>
          <p><strong>Email:</strong> ${safeEmail}</p>
          <p><strong>Enquiry Type:</strong> ${safeType}</p>
          <p><strong>Subject:</strong> ${safeSubject}</p>

          <hr style="border: 0; border-top: 1px solid #ddd; margin: 20px 0;" />

          <p><strong>Message:</strong></p>
          <p style="white-space: pre-wrap;">${safeMessage}</p>
        </div>

        <p style="font-size: 13px; color: #777;">
          You can reply directly to this email to respond to the customer.
        </p>
      </div>
    `,

    text: `
New Contact Enquiry

Name: ${name}
Email: ${email}
Enquiry Type: ${enquiryType}
Subject: ${subject}

Message:
${message}
    `,
  };
};

export const customerContactAcknowledgement = ({
  name,
  subject,
}) => {
  const safeName = escapeHtml(name);
  const safeSubject = escapeHtml(subject);

  return {
    subject: "We've received your message - InvestNovar",

    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; color: #333;">
        <h2 style="color: #5E0006;">Thank you for contacting InvestNovar</h2>

        <p>Hello ${safeName},</p>

        <p>
          Thank you for reaching out to us. We've successfully received your message
          and our support team will review it.
        </p>

        <div style="background: #f8f5f0; padding: 16px; border-radius: 8px;">
          <p><strong>Subject:</strong> ${safeSubject}</p>
        </div>

        <p>We'll get back to you as soon as possible.</p>

        <p>Best regards,<br /><strong>InvestNovar Support Team</strong></p>
      </div>
    `,

    text: `
Hello ${name},

Thank you for contacting InvestNovar.

We've successfully received your message regarding "${subject}".
Our support team will review it and get back to you as soon as possible.

Best regards,
InvestNovar Support Team
    `,
  };
};
