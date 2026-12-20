
const LOGO_URL = "https://www.investnovar.com/darkLogo.png";

const escapeHtml = (value = "") =>
  String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[char]);

export const emailVerificationTemplate = (name, otp) => {
  const safeName = escapeHtml(name || "Customer");
  const safeOtp = escapeHtml(otp);

  return {
    subject: "Verify your InvestNovar email address",

    html: `
      <!DOCTYPE html>
      <html>
        <body style="
          margin:0;
          padding:30px 15px;
          background:#f4f5f7;
          font-family:Arial,sans-serif;
          color:#15181E;
        ">
          <div style="
            max-width:560px;
            margin:auto;
            padding:35px;
            background:#fff;
            border-radius:12px;
          ">

            <div style="text-align:left;margin-bottom:30px;">
              <img
                src="${LOGO_URL}"
                alt="InvestNovar Logo"
                width="42"
                height="42"
                style="display:inline-block;vertical-align:middle;margin-right:9px;"
              />
              <span style="
                font-size:25px;
                font-weight:700;
                color:#9B0F06;
                vertical-align:middle;
              ">
                InvestNovar
              </span>
            </div>

            <h2 style="color:#9B0F06;margin:0 0 20px;">
              Verify Your Email Address
            </h2>

            <p>Hello ${safeName},</p>

            <p style="font-size:15px;line-height:1.7;color:#444;">
              Please use the verification code below to confirm your
              email address and complete your InvestNovar email verification.
            </p>

            <div style="
              background:#EED9B9;
              padding:22px;
              border-radius:8px;
              margin:25px 0;
              text-align:center;
            ">
              <p style="
                margin:0 0 10px;
                font-size:12px;
                color:#6b5140;
              ">
                YOUR VERIFICATION CODE
              </p>

              <div style="
                font-size:32px;
                font-weight:700;
                letter-spacing:9px;
                color:#9B0F06;
              ">
                ${safeOtp}
              </div>
            </div>

            <p style="font-size:14px;line-height:1.7;color:#555;">
              This code expires in <strong>10 minutes</strong>.
              If you did not request this verification code, you can
              safely ignore this email.
            </p>

            <p style="
              margin-top:30px;
              color:#777;
              font-size:13px;
              line-height:1.7;
            ">
              Questions? Contact
              <a
                href="mailto:${escapeHtml(process.env.REPLY_TO || "")}"
                style="color:#9B0F06;text-decoration:none;"
              >
                ${escapeHtml(process.env.REPLY_TO || "our support team")}
              </a>.
            </p>

            <hr style="border:none;border-top:1px solid #eee;margin:25px 0 18px;" />

            <p style="margin:0;color:#999;font-size:12px;">
              © ${new Date().getFullYear()} InvestNovar. All rights reserved.
            </p>

          </div>
        </body>
      </html>
    `,

    text: `Hello ${name || "Customer"},

Please use the verification code below to verify your InvestNovar email address.

Verification code: ${otp}

This code expires in 10 minutes.

If you did not request this code, you can safely ignore this email.

Questions? Contact ${process.env.REPLY_TO || "our support team"}.

© ${new Date().getFullYear()} InvestNovar. All rights reserved.`,
  };
};
