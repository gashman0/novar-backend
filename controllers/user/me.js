
import userModel from "../../models/user-model.js";

export const getMe = async (req, res) => {
  try {
    const user = await userModel
      .findById(req.user.id)
      .select(
        "name email country phone username referralCode status emailVerified dateOfBirth createdAt"
      )
      .lean();

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found.",
      });
    }

    return res.status(200).json({
      success: true,
      user,
    });
  } catch (error) {
    console.error("Get me error:", error);

    return res.status(500).json({
      success: false,
      message: "Internal server error.",
    });
  }
};
