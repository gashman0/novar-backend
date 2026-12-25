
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

export const adminNewUserEmailTemplate = (user) => {
  const name = escapeHtml(user.name);
  const email = escapeHtml(user.email);
  const username = escapeHtml(user.username);
  const phone = escapeHtml(user.phone);
  const country = escapeHtml(user.country);
  const userId = escapeHtml(user._id);
  const referralCode = escapeHtml(user.referralCode || "N/A");
  const referredBy = user.referredBy
    ? escapeHtml(user.referredBy)
    : "No referral";

  const registeredAt = new Date(user.createdAt).toLocaleString(
    "en-NG",
    {
      dateStyle: "long",
      timeStyle: "short",
      timeZone: "Africa/Lagos",
    }
  );

  return {
    subject: `New User Registration - ${user.name}`,

    html: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 30px; color: #333;">
        <h2 style="color: #5E0006;">New InvestNovar Registration</h2>

        <p>A new user has successfully registered on InvestNovar.</p>

        <div style="background: #f8f5f2; padding: 20px; border-radius: 8px;">
          <p><strong>Full Name:</strong> ${name}</p>
          <p><strong>Email:</strong> ${email}</p>
          <p><strong>Username:</strong> ${username}</p>
          <p><strong>Phone:</strong> ${phone}</p>
          <p><strong>Country:</strong> ${country}</p>
          <p><strong>Referral Code:</strong> ${referralCode}</p>
          <p><strong>Referred By:</strong> ${referredBy}</p>
          <p><strong>User ID:</strong> ${userId}</p>
          <p><strong>Registration Date:</strong> ${escapeHtml(registeredAt)}</p>
        </div>

        <p style="margin-top: 25px;">
          This is an automated notification from InvestNovar.
        </p>
      </div>
    `,

    text: `
New InvestNovar Registration

A new user has successfully registered.

Full Name: ${user.name}
Email: ${user.email}
Username: ${user.username}
Phone: ${user.phone}
Country: ${user.country}
Referral Code: ${user.referralCode || "N/A"}
User ID: ${user._id}
Registration Date: ${registeredAt}
    `,
  };
};
