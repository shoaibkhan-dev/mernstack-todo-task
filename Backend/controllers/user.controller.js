import { validationResult } from "express-validator";
import { sendEmail } from "../helpers/mailer.js";
import UserModel from "../models/user.model.js";
import blacklistTokenModel from "../models/blacklistToken.model.js";

/* ================= REGISTER ================= */
export const registerController = async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const { fullname, email, password } = req.body;

        if (!fullname || !email || !password) {
            return res.status(400).json({ message: "All fields are required" });
        }

        const existingUser = await UserModel.findOne({ email });
        if (existingUser) {
            return res.status(400).json({ message: "User already exists" });
        }

        const hashedPassword = await UserModel.hashPassword(password);

        const user = await UserModel.create({
            fullname: {
                firstname: fullname.firstname,
                lastname: fullname.lastname
            },
            email,
            password: hashedPassword
        });

        /* 🔐 EMAIL OPTIONAL (IMPORTANT FIX) */
        try {
            await sendEmail({
                email,
                emailType: "VERIFY",
                userId: user._id
            });
        } catch (emailError) {
            console.log("⚠️ Email error (ignored):", emailError.message);
        }

        return res.status(201).json({
            success: true,
            message: "User registered successfully",
            user
        });

    } catch (error) {
        console.log("Register Error:", error);
        return res.status(500).json({ message: "Server error" });
    }
};


/* ================= VERIFY EMAIL ================= */
export const verifyEmailContoller = async (req, res) => {
    try {
        const { token } = req.body;

        if (!token) {
            return res.status(400).json({ message: "Token is required" });
        }

        const user = await UserModel.findOne({
            verifyToken: token,
            verifyTokenExpiry: { $gt: Date.now() }
        });

        if (!user) {
            return res.status(400).json({ message: "Invalid or expired token" });
        }

        user.isVerified = true;
        user.verifyToken = undefined;
        user.verifyTokenExpiry = undefined;
        await user.save();

        return res.status(200).json({
            success: true,
            message: "Email verified successfully"
        });

    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};


/* ================= LOGIN ================= */
export const loginContoller = async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({ message: "All fields are required" });
        }

        const user = await UserModel.findOne({ email }).select("+password");
        if (!user) {
            return res.status(401).json({ message: "Invalid email or password" });
        }

        const isMatch = await user.comparePassword(password);
        if (!isMatch) {
            return res.status(401).json({ message: "Invalid email or password" });
        }

        if (!user.isVerified) {
            try {
                await sendEmail({
                    email,
                    emailType: "VERIFY",
                    userId: user._id
                });
            } catch (emailError) {
                console.log("⚠️ Email error (ignored):", emailError.message);
            }

            return res.status(403).json({
                message: "Account not verified. Verification email sent again."
            });
        }

        const token = user.generateAuthToken();

        res.cookie("token", token, {
            httpOnly: true,
            secure: false
        });

        return res.status(200).json({
            success: true,
            message: "Login successful",
            token,
            user
        });

    } catch (error) {
        return res.status(500).json({ message: "Server error" });
    }
};


/* ================= FORGOT PASSWORD ================= */
export const forgotPasswordController = async (req, res) => {
    try {
        const { email } = req.body;

        if (!email) {
            return res.status(400).json({ message: "Email is required" });
        }

        const user = await UserModel.findOne({ email });
        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }

        try {
            await sendEmail({
                email,
                emailType: "FORGOT",
                userId: user._id
            });
        } catch (emailError) {
            console.log("⚠️ Email error (ignored):", emailError.message);
        }

        return res.status(200).json({
            message: "Password reset email sent"
        });

    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};


/* ================= CHANGE PASSWORD ================= */
export const changePasswordController = async (req, res) => {
    try {
        const { token, password, confirmPassword } = req.body;

        if (!token) {
            return res.status(400).json({ message: "Token is required" });
        }

        if (password !== confirmPassword) {
            return res.status(400).json({ message: "Passwords do not match" });
        }

        const user = await UserModel.findOne({
            forgotPasswordToken: token,
            forgotPasswordTokenExpiry: { $gt: Date.now() }
        });

        if (!user) {
            return res.status(400).json({ message: "Invalid or expired token" });
        }

        user.password = await UserModel.hashPassword(password);
        user.forgotPasswordToken = undefined;
        user.forgotPasswordTokenExpiry = undefined;

        await user.save();

        return res.status(200).json({
            message: "Password changed successfully"
        });

    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};


/* ================= PROFILE ================= */
export const profileController = async (req, res) => {
    try {
        return res.status(200).json(req.user);
    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};


/* ================= LOGOUT ================= */
export const logoutController = async (req, res) => {
    try {
        const token =
            req.cookies.token ||
            req.headers.authorization?.split(" ")[1];

        if (token) {
            await blacklistTokenModel.create({ token });
        }

        res.clearCookie("token");

        return res.status(200).json({ message: "Logged out successfully" });

    } catch (error) {
        return res.status(500).json({ message: error.message });
    }
};
