import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { Capacitor } from "@capacitor/core";
import api from "../api/axios";
import { getSocket } from "../api/socket";
import PostFeed from "../components/posts/PostFeed";
import { filterBlockedPosts, isUserBlocked } from "../functions/user/blockFilter";

function HomePage({ currentUser, setCurrentUser }) {
  const isIOS = Capacitor.getPlatform() === "ios";
  const [posts, setPosts] = useState([]);
  const [followingPosts, setFollowingPosts] = useState([]);
  const [blockedByIds, setBlockedByIds] = useState([]);
  const [activeTab, setActiveTab] = useState("posts");
  const [error, setError] = useState("");

  // Paginerings-states (används för infinite scroll när 'page' ökar)
  const [page, setPage] = useState(1);
  const [hasMorePosts, setHasMorePosts] = useState(true);
  const [loadingMorePosts, setLoadingMorePosts] = useState(false);

  const observer = useRef();

  const fetchPosts = useCallback(
    async (currentPage, isInitialLoad = false) => {
      setLoadingMorePosts(true);
      if (isInitialLoad) {
        setError("");
      }

      try {
        if (activeTab === "posts") {
          const response = await api.get(`/posts?page=${currentPage}&limit=10`);
          const { posts: newPosts, hasMore } = response.data;

          setPosts((prev) => (isInitialLoad ? newPosts : [...prev, ...newPosts]));
          setHasMorePosts(Boolean(hasMore));
        } else if (activeTab === "following" && currentUser) {
          const response = await api.get(`/posts/following?page=${currentPage}&limit=10`);
          const { followingPosts: newPosts, hasMore } = response.data;

          setFollowingPosts((prev) =>
            isInitialLoad ? newPosts : [...prev, ...newPosts]
          );
          setHasMorePosts(Boolean(hasMore));
        }
      } catch (err) {
        if (err.response?.status !== 404) {
          setError("Posts could not be fetched.");
        } else {
          setHasMorePosts(false);
          if (isInitialLoad && activeTab === "posts") {
            setPosts([]);
          }
        }
      } finally {
        setLoadingMorePosts(false);
      }
    },
    [activeTab, currentUser]
  );

  // Ladda första sidan vid flikbyte och när ett nytt inlägg skapats lokalt
  useEffect(() => {
    setPage(1);
    setHasMorePosts(true);
    fetchPosts(1, true);

    const handleNewPost = () => {
      setPage(1);
      setHasMorePosts(true);
      fetchPosts(1, true);
    };

    window.addEventListener("postCreated", handleNewPost);
    return () => window.removeEventListener("postCreated", handleNewPost);
  }, [fetchPosts]);

  // Realtidslyssnare för inlägg och blockeringar via Socket.IO
  useEffect(() => {
    const socket = getSocket();

    const handleSocketPostCreated = (newPost) => {
      if (!newPost?._id) return;

      const creator = newPost.createdBy?._id || newPost.createdBy;
      const creatorId = String(creator || "");

      // Ignorera inlägg från konton du blockerat eller konton som blockerat dig
      if (isUserBlocked(creatorId, currentUser) || blockedByIds.includes(creatorId)) {
        return;
      }

      setPosts((prev) =>
        prev.some((p) => String(p._id) === String(newPost._id))
          ? prev
          : [newPost, ...prev]
      );

      const followingIds = (currentUser?.following || []).map((id) =>
        String(id._id || id)
      );

      if (followingIds.includes(creatorId)) {
        setFollowingPosts((prev) =>
          prev.some((p) => String(p._id) === String(newPost._id))
            ? prev
            : [newPost, ...prev]
        );
      }
    };

    const handleSocketPostUpdated = (updatedPost) => {
      if (!updatedPost?._id) return;

      setPosts((prev) =>
        prev.map((p) =>
          String(p._id) === String(updatedPost._id) ? updatedPost : p
        )
      );

      setFollowingPosts((prev) =>
        prev.map((p) =>
          String(p._id) === String(updatedPost._id) ? updatedPost : p
        )
      );
    };

    const handleSocketPostDeleted = (payload) => {
      const deletedId = String(
        payload?.postId || payload?._id || payload || ""
      );
      if (!deletedId) return;

      setPosts((prev) => prev.filter((p) => String(p._id) !== deletedId));
      setFollowingPosts((prev) =>
        prev.filter((p) => String(p._id) !== deletedId)
      );
    };

    // Rensar omedelbart inlägg i flödet om någon blockerar dig i realtid
    const handleUserBlocked = (payload) => {
      const blockerId = String(payload?.byUserId || "");
      if (!blockerId) return;

      setBlockedByIds((prev) =>
        prev.includes(blockerId) ? prev : [...prev, blockerId]
      );
      setPosts((prev) =>
        prev.filter((p) => String(p.createdBy?._id || p.createdBy) !== blockerId)
      );
      setFollowingPosts((prev) =>
        prev.filter((p) => String(p.createdBy?._id || p.createdBy) !== blockerId)
      );
    };

    socket.on("post:created", handleSocketPostCreated);
    socket.on("post:updated", handleSocketPostUpdated);
    socket.on("post:deleted", handleSocketPostDeleted);
    socket.on("user:blocked", handleUserBlocked);

    return () => {
      socket.off("post:created", handleSocketPostCreated);
      socket.off("post:updated", handleSocketPostUpdated);
      socket.off("post:deleted", handleSocketPostDeleted);
      socket.off("user:blocked", handleUserBlocked);
    };
  }, [currentUser, blockedByIds]);

  // Hämta fler inlägg när 'page' ökar (infinite scroll)
  useEffect(() => {
    if (page > 1) {
      fetchPosts(page, false);
    }
  }, [page, fetchPosts]);

  // Ref-callback som kopplas till det sista elementet i PostFeed
  const lastPostElementRef = useCallback(
    (node) => {
      if (loadingMorePosts) return;
      if (observer.current) observer.current.disconnect();

      observer.current = new IntersectionObserver((entries) => {
        if (entries[0].isIntersecting && hasMorePosts) {
          setPage((prevPage) => prevPage + 1);
        }
      });

      if (node) observer.current.observe(node);
    },
    [loadingMorePosts, hasMorePosts]
  );

  const handleEditPost = (updatedPost) => {
    setPosts((prev) =>
      prev.map((post) => (post._id === updatedPost._id ? updatedPost : post))
    );
    setFollowingPosts((prev) =>
      prev.map((post) => (post._id === updatedPost._id ? updatedPost : post))
    );
  };

  const handleDeletePost = (postId) => {
    setPosts((prev) => prev.filter((post) => post._id !== postId));
    setFollowingPosts((prev) =>
      prev.filter((post) => post._id !== postId)
    );
  };

  const visibleFollowingPosts = useMemo(
    () =>
      filterBlockedPosts(followingPosts, currentUser).filter(
        (p) => !blockedByIds.includes(String(p.createdBy?._id || p.createdBy))
      ),
    [followingPosts, currentUser, blockedByIds]
  );

  const visibleFeedPosts = useMemo(
    () =>
      activeTab === "posts"
        ? filterBlockedPosts(posts, currentUser).filter(
            (p) => !blockedByIds.includes(String(p.createdBy?._id || p.createdBy))
          )
        : visibleFollowingPosts,
    [activeTab, posts, visibleFollowingPosts, currentUser, blockedByIds]
  );

  return (
    <section
      style={
        isIOS
          ? { paddingTop: "calc(max(env(safe-area-inset-top), 44px) + 3.5rem)" }
          : undefined
      }
      className={`flex-1 max-w-2xl mx-auto pb-10 min-h-screen xl:pt-0 ${
        isIOS ? "" : "pt-14"
      }`}
    >
      {/* TABS */}
      <div
        style={
          isIOS
            ? { top: "calc(max(env(safe-area-inset-top), 44px) + 3.5rem)" }
            : undefined
        }
        className={`sticky bg-white/95 z-30 pt-4 xl:pt-0 mb-6 xl:mb-6 border-b border-gray-100 ${
          isIOS ? "" : "top-14 xl:top-0 bg-white/80 backdrop-blur-md"
        }`}
      >
        <div className="max-w-2xl mx-auto flex">
          <button
            onClick={() => setActiveTab("posts")}
            className={`flex-1 py-3 text-xs font-bold transition-all border-b-2 text-center cursor-pointer ${
              activeTab === "posts"
                ? "border-gray-800 text-gray-800"
                : "border-transparent text-gray-400 hover:text-gray-600"
            }`}
          >
            All
          </button>

          <button
            onClick={() => setActiveTab("following")}
            className={`flex-1 py-3 text-xs font-bold transition-all border-b-2 text-center cursor-pointer ${
              activeTab === "following"
                ? "border-gray-800 text-gray-800"
                : "border-transparent text-gray-400 hover:text-gray-600"
            }`}
          >
            Following
          </button>
        </div>
      </div>

      {error && (
        <p className="text-red-500 text-xs text-center mb-4">{error}</p>
      )}

      {/* FEED CONTENT */}
      {activeTab === "following" && !currentUser ? (
        <div className="text-center mt-10 pt-5">
          <p className="text-gray-400 text-sm mb-2">
            Log in to see posts from people you follow.
          </p>
        </div>
      ) : activeTab === "following" &&
        visibleFollowingPosts.length === 0 &&
        !loadingMorePosts ? (
        <p className="text-gray-400 text-sm text-center mt-10 pt-5">
          No posts from users you follow yet.
        </p>
      ) : (
        <PostFeed
          posts={visibleFeedPosts}
          currentUser={currentUser}
          setCurrentUser={setCurrentUser}
          handleEditPost={handleEditPost}
          handleDeletePost={handleDeletePost}
          layout="list"
          lastPostElementRef={lastPostElementRef}
          loadingMorePosts={loadingMorePosts}
          hasMorePosts={hasMorePosts}
        />
      )}
    </section>
  );
}

export default HomePage;