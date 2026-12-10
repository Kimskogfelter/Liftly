import { User } from "../models/userModel.js";

// Hämtar alla blockerade användar-ID:n åt båda håll (både dem jag blockerat och dem som blockerat mig)
export const getBlockedUserIds = async (userId) => {
    if (!userId) return [];

    const [currentUser, blockedByUsers] = await Promise.all([
        User.findById(userId).select("blockedUsers"),
        User.find({ blockedUsers: userId }).select("_id")
    ]);

    const ids = new Set([
        ...(currentUser?.blockedUsers || []).map((id) => id.toString()),
        ...blockedByUsers.map((u) => u._id.toString())
    ]);

    return Array.from(ids);
};

// Filtrerar bort kommentarer och svar (replies) från blockerade användare på enskilda kommentarer
export const filterBlockedComments = (comments, blockedIds = []) => {
    if (!Array.isArray(comments) || blockedIds.length === 0) return comments;
    const blockedSet = new Set(blockedIds.map((id) => id.toString()));

    return comments
        .filter((comment) => {
            const commentAuthorId = comment?.createdBy?._id || comment?.createdBy;
            return !commentAuthorId || !blockedSet.has(commentAuthorId.toString());
        })
        .map((comment) => {
            const commentObj = typeof comment.toObject === "function" ? comment.toObject() : { ...comment };
            if (!Array.isArray(commentObj.replies)) return commentObj;

            return {
                ...commentObj,
                replies: commentObj.replies.filter((reply) => {
                    const replyAuthorId = reply?.createdBy?._id || reply?.createdBy;
                    return !replyAuthorId || !blockedSet.has(replyAuthorId.toString());
                })
            };
        });
};

// Tar bort kommentarer och svar (replies) från blockerade användare på populerade inlägg
export const sanitizePostsComments = (posts, blockedIds = []) => {
    if (!Array.isArray(posts) || blockedIds.length === 0) return posts;

    return posts.map((post) => {
        const postObj = typeof post.toObject === "function" ? post.toObject() : { ...post };
        if (Array.isArray(postObj.comments)) {
            postObj.comments = filterBlockedComments(postObj.comments, blockedIds);
        }
        return postObj;
    });
};