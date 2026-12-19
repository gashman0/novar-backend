
import "dotenv/config";
import { Resend } from "resend";

const resend = new Resend(process.env.RESEND_API_KEY);

try {
  const result = await resend.emails.send({
    from: process.env.MAIL_FROM,
    to: [process.env.ADMIN_EMAIL],
    subject: "InvestNovar Resend Test",
    html: "<p>This is a test email from InvestNovar.</p>",
    text: "This is a test email from InvestNovar.",
  });

  console.log("Resend result:", result);
} catch (error) {
  console.error("Resend SDK failed:", error);
  console.error("Underlying cause:", error.cause);
}
