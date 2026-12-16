import { HttpError } from "../models/errorModel.js"
import { User } from "../models/userModel.js"
import { Post } from "../models/postModel.js"
import { Comment } from "../models/commentModel.js";
import { ReportUser } from '../models/reportUserModel.js';
import { CalendarLog } from "../models/calendarModel.js";
import { FoodLog } from "../models/foodLogModel.js";
import { Workout } from "../models/workoutModel.js";
import validator from "validator";
import bcrypt from "bcryptjs";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import mongoose from "mongoose";
import { Resend } from "resend";
import { deleteFromCloudinary } from '../utils/cloudinaryUtils.js';
import { v4 as uuidv4 } from "uuid";
import { cloudinaryService } from "../config/cloudinaryConfig.js";
// funktion för pagination/scroll
import { getPagination, formatPaginatedResponse } from "../utils/pagination.js";
// funktion för att skicka push notis till mobil
import { sendPushNotification } from '../utils/sendPushNotification.js';
// notification model
import { Notification } from "../models/notificationModel.js";
// block filter
import { sanitizePostsComments } from "../utils/blockFilter.js";
// loading env var from .env
import 'dotenv/config';

// Initiera Resend med API-nyckeln från .env
const resend = new Resend(process.env.RESEND_API_KEY);

// ---------------------------- REGISTER USER --------------------------- 
// POST req: api/users/register
// UNPROTECTED

export const registerUser = async (req, res, next) => {

    try {

        const { username, email, password, confirmPassword, gdprConsent, website, formOpenedAt } = req.body;

        // 1. Blockera om "website" saknas helt (undefined), inte är en sträng, eller är ifyllt
        if (website === undefined || typeof website !== "string" || website.trim().length > 0) {
            console.warn(`[BOT BLOCKED] Honeypot/API-registrering stoppad från IP: ${req.ip}`);
            return res.status(201).json({
                message: "User registered successfully! Please check your email to verify your account."
            });
        }

        // 2. Blockera om formOpenedAt saknas, är ogiltigt eller skickats in på under 2 sekunder
        const openedAtMs = Number(formOpenedAt);
        const elapsedMs = Date.now() - openedAtMs;
        if (!formOpenedAt || Number.isNaN(openedAtMs) || elapsedMs < 2000 || elapsedMs > 24 * 60 * 60 * 1000) {
            console.warn(`[BOT BLOCKED] Orealistisk formulärtid (${elapsedMs}ms) från IP: ${req.ip}`);
            return res.status(201).json({
                message: "User registered successfully! Please check your email to verify your account."
            });
        }
        // -----------------------------------------

        // validate required fields
        if (!username || !email || !password || !confirmPassword) {

            return next(new HttpError("Fill in all fields", 422))
        }

        // Validera att användaren har godkänt GDPR
        if (!gdprConsent || !gdprConsent.accepted) {
            return next(new HttpError("You must accept the GDPR terms to register", 422));
        }

        // --------- username ----------
        // remove leading and trailing whitespace from username
        const trimUsername = username.trim();

        // validate if username length is too short
        if (trimUsername.length < 3) {
            return next(new HttpError("Username is too short, should be at least 3 characters long", 422))
        }

        // validate if username length is too long
        if (trimUsername.length > 20) {
            return next(new HttpError("Username is too long, should be a maximum of 20 characters", 422))
        }

        // ensure username contains only valid characters thru regex
        const regex = /^[a-zA-Z0-9_]+$/

        if (!regex.test(trimUsername)) {
            return next(new HttpError("Invalid username", 422))
        }

        // check if username already exists in database
        const usernameExists = await User.findOne({ username: trimUsername })
        if (usernameExists) {
            return next(new HttpError("Username already exists", 422))
        }

        // --------- email ----------
        // normalize email to lowercase
        const emailLowerCase = email.toLowerCase();

        // validate email format with validator
        if (!validator.isEmail(emailLowerCase)) {
            return next(new HttpError("Invalid email", 422))
        }

        // check if email already exists in database
        const emailExists = await User.findOne({ email: emailLowerCase })
        if (emailExists) {
            return next(new HttpError("Email already exists", 422))
        }

        // --------- password----------
        // ensure passwords match
        if (password != confirmPassword) {
            return next(new HttpError("Password do not match", 422))
        }

        // validate password length requirement
        if (password.length < 10) {
            return next(new HttpError("Password must be at least 10 characters long", 422))
        }

        // validate password complexity (at least one letter and one number)
        const passwordRegex = /^(?=.*[A-Za-z])(?=.*\d)/;
        if (!passwordRegex.test(password)) {
            return next(new HttpError("Password must contain at least one letter and one number", 422));
        }

        // hash password with bcrypt before storing in database
        const saltPassword = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, saltPassword);

        // --------- SKAPA VERIFIERINGS-TOKEN ----------
        const verificationToken = crypto.randomBytes(32).toString("hex");
        const verificationTokenExpires = Date.now() + 24 * 3600000; // Giltig i 24 timmar

        // --------- create new user to database ----------
        await User.create({
            username: trimUsername,
            email: emailLowerCase,
            password: hashedPassword,
            isVerified: false, // Kontot kräver verifiering via epost
            verificationToken: verificationToken,
            verificationTokenExpires: verificationTokenExpires,
            gdprConsent: {
                accepted: gdprConsent.accepted,
                date: new Date()
            }
        });

        // --------- SKICKA VERIFIERINGSMEJL VIA RESEND ----------
        const verificationUrl = `${process.env.FRONTEND_URL}/verify-email/${verificationToken}`;

        await resend.emails.send({
            from: "Liftly <noreply@liftlyfit.com>",
            to: emailLowerCase,
            subject: "Verify your Liftly Account",
            html: `
                <div style="font-family: sans-serif; max-width: 500px; margin: 0 auto; padding: 20px; border: 1px solid #e4e4e7; border-radius: 12px;">
                  <h2 style="color: #09090b;">Welcome to Liftly, @${trimUsername}!</h2>
                  <p style="color: #52525b; font-size: 14px;">Please verify your email address to complete your registration and activate your account by clicking the button below:</p>
                  <a href="${verificationUrl}" style="display: inline-block; background-color: #000; color: #fff; padding: 10px 20px; border-radius: 8px; text-decoration: none; font-size: 14px; font-weight: bold; margin: 15px 0;">Verify Email</a>
                  <p style="color: #a1a1aa; font-size: 12px; margin-top: 20px;">This link will expire in 24 hours. If you didn't create an account, you can safely ignore this email.</p>
                  <hr style="border: none; border-top: 1px solid #e4e4e7; margin: 20px 0;" />
                  <p style="color: #a1a1aa; font-size: 11px; text-align: center;">This is an automated message, please do not reply to this email.</p>
                </div>
            `,
        });

        return res.status(201).json({
            message: "User registered successfully! Please check your email to verify your account."
        });


    } catch (error) {

        return next(new HttpError(error.message || "Could not register user", 500));
    }

}

// ---------------------------- VERIFY EMAIL --------------------------- 
// needs to be done in order to log in with newly registered account
// POST req: api/users/verify-email/:token
export const verifyEmail = async (req, res, next) => {
    // Tillåt inte ren GET så e-postskannrar inte aktiverar konton automatiskt
    if (req.method === "GET") {
        return next(new HttpError("Method not allowed. Please verify via the app.", 405));
    }

    const { token } = req.params;

    try {
        // Hitta användaren med token OCH kontrollera att den inte har gått ut ($gt = greater than)
        const user = await User.findOne({
            verificationToken: token,
            verificationTokenExpires: { $gt: Date.now() },
        });

        if (!user) {
            return next(new HttpError("Invalid or expired verification token.", 400));
        }

        // Sätt användaren till verifierad och rensa token-fälten
        user.isVerified = true;
        user.verificationToken = null;
        user.verificationTokenExpires = null;

        await user.save();

        return res.status(200).json({
            message: "Email verified successfully! You can now log in."
        });

    } catch (error) {
        return next(new HttpError(error.message || "Could not verify email", 500));
    }
};

// ---------------------------- LOG IN USER --------------------------- 
// POST req: api/users/login
// UNPROTECTED

export const loginUser = async (req, res, next) => {
    try {
        // 1. Hämta indata (samt ev. flagga för native-klient)
        const { username, password, isNative } = req.body;
        const isNativeClient = Boolean(isNative) || req.headers["x-client-platform"] === "native";

        // 2. Validera fält
        if (!username || !password) {
            return next(new HttpError("Fill in all fields", 422));
        }

        // 3. Hitta användare
        const user = await User.findOne({ username: username });
        if (!user) {
            return next(new HttpError("Username doesnt exist", 422));
        }

        // 4. Jämför lösenord
        const correctPassword = await bcrypt.compare(password, user.password);
        if (!correctPassword) {
            return next(new HttpError("Incorrect password", 422));
        }

        // 4.5 --- KONTROLLERA ATT E-POSTEN ÄR VERIFIERAD ---
        if (!user.isVerified) {
            return next(new HttpError("Please verify your email address before logging in.", 401));
        }

        // 5. Skapa Access Token (15m) och Refresh Token (30d)
        const token = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: "15m" });
        const refreshToken = jwt.sign({ id: user._id }, process.env.JWT_REFRESH_SECRET, { expiresIn: "30d" });

        // 6. Spara refresh token i MongoDB
        user.refreshTokens.push({ token: refreshToken });
        await user.save();

        // 7. Sätt refreshToken i en HttpOnly cookie
        res.cookie('refreshToken', refreshToken, {
            httpOnly: true, // 🔒 Skyddar mot XSS
            secure: process.env.NODE_ENV === 'production',
            sameSite: process.env.NODE_ENV === 'production' ? 'lax' : 'lax', // 'lax' fungerar klockrent på samma domän
            domain: process.env.NODE_ENV === 'production' ? '.liftlyfit.com' : undefined,
            maxAge: 30 * 24 * 60 * 60 * 1000 // 30 dagar
        });

        // 8. Skicka svar till klienten (skicka även refreshToken i body för native-klient där cookies kan blockeras cross-origin)
        return res.status(200).json({
            token,
            ...(isNativeClient ? { refreshToken } : {}),
            id: user._id,
            username: user.username,
            email: user.email,
            profileImage: user.profileImage,
            profileBio: user.profileBio,
            socialLinks: user.socialLinks,
            savedPosts: user.savedPosts,
            followers: user.followers,
            following: user.following,
            blockedUsers: user.blockedUsers || []
        });

    } catch (error) {
        // Skicka error.message så att felhanteraren läser det rätt
        return next(new HttpError(error.message || "Login failed", 500));
    }
};

// ---------------------------- LOG OUT USER --------------------------- 
// POST req: api/users/logout
export const logoutUser = async (req, res, next) => {
    try {
        // Hämta refreshToken från HttpOnly-cookie (webb) eller request body (native)
        const refreshToken = req.cookies?.refreshToken || req.body?.refreshToken;
        const tokenToRemove = req.body?.pushToken || req.body?.fcmToken;

        if (refreshToken) {
            // 1. Dekryptera token för att hitta användarens ID (om den är giltig)
            try {
                const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);

                const updateFields = {
                    $pull: {
                        refreshTokens: { token: refreshToken },
                        ...(tokenToRemove ? { pushTokens: { token: tokenToRemove } } : {})
                    }
                };

                // 2. Ta bort refresh token (och ev. enhetens pushToken) från användaren i MongoDB
                await User.findByIdAndUpdate(decoded.id, updateFields);
            } catch (err) {
                // Om tokenen redan var utgången behöver vi inte bry oss om DB-städingen
            }
        }

        // Fallback: om requesten har autentiserad req.user (t.ex. Bearer-token) men ingen cookie,
        // städa ändå bort pushtoken om den skickades med
        if (tokenToRemove && req.user?.id) {
            await User.findByIdAndUpdate(req.user.id, {
                $pull: { pushTokens: { token: tokenToRemove } }
            });
        }

        // 3. Rensa HttpOnly-cookien i webbläsaren
        res.clearCookie('refreshToken', {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: process.env.NODE_ENV === 'production' ? 'lax' : 'lax',
            domain: process.env.NODE_ENV === 'production' ? '.liftlyfit.com' : undefined
        });

        return res.status(200).json({ message: "Logged out successfully" });

    } catch (error) {
        return next(new HttpError(error.message || "Logout failed", 500));
    }
};

// ---------------------------- GET USER --------------------------- 
// GET req: api/users/:userId
// PROTECTED

export const getUser = async (req, res, next) => {
    try {
        const { userId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(404).json({ message: 'User Id is not valid' });
        }

        const user = await User.findById(userId)
            .select("-password -refreshTokens -email -resetPasswordToken -resetPasswordExpires -blockedUsers")
            .populate({
                path: "posts",
                options: { sort: { createdAt: -1 } },
                populate: [
                    { path: "createdBy", select: "username profileImage" },
                    {
                        path: "comments",
                        populate: [
                            { path: "createdBy", select: "username profileImage" },
                            { path: "replies.createdBy", select: "username profileImage" }
                        ]
                    }
                ]
            });

        if (!user) {
            return next(new HttpError("No user could be found with that id", 404));
        }

        // Tvåvägs-blockering om en inloggad användare hämtar profilen
        const viewerId = req.user?.id ? req.user.id.toString() : null;
        if (viewerId && viewerId !== userId.toString()) {
            const targetDoc = await User.findById(userId).select("blockedUsers");
            const viewerDoc = await User.findById(viewerId).select("blockedUsers");

            const isBlockedByTarget = (targetDoc?.blockedUsers || []).some(
                (id) => id.toString() === viewerId
            );
            const isBlockedByViewer = (viewerDoc?.blockedUsers || []).some(
                (id) => id.toString() === userId.toString()
            );

            if (isBlockedByTarget || isBlockedByViewer) {
                return next(new HttpError("Profile is not available.", 403));
            }
        }

        return res.status(200).json({ message: 'User found: ', user });
    } catch (error) {
        return next(new HttpError(error.message || "Could not fetch user", 500));
    }
};


// ---------------------------- GET USERS --------------------------- 
// GET req: api/users
// PROTECTED

export const getUsers = async (req, res, next) => {

    try {

        // fetch all users from database, limited to 20
        const getAllUsers = await User.find().limit(20).select("-password -refreshTokens -email -resetPasswordToken -resetPasswordExpires");

        // check if users doesnt exists
        if (!getAllUsers || getAllUsers.length === 0) {

            return next(new HttpError("No users could be found", 404))
        }

        // return list of users
        return res.status(200).json({ message: "Users found: ", getAllUsers })

    } catch (error) {
        return next(new HttpError(error.message || "Could not fetch users", 500))
    }

}


// ---------------------------- UPDATE ACCOUNT --------------------------- 
// PATCH req: api/users/updateAccount
// PROTECTED

export const updateAccount = async (req, res, next) => {
    try {
        const { username, email, currentPassword } = req.body;

        // 1. Hämta användaren för att verifiera lösenordet (inkludera lösenordet i sökningen)
        const user = await User.findById(req.user.id).select("+password");
        if (!user) {
            return next(new HttpError("User not found", 404));
        }

        // 2. Kräv att currentPassword är med och stämmer (eftersom det är känsliga uppgifter)
        if (currentPassword) {
            const isPasswordValid = await bcrypt.compare(currentPassword, user.password);
            if (!isPasswordValid) {
                return next(new HttpError("Incorrect password. Please enter your correct current password.", 400));
            }
        } else {
            return next(new HttpError("Current password is required to update account details.", 400));
        }

        // 3. Validera och kolla användarnamn (om det skickats med)
        let trimUsername = user.username;
        if (username) {
            trimUsername = username.trim();

            if (trimUsername.length < 3) {
                return next(new HttpError("Username is too short, should be at least 3 characters long", 400));
            }
            if (trimUsername.length > 20) {
                return next(new HttpError("Username is too long, should be a maximum of 20 characters", 400));
            }

            const regex = /^[a-zA-Z0-9_]+$/;
            if (!regex.test(trimUsername)) {
                return next(new HttpError("Invalid username characters", 400));
            }

            const existingUsername = await User.findOne({
                username: { $regex: new RegExp(`^${trimUsername}$`, "i") },
                _id: { $ne: req.user.id }
            });
            if (existingUsername) {
                return next(new HttpError("This username is already taken.", 400));
            }
        }

        // 4. Validera och kolla e-post (om det skickats med)
        let emailLowerCase = user.email;
        if (email) {
            emailLowerCase = email.toLowerCase();

            if (!validator.isEmail(emailLowerCase)) {
                return next(new HttpError("Invalid email format", 400));
            }

            const existingEmail = await User.findOne({
                email: { $regex: new RegExp(`^${emailLowerCase}$`, "i") },
                _id: { $ne: req.user.id }
            });
            if (existingEmail) {
                return next(new HttpError("This email is already taken.", 400));
            }
        }

        // 5. Uppdatera endast användarnamn och e-post i databasen
        const updatedUser = await User.findByIdAndUpdate(
            req.user.id,
            { $set: { username: trimUsername, email: emailLowerCase } },
            { new: true, runValidators: true }
        ).select("-password -refreshTokens -resetPasswordToken -resetPasswordExpires");

        // Skicka svar
        return res.status(200).json({
            message: "Account details updated successfully",
            updatedUser: {
                id: updatedUser._id,
                username: updatedUser.username,
                email: updatedUser.email,
                profileImage: updatedUser.profileImage,
                profileBio: updatedUser.profileBio,
                socialLinks: updatedUser.socialLinks,
                savedPosts: updatedUser.savedPosts,
                followers: updatedUser.followers,
                following: updatedUser.following
            }
        });

    } catch (error) {
        if (error.name === "ValidationError") {
            const messages = Object.values(error.errors).map(err => err.message);
            let userFriendlyMsg = messages[0];
            if (userFriendlyMsg.includes("shorter than the minimum allowed length")) {
                userFriendlyMsg = "Username must be at least 3 characters long.";
            }
            return next(new HttpError(userFriendlyMsg, 400));
        }

        if (error.code === 11000) {
            return next(new HttpError("This username or email is already taken.", 400));
        }

        return next(new HttpError(error.message || "Could not update account details", 500));
    }
}

// ---------------------------- FOLLOW USER --------------------------- 
// POST req: api/users/:userId/follow 
// PROTECTED
export const followUser = async (req, res, next) => {
    try {
        const { userId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(404).json({ message: 'User Id is not valid' });
        }

        const loggedInUser = await User.findById(req.user.id);
        if (!loggedInUser) {
            return next(new HttpError("User not found.", 404));
        }

        const loggedInUserId = loggedInUser._id.toString();

        if (loggedInUserId === userId) {
            return next(new HttpError("You cant follow yourself.", 422));
        }

        const targetUserCheck = await User.findById(userId).select("blockedUsers");
        if (!targetUserCheck) {
            return next(new HttpError("User not found.", 404));
        }

        const isBlockedByMe = (loggedInUser.blockedUsers || []).some(
            (id) => id.toString() === userId
        );
        const isBlockedByTarget = (targetUserCheck.blockedUsers || []).some(
            (id) => id.toString() === loggedInUserId
        );

        if (isBlockedByMe || isBlockedByTarget) {
            return next(new HttpError("You cannot follow a blocked user.", 403));
        }

        const alreadyFollowingUser = loggedInUser.following.includes(new mongoose.Types.ObjectId(userId));
        if (alreadyFollowingUser) {
            return next(new HttpError("You are already following this user.", 422));
        }

        await User.findByIdAndUpdate(loggedInUserId, { $push: { following: userId } }, { new: true });

        const targetUser = await User.findByIdAndUpdate(
            userId,
            { $push: { followers: loggedInUserId } },
            { new: true }
        );

        if (userId !== req.user.id) {
            const newNotification = await Notification.create({
                recipient: userId,
                sender: req.user.id,
                type: 'follow',
                message: 'started following you.'
            });

            const populatedNotification = await Notification.findById(newNotification._id)
                .populate("sender", "username profileImage");

            const io = req.app.get('io');
            if (io) {
                io.to(userId.toString()).emit('newNotification', populatedNotification);
            }

            if (targetUser && targetUser.pushTokens && targetUser.pushTokens.length > 0) {
                const followerName = loggedInUser?.username || "Someone";

                await sendPushNotification(
                    targetUser.pushTokens,
                    'Liftly',
                    `${followerName} started following you!`,
                    {
                        type: "follow",
                        route: `/users/${loggedInUserId.toString()}`,
                        userId: loggedInUserId.toString(),
                        notificationId: newNotification._id.toString(),
                    }
                );
            }
        }

        return res.status(200).json({ message: "You started to follow: ", userId });
    } catch (error) {
        return next(new HttpError(error.message || "Could not follow user", 500));
    }
};

// ---------------------------- UNFOLLOW USER --------------------------- 
// DELETE req: api/users/:userId/unfollow 
// PROTECTED

export const unfollowUser = async (req, res, next) => {

    try {

        // hämta id från användarens profil vi besöker via url(routes)
        const { userId } = req.params;

        // check id
        if (!mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(404).json({ message: 'User Id is not valid' });
        }

        // hämta inloggade användarens objekt via id
        const loggedInUser = await User.findById(req.user.id);
        // hämta endast inloggande användarens id och gör om till sträng
        const loggedInUserId = loggedInUser._id.toString();

        // error ifall man försöker avfölja sig själv
        if (userId === loggedInUserId) {

            return next(new HttpError("You cant unfollow yourself", 422))
        }

        // kolla om man följer användaren
        const alreadyFollowingUser = loggedInUser.following.includes(new mongoose.Types.ObjectId(userId));

        // om man INTE följer meddela det
        if (!alreadyFollowingUser) {

            return next(new HttpError("You are not following this user.", 422));

        }

        // 1. om man FÖLJER användaren ta bort den från "following"
        // 2. samt ta bort inloggade användaren som "follower"

        if (alreadyFollowingUser) {

            // 1
            await User.findByIdAndUpdate(loggedInUserId, { $pull: { following: userId } }, { new: true })
            // 2
            await User.findByIdAndUpdate(userId, { $pull: { followers: loggedInUserId } }, { new: true })

            // meddela att det gick att sluta följa användaren
            return res.status(200).json({ message: "You unfollowed: ", userId })


        }

    } catch (error) {

        return next(new HttpError(error.message || "Could not unfollow user", 500));
    }

}

// ---------------------------- GET FOLLOWING USERS --------------------------- 
// GET req: api/users/:userId/following
// PROTECTED

export const getFollowing = async (req, res, next) => {
    try {
        const { userId } = req.params;

        // 1. Validera att ID:t har korrekt MongoDB-format
        if (!mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(400).json({ message: 'Invalid user ID format' });
        }

        // 2. Hämta användaren OCH fyll arrayen med användardata i ett och samma anrop
        const user = await User.findById(userId).populate('following', 'username profileImage');

        // 3. Om användaren inte finns i databasen
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        // 4. Returnera den ifyllda matrisen med följares data
        const followingUsers = user.following;

        return res.status(200).json({
            message: "Successfully retrieved following list",
            followingUsers
        });

    } catch (error) {
        return next(new HttpError(error.message || "Could not fetch following users", 500));
    }
};


// ---------------------------- GET FOLLOWERS USERS --------------------------- 
// GET req: api/users/:userId/followers
// PROTECTED

export const getFollowers = async (req, res, next) => {
    try {
        const { userId } = req.params;

        // 1. Validera att ID:t har korrekt MongoDB-format
        if (!mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(400).json({ message: 'Invalid user ID format' });
        }

        // 2. Hämta användaren OCH fyll arrayen med användardata i ett och samma anrop
        const user = await User.findById(userId).populate('followers', 'username profileImage');

        // 3. Om användaren inte finns i databasen
        if (!user) {
            return res.status(404).json({ message: 'User not found' });
        }

        // 4. Returnera listan på följare
        const followerUsers = user.followers;

        return res.status(200).json({
            message: "Successfully retrieved followers list",
            followerUsers
        });

    } catch (error) {
        return next(new HttpError(error.message || "Could not fetch followers", 500));
    }
};

// ---------------------------- REPORT USER --------------------------- 
// POST req: api/users/:userId/report
// PROTECTED
export const reportUser = async (req, res, next) => {
    try {
        const { userId } = req.params; // Användaren som rapporteras
        const { reason, details } = req.body;
        const reporterId = req.user._id || req.user.id; // Den inloggade användaren

        // Kontrollera att ID är giltigt
        if (!mongoose.Types.ObjectId.isValid(userId)) {
            return next(new HttpError("User Id is not valid", 404));
        }

        // Kontrollera att användaren som rapporteras finns
        const targetUser = await User.findById(userId);
        if (!targetUser) {
            return next(new HttpError("User not found.", 404));
        }

        // Förhindra att man rapporterar sig själv
        if (userId === reporterId.toString()) {
            return next(new HttpError("You cannot report your own profile.", 400));
        }

        // Skapa och spara rapporten i databasen
        await ReportUser.create({
            reportedUser: userId,
            reportedBy: reporterId,
            reason: reason || 'Inappropriate profile or behavior',
            details: details || ''
        });

        // Hämta info om rapportören för e-posten
        const reporter = await User.findById(reporterId);

        // Skicka e-post via Resend
        try {
            await resend.emails.send({
                from: 'Liftly <onboarding@resend.dev>',
                to: 'kimskogfelter@outlook.com',
                subject: `🚨 New User Report: @${targetUser.username}`,
                html: `
                    <h2>A user profile has been reported</h2>
                    <p><strong>Reported User:</strong> @${targetUser.username} (ID: ${userId})</p>
                    <p><strong>Reported By:</strong> @${reporter ? reporter.username : 'Unknown'} (ID: ${reporterId})</p>
                    <p><strong>Reason:</strong> ${reason}</p>
                    <p><strong>Additional Details:</strong> ${details || 'None provided'}</p>
                    <p><strong>Time:</strong> ${new Date().toLocaleString()}</p>
                    <p>Please log in to the admin/database tools to review this profile.</p>
                `
            });
        } catch (emailErr) {
            console.error("Failed to send report email via Resend:", emailErr);
            // Vi låter själva rapporten gå igenom i databasen även om mailet skulle misslyckas
        }

        return res.status(201).json({
            success: true,
            message: "User reported successfully. Thank you for keeping the community safe."
        });

    } catch (error) {
        return next(new HttpError(error.message || "Could not report user", 500));
    }
};

// ---------------------------- UPDATE PROFILE (Bio & Socials) --------------------------- 
// PATCH req: api/users/editProfile
// PROTECTED

export const editProfile = async (req, res, next) => {
    try {
        const { profileBio, socialLinks } = req.body;

        const updatedUser = await User.findByIdAndUpdate(
            req.user.id,
            { $set: { profileBio, socialLinks } },
            { new: true, runValidators: true }
        ).select("-password -refreshTokens -resetPasswordToken -resetPasswordExpires");

        if (!updatedUser) {
            return next(new HttpError("User not found", 404));
        }

        return res.status(200).json({
            message: "Profile updated successfully",
            updatedUser: {
                id: updatedUser._id,
                username: updatedUser.username,
                email: updatedUser.email,
                profileImage: updatedUser.profileImage,
                profileBio: updatedUser.profileBio,
                socialLinks: updatedUser.socialLinks,
                savedPosts: updatedUser.savedPosts,
                followers: updatedUser.followers,
                following: updatedUser.following
            }
        });

    } catch (error) {
        return next(new HttpError(error.message || "Could not update profile", 500));
    }
}

// ---------------------------- CHANGE PROFILE PICTURE --------------------------- 
// no id required, only logged in user should be able to do this, verified thru auth middleware
// POST req: api/users/profile-image
// PROTECTED

export const changeProfileImage = async (req, res, next) => {
    try {
        // check if a file is selected
        if (!req.file) {
            return next(new HttpError("Please choose an image", 422));
        }

        // 1. Hämta nuvarande användare för att kolla om hen redan har en profilbild
        const currentUser = await User.findById(req.user.id);
        if (!currentUser) {
            return next(new HttpError("User not found", 404));
        }

        // 2. Om det finns en gammal profilbild lagrad, radera den från Cloudinary
        if (currentUser.profileImage) {
            await deleteFromCloudinary(currentUser.profileImage);
        }

        // 3. profil image cloudinary url för den nya bilden
        const cloudinaryImagePath = req.file.path;

        // 4. Uppdatera databasen med den nya bilden
        await User.findByIdAndUpdate(req.user.id, { profileImage: cloudinaryImagePath }, { new: true });

        // send response that upload was successfull
        return res.status(200).json({ success: true, message: "You added a new profile picture", cloudinaryImagePath });

    } catch (error) {
        return next(new HttpError(error.message || "Could not change profile image", 500));
    }
}

// ---------------------------- BLOCK USER --------------------------- 
// POST req: api/users/:userId/block
// PROTECTED
export const blockUser = async (req, res, next) => {
    try {
        const { userId } = req.params;
        const loggedInUserId = (req.user._id || req.user.id).toString();

        if (!mongoose.Types.ObjectId.isValid(userId)) {
            return next(new HttpError("User Id is not valid", 404));
        }

        if (userId === loggedInUserId) {
            return next(new HttpError("You cannot block yourself.", 422));
        }

        const targetUser = await User.findById(userId);
        if (!targetUser) {
            return next(new HttpError("User not found.", 404));
        }

        const updatedUser = await User.findByIdAndUpdate(
            loggedInUserId,
            {
                $addToSet: { blockedUsers: userId },
                $pull: {
                    following: userId,
                    followers: userId
                }
            },
            { new: true }
        ).select("-password -refreshTokens -resetPasswordToken -resetPasswordExpires");

        await User.findByIdAndUpdate(userId, {
            $pull: {
                following: loggedInUserId,
                followers: loggedInUserId
            }
        });

        const io = req.app.get("io");
        if (io) {
            io.to(userId.toString()).emit("user:blocked", {
                byUserId: loggedInUserId
            });
        }

        return res.status(200).json({
            message: `Blocked user ${targetUser.username}`,
            blockedUsers: updatedUser.blockedUsers
        });
    } catch (error) {
        return next(new HttpError(error.message || "Could not block user", 500));
    }
};

// ---------------------------- UNBLOCK USER --------------------------- 
// DELETE req: api/users/:userId/unblock
// PROTECTED
export const unblockUser = async (req, res, next) => {
    try {
        const { userId } = req.params;
        const loggedInUserId = (req.user._id || req.user.id).toString();

        if (!mongoose.Types.ObjectId.isValid(userId)) {
            return next(new HttpError("User Id is not valid", 404));
        }

        if (userId === loggedInUserId) {
            return next(new HttpError("You cannot unblock yourself.", 422));
        }

        const updatedUser = await User.findByIdAndUpdate(
            loggedInUserId,
            {
                $pull: { blockedUsers: userId }
            },
            { new: true }
        ).select("-password -refreshTokens -resetPasswordToken -resetPasswordExpires");

        if (!updatedUser) {
            return next(new HttpError("User not found.", 404));
        }

        return res.status(200).json({
            message: "User unblocked successfully",
            blockedUsers: updatedUser.blockedUsers
        });
    } catch (error) {
        return next(new HttpError(error.message || "Could not unblock user", 500));
    }
};

// ---------------------------- GET BLOCKED USERS --------------------------- 
// GET req: api/users/blocked
// PROTECTED
export const getBlockedUsers = async (req, res, next) => {
    try {
        const loggedInUserId = req.user._id || req.user.id;

        const user = await User.findById(loggedInUserId)
            .populate("blockedUsers", "username profileImage profileBio");

        if (!user) {
            return next(new HttpError("User not found", 404));
        }

        return res.status(200).json({
            message: "Successfully retrieved blocked users",
            blockedUsers: user.blockedUsers || []
        });
    } catch (error) {
        return next(new HttpError(error.message || "Could not fetch blocked users", 500));
    }
};

// ---------------------------- DELETE USER --------------------------- 
// DELETE req: api/users/:userId
// PROTECTED

export const deleteUser = async (req, res, next) => {
    const { userId } = req.params;
    const { password } = req.body; // Hämta lösenordet från request body

    // Check valid ObjectId
    if (!mongoose.Types.ObjectId.isValid(userId)) {
        return res.status(404).json({ message: 'User Id is not valid' });
    }

    // Verify authorization: users can only delete themselves
    if (req.user.id !== userId) {
        return next(new HttpError("You can only delete your own account", 403));
    }

    // Kräv att lösenord är med
    if (!password) {
        return next(new HttpError("Password is required to delete your account", 400));
    }

    try {
        // Hämta användaren OCH inkludera lösenordet (eftersom det ofta är exkluderat som standard)
        const findUser = await User.findById(userId).select('+password');

        if (!findUser) {
            return res.status(404).json({ message: 'User not found' });
        }

        // Verifiera att lösenordet stämmer
        const isPasswordValid = await bcrypt.compare(password, findUser.password);
        if (!isPasswordValid) {
            return next(new HttpError("Incorrect password. Please enter your correct password.", 400));
        }

        // --- HÄR TAR DU BORT ALL RELATERAD DATA (inlägg, kommentarer, loggar etc.) ---
        const userPosts = await Post.find({ createdBy: userId });
        const userPostIds = userPosts.map((post) => post._id);

        if (userPostIds.length > 0) {
            await Comment.deleteMany({ post: { $in: userPostIds } });
        }

        await Post.deleteMany({ createdBy: userId });

        const userComments = await Comment.find({ createdBy: userId });
        const userCommentIds = userComments.map((comment) => comment._id);

        if (userCommentIds.length > 0) {
            await Post.updateMany(
                { comments: { $in: userCommentIds } },
                { $pull: { comments: { $in: userCommentIds } } }
            );
            await Comment.deleteMany({ createdBy: userId });
        }

        await Post.updateMany(
            { likes: userId },
            { $pull: { likes: userId } }
        );
        await Comment.updateMany(
            { likes: userId },
            { $pull: { likes: userId } }
        );
        await Comment.updateMany(
            { "replies.likes": userId },
            {
                $pull: {
                    "replies.$[].likes": userId
                }
            }
        );
        await Comment.updateMany(
            { "replies.createdBy": userId },
            {
                $pull: {
                    replies: { createdBy: userId }
                }
            }
        );

        await User.updateMany(
            {},
            {
                $pull: {
                    followers: userId,
                    following: userId
                }
            }
        );

        await CalendarLog.deleteMany({ user: userId });
        await FoodLog.deleteMany({ user: userId });
        await Workout.deleteMany({ createdBy: userId });

        // Radera själva användaren
        await User.findByIdAndDelete(userId);

        return res.status(200).json({
            message: `User with id: ${userId} and all associated data were successfully deleted.`
        });

    } catch (error) {
        return next(new HttpError(error.message || "Could not delete user account", 500));
    }
};


// ---------------------------- CHECK AUTH USER --------------------------- 
export const authUser = async (req, res, next) => {
    try {
        // Eftersom req.user sätts av authMiddleware vet vi att tokenen är giltig
        // Vi kan passa på att hämta användaren från databasen om vi vill skicka med färsk data
        const user = await User.findById(req.user.id).select("-password");

        if (!user) {
            return next(new HttpError("User not found", 404));
        }

        return res.status(200).json({
            message: "Token is valid",
            id: user._id,
            profileImage: user.profileImage,
            profileBio: user.profileBio,
            savedPosts: user.savedPosts
        });

    } catch (error) {
        return next(new HttpError(error.message || "Could not authenticate user", 500));
    }
}


// ---------------------------- CHANGE PASSWORD --------------------------- 
// PATCH req: api/users/change-password
// PROTECTED: Kräver att användaren är inloggad via authMiddleware
export const changePassword = async (req, res, next) => {
    try {
        const { currentPassword, newPassword, confirmPassword } = req.body;

        // kontrollera att alla fält är ifyllda
        if (!currentPassword || !newPassword || !confirmPassword) {
            return next(new HttpError("Please fill in all password fields", 400));
        }

        // kontrollera att det nya lösenordet matchar bekräftelsefältet
        if (newPassword !== confirmPassword) {
            return next(new HttpError("New passwords do not match", 400));
        }

        // --------- LÖSENORDSVALIDERING (Samma som vid registrering) ----------
        if (newPassword.length < 10) {
            return next(new HttpError("Password must be at least 10 characters long", 400));
        }

        const passwordRegex = /^(?=.*[A-Za-z])(?=.*\d)/;
        if (!passwordRegex.test(newPassword)) {
            return next(new HttpError("Password must contain at least one letter and one number", 400));
        }
        // -------------------------------------------------------------------

        // hämta användaren via req.user.id och inkludera lösenordet
        const user = await User.findById(req.user.id).select('+password');
        if (!user) {
            return next(new HttpError("User not found", 404));
        }

        // jämför det inskickade nuvarande lösenordet
        const isMatch = await bcrypt.compare(currentPassword, user.password);
        if (!isMatch) {
            return next(new HttpError("Current password is incorrect", 400));
        }

        // hasha det nya lösenordet innan det sparas
        const salt = await bcrypt.genSalt(10);
        user.password = await bcrypt.hash(newPassword, salt);

        await user.save();

        return res.status(200).json({ message: "Password updated successfully" });

    } catch (error) {
        return next(new HttpError(error.message || "Could not change password", 500));
    }
};

// ---------------------------- FORGOT PASSWORD --------------------------- 
export const forgotPassword = async (req, res, next) => {

    const { email } = req.body;

    if (!email) {
        return next(new HttpError("Please provide an email address.", 400));
    }

    try {

        // 1. Hitta användaren i databasen
        const user = await User.findOne({ email: email.toLowerCase() });

        // Skicka alltid samma generiska svar så att bottar/angripare inte kan se vilka mejladresser som finns i databasen
        if (!user) {
            return res.status(200).json({
                message: "If an account exists with that email address, a password reset link has been sent.",
            });
        }

        // 2. Skapa en slumpmässig och unik reset-token
        const resetToken = crypto.randomBytes(32).toString("hex");

        // 3. Spara token och utgångstid (t.ex. 1 timme = 3600000 ms) i användarens dokument
        user.resetPasswordToken = resetToken;
        user.resetPasswordExpires = Date.now() + 3600000;

        await user.save();

        // 4. Skapa återställningslänken som skickas i mailet
        const resetUrl = `${process.env.FRONTEND_URL}/reset-password/${resetToken}`;

        // SKICKA E-POST MED RESEND
        await resend.emails.send({
            from: "Liftly <noreply@liftlyfit.com>",
            to: user.email,
            subject: "Reset your Liftly Password",
            html: `
        <div style="font-family: sans-serif; max-width: 500px; margin: 0 auto; padding: 20px; border: 1px solid #e4e4e7; border-radius: 12px;">
          <h2 style="color: #09090b;">Reset your password</h2>
          <p style="color: #52525b; font-size: 14px;">You requested a password reset for your Liftly account. Click the button below to set a new password:</p>
          <a href="${resetUrl}" style="display: inline-block; background-color: #000; color: #fff; padding: 10px 20px; border-radius: 8px; text-decoration: none; font-size: 14px; font-weight: bold; margin: 15px 0;">Reset Password</a>
          <p style="color: #a1a1aa; font-size: 12px; margin-top: 20px;">This link will expire in 1 hour. If you didn't request this, you can safely ignore this email.</p>
          <hr style="border: none; border-top: 1px solid #e4e4e7; margin: 20px 0;" />
          <p style="color: #a1a1aa; font-size: 11px; text-align: center;">This is an automated message, please do not reply to this email.</p>
        </div>
      `,
        });

        res.status(200).json({
            message: "If an account exists with that email address, a password reset link has been sent.",
        });


    } catch (error) {
        return next(new HttpError("Could not send reset email. Please try again later.", 500));
    }
}

// ---------------------------- RESET PASSWORD --------------------------- 
export const resetPassword = async (req, res, next) => {
    const { token } = req.params;
    const { password } = req.body;

    if (!password || password.length < 10) {
        return next(new HttpError("Password must be at least 10 characters long.", 422));
    }

    const passwordRegex = /^(?=.*[A-Za-z])(?=.*\d)/;
    if (!passwordRegex.test(password)) {
        return next(new HttpError("Password must contain at least one letter and one number", 422));
    }

    try {
        // 1. Hitta användaren med token OCH kontrollera att den inte gått ut ($gt = greater than)
        const user = await User.findOne({
            resetPasswordToken: token,
            resetPasswordExpires: { $gt: Date.now() },
        });

        if (!user) {
            return next(new HttpError("Invalid or expired password reset token.", 400));
        }

        // 2. Hasha det nya lösenordet (använd din befintliga bcrypt-lösning)
        const hashedPassword = await bcrypt.hash(password, 10);
        user.password = hashedPassword;

        // 3. Nollställ token-fälten så att den inte kan återanvändas
        user.resetPasswordToken = null;
        user.resetPasswordExpires = null;

        await user.save();

        res.status(200).json({ message: "Password reset successful! You can now log in." });
    } catch (error) {
        return next(new HttpError("Could not reset password. Please try again.", 500));
    }
};

// ---------------------------- REFRESH TOKEN --------------------------- 
// POST req: api/users/refresh
// UNPROTECTED

export const refreshToken = async (req, res, next) => {
    try {
        // Avgör om anropet kommer från en native-klient (Capacitor)
        const isNativeClient = Boolean(req.body?.isNative) || req.headers["x-client-platform"] === "native";

        // 1. Hämta refreshToken från cookien (webb) eller request body (native)
        const refreshToken = req.cookies?.refreshToken || req.body?.refreshToken;

        if (!refreshToken) {
            return next(new HttpError("Refresh Token missing", 401));
        }

        // 2. Verifiera om refresh token är giltig
        let decoded;
        try {
            decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET);
        } catch (err) {
            return next(new HttpError("Invalid or expired Refresh Token", 403));
        }

        // 3. Hitta användaren i MongoDB
        const user = await User.findById(decoded.id);

        if (!user) {
            return next(new HttpError("User not found", 404));
        }

        // 4. REFRESH TOKEN ROTATION & CHECK: Hitta index för tokenen i arrayen
        const tokenIndex = user.refreshTokens.findIndex(t => t.token === refreshToken);

        // Om token saknas i DB (t.ex. vid en dubbel-request eller om den redan uppdaterats):
        if (tokenIndex === -1) {
            // Rensa BARA cookien på klienten som skickade anropet,
            // men rör INTE user.refreshTokens i databasen så att andra enheter inte loggas ut!
            res.clearCookie('refreshToken', {
                httpOnly: true,
                secure: process.env.NODE_ENV === 'production',
                sameSite: 'lax',
                domain: process.env.NODE_ENV === 'production' ? '.liftlyfit.com' : undefined
            });
            return next(new HttpError("Invalid or expired Refresh Token", 403));
        }

        // 5. Skapa en ny Access Token och en ny Refresh Token (Rotation)
        const newToken = jwt.sign({ id: user._id }, process.env.JWT_SECRET, { expiresIn: "15m" });
        const newRefreshToken = jwt.sign({ id: user._id }, process.env.JWT_REFRESH_SECRET, { expiresIn: "30d" });

        // 6. Ersätt den gamla tokenen med newRefreshToken i MongoDB
        user.refreshTokens[tokenIndex] = { token: newRefreshToken };
        await user.save();

        // 7. Sätt den nya Refresh Tokenen i HttpOnly Cookien
        res.cookie('refreshToken', newRefreshToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: process.env.NODE_ENV === 'production' ? 'lax' : 'lax',
            domain: process.env.NODE_ENV === 'production' ? '.liftlyfit.com' : undefined,
            maxAge: 30 * 24 * 60 * 60 * 1000 // 30 dagar
        });

        // 8. Skicka tillbaka den nya access token till klienten (samt roterad refreshToken vid native-anrop)
        return res.status(200).json({
            token: newToken,
            ...(isNativeClient ? { refreshToken: newRefreshToken } : {})
        });

    } catch (error) {
        return next(new HttpError(error.message || "Internal server error", 500));
    }
};

// ---------------------------- SAVE PUSH TOKEN ---------------------------
// POST req: api/users/save-push-token
// PROTECTED
export const savePushToken = async (req, res, next) => {
    try {
        const { token, platform } = req.body;
        const userId = req.user.id; // Kommer från din authMiddleware

        if (!token) {
            return next(new HttpError('Token is required', 400));
        }

        // 1. Kontrollera att användaren existerar först av allt
        const user = await User.findById(userId);
        if (!user) {
            return next(new HttpError('User not found', 404));
        }

        // 2. Ta bort denna push-token från ALLA ANDRA användare så en enhet
        // bara är kopplad till det senast inloggade kontot
        await User.updateMany(
            { _id: { $ne: userId } },
            { $pull: { pushTokens: { token: token } } }
        );

        // 3. Ta bort en eventuell gammal kopia på den aktuella användaren så vi slipper dubbletter
        await User.findByIdAndUpdate(userId, {
            $pull: { pushTokens: { token: token } }
        });

        // 4. Lägg till den uppdaterade token med plattform på den inloggade användaren
        await User.findByIdAndUpdate(
            userId,
            {
                $push: {
                    pushTokens: {
                        token,
                        platform: platform || 'android'
                    }
                }
            },
            { new: true }
        );

        res.status(200).json({ message: 'Push token saved successfully!' });
    } catch (error) {
        return next(new HttpError(error.message || 'Server error while saving token', 500));
    }
};

// ---------------------------- POSTS ---------------------------
// ---------------------------- GET SAVED POSTS --------------------------- 
// GET req: api/users/savedposts
// PROTECTED
export const getSavedPosts = async (req, res, next) => {
    try {
        const user = await User.findById(req.user.id);

        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }

        const { page, limit, skip } = getPagination(req.query, 10);
        const savedPostIds = user.savedPosts || [];

        if (savedPostIds.length === 0) {
            return res.status(200).json({
                message: "No saved posts found",
                savedPosts: [],
                hasMore: false,
                currentPage: page,
                totalPosts: 0
            });
        }

        const blockedIds = (user.blockedUsers || []).map((id) => id.toString());
        const postQuery = {
            _id: { $in: savedPostIds },
            ...(blockedIds.length > 0 ? { createdBy: { $nin: blockedIds } } : {})
        };

        const [rawSavedPosts, totalPosts] = await Promise.all([
            Post.find(postQuery)
                .populate("createdBy", "username profileImage")
                .populate({
                    path: "comments",
                    populate: [
                        { path: "createdBy", select: "username profileImage" },
                        { path: "replies.createdBy", select: "username profileImage" }
                    ]
                })
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit),
            Post.countDocuments(postQuery)
        ]);

        const savedPosts = sanitizePostsComments(rawSavedPosts, blockedIds);
        const paginatedData = formatPaginatedResponse(savedPosts, totalPosts, page, limit);

        return res.status(200).json({
            message: "Saved posts fetched successfully",
            savedPosts: paginatedData.posts,
            hasMore: paginatedData.hasMore,
            currentPage: paginatedData.currentPage,
            totalPosts: paginatedData.totalPosts
        });
    } catch (error) {
        return next(new HttpError(error.message || "Could not fetch saved posts", 500));
    }
};