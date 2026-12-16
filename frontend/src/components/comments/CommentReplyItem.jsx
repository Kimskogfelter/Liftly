import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import TimeAgo from "react-timeago";
import { FiHeart } from "react-icons/fi";
import ProfileImage from "../users/ProfileImage";
import DeleteCommentModal from "./DeleteCommentModal";
import { handleCommentReplyLikeToggle } from "../../functions/comments/handleCommentReplyLikeToggle";

// Visar ett enskilt svar (reply) under en kommentar med gilla-, svara- och radera-knapp
function CommentReplyItem({
    reply,
    comment,
    currentUser,
    handleReplyToReply,
    onReplyDeleted,
}) {
    const navigate = useNavigate();

    // Normaliserade ID:n för att avgöra inloggningsstatus och om användaren äger svaret
    const currentUserId = String(currentUser?.id || currentUser?._id || "");
    const isAuthenticated = Boolean(currentUserId);
    const replyOwnerId = String(reply.createdBy?._id || reply.createdBy || "");
    const isReplyOwner = Boolean(currentUserId && replyOwnerId === currentUserId);

    // Lokal state för gilla-status, antal likes och bekräftelsemodal för radering
    const [isReplyLiked, setIsReplyLiked] = useState(
        reply.likes?.map(String).includes(currentUserId) || false
    );
    const [replyLikesCount, setReplyLikesCount] = useState(
        reply.likes?.length || 0
    );
    const [showDeleteModal, setShowDeleteModal] = useState(false);

    // Delar upp texten om svaret börjar med en @mention för färgad markering
    const content = reply.content || "";
    const isMention = content.startsWith("@");
    const words = content.split(" ");
    const mentionTag = isMention ? words[0] : "";
    const actualMessage = isMention ? words.slice(1).join(" ") : content;

    // Skickar utloggade användare till /login innan kontokrävande åtgärder körs
    const requireAuth = (action) => {
        if (!isAuthenticated) {
            navigate("/login");
            return;
        }
        action();
    };

    // Öppnar svarsfältet för att svara på detta reply (kräver inloggning)
    const handleReplyClick = () => {
        requireAuth(() => {
            handleReplyToReply(reply);
        });
    };

    // Växlar gilla på svaret (kräver inloggning)
    const handleToggleReplyLike = () => {
        requireAuth(() => {
            handleCommentReplyLikeToggle(
                isReplyLiked,
                setIsReplyLiked,
                setReplyLikesCount,
                comment,
                reply,
                currentUser
            );
        });
    };

    return (
        <>
            <div className="flex items-start gap-2.5 min-w-0">
                {/* Profilbild */}
                <div className="w-6 h-6 rounded-full overflow-hidden object-cover shrink-0 mt-0.5">
                    <ProfileImage profileImage={reply.createdBy?.profileImage} />
                </div>

                {/* Svarstext, användarlänk och åtgärder */}
                <div className="flex-1 min-w-0 text-xs text-gray-800 leading-relaxed wrap-break-word">
                    <Link
                        to={`/users/${reply.createdBy?._id}`}
                        className="font-bold text-black hover:underline mr-1.5 inline-block text-[11px]"
                    >
                        {reply.createdBy?.username}
                    </Link>

                    {isMention && (
                        <span className="font-semibold text-blue-600 mr-1 text-[11px]">
                            {mentionTag}
                        </span>
                    )}

                    <span className="text-xs text-gray-700">{actualMessage}</span>

                    {/* Tid, svara-knapp och ev. radera-knapp för ägaren */}
                    <div className="flex items-center gap-3 text-[9px] text-gray-400 mt-0.5 font-medium">
                        <TimeAgo date={reply.createdAt} />

                        <button
                            type="button"
                            onClick={handleReplyClick}
                            className="hover:text-gray-600 transition-colors cursor-pointer font-semibold"
                        >
                            Reply
                        </button>

                        {isReplyOwner && (
                            <button
                                type="button"
                                onClick={() => setShowDeleteModal(true)}
                                className="hover:text-red-500 transition-colors cursor-pointer font-semibold"
                            >
                                Delete
                            </button>
                        )}
                    </div>
                </div>

                {/* Gilla-knapp och antal likes för svaret */}
                <div className="flex items-center gap-1 shrink-0 pt-0.5">
                    <span
                        className={`text-[9px] font-semibold ${
                            isReplyLiked ? "text-red-500" : "text-gray-500"
                        }`}
                    >
                        {replyLikesCount}
                    </span>

                    <button
                        type="button"
                        className="cursor-pointer transition-transform active:scale-90"
                        onClick={handleToggleReplyLike}
                    >
                        <FiHeart
                            size={11}
                            className={
                                isReplyLiked
                                    ? "fill-red-500 text-red-500"
                                    : "text-gray-500 stroke-[2.2] hover:text-black transition-colors"
                            }
                        />
                    </button>
                </div>
            </div>

            {/* Bekräftelsemodal vid radering av svar */}
            {showDeleteModal && (
                <DeleteCommentModal
                    targetType="reply"
                    commentId={comment._id}
                    replyId={reply._id}
                    onClose={() => setShowDeleteModal(false)}
                    onDeleted={(deletedReplyId) => {
                        if (onReplyDeleted) {
                            onReplyDeleted(deletedReplyId);
                        }
                    }}
                />
            )}
        </>
    );
}

export default CommentReplyItem;