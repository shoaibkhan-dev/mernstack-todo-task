// import UserModel from "../models/user.model.js";
// import jwt from "jsonwebtoken"
// import blacklistTokenModel from "../models/blacklistToken.model.js"

// export const authUser = async (req, res, next) => {
//     const token = req.cookies.token || req.headers.authorization?.split(" ")[1]
//     if (!token) {
//         return res.status(401).json({ message: 'Unauthorized' });
//     }
//     const isBlacklisted = await blacklistTokenModel.findOne({ token: token });
//     if (isBlacklisted) {
//         return res.status(401).json({ message: 'Unauthorized' });
//     }
//     try {
//         const decoded = jwt.verify(token, process.env.JWT_SECRET)
//         const user = await UserModel.findById(decoded._id)
//         req.user = user
//         return next()
//     } catch (error) {
//         return res.status(401).json({ message: 'Unauthorized', error: error });
//     }
// }

import UserModel from "../models/user.model.js";
import jwt from "jsonwebtoken"
import blacklistTokenModel from "../models/blacklistToken.model.js"

export const authUser = async (req, res, next) => {
    try {
        const token = req.cookies.token || req.headers.authorization?.split(" ")[1];
        if (!token) {
            return res.status(401).json({ message: 'Unauthorized' });
        }

        // Check if token is blacklisted
        const isBlacklisted = await blacklistTokenModel.findOne({ token });
        if (isBlacklisted) {
            return res.status(401).json({ message: 'Unauthorized' });
        }

        // Verify JWT token
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        // Fetch user
        const user = await UserModel.findById(decoded._id);
        if (!user) {
            return res.status(401).json({ message: 'User not found' });
        }

        // Check if account is verified
        if (!user.isVerified) {
            return res.status(403).json({ message: 'Account not verified. Verification email sent again.' });
        }

        // Attach user to request
        req.user = user;
        next();

    } catch (error) {
        return res.status(401).json({ message: 'Unauthorized', error: error.message });
    }
};
