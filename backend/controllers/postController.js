import { HttpError } from "../models/errorModel.js"
import { Post } from "../models/postModel.js";
import { User } from "../models/userModel.js";
import { Comment } from "../models/commentModel.js";
import { ReportPost } from '../models/reportPostModel.js';
import mongoose from "mongoose";
import { Resend } from 'resend';
import { deleteFromCloudinary } from '../utils/cloudinaryUtils.js';
// send push notification
import { sendPushNotification } from '../utils/sendPushNotification.js';
// notification model
import { Notification } from "../models/notificationModel.js";
// loading env var from .env
import 'dotenv/config';
// funktion för pagination/scroll
import { getPagination, formatPaginatedResponse } from '../utils/pagination.js';
// media crop funktion
import { normalizeMediaCrops } from '../utils/mediaCropUtils.js';
// block filter
import { getBlockedUserIds, sanitizePostsComments } from "../utils/blockFilter.js";

// bad words filter for create and edit post
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const badWordsModule = require('bad-words');
const filter = typeof badWordsModule === 'function' ? new badWordsModule() : new (badWordsModule.Filter || badWordsModule.default);

// to send emails 
const resend = new Resend(process.env.RESEND_API_KEY);

// Hjälpfunktion för att rensa och dela upp mallens set utifrån styrka ("strength") eller kondition ("cardio"),
// så att inga skräpfält eller gamla _id:n följer med in i den delade mallen.
const normalizeTemplateExercise = (ex, workoutType) => {
    const cleanName = typeof ex?.name === "string" ? ex.name.trim() : "";
    if (!cleanName) return null;

    const rawSets = Array.isArray(ex?.sets) ? ex.sets : [];

    if (workoutType === "cardio") {
        return {
            name: cleanName,
            note: typeof ex?.note === "string" ? ex.note.trim() : "",
            cardioSets: rawSets.map((s) => ({
                distance: Number.isFinite(Number(s?.distance)) ? Number(s.distance) : 0,
                minutes: Number.isFinite(Number(s?.minutes)) ? Number(s.minutes) : 0
            })),
            strengthSets: []
        };
    }

    return {
        name: cleanName,
        note: typeof ex?.note === "string" ? ex.note.trim() : "",
        strengthSets: rawSets.map((s) => ({
            reps: Number.isFinite(Number(s?.reps)) ? Number(s.reps) : 0,
            kgs: Number.isFinite(Number(s?.kgs)) ? Number(s.kgs) : 0
        })),
        cardioSets: []
    };
};


// ---------------------------- CREATE POST --------------------------- 
// POST req: api/posts/create
// PROTECTED
export const createPost = async (req, res, next) => {
    try {
        // --------- check if user exist in database ----------
        const user = await User.findById(req.user.id);

        if (!user) {
            return next(new HttpError("User not found", 404));
        }

        // get inputs from frontend (including optional recipe, calendarShare, workoutShare, workoutTemplate)
        const { content, hashtags, category, subCategory, spotifyUrl, recipe, calendarShare, workoutShare, workoutTemplate, mediaCrops } = req.body;

        // Kontrollera om inlägget innehåller fula ord
        if (content && filter.isProfane(content)) {
            return res.status(400).json({ message: "Your post contains inappropriate language. Please keep it clean!" });
        }

        // --------- media -----------
        // Matchar gränsen i upload.array("media", 10) som ett extra skyddsnät i controllern
        const MAX_MEDIA_FILES = 10;
        let mediaFiles = req.files ? req.files.map(file => file.path) : [];

        // Stoppa begäran med tydligt 400-fel om fler än 10 filer på något sätt slinker igenom till controllern
        if (mediaFiles.length > MAX_MEDIA_FILES) {
            return next(new HttpError(`You can upload up to ${MAX_MEDIA_FILES} media files per post.`, 400));
        }

        if ((!content || content.trim().length === 0) && mediaFiles.length === 0) {
            return next(new HttpError("You can't create an empty post. Add some text or an image!", 422));
        }

        // 1. Remake HASHTAGS from JSON-string to real array
        let parsedHashtags = [];
        if (hashtags) {
            parsedHashtags = JSON.parse(hashtags);
        }

        // 2. Remake RECIPE from JSON-string to object (if provided)
        let parsedRecipe = null;
        if (recipe) {
            parsedRecipe = JSON.parse(recipe);
        }

        // --------- RECIPE VALIDATION  -----------
        if (parsedRecipe) {
            const { title, prepTimeMinutes, nutrition, ingredients, instructions } = parsedRecipe;

            if (!title || prepTimeMinutes === undefined || prepTimeMinutes === "" ||
                !nutrition || nutrition.calories === undefined || nutrition.protein === undefined ||
                !ingredients || ingredients.length === 0 || !instructions || instructions.length === 0) {
                return next(new HttpError("Recipe must include a title, prep time, calories, protein, ingredients, and instructions.", 422));
            }
        }

        // 2.5 Remake CALENDARSHARE from JSON-string to object (if provided)
        let parsedCalendarShare = null;
        if (calendarShare) {
            parsedCalendarShare = JSON.parse(calendarShare);
        }

        // 2.6 Remake WORKOUTSHARE from JSON-string to object (if provided)
        let parsedWorkoutShare = null;
        if (workoutShare) {
            parsedWorkoutShare = JSON.parse(workoutShare);
        }

        // 2.7 Remake WORKOUTTEMPLATE from JSON-string to object (if provided, opt-in)
        let parsedWorkoutTemplate = null;
        if (workoutTemplate) {
            parsedWorkoutTemplate = typeof workoutTemplate === "string"
                ? JSON.parse(workoutTemplate)
                : workoutTemplate;
        }

        // --------- WORKOUT TEMPLATE VALIDATION -----------
        if (parsedWorkoutTemplate) {
            const cleanTitle = typeof parsedWorkoutTemplate.title === "string"
                ? parsedWorkoutTemplate.title.trim()
                : "";
            const templateType = ["strength", "cardio"].includes(parsedWorkoutTemplate.type)
                ? parsedWorkoutTemplate.type
                : "strength";

            const normalizedExercises = Array.isArray(parsedWorkoutTemplate.exercises)
                ? parsedWorkoutTemplate.exercises
                    .map((ex) => normalizeTemplateExercise(ex, templateType))
                    .filter(Boolean)
                : [];

            if (!cleanTitle || normalizedExercises.length === 0) {
                return next(new HttpError("Workout template must include a title and at least one exercise.", 422));
            }

            parsedWorkoutTemplate = {
                title: cleanTitle,
                type: templateType,
                exercises: normalizedExercises
            };
        }

        // 3. Build post object with fields that ALWAYS should be there
        const postObject = {
            createdBy: user._id,
            hashtags: parsedHashtags,
            category: category || "General",
            subCategory: subCategory || "",
            spotifyUrl: spotifyUrl || "",
            recipe: parsedRecipe, // Lägg till receptet här (blir null om det saknas)
            calendarShare: parsedCalendarShare,
            workoutShare: parsedWorkoutShare,
            workoutTemplate: parsedWorkoutTemplate
        };

        // 4. Add CONTENT only if user have written text
        if (content && content.trim().length > 0) {
            postObject.content = content;
        }

        // 5. Add MEDIA only if user have chosen an image/video
        if (mediaFiles.length > 0) {
            postObject.media = mediaFiles;
            postObject.mediaCrops = normalizeMediaCrops(mediaCrops, mediaFiles.length);
        }

        // 6. Create post once in database with finished post object
        const newPost = await Post.create(postObject);

        // 7. Update users database information with new post
        await User.findByIdAndUpdate(newPost.createdBy, { $push: { posts: newPost._id } });

        await newPost.populate("createdBy", "username profileImage");

        const io = req.app.get('io');
        if (io) {
            io.emit('post:created', newPost);
        }

        return res.status(201).json({ message: 'Post created successfully', newPost });

    } catch (error) {
        return next(new HttpError(error.message || "Could not create post", 500));
    }
};


// ---------------------------- GET POST --------------------------- 
// GET req: api/posts/:postId
// PROTECTED

export const getPost = async (req, res, next) => {
    try {
        const { postId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(postId)) {
            return res.status(404).json({ message: 'Post Id is not valid' });
        }

        const rawPost = await Post.findById(postId)
            .populate("createdBy", "username profileImage")
            .populate({
                path: "comments",
                options: { sort: { createdAt: -1 } },
                populate: [
                    { path: "createdBy", select: "username profileImage" },
                    { path: "replies.createdBy", select: "username profileImage" }
                ]
            });

        if (!rawPost) {
            return next(new HttpError("No post could be found with that id", 404));
        }

        const blockedIds = await getBlockedUserIds(req.user?.id);
        const post = sanitizePostsComments([rawPost], blockedIds)[0];

        return res.status(200).json({ message: 'Post found: ', post });
    } catch (error) {
        return next(new HttpError(error.message || "Could not fetch post", 500));
    }
};

// ---------------------------- GET POSTS --------------------------- 
// GET req: api/posts
// PROTECTED

export const getPosts = async (req, res, next) => {
    try {
        const { page, limit, skip } = getPagination(req.query, 10);
        const blockedIds = await getBlockedUserIds(req.user?.id);

        const queryFilter = blockedIds.length > 0
            ? { createdBy: { $nin: blockedIds } }
            : {};

        const [rawPosts, totalPosts] = await Promise.all([
            Post.find(queryFilter)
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
            Post.countDocuments(queryFilter)
        ]);

        if (totalPosts === 0) {
            return next(new HttpError("No posts could be found", 404));
        }

        const posts = sanitizePostsComments(rawPosts, blockedIds);
        const paginatedData = formatPaginatedResponse(posts, totalPosts, page, limit);

        return res.status(200).json({
            message: "Posts found",
            ...paginatedData
        });
    } catch (error) {
        return next(new HttpError(error.message || "Could not fetch posts", 500));
    }
};

// ---------------------------- GET USER POSTS --------------------------- 
// GET req: api/posts/users/:userId/

export const getUserPosts = async (req, res, next) => {

    try {
        const { userId } = req.params;

        // check id
        if (!mongoose.Types.ObjectId.isValid(userId)) {
            return res.status(404).json({ message: 'User Id is not valid' });
        }

        // fetch user from database 
        const user = await User.findById(userId);

        if (!user) {
            return next(new HttpError("User not found", 404));
        }

        // 1. Hämta page, limit och skip
        const { page, limit, skip } = getPagination(req.query, 10);

        // 2. Hämta inläggen för användaren och räkna totalen samtidigt
        const query = { "createdBy": userId };

        const [userPosts, totalPosts] = await Promise.all([
            Post.find(query)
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
            Post.countDocuments(query)
        ]);

        // 3. Formatera svaret med hasMore
        const paginatedData = formatPaginatedResponse(userPosts, totalPosts, page, limit);

        // returnera paginerad data
        return res.status(200).json({
            message: "Posts found",
            userPosts: paginatedData.posts,
            hasMore: paginatedData.hasMore,
            currentPage: paginatedData.currentPage,
            totalPosts: paginatedData.totalPosts
        });

    } catch (error) {
        return next(new HttpError(error.message || "Could not fetch user posts", 500));
    }
}


// ---------------------------- GET FOLLOWING POSTS --------------------------- 
// GET req: api/posts/following

export const getFollowingPosts = async (req, res, next) => {
    try {
        const loggedInUser = await User.findById(req.user.id);

        if (!loggedInUser) {
            return next(new HttpError("User not found", 404));
        }

        const { page, limit, skip } = getPagination(req.query, 10);
        const blockedSet = new Set((loggedInUser.blockedUsers || []).map((id) => id.toString()));
        const allowedFollowingIds = (loggedInUser.following || []).filter(
            (id) => !blockedSet.has(id.toString())
        );

        const query = { createdBy: { $in: allowedFollowingIds } };

        const [rawPosts, totalPosts] = await Promise.all([
            Post.find(query)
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
            Post.countDocuments(query)
        ]);

        if (totalPosts === 0) {
            return next(new HttpError("No posts could be found", 404));
        }

        const followingPosts = sanitizePostsComments(rawPosts, Array.from(blockedSet));
        const paginatedData = formatPaginatedResponse(followingPosts, totalPosts, page, limit);

        return res.status(200).json({
            message: "Posts found",
            followingPosts: paginatedData.posts,
            hasMore: paginatedData.hasMore,
            currentPage: paginatedData.currentPage,
            totalPosts: paginatedData.totalPosts
        });
    } catch (error) {
        return next(new HttpError(error.message || "Could not fetch following posts", 500));
    }
};

// ---------------------------- GET CATEGORY POSTS --------------------------- 
// GET req: api/posts/category

export const getCategoryPosts = async (req, res, next) => {
    try {
        const { category, subCategory } = req.query;
        const blockedIds = await getBlockedUserIds(req.user?.id);

        const queryFilter = {};
        if (category) {
            queryFilter.category = { $regex: new RegExp(`^${category}$`, "i") };
        }
        if (subCategory) {
            queryFilter.subCategory = { $regex: new RegExp(`^${subCategory}$`, "i") };
        }
        if (blockedIds.length > 0) {
            queryFilter.createdBy = { $nin: blockedIds };
        }

        const { page, limit, skip } = getPagination(req.query, 10);

        const [rawPosts, totalPosts] = await Promise.all([
            Post.find(queryFilter)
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
            Post.countDocuments(queryFilter)
        ]);

        const posts = sanitizePostsComments(rawPosts, blockedIds);
        const paginatedData = formatPaginatedResponse(posts, totalPosts, page, limit);

        return res.status(200).json({
            message: "Posts found successfully",
            ...paginatedData
        });
    } catch (error) {
        return next(new HttpError(error.message || "Could not fetch category posts", 500));
    }
};

// ---------------------------- GET HASHTAG POSTS --------------------------- 
// GET req: api/posts/hashtag?hashtag=träning

export const getHashtagPosts = async (req, res, next) => {
    try {
        const { hashtag } = req.query;

        if (!hashtag) {
            return next(new HttpError("No hashtag provided", 400));
        }

        const cleanTag = hashtag.replace('#', '');
        const { page, limit, skip } = getPagination(req.query, 10);
        const blockedIds = await getBlockedUserIds(req.user?.id);

        const queryFilter = {
            hashtags: { $in: [cleanTag, `#${cleanTag}`] },
            ...(blockedIds.length > 0 ? { createdBy: { $nin: blockedIds } } : {})
        };

        const [rawPosts, totalPosts] = await Promise.all([
            Post.find(queryFilter)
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
            Post.countDocuments(queryFilter)
        ]);

        if (totalPosts === 0) {
            return next(new HttpError(`No posts found with hashtag: #${cleanTag}`, 404));
        }

        const posts = sanitizePostsComments(rawPosts, blockedIds);
        const paginatedData = formatPaginatedResponse(posts, totalPosts, page, limit);

        return res.status(200).json({
            message: "Posts found successfully",
            ...paginatedData
        });
    } catch (error) {
        return next(new HttpError(error.message || "Could not fetch hashtag posts", 500));
    }
};

// ---------------------------- SAVE POST ---------------------------
// POST req: api/posts/:postId/save
// PROTECTED

export const savePost = async (req, res, next) => {
    try {
        const { postId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(postId)) {
            return next(new HttpError("Post Id is not valid", 404));
        }

        const postExists = await Post.exists({ _id: postId });
        if (!postExists) {
            return next(new HttpError("Post not found", 404));
        }

        const updatedUser = await User.findOneAndUpdate(
            { _id: req.user.id, savedPosts: { $ne: postId } },
            { $addToSet: { savedPosts: postId } },
            { new: true }
        );

        let updatedPost;
        if (updatedUser) {
            updatedPost = await Post.findByIdAndUpdate(
                postId,
                { $inc: { savesCount: 1 } },
                { new: true }
            );
        } else {
            updatedPost = await Post.findById(postId);
        }

        const savesCount = updatedPost?.savesCount ?? 0;

        const io = req.app.get("io");
        if (io && updatedUser) {
            io.to(`post:${postId}`).emit("post:saved", {
                postId: postId.toString(),
                userId: req.user.id.toString(),
                savesCount,
            });
        }

        return res.status(200).json({
            message: "You saved post",
            postId,
            savesCount,
        });
    } catch (error) {
        return next(new HttpError(error.message || "Could not save post", 500));
    }
};

// ---------------------------- UNSAVE POST ---------------------------
// DELETE req: api/posts/:postId/unsave
// PROTECTED

export const unsavePost = async (req, res, next) => {
    try {
        const { postId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(postId)) {
            return next(new HttpError("Post Id is not valid", 404));
        }

        const postExists = await Post.exists({ _id: postId });
        if (!postExists) {
            return next(new HttpError("Post not found", 404));
        }

        const updatedUser = await User.findOneAndUpdate(
            { _id: req.user.id, savedPosts: postId },
            { $pull: { savedPosts: postId } },
            { new: true }
        );

        if (!updatedUser) {
            return next(new HttpError("You havent saved this post.", 422));
        }

        const updatedPost =
            (await Post.findOneAndUpdate(
                { _id: postId, savesCount: { $gt: 0 } },
                { $inc: { savesCount: -1 } },
                { new: true }
            )) || (await Post.findById(postId));

        const savesCount = updatedPost?.savesCount ?? 0;

        const io = req.app.get("io");
        if (io) {
            io.to(`post:${postId}`).emit("post:unsaved", {
                postId: postId.toString(),
                userId: req.user.id.toString(),
                savesCount,
            });
        }

        return res.status(200).json({
            message: "Post removed from saved posts",
            postId,
            savesCount,
        });
    } catch (error) {
        return next(new HttpError(error.message || "Could not unsave post", 500));
    }
};



// ---------------------------- LIKE POST --------------------------- 
// POST req: api/posts/:postId/like
// PROTECTED

export const likePost = async (req, res, next) => {

    try {

        // get post id
        const { postId } = req.params;

        // check id
        if (!mongoose.Types.ObjectId.isValid(postId)) {
            return next(new HttpError("Post Id is not valid", 404));
        }

        // fetch post from db
        const post = await Post.findById(postId);
        // check if post exists
        if (!post) {
            return next(new HttpError("Post not found", 404));
        }

        // check if post is liked by the req user
        const alreadyLikedPost = post.likes.includes(req.user.id);

        // if LIKED 
        if (alreadyLikedPost) {
            return next(new HttpError("You already like this post.", 422));
        }

        // if NOT liked, add to likes list
        const likedPost = await Post.findByIdAndUpdate(
            postId,
            { $push: { likes: req.user.id } },
            { new: true }
        );

        // --- NOTIS-LOGIK (Körs endast om den som gillar inte är ägaren själv) ---
        if (post.createdBy.toString() !== req.user.id) {
            // 1. Skapa in-app-notis i databasen
            const newNotification = await Notification.create({
                recipient: post.createdBy,
                sender: req.user.id,
                type: 'like',
                message: 'liked your post.',
                post: postId
            });

            // Populera sender så att username och profileImage följer med i realtid
            const populatedNotification = await Notification.findById(newNotification._id)
                .populate("sender", "username profileImage");

            // 2. Skicka med den populerade notisen via Socket.io om användaren är online i appen!
            const io = req.app.get('io');
            if (io) {
                io.to(post.createdBy.toString()).emit('newNotification', populatedNotification);
            }

            // 3. Hämta ägare och den som gillar för push-notis
            const [postOwner, likingUser] = await Promise.all([
                User.findById(post.createdBy),
                User.findById(req.user.id)
            ]);

            // push-notis (om användaren är utanför appen)
            if (postOwner && postOwner.pushTokens && postOwner.pushTokens.length > 0) {
                const likerName = likingUser?.username || "Someone";

                await sendPushNotification(
                    postOwner.pushTokens,
                    'Liftly',
                    `${likerName} liked your post!`,
                    {
                        type: "like",
                        route: `/posts/${postId.toString()}`,
                        postId: postId.toString(),
                        userId: req.user.id.toString(),
                        notificationId: newNotification._id.toString(),
                    }
                );
            }
        }

        const io = req.app.get('io');
        if (io) {
            io.to(`post:${postId}`).emit('post:liked', {
                postId: postId.toString(),
                userId: req.user.id.toString(),
                likesCount: likedPost.likes.length,
            });
        }

        return res.status(200).json({
            message: "Post liked",
            likesCount: likedPost.likes.length,
        });

    } catch (error) {
        return next(new HttpError(error.message || "Could not like post", 500));
    }

};

// ---------------------------- UNLIKE POST --------------------------- 
// DELETE req: api/posts/:postId/unlike 
// PROTECTED

export const unlikePost = async (req, res, next) => {

    try {

        // get post id
        const { postId } = req.params;

        // check id
        if (!mongoose.Types.ObjectId.isValid(postId)) {
            return res.status(404).json({ message: 'Post Id is not valid' });
        }

        // fetch post from db
        const post = await Post.findById(postId);
        // check if post exists
        if (!post) {
            return next(new HttpError("Post not found", 404));
        }

        // check if post is liked be the req user
        const alreadyLikedPost = post.likes.includes(req.user.id);

        // if not LIKED 
        if (!alreadyLikedPost) {

            return next(new HttpError("You havent liked this post.", 422));

        }

        // if post is LIKED remove from liked list
        if (alreadyLikedPost) {

            const unlikedPost = await Post.findByIdAndUpdate(postId, { $pull: { likes: req.user.id } }, { new: true })

            const io = req.app.get('io');
            if (io) {
                io.to(`post:${postId}`).emit('post:unliked', {
                    postId: postId.toString(),
                    userId: req.user.id.toString(),
                    likesCount: unlikedPost.likes.length,
                });
            }

            return res.status(200).json({
                message: "Post unliked",
                likesCount: unlikedPost.likes.length,
                // post: unlikedPost
            })


        }

    } catch (error) {
        // Om något går fel när vi försöker sluta följa en användaren:
        // 1. Vi tar det fel som fångas upp i 'catch' (det som kallas 'error')
        // 2. Vi skapar ett nytt fel-objekt av typen HttpError med det här felmeddelandet
        // 3. Vi skickar det nya fel-objektet vidare till Express med 'next()'
        //    → Express vet då att något gick fel och kan skicka tillbaka ett HTTP-fel till klienten
        return next(new HttpError(error.message || "Could not unlike post", 500))
    }

}

// ---------------------------- REPORT POST --------------------------- 
// POST req: api/posts/:postId/report
// PROTECTED
export const reportPost = async (req, res, next) => {
    try {
        const { postId } = req.params;
        const { reason, details } = req.body;

        // 1. Kontrollera att ID är giltigt
        if (!mongoose.Types.ObjectId.isValid(postId)) {
            return next(new HttpError("Post Id is not valid", 404));
        }

        // 2. Kontrollera att inlägget finns
        const post = await Post.findById(postId).populate("createdBy", "username");
        if (!post) {
            return next(new HttpError("Post not found", 404));
        }

        // 3. Hämta den inloggade användaren som gör anmälan
        const reportingUser = await User.findById(req.user.id);
        if (!reportingUser) {
            return next(new HttpError("User not found", 404));
        }

        // 4. Spara rapporten i databasen
        await ReportPost.create({
            post: postId,
            reportedBy: req.user.id,
            reason: reason || "Inappropriate content",
            details: details || ''
        });

        // 5. Skicka e-post via Resend till dig själv
        try {
            await resend.emails.send({
                from: 'Liftly Moderation <onboarding@resend.dev>',
                to: 'kimskogfelter@outlook.com', // Din e-post
                subject: `🚨 Liftly Alert: Post reported by @${reportingUser.username}`,
                text: `A post has been reported in the Liftly app.\n\n` +
                    `Post ID: ${postId}\n` +
                    `Author: @${post.createdBy?.username || "Unknown"}\n` +
                    `Reported by: @${reportingUser.username}\n` +
                    `Reason: ${reason}\n\n` +
                    `Additional Details: ${details || "None provided"}\n\n` +
                    `Post content: "${post.content || "[Media/Other content]"}"`,
            });
        } catch (emailError) {
            console.error("Resend error (report):", emailError);
            // Vi låter inte ett misslyckat mailstopp stoppa databasen, men loggar felet
        }

        return res.status(201).json({
            success: true,
            message: "Report submitted successfully."
        });

    } catch (error) {
        return next(new HttpError(error.message || "Could not report post", 500));
    }
};

// ---------------------------- UPDATE POST --------------------------- 
// PATCH req: api/posts/:postId/update
// PROTECTED

export const updatePost = async (req, res, next) => {

    try {

        // fetch current post id
        const { postId } = req.params;

        // check id
        if (!mongoose.Types.ObjectId.isValid(postId)) {
            return res.status(404).json({ message: 'Post Id is not valid' });
        }

        // fecth post from db
        const fetchPost = await Post.findById(postId);

        // if post not found
        if (!fetchPost) {
            return next(new HttpError("Post not found", 404))
        }

        // check if post is created by req user
        if (!fetchPost.createdBy.equals(req.user.id)) {
            return res.status(403).json({ message: "You are not allowed to edit this post" })
        }

        // fetch content and recipe from frontend
        const { content, recipe } = req.body;

        // Check if content is empty or only contains spaces
        if (!content || content.trim() === '') {
            return res.status(400).json({ message: "Post content cannot be empty" });
        }

        // Kontrollera fula ord vid uppdatering
        if (filter.isProfane(content)) {
            return res.status(400).json({ message: "Your post contains inappropriate language. Please keep it clean!" });
        }

        // PREPARE UPDATE OBJECT
        const updateData = { content };

        // Handle recipe update if sent from frontend
        if (recipe !== undefined) {
            // Om recipe redan är ett objekt skickar vi det direkt, annars parsar vi om det mot förmodan skulle vara en sträng
            updateData.recipe = recipe ? (typeof recipe === 'string' ? JSON.parse(recipe) : recipe) : null;
        }

        // update post and populate user info
        const updatedPost = await Post.findByIdAndUpdate(
            postId,
            { $set: updateData },
            { new: true, runValidators: true }
        ).populate("createdBy", "username profileImage");

        const io = req.app.get('io');
        if (io) {
            io.emit('post:updated', updatedPost);
        }

        // success message
        return res.status(200).json({ message: "Post updated: ", updatedPost })

    } catch (error) {

        return next(new HttpError(error.message || "Could not update post", 500));
    }

}




// ---------------------------- DELETE POST --------------------------- 
// DELETE req: api/posts/:postId
// PROTECTED

export const deletePost = async (req, res, next) => {


    try {

        // fetch post id from url params
        const { postId } = req.params;

        // check id
        if (!mongoose.Types.ObjectId.isValid(postId)) {
            return res.status(404).json({ message: 'Post Id is not valid' });
        }

        // find post in database
        const post = await Post.findById(postId);

        // if post cant be found 
        if (!post) {

            return res.status(404).json({ message: 'Post not found' });

        }

        // check user
        if (!post.createdBy.equals(req.user.id)) {

            return res.status(403).json({ message: "You are not allowed to delete this post" })
        }

        // delete media from cloudinary
        if (post.media && post.media.length > 0) {
            for (const mediaUrl of post.media) {
                await deleteFromCloudinary(mediaUrl);
            }
        }

        // remove post from savedPosts list
        await User.updateMany(
            {},
            {
                $pull: { savedPosts: postId }
            }
        );


        // remove all comments from the post
        await Comment.deleteMany({ post: postId });


        // remove post from user model
        await User.findByIdAndUpdate(req.user.id, { $pull: { posts: postId } })

        // delete post
        await Post.findByIdAndDelete(postId);

        const io = req.app.get('io');
        if (io) {
            io.emit('post:deleted', { postId: postId.toString() });
        }

        return res.status(200).json(`Post with id: ${postId} was successfully removed from saved post lists and deleted from database`)


    } catch (error) {
        // Om något går fel när vi försöker radera användaren:
        // 1. Vi tar det fel som fångas upp i 'catch' (det som kallas 'error')
        // 2. Vi skapar ett nytt fel-objekt av typen HttpError med det här felmeddelandet
        // 3. Vi skickar det nya fel-objektet vidare till Express med 'next()'
        //    → Express vet då att något gick fel och kan skicka tillbaka ett HTTP-fel till klienten
        return next(new HttpError(error.message || "Could not delete post", 500));
    }

}