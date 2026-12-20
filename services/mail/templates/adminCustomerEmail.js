
const LOGO_URL = "https://www.investnovar.com/Avend%20Creast%208.png";

// Escape HTML to prevent injected markup in email content
const escapeHtml = (value = "") =>
  String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[char]);

export const adminCustomerEmail = (name, message) => {
  const safeName = escapeHtml(name || "Customer");

  const safeMessage = escapeHtml(message).replace(
    /\r?\n/g,
    "<br />"
  );

  const supportEmail =
    process.env.MAIL_REPLY_TO || process.env.REPLY_TO;

  return {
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
                style="
                  display:inline-block;
                  vertical-align:middle;
                  margin-right:9px;
                "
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

            <h2 style="
              margin:0 0 20px;
              color:#9B0F06;
              font-size:22px;
            ">
              A Message from InvestNovar
            </h2>

            <p style="font-size:15px;line-height:1.7;">
              Hello ${safeName},
            </p>

            <div style="
              font-size:15px;
              line-height:1.8;
              color:#333;
              overflow-wrap:break-word;
            ">
              ${safeMessage}
            </div>

            <p style="
              margin-top:30px;
              color:#777;
              font-size:13px;
              line-height:1.7;
            ">
              If you have any questions or need assistance, please contact
              <a
                href="mailto:${escapeHtml(supportEmail || "")}"
                style="color:#9B0F06;text-decoration:none;"
              >
                ${escapeHtml(supportEmail || "our support team")}
              </a>.
            </p>

            <hr style="
              border:none;
              border-top:1px solid #eee;
              margin:25px 0 18px;
            " />

            <p style="
              margin:0;
              color:#999;
              font-size:12px;
            ">
              © ${new Date().getFullYear()} InvestNovar. All rights reserved.
            </p>

          </div>
        </body>
      </html>
    `,

    text: `Hello ${name || "Customer"},

${message}

If you have any questions or need assistance, please contact ${
      supportEmail || "our support team"
    }.

© ${new Date().getFullYear()} InvestNovar. All rights reserved.`,
  };
};
