
import bcrypt from "bcryptjs";
import userModel from "../../models/user-model.js";

// Update profile information
export const updateProfile = async (req, res) => {
  try {
    const { name, phone, dateOfBirth } = req.body;

    if (
      typeof name !== "string" ||
      !name.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide your full name.",
      });
    }

    if (
      typeof phone !== "string" ||
      !phone.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid phone number.",
      });
    }

    // Validate date of birth
    let parsedDateOfBirth = null;

    if (dateOfBirth !== null && dateOfBirth !== "") {
      parsedDateOfBirth = new Date(dateOfBirth);

      if (Number.isNaN(parsedDateOfBirth.getTime())) {
        return res.status(400).json({
          success: false,
          message: "Please provide a valid date of birth.",
        });
      }

      if (parsedDateOfBirth >= new Date()) {
        return res.status(400).json({
          success: false,
          message: "Date of birth must be in the past.",
        });
      }
    }

    const normalizedPhone = phone.trim();

    // Check whether another account already uses this phone number
    const existingPhone = await userModel.findOne({
      phone: normalizedPhone,
      _id: { $ne: req.user.id },
    }).select("_id");

    if (existingPhone) {
      return res.status(409).json({
        success: false,
        message: "This phone number is already associated with another account.",
      });
    }

    const user = await userModel.findByIdAndUpdate(
      req.user.id,
      {
        $set: {
          name: name.trim(),
          phone: normalizedPhone,
          dateOfBirth: parsedDateOfBirth,
        },
      },
      {
        new: true,
        runValidators: true,
      }
    ).select(
      "name email country phone username status emailVerified dateOfBirth createdAt"
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Profile information updated successfully.",
      user,
    });
  } catch (error) {
    console.error("Update profile error:", error);

    if (error.code === 11000 && error.keyPattern?.phone) {
      return res.status(409).json({
        success: false,
        message: "This phone number is already associated with another account.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Something went wrong while updating your profile.",
    });
  }
};

// Change email address
export const updateEmail = async (req, res) => {
  try {
    const { email, currentPassword } = req.body;

    // Validate email
    if (typeof email !== "string" || !email.trim()) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid email address.",
      });
    }

    // Require current password
    if (
      typeof currentPassword !== "string" ||
      !currentPassword.trim()
    ) {
      return res.status(400).json({
        success: false,
        message: "Please provide your current password.",
      });
    }

    const normalizedEmail = email.trim().toLowerCase();

    // Basic email format validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(normalizedEmail)) {
      return res.status(400).json({
        success: false,
        message: "Please provide a valid email address.",
      });
    }

    // Find the current user
    const user = await userModel.findById(req.user.id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    // Check whether the email is already in use
    const existingEmail = await userModel
      .findOne({
        email: normalizedEmail,
        _id: { $ne: user._id },
      })
      .select("_id")
      .lean();

    if (existingEmail) {
      return res.status(409).json({
        success: false,
        message: "This email address is already associated with another account.",
      });
    }

    // Prevent unnecessary email changes
    if (user.email === normalizedEmail) {
      return res.status(400).json({
        success: false,
        message: "This is already your current email address.",
      });
    }

    // Verify current password
    const isPasswordValid = await bcrypt.compare(
      currentPassword,
      user.password
    );

    if (!isPasswordValid) {
      return res.status(400).json({
        success: false,
        message: "Your current password is incorrect.",
      });
    }

    // Update email and reset verification
    user.email = normalizedEmail;
    user.emailVerified = false;

    // Clear verification data belonging to the previous email
    user.emailVerificationCode = null;
    user.emailVerificationExpires = null;
    user.emailVerificationAttempts = 0;
    user.emailVerificationLastSentAt = null;

    await user.save();

    return res.status(200).json({
      success: true,
      message:
        "Email address updated successfully. Please verify your new email address.",
      email: user.email,
      emailVerified: user.emailVerified,
    });
  } catch (error) {
    console.error("Update email error:", error);

    if (error.code === 11000 && error.keyPattern?.email) {
      return res.status(409).json({
        success: false,
        message: "This email address is already associated with another account.",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Something went wrong while updating your email address.",
    });
  }
};


// Change password while logged in
export const changePassword = async (req, res) => {
  try {
    const {
      currentPassword,
      newPassword,
      confirmPassword,
    } = req.body;

    if (!currentPassword || !newPassword || !confirmPassword) {
      return res.status(400).json({
        success: false,
        message: "Please provide all required password fields.",
      });
    }

    if (typeof currentPassword !== "string" ||
        typeof newPassword !== "string" ||
        typeof confirmPassword !== "string") {
      return res.status(400).json({
        success: false,
        message: "Invalid password details.",
      });
    }

    if (newPassword.length < 8) {
      return res.status(400).json({
        success: false,
        message: "New password must be at least 8 characters long.",
      });
    }

    if (newPassword !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: "New passwords do not match.",
      });
    }

    const user = await userModel.findById(req.user.id).select("+password");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    const passwordMatches = await bcrypt.compare(
      currentPassword,
      user.password
    );

    if (!passwordMatches) {
      return res.status(400).json({
        success: false,
        message: "Your current password is incorrect.",
      });
    }

    const isSamePassword = await bcrypt.compare(
      newPassword,
      user.password
    );

    if (isSamePassword) {
      return res.status(400).json({
        success: false,
        message: "Your new password must be different from your current password.",
      });
    }

    user.password = await bcrypt.hash(newPassword, 10);

    // Invalidate existing refresh-token sessions
    user.tokenVersion = (user.tokenVersion ?? 0) + 1;

    await user.save();

    return res.status(200).json({
      success: true,
      message: "Your password has been changed successfully. Please log in again.",
    });
  } catch (error) {
    console.error("Change password error:", error);

    return res.status(500).json({
      success: false,
      message: "Something went wrong while changing your password.",
    });
  }
};
