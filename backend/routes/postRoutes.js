import { Router } from 'express';
import { createPost, getPost, getPosts, getUserPosts, getFollowingPosts, getCategoryPosts, getHashtagPosts, savePost, unsavePost, likePost, unlikePost, reportPost, updatePost, deletePost } from '../controllers/postController.js';
import { createComment, getComment, getComments, replyComment,  likeComment, unlikeComment, likeCommentReply, unlikeCommentReply, deleteComment, deleteCommentReply } from '../controllers/commentController.js';
import { authMiddleware, optionalAuthMiddleware } from '../middleware/authMiddleware.js';
import { upload } from '../middleware/cloudinaryUpload.js'

// create router
export const postRouter = Router();


// ---------------------------- post routes SUBROUTES --------------------------- 
postRouter.post('/create', authMiddleware, upload.array("media", 10), createPost)
postRouter.get('/users/:userId', optionalAuthMiddleware, getUserPosts); // Public route so logged-out visitors can view a user's posts on shared profile links (no authMiddleware)
postRouter.get('/following',authMiddleware, getFollowingPosts)
postRouter.get('/category',authMiddleware, getCategoryPosts)
postRouter.get('/hashtag',authMiddleware, getHashtagPosts)
postRouter.get('/', optionalAuthMiddleware, getPosts); // Public route so home page can fetch and display all posts for visitors

postRouter.post('/:postId/save', authMiddleware, savePost)
postRouter.delete('/:postId/unsave', authMiddleware, unsavePost)

postRouter.post('/:postId/like',authMiddleware, likePost)
postRouter.delete('/:postId/unlike',authMiddleware, unlikePost)

postRouter.post('/:postId/report', authMiddleware, reportPost)

postRouter.patch('/:postId/update', authMiddleware, updatePost) 


// ---------------------------- comment routes ---------------------------

postRouter.post('/:postId/comments/create', authMiddleware, createComment)
postRouter.get('/:postId/comments',authMiddleware, getComments)
postRouter.get('/comments/:commentId',authMiddleware, getComment)
postRouter.delete('/comments/:commentId',authMiddleware, deleteComment)

postRouter.post('/comments/:commentId/like', authMiddleware, likeComment) 
postRouter.delete('/comments/:commentId/unlike', authMiddleware, unlikeComment)

postRouter.post("/comments/:commentId/reply", authMiddleware, replyComment);
postRouter.delete('/comments/:commentId/replies/:replyId', authMiddleware, deleteCommentReply)

postRouter.post('/comments/:commentId/replies/:replyId/like', authMiddleware, likeCommentReply) 
postRouter.delete('/comments/:commentId/replies/:replyId/unlike', authMiddleware, unlikeCommentReply)

// ---------------------------- post routes GENERIC ---------------------------

postRouter.get('/:postId', optionalAuthMiddleware, getPost); // Public route so logged-out visitors can view shared single-post links (no authMiddleware)
postRouter.delete('/:postId',authMiddleware, deletePost)