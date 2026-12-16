import React, { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { getSocket } from "../../api/socket";
import { handlePostLikeToggle } from "../../functions/posts/handlePostLikeToggle";
import { handleSavePost } from "../../functions/posts/handleSavePost";
import { createSpotifyEmbedUrl } from "../../functions/spotify/spotify";
import FullsizeImageModal from "./FullsizeImageModal";
import PostCalendarShare from "./PostCalendarShare";
import PostWorkoutSessionShare from "./PostWorkoutSessionShare";
import PostWorkoutTemplateShare from "./PostWorkoutTemplateShare";
import PostHeader from "./PostHeader";
import PostMedia from "./PostMedia";
import PostRecipe from "./PostRecipe";
import PostFooter from "./PostFooter";

// ============================================================================
// HJÄLPFUNKTIONER FÖR TID, KOMMENTARER OCH SPARNINGAR
// ============================================================================

// Kortformaterar tidsenheter till t.ex. "5m", "2h" eller "3d"
const customTimeFormatter = (value, unit) => {
    const unitMap = {
        second: "s",
        minute: "m",
        hour: "h",
        day: "d",
        week: "w",
        month: "mo",
        year: "y",
    };
    return `${value}${unitMap[unit] || unit.charAt(0)}`;
};

// Räknar ihop både huvudkommentarer och alla svar i listan
const calcCommentsTotal = (commentsArr) =>
    (commentsArr || []).reduce(
        (total, comment) =>
            total +
            1 +
            (comment && typeof comment === "object" ? comment.replies?.length || 0 : 0),
        0
    );

// Hämtar antal sparningar från fältet som backend använder
const getInitialSavesCount = (postObj) =>
    typeof postObj?.savesCount === "number"
        ? postObj.savesCount
        : Array.isArray(postObj?.savedBy)
            ? postObj.savedBy.length
            : 0;

// ============================================================================
// HUVUDKOMPONENT: POSTCARD
// ============================================================================
function PostCard({ post, currentUser, setCurrentUser, handleEditPost, handleDeletePost, getSavedPosts, isDetailView }) {
    // Användar- och inläggs-ID normaliserade till strängar för säkra jämförelser
    const currentUserId = String(currentUser?.id || currentUser?._id || "");
    const isAuthenticated = Boolean(currentUserId);
    const postId = String(post?._id || "");
    const navigate = useNavigate();

    // ------------------------------------------------------------------------
    // STATE: GILLA, SPARA, KOMMENTARER & MENYER
    // ------------------------------------------------------------------------
    const [showPostActions, setShowPostActions] = useState(false);
    const [isTogglingLike, setIsTogglingLike] = useState(false);

    const [likesCount, setLikesCount] = useState(post.likes?.length || 0);
    const [isLiked, setIsLiked] = useState(
        Boolean(currentUserId && post.likes?.map(String).includes(currentUserId))
    );
    const [isSaved, setIsSaved] = useState(
        currentUser?.savedPosts?.map(String).includes(postId) || false
    );
    const [savesCount, setSavesCount] = useState(() => getInitialSavesCount(post));
    const [commentsCount, setCommentsCount] = useState(() =>
        calcCommentsTotal(post.comments)
    );

    // Sparar tidsstämpel för senaste lokala like-klick för att undvika snabb överskrivning
    const lastLocalLikeActionRef = useRef(0);

    // ------------------------------------------------------------------------
    // STATE: MEDIA & SPOTIFY
    // ------------------------------------------------------------------------
    const [fullsizeImage, setFullsizeImage] = useState(null);
    const spotifyEmbedUrl = post.spotifyUrl ? createSpotifyEmbedUrl(post.spotifyUrl) : null;
    const [currentMediaIndex, setCurrentMediaIndex] = useState(0);

    const hasMedia = post.media && post.media.length > 0;
    const currentMediaUrl = hasMedia ? post.media[currentMediaIndex] : "";
    const isVideo = currentMediaUrl.match(/\.(mp4|mov|webm|mkv|avi)$/i) || currentMediaUrl.includes("/video/upload/");

    // ------------------------------------------------------------------------
    // SYNK AV PROPS TILL LOKALT STATE
    // ------------------------------------------------------------------------

    // Synkar antal likes och om användaren gillar när inlägg eller inloggad användare byts
    useEffect(() => {
        if (!postId) return;
        setLikesCount(post.likes?.length || 0);
        setIsLiked(Boolean(currentUserId && post.likes?.map(String).includes(currentUserId)));
    }, [postId, currentUserId]);

    // Uppdaterar likes från post-props om inget lokalt like-klick skett precis nyss (< 1.5s)
    useEffect(() => {
        if (!postId || !Array.isArray(post.likes)) return;
        const msSinceLocalClick = Date.now() - lastLocalLikeActionRef.current;
        if (msSinceLocalClick < 1500) return;

        setLikesCount(post.likes.length);
        setIsLiked(Boolean(currentUserId && post.likes?.map(String).includes(currentUserId)));
    }, [post.likes, postId, currentUserId]);

    // Synkar sparräknaren när inlägget uppdateras utifrån
    useEffect(() => {
        if (!postId) return;
        setSavesCount(getInitialSavesCount(post));
    }, [postId, post.savesCount, post.savedBy]);

    // Uppdaterar totalt antal kommentarer (inkl. svar) när post.comments ändras
    useEffect(() => {
        if (!postId || !Array.isArray(post.comments)) return;
        setCommentsCount(calcCommentsTotal(post.comments));
    }, [post.comments, postId]);

    // Synkar sparad-markering när användarens sparade inlägg uppdateras
    useEffect(() => {
        setIsSaved(currentUser?.savedPosts?.map(String).includes(postId) || false);
    }, [currentUser?.savedPosts, postId]);

    // ------------------------------------------------------------------------
    // REALTIME: SOCKET.IO-LYSSNARE FÖR INLÄGGET
    // ------------------------------------------------------------------------
    useEffect(() => {
        if (!postId) return;
        const socket = getSocket();

        socket.emit("joinPost", postId);

        const handleLiked = (payload) => {
            if (String(payload?.postId) !== postId) return;

            if (typeof payload.likesCount === "number") {
                setLikesCount(payload.likesCount);
            }
            if (currentUserId && String(payload.userId) === currentUserId) {
                setIsLiked(true);
            }
        };

        const handleUnliked = (payload) => {
            if (String(payload?.postId) !== postId) return;

            if (typeof payload.likesCount === "number") {
                setLikesCount(payload.likesCount);
            }
            if (currentUserId && String(payload.userId) === currentUserId) {
                setIsLiked(false);
            }
        };

        const handleSaved = (payload) => {
            if (String(payload?.postId) !== postId) return;

            if (typeof payload.savesCount === "number") {
                setSavesCount(payload.savesCount);
            }
            if (currentUserId && String(payload.userId) === currentUserId) {
                setIsSaved(true);
            }
        };

        const handleUnsaved = (payload) => {
            if (String(payload?.postId) !== postId) return;

            if (typeof payload.savesCount === "number") {
                setSavesCount(payload.savesCount);
            }
            if (currentUserId && String(payload.userId) === currentUserId) {
                setIsSaved(false);
            }
        };

        const handleCommentCreated = (payload) => {
            if (String(payload?.postId) !== postId) return;
            setCommentsCount((prev) => prev + 1);
        };

        const handleCommentReplied = (payload) => {
            if (String(payload?.postId) !== postId) return;
            setCommentsCount((prev) => prev + 1);
        };

        const handleCommentDeleted = (payload) => {
            if (String(payload?.postId) !== postId) return;
            const step = typeof payload?.removedCount === "number" ? payload.removedCount : 1;
            setCommentsCount((prev) => Math.max(0, prev - step));
        };

        const handleCommentReplyDeleted = (payload) => {
            if (String(payload?.postId) !== postId) return;
            setCommentsCount((prev) => Math.max(0, prev - 1));
        };

        socket.on("post:liked", handleLiked);
        socket.on("post:unliked", handleUnliked);
        socket.on("post:saved", handleSaved);
        socket.on("post:unsaved", handleUnsaved);
        socket.on("comment:created", handleCommentCreated);
        socket.on("comment:replied", handleCommentReplied);
        socket.on("comment:deleted", handleCommentDeleted);
        socket.on("comment:replyDeleted", handleCommentReplyDeleted);

        // Lämnar inläggets rum och städar bort lyssnare vid unmount eller byte av inlägg
        return () => {
            socket.emit("leavePost", postId);
            socket.off("post:liked", handleLiked);
            socket.off("post:unliked", handleUnliked);
            socket.off("post:saved", handleSaved);
            socket.off("post:unsaved", handleUnsaved);
            socket.off("comment:created", handleCommentCreated);
            socket.off("comment:replied", handleCommentReplied);
            socket.off("comment:deleted", handleCommentDeleted);
            socket.off("comment:replyDeleted", handleCommentReplyDeleted);
        };
    }, [postId, currentUserId]);

    // ------------------------------------------------------------------------
    // HÄNDELSEHANTERARE: NAVIGATION, MEDIA, GILLA & SPARA
    // ------------------------------------------------------------------------

    // Öppnar inläggets detaljvy
    const handleCardClick = () => {
        navigate(`/posts/${post._id}`);
    };

    // Bläddrar framåt/bakåt bland inläggets bilder
    const handleNextMedia = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (post.media && currentMediaIndex < post.media.length - 1) {
            setCurrentMediaIndex(currentMediaIndex + 1);
        }
    };

    const handlePrevMedia = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (currentMediaIndex > 0) {
            setCurrentMediaIndex(currentMediaIndex - 1);
        }
    };

    // Skickar utloggade användare till /login innan åtgärden körs
    const requireAuth = (action) => {
        if (!isAuthenticated) {
            navigate("/login");
            return;
        }
        action();
    };

    // Hanterar gilla-klick (kräver inloggning)
    const onLikeClick = () => {
        requireAuth(() => {
            lastLocalLikeActionRef.current = Date.now();
            handlePostLikeToggle(
                isLiked,
                setIsLiked,
                setLikesCount,
                post,
                currentUser,
                isTogglingLike,
                setIsTogglingLike
            );
        });
    };

    // Hanterar spara-klick (kräver inloggning) och uppdaterar sparräknaren
    const onSaveClick = () => {
        requireAuth(async () => {
            const prevCount = savesCount;
            const nextSaved = !isSaved;
            setSavesCount((prev) => Math.max(0, prev + (nextSaved ? 1 : -1)));

            try {
                const result = await handleSavePost(
                    isSaved,
                    setIsSaved,
                    post,
                    currentUser,
                    setCurrentUser,
                    getSavedPosts
                );

                if (typeof result?.savesCount === "number") {
                    setSavesCount(result.savesCount);
                } else if (typeof result?.post?.savesCount === "number") {
                    setSavesCount(result.post.savesCount);
                }
            } catch {
                setSavesCount(prevCount);
            }
        });
    };

    // Huvudbadge i header visar alltid enbart huvudkategorin
    const displayCategory = post.category || "General";

    // Specifik underkategori/genre visas på samma rad som hashtaggarna (ej "Other")
    const hasSpecificGenre =
        Boolean(post.subCategory) &&
        post.subCategory.trim().toLowerCase() !== "other" &&
        post.subCategory !== post.category;

    // ------------------------------------------------------------------------
    // RENDERING
    // ------------------------------------------------------------------------
    return (
        <>
            <section className="w-full max-w-lg mx-auto bg-white rounded-lg shadow-sm border border-gray-100 p-4 font-sans text-gray-800 my-3 relative h-auto flex flex-col justify-between">
                <div>
                    {/* 1. Header: avsändare, kategori och åtgärdsmeny */}
                    <PostHeader
                        post={post}
                        currentUser={currentUser}
                        displayCategory={displayCategory}
                        showPostActions={showPostActions}
                        setShowPostActions={setShowPostActions}
                        handleEditPost={handleEditPost}
                        handleDeletePost={handleDeletePost}
                        customTimeFormatter={customTimeFormatter}
                        requireAuth={requireAuth}
                    />

                    {/* 2. Klickbar inläggsyta (öppnar detaljvyn om vi inte redan är där) */}
                    <div
                        onClick={!isDetailView ? handleCardClick : undefined}
                        className={`block group text-left ${!isDetailView ? "cursor-pointer transition-opacity hover:opacity-95" : ""}`}
                    >
                        {/* 2a. Bilder / video */}
                        <PostMedia
                            hasMedia={hasMedia}
                            isVideo={isVideo}
                            currentMediaUrl={currentMediaUrl}
                            currentMediaIndex={currentMediaIndex}
                            post={post}
                            isDetailView={isDetailView}
                            handlePrevMedia={handlePrevMedia}
                            handleNextMedia={handleNextMedia}
                            setFullsizeImage={setFullsizeImage}
                        />

                        {/* 2b. Brödtext, eventuell specifik genre och hashtags */}
                        <div className="mb-2 px-0.5 space-y-1">
                            <p className={`${isDetailView ? "" : "line-clamp-2 overflow-hidden"} text-xs text-gray-800 font-normal leading-relaxed whitespace-pre-wrap`}>
                                {post.content}
                            </p>

                            {(hasSpecificGenre || (post.hashtags && post.hashtags.length > 0)) && (
                                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                                    {hasSpecificGenre && (
                                        <span className="inline-flex items-center text-[11px] font-medium text-zinc-600 bg-zinc-100 px-2 py-0.5 rounded-md">
                                            {post.subCategory}
                                        </span>
                                    )}

                                    {post.hashtags?.map((hashtag, index) => {
                                        const cleanTag = hashtag.startsWith('#') ? hashtag.slice(1) : hashtag;
                                        const displayTag = hashtag.startsWith('#') ? hashtag : `#${hashtag}`;

                                        return (
                                            <Link
                                                key={index}
                                                to={`/hashtag/${cleanTag}`}
                                                onClick={(e) => e.stopPropagation()}
                                                className="text-xs font-semibold text-gray-500 hover:text-black hover:underline cursor-pointer"
                                            >
                                                {displayTag}
                                            </Link>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        {/* 2c. Valfria delade block: recept, kalender, slutförd session & träningsmall */}
                        <PostRecipe recipe={post.recipe} isDetailView={isDetailView} />

                        <PostCalendarShare calendarShare={post.calendarShare} />

                        <PostWorkoutSessionShare workoutShare={post.workoutShare} />

                        <PostWorkoutTemplateShare
                            workoutTemplate={post.workoutTemplate}
                            postId={post._id}
                            currentUser={currentUser}
                        />
                    </div>

                    {/* 3. Valfri Spotify-spelare */}
                    {spotifyEmbedUrl && (
                        <div className="mt-2 mb-2 overflow-hidden rounded-lg border border-gray-100 shadow-2xs">
                            <iframe
                                src={spotifyEmbedUrl}
                                width="100%"
                                height="80"
                                frameBorder="0"
                                allow="encrypted-media"
                                className="w-full block"
                            />
                        </div>
                    )}
                </div>

                {/* 4. Footer: gilla, kommentarer och spara inlägg */}
                <PostFooter
                    post={post}
                    currentUser={currentUser}
                    setCurrentUser={setCurrentUser}
                    isLiked={isLiked}
                    setIsLiked={setIsLiked}
                    likesCount={likesCount}
                    setLikesCount={setLikesCount}
                    isSaved={isSaved}
                    setIsSaved={setIsSaved}
                    savesCount={savesCount}
                    commentsCount={commentsCount}
                    handlePostLikeToggle={onLikeClick}
                    handleSavePost={onSaveClick}
                    getSavedPosts={getSavedPosts}
                />

                {/* Fullskärmsvisning för vald bild */}
                {fullsizeImage && (
                    <FullsizeImageModal imageUrl={fullsizeImage} onClose={() => setFullsizeImage(null)} />
                )}
            </section>
        </>
    );
}

export default PostCard;