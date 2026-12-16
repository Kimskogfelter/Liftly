import { HttpError } from "../models/errorModel.js"
import { Post } from "../models/postModel.js";
import { Comment } from "../models/commentModel.js";
import { User } from "../models/userModel.js";
import mongoose from "mongoose";
// send push notifications function 
import { sendPushNotification } from '../utils/sendPushNotification.js';
// notification model
import { Notification } from "../models/notificationModel.js";
// bad words filter for create and reply to comment
import { createRequire } from 'module';
// block filter
import { getBlockedUserIds, filterBlockedComments } from "../utils/blockFilter.js";
const require = createRequire(import.meta.url);
const badWordsModule = require('bad-words');
const filter = typeof badWordsModule === 'function' ? new badWordsModule() : new (badWordsModule.Filter || badWordsModule.default);

// ---------------------------- CREATE COMMENT --------------------------- 
// POST req: api/posts/:postId/comments/create
// PROTECTED

export const createComment = async (req, res, next) => {

    try {
        // --------- content ----------
        const { content } = req.body;

        if (!content || content.trim().length === 0) {
            return next(new HttpError("Comment cannot be empty", 422));
        }

        // Kontrollera fula ord i kommentaren
        if (filter.isProfane(content)) {
            return res.status(400).json({ message: "Your comment contains inappropriate language. Please keep it clean!" });
        }

        // --------- post ----------
        const { postId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(postId)) {
            return res.status(404).json({ message: 'Post Id is not valid' });
        }

        const post = await Post.findById(postId);
        if (!post) {
            return next(new HttpError("Post not found", 404));
        }

        // --------- create new comment to database ----------
        const newComment = await Comment.create({ createdBy: req.user.id, content: content, post: postId });
        await newComment.populate("createdBy", "username profileImage");

        // add comment to post
        await Post.findByIdAndUpdate(postId, { $push: { comments: newComment._id } });

        // --- NOTIS-LOGIK (Körs endast om den som kommenterar inte är ägaren själv) ---
        if (post.createdBy.toString() !== req.user.id) {
            const [postOwner, commentingUser] = await Promise.all([
                User.findById(post.createdBy),
                User.findById(req.user.id)
            ]);

            const commenterName = commentingUser?.username || "Someone";

            // 1. Skapa in-app-notis i databasen
            const newNotification = await Notification.create({
                recipient: post.createdBy,
                sender: req.user.id,
                type: 'comment',
                message: 'commented on your post.',
                post: postId,
                comment: newComment._id
            });

            // Populera sender så att username och profileImage följer med i realtid
            const populatedNotification = await Notification.findById(newNotification._id)
                .populate("sender", "username profileImage");

            // 2. Skicka med den populerade notisen via Socket.io
            const io = req.app.get('io');
            if (io) {
                io.to(post.createdBy.toString()).emit('newNotification', populatedNotification);
            }

            // 3. Skicka push-notis (om användaren är utanför appen)
            if (postOwner && postOwner.pushTokens && postOwner.pushTokens.length > 0) {
                await sendPushNotification(
                    postOwner.pushTokens,
                    'Liftly',
                    `${commenterName} commented on your post!`,
                    {
                        type: "comment",
                        route: `/posts/${postId.toString()}`,
                        postId: postId.toString(),
                        commentId: newComment._id.toString(),
                        notificationId: newNotification._id.toString(),
                    }
                );
            }
        }

        const io = req.app.get('io');
        if (io) {
            io.to(`post:${postId}`).emit('comment:created', {
                postId: postId.toString(),
                comment: newComment,
            });
        }

        return res.status(201).json({ message: 'Comment created: ', newComment });

    } catch (error) {
        return next(new HttpError(error.message || "Could not create comment", 500));
    }
}


// ---------------------------- GET COMMENT --------------------------- 
// GET req: api/posts/comments/:commentId
// PROTECTED

export const getComment = async (req, res, next) => {

    try {

        // fetch comment id from URL params
        const { commentId } = req.params;

        // check id
        if (!mongoose.Types.ObjectId.isValid(commentId)) {
            return res.status(404).json({ message: 'Comment Id is not valid' });
        }

        // use populate to display data from another model "User"
        // only shows username and profile image in "createdBy" insted of objectId
        const comment = await Comment.findById(commentId)
            .populate("createdBy", "username profileImage")
            .populate({
                path: "replies.createdBy",
                select: "username profileImage"
            });

        // check if comment doesnt exists
        if (!comment) {

            return next(new HttpError("No comment could be found with that id", 404))
        }

        // return comment data
        return res.status(200).json({ message: 'Comment found: ', comment });

    } catch (error) {
        // Om något går fel när vi försöker hämta en användaren:
        // 1. Vi tar det fel som fångas upp i 'catch' (det som kallas 'error')
        // 2. Vi skapar ett nytt fel-objekt av typen HttpError med det här felmeddelandet
        // 3. Vi skickar det nya fel-objektet vidare till Express med 'next()'
        //    → Express vet då att något gick fel och kan skicka tillbaka ett HTTP-fel till klienten
        return next(new HttpError(error.message || "Could not fetch comment", 500))
    }

}


// ---------------------------- GET POST COMMENTS --------------------------- 
// GET req: api/posts/:postId/comments
// PROTECTED

export const getComments = async (req, res, next) => {

    try {

        // fetch id for current post
        const { postId } = req.params;

        // check id
        if (!mongoose.Types.ObjectId.isValid(postId)) {
            return res.status(404).json({ message: 'Post Id is not valid' });
        }

        // check if post exists in database
        const post = await Post.findById(postId);

        if (!post) {

            return next(new HttpError("Post not found", 404))

        }

        // fetch all comments from current postId
        const rawComments = await Comment.find({ post: postId })
            .populate("createdBy", "username profileImage")
            .populate({
                path: "replies.createdBy",
                select: "username profileImage"
            })
            .limit(20)
            .sort({ createdAt: -1 });

        const blockedIds = await getBlockedUserIds(req.user?.id);
        const getAllComments = filterBlockedComments(rawComments, blockedIds);

        // return list of comments
        return res.status(200).json({ message: "Comments fetched", getAllComments })

    } catch (error) {
        return next(new HttpError(error.message || "Could not fetch comments", 500))
    }

}

// ---------------------------- REPLY TO COMMENT --------------------------- 
// POST req: api/posts/comments/:commentId/reply
// PROTECTED

export const replyComment = async (req, res, next) => {
    try {
        const { commentId } = req.params;
        const { content, replyToUserId, parentReplyId } = req.body;

        // Validera input
        if (!content) {
            return next(new HttpError("Fill in content", 422));
        }

        // Kontrollera fula ord i svaret
        if (filter.isProfane(content)) {
            return res.status(400).json({ message: "Your reply contains inappropriate language. Please keep it clean!" });
        }

        // Check comment id
        if (!mongoose.Types.ObjectId.isValid(commentId)) {
            return res.status(404).json({ message: 'Comment Id is not valid' });
        }

        // Check if comment exists
        const comment = await Comment.findById(commentId);
        if (!comment) {
            return next(new HttpError("Comment not found", 404));
        }

        // Avgör om svaret riktar sig mot en specifik reply i tråden (via parentReplyId, replyToUserId eller @mention)
        let explicitTargetUserId = null;
        if (parentReplyId && mongoose.Types.ObjectId.isValid(parentReplyId)) {
            const targetReply = comment.replies.id(parentReplyId);
            if (targetReply?.createdBy) {
                explicitTargetUserId = targetReply.createdBy.toString();
            }
        }
        if (!explicitTargetUserId && replyToUserId && mongoose.Types.ObjectId.isValid(replyToUserId)) {
            explicitTargetUserId = replyToUserId.toString();
        }
        if (!explicitTargetUserId) {
            const mentionMatch = content.trim().match(/^@([a-zA-Z0-9_]+)/);
            if (mentionMatch?.[1]) {
                const mentionedUser = await User.findOne({
                    username: { $regex: new RegExp(`^${mentionMatch[1]}$`, "i") }
                }).select("_id");
                if (mentionedUser?._id) {
                    explicitTargetUserId = mentionedUser._id.toString();
                }
            }
        }

        // Skapa nytt reply-objekt
        const newReply = {
            createdBy: req.user.id,
            content: content
        };

        // Pusha svaret till kommentarens replies-array och spara
        comment.replies.push(newReply);
        await comment.save();

        // Populate replies.createdBy så frontend får med skaparens bild & namn direkt i responset
        await comment.populate({
            path: "replies.createdBy",
            select: "username profileImage"
        });

        // Hämta det nyss skapade svaret (det sista i arrayen)
        const addedReply = comment.replies[comment.replies.length - 1];

        // --- SKICKA NOTIS OCH PUSH TILL RÄTT MOTTAGARE (SVARAD REPLY-ÄGARE OCH/ELLER KOMMENTARSÄGARE) ---
        const senderId = req.user.id.toString();
        const commentOwnerId = comment.createdBy.toString();

        // Samla unika mottagare som inte är avsändaren själv
        const recipientIds = new Set();
        if (explicitTargetUserId && explicitTargetUserId !== senderId) {
            recipientIds.add(explicitTargetUserId);
        }
        if (commentOwnerId !== senderId) {
            recipientIds.add(commentOwnerId);
        }

        if (recipientIds.size > 0) {
            const replyingUser = await User.findById(req.user.id);
            const replierName = replyingUser?.username || "Someone";
            const io = req.app.get('io');

            for (const recipientId of recipientIds) {
                const recipientUser = await User.findById(recipientId);
                if (!recipientUser) continue;

                // 1. Skapa in-app-notis i databasen
                const newNotification = await Notification.create({
                    recipient: recipientId,
                    sender: req.user.id,
                    type: 'comment',
                    message: 'replied to your comment.',
                    post: comment.post,
                    comment: comment._id,
                    replyId: addedReply?._id || null
                });

                // Populera sender så att username och profileImage följer med i realtid
                const populatedNotification = await Notification.findById(newNotification._id)
                    .populate("sender", "username profileImage");

                // 2. Skicka i realtid via Socket.io
                if (io) {
                    io.to(recipientId.toString()).emit('newNotification', populatedNotification);
                }

                // 3. Skicka push-notis (om användaren har sparade pushTokens)
                if (recipientUser.pushTokens && recipientUser.pushTokens.length > 0) {
                    await sendPushNotification(
                        recipientUser.pushTokens,
                        'Liftly',
                        `${replierName} replied to your comment!`,
                        {
                            type: "reply",
                            route: `/posts/${comment.post.toString()}`,
                            postId: comment.post.toString(),
                            commentId: comment._id.toString(),
                            ...(addedReply?._id ? { replyId: addedReply._id.toString() } : {}),
                            notificationId: newNotification._id.toString(),
                        }
                    );
                }
            }
        }


        const io = req.app.get('io');
        if (io) {
            io.to(`post:${comment.post.toString()}`).emit('comment:replied', {
                postId: comment.post.toString(),
                commentId: comment._id.toString(),
                reply: addedReply,
            });
        }

        return res.status(201).json({
            message: "Reply added successfully",
            reply: addedReply,
        });

    } catch (error) {
        return next(new HttpError(error.message || "Could not add reply", 500));
    }
};


// ---------------------------- LIKE COMMENT --------------------------- 
// POST req: api/posts/comments/:commentId/like
// PROTECTED

export const likeComment = async (req, res, next) => {

    try {

        // get comment id
        const { commentId } = req.params;

        // check id
        if (!mongoose.Types.ObjectId.isValid(commentId)) {
            return res.status(404).json({ message: 'Comment Id is not valid' });
        }

        // fetch comment from db
        const comment = await Comment.findById(commentId);
        // check if comment exists
        if (!comment) {
            return next(new HttpError("Comment not found", 404));
        }

        // check if comment is liked be the req user
        const alreadyLikedComment = comment.likes.includes(req.user.id);

        // if LIKED 
        if (alreadyLikedComment) {

            return next(new HttpError("You already like this comment.", 422));

        }

        // if NOt liked, add to likes list
        if (!alreadyLikedComment) {

            const likedComment = await Comment.findByIdAndUpdate(commentId, { $push: { likes: req.user.id } }, { new: true })

            return res.status(200).json({
                message: "Comment liked",
                likesCount: likedComment.likes.length,
                // comment: likedComment
            })


        }

    } catch (error) {
        // Om något går fel när vi försöker sluta följa en användaren:
        // 1. Vi tar det fel som fångas upp i 'catch' (det som kallas 'error')
        // 2. Vi skapar ett nytt fel-objekt av typen HttpError med det här felmeddelandet
        // 3. Vi skickar det nya fel-objektet vidare till Express med 'next()'
        //    → Express vet då att något gick fel och kan skicka tillbaka ett HTTP-fel till klienten
        return next(new HttpError(error.message || "Could not like comment", 500))
    }

}

// ---------------------------- UNLIKE COMMENT --------------------------- 
// DELETE req: api/posts/comments/:commentId/unlike 
// PROTECTED

export const unlikeComment = async (req, res, next) => {

    try {

        // get comment id
        const { commentId } = req.params;

        // check id
        if (!mongoose.Types.ObjectId.isValid(commentId)) {
            return res.status(404).json({ message: 'Comment Id is not valid' });
        }

        // fetch comment from db
        const comment = await Comment.findById(commentId);
        // check if comment exists
        if (!comment) {
            return next(new HttpError("Comment not found", 404));
        }

        // check if comment is liked be the req user
        const alreadyLikedComment = comment.likes.includes(req.user.id);

        // if not LIKED 
        if (!alreadyLikedComment) {

            return next(new HttpError("You havent liked this comment.", 422));

        }

        // if comment is LIKED remove from liked list
        if (alreadyLikedComment) {

            const unlikedComment = await Comment.findByIdAndUpdate(commentId, { $pull: { likes: req.user.id } }, { new: true })

            return res.status(200).json({
                message: "Comment unliked",
                likesCount: unlikedComment.likes.length,
                // comment: unlikedComment
            })


        }

    } catch (error) {
        // Om något går fel när vi försöker sluta följa en användaren:
        // 1. Vi tar det fel som fångas upp i 'catch' (det som kallas 'error')
        // 2. Vi skapar ett nytt fel-objekt av typen HttpError med det här felmeddelandet
        // 3. Vi skickar det nya fel-objektet vidare till Express med 'next()'
        //    → Express vet då att något gick fel och kan skicka tillbaka ett HTTP-fel till klienten
        return next(new HttpError(error.message || "Could not unlike comment", 500))
    }

}



// ---------------------------- LIKE COMMENT REPLY --------------------------- 
// POST req: api/posts/comments/:commentId/replies/:replyId/like
// PROTECTED

export const likeCommentReply = async (req, res, next) => {
    try {
        const { commentId, replyId } = req.params;
        const userId = req.user.id;

        // Validera ObjectId
        if (!mongoose.Types.ObjectId.isValid(commentId) || !mongoose.Types.ObjectId.isValid(replyId)) {
            return res.status(404).json({ message: "Invalid ID format" });
        }

        // Hitta kommentaren
        const comment = await Comment.findById(commentId);
        if (!comment) {
            return next(new HttpError("Comment not found", 404));
        }

        // Hitta rätt reply i replies-arrayen via Mongoose .id()
        const reply = comment.replies.id(replyId);
        if (!reply) {
            return next(new HttpError("Reply not found", 404));
        }

        // Kolla om användaren redan gillat
        if (reply.likes.includes(userId)) {
            return next(new HttpError("You already like this reply.", 422));
        }

        // Lägg till like och spara dokumentet
        reply.likes.push(userId);
        await comment.save();

        return res.status(200).json({
            message: "Reply liked",
            likesCount: reply.likes.length,
            // reply
        });

    } catch (error) {
        return next(new HttpError(error.message || "Could not like reply", 500));
    }
};


// ---------------------------- UNLIKE COMMENT REPLY --------------------------- 
// DELETE req: api/posts/comments/:commentId/replies/:replyId/unlike
// PROTECTED

export const unlikeCommentReply = async (req, res, next) => {
    try {
        const { commentId, replyId } = req.params;
        const userId = req.user.id;

        // Validera ObjectId
        if (!mongoose.Types.ObjectId.isValid(commentId) || !mongoose.Types.ObjectId.isValid(replyId)) {
            return res.status(404).json({ message: "Invalid ID format" });
        }

        // Hitta kommentaren
        const comment = await Comment.findById(commentId);
        if (!comment) {
            return next(new HttpError("Comment not found", 404));
        }

        // Hitta rätt reply
        const reply = comment.replies.id(replyId);
        if (!reply) {
            return next(new HttpError("Reply not found", 404));
        }

        // Kolla om användaren har gillat
        if (!reply.likes.includes(userId)) {
            return next(new HttpError("You haven't liked this reply.", 422));
        }

        // Ta bort like och spara
        reply.likes.pull(userId);
        await comment.save();

        return res.status(200).json({
            message: "Reply unliked",
            likesCount: reply.likes.length,
            // reply
        });

    } catch (error) {
        return next(new HttpError(error.message || "Could not unlike reply", 500));
    }
};

// ---------------------------- DELETE COMMENT --------------------------- 
// DELETE req: api/posts/comments/:commentId
// PROTECTED

export const deleteComment = async (req, res, next) => {
    try {
        const { commentId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(commentId)) {
            return res.status(404).json({ message: 'Comment Id is not valid' });
        }

        const comment = await Comment.findById(commentId);
        if (!comment) {
            return res.status(404).json({ message: 'Comment not found' });
        }

        if (comment.createdBy.toString() !== req.user.id) {
            return res.status(403).json({ message: 'You cant delete this comment' });
        }

        const postId = comment.post.toString();
        const removedCount = 1 + (comment.replies?.length || 0);

        await Post.findByIdAndUpdate(postId, {
            $pull: { comments: commentId }
        });

        await Comment.findByIdAndDelete(commentId);
        await Notification.deleteMany({ comment: commentId });

        const io = req.app.get('io');
        if (io) {
            io.to(`post:${postId}`).emit('comment:deleted', {
                postId,
                commentId: commentId.toString(),
                removedCount,
            });
        }

        return res.status(200).json({
            message: "Comment deleted successfully",
            commentId: commentId.toString(),
            postId,
            removedCount,
        });
    } catch (error) {
        return next(new HttpError(error.message || "Could not delete comment", 500));
    }
};


// ---------------------------- DELETE COMMENT REPLY --------------------------- 
// DELETE req: api/posts/comments/:commentId/replies/:replyId
// PROTECTED

export const deleteCommentReply = async (req, res, next) => {
    try {
        const { commentId, replyId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(commentId) || !mongoose.Types.ObjectId.isValid(replyId)) {
            return res.status(404).json({ message: "Invalid ID format" });
        }

        const comment = await Comment.findById(commentId);
        if (!comment) {
            return res.status(404).json({ message: "Comment not found" });
        }

        const reply = comment.replies.id(replyId);
        if (!reply) {
            return res.status(404).json({ message: "Reply not found" });
        }

        if (reply.createdBy.toString() !== req.user.id) {
            return res.status(403).json({ message: "You cant delete this reply" });
        }

        const postId = comment.post.toString();

        reply.deleteOne();
        await comment.save();
        await Notification.deleteMany({ replyId });

        const io = req.app.get('io');
        if (io) {
            io.to(`post:${postId}`).emit('comment:replyDeleted', {
                postId,
                commentId: comment._id.toString(),
                replyId: replyId.toString(),
            });
        }

        return res.status(200).json({
            message: "Reply deleted successfully",
            commentId: comment._id.toString(),
            replyId: replyId.toString(),
            postId,
        });
    } catch (error) {
        return next(new HttpError(error.message || "Could not delete reply", 500));
    }
};