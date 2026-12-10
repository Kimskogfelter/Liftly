import { useState, useEffect, React, useRef, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import api from "../api/axios";
import { getSocket } from "../api/socket";
import ProfileImage from "../components/users/ProfileImage";
import EditProfileImage from "../components/users/EditProfileImage";
import EditProfileModal from "../components/users/EditProfileModal";
import PostFeed from "../components/posts/PostFeed";
import SettingsModal from "../components/users/SettingsModal";
import UserActionsMenu from "../components/users/UserActionsMenu";
import { FollowModal } from "../components/users/FollowModal";
import { handleFollowUserToggle } from "../functions/user/handleFollowUserToggle";
import { FaCamera } from "react-icons/fa";
import { FiSettings, FiMoreHorizontal } from "react-icons/fi";

// Profilsida som visar användarinfo, följ/redigera-knappar och paginerat inläggsflöde
function ProfilePage({ currentUser, setCurrentUser }) {
  const navigate = useNavigate();
  const [error, setError] = useState("");
  const [profileUnavailable, setProfileUnavailable] = useState(false);
  const { userId } = useParams();

  const [targetUser, setTargetUser] = useState(null);
  const [posts, setPosts] = useState([]);

  // Pagineringsstate för användarens inlägg
  const [page, setPage] = useState(1);
  const [hasMorePosts, setHasMorePosts] = useState(true);
  const [loadingMorePosts, setLoadingMorePosts] = useState(false);

  const observer = useRef();

  // State för modaler och menyer på profilsidan
  const [showEditProfileImage, setShowEditProfileImage] = useState(false);
  const [showEditProfileModal, setShowEditProfileModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [showUserMenu, setShowUserMenu] = useState(false);
  const [followModalType, setFollowModalType] = useState(null);

  const myId = String(currentUser?._id || currentUser?.id || "");
  const isAuthenticated = Boolean(myId);

  const isAlreadyFollowing = Boolean(
    targetUser?.followers?.some((item) => {
      const followerId = typeof item === "object" ? item._id || item.id : item;
      return String(followerId || "") === myId;
    })
  );

  const isOwnProfile = Boolean(
    targetUser?._id && myId && String(targetUser._id) === myId
  );

  const isTargetBlocked = Boolean(
    currentUser?.blockedUsers?.some((id) => String(id) === String(userId))
  );

  // Skickar utloggade användare till /login vid kontokrävande klick
  const requireAuth = (action) => {
    if (!isAuthenticated) {
      navigate("/login");
      return;
    }
    action();
  };

  // 1. Hämtar användarinformation för profilen som visas
  const getUserInfo = async () => {
    setProfileUnavailable(false);
    setError("");
    try {
      const response = await api.get(`/users/${userId}`);
      setTargetUser(response.data.user);
    } catch (err) {
      const status = err.response?.status;
      if (status === 403 || status === 404) {
        setTargetUser(null);
        setPosts([]);
        setProfileUnavailable(true);
      } else {
        const errorResponse = err.response?.data;
        setError(errorResponse?.message || "User info could not be fetched.");
      }
    }
  };

  // 2. Hämtar användarens inlägg sida för sida (10 per sida)
  const fetchUserPosts = async (currentPage, isInitialLoad = false) => {
    if (!userId) return;
    setLoadingMorePosts(true);

    try {
      const response = await api.get(`/posts/users/${userId}?page=${currentPage}&limit=10`);
      const { userPosts, hasMore } = response.data;

      setPosts((prev) => (isInitialLoad ? userPosts : [...prev, ...userPosts]));
      setHasMorePosts(hasMore);
    } catch (err) {
      const status = err.response?.status;
      if (status === 403) {
        setTargetUser(null);
        setPosts([]);
        setHasMorePosts(false);
        setProfileUnavailable(true);
      } else if (status !== 404) {
        setError("Posts could not be fetched.");
      } else {
        setHasMorePosts(false);
      }
    } finally {
      setLoadingMorePosts(false);
    }
  };

  // Laddar om profilinfo och första sidan med inlägg när userId i URL:en ändras
  useEffect(() => {
    getUserInfo();
    setPage(1);
    setHasMorePosts(true);
    fetchUserPosts(1, true);
  }, [userId]);

  // Hämtar nästa sida med inlägg när sidnumret ökar (utöver sid 1)
  useEffect(() => {
    if (page > 1) {
      fetchUserPosts(page, false);
    }
  }, [page]);

  // Realtidslyssnare: om profilägaren blockerar besökaren medan hen står på profilen
  useEffect(() => {
    const socket = getSocket();
    if (!socket || !userId) return;

    const handleUserBlocked = (payload) => {
      const blockerId = String(payload?.byUserId || "");
      if (blockerId && blockerId === String(userId)) {
        setTargetUser(null);
        setPosts([]);
        setShowUserMenu(false);
        setFollowModalType(null);
        setProfileUnavailable(true);
      }
    };

    socket.on("user:blocked", handleUserBlocked);
    return () => {
      socket.off("user:blocked", handleUserBlocked);
    };
  }, [userId]);

  // IntersectionObserver för oändlig scroll på sista inlägget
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

  // Uppdaterar redigerat inlägg i listan
  const handleEditPost = (updatedPost) => {
    setPosts(posts.map((post) => (post._id === updatedPost._id ? updatedPost : post)));
  };

  // Tar bort raderat inlägg från listan
  const handleDeletePost = (postId) => {
    setPosts(posts.filter((post) => post._id !== postId));
  };

  // Växlar följ/avfölj (kräver inloggning och blockeringsspärr)
  const handleFollowClick = () => {
    requireAuth(() => {
      if (isTargetBlocked) return;
      handleFollowUserToggle(
        targetUser,
        setTargetUser,
        currentUser,
        setCurrentUser,
        isAlreadyFollowing
      );
    });
  };

  // Öppnar åtgärdsmeny för annan användare (kräver inloggning)
  const handleOpenUserMenu = () => {
    requireAuth(() => {
      setShowUserMenu(true);
    });
  };

  // Uppdaterar profilens inlägg och följarstatus direkt vid blockering/avblockering
  const handleUserBlockSuccess = (blockedUserId, isNowBlocked) => {
    if (isNowBlocked) {
      setPosts([]);
      setHasMorePosts(false);
      setTargetUser((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          followers: (prev.followers || []).filter(
            (item) => String(typeof item === "object" ? item._id || item.id : item) !== myId
          ),
          following: (prev.following || []).filter(
            (item) => String(typeof item === "object" ? item._id || item.id : item) !== myId
          ),
        };
      });
    } else {
      // Om användaren avblockeras direkt från profilsidan hämtar vi inläggen igen
      setPage(1);
      setHasMorePosts(true);
      fetchUserPosts(1, true);
    }
  };

  // Visar tydligt stoppmeddelande om profilen är blockerad eller inte tillgänglig
  if (profileUnavailable) {
    return (
      <section className="flex-1 md:px-6 max-w-4xl mx-auto font-sans text-gray-800 pt-16 xl:pt-6">
        <div className="w-full max-w-md mx-auto bg-white p-8 rounded-xl border border-gray-100 text-center mt-6">
          <h2 className="text-base font-bold text-gray-900">
            Profile is not available
          </h2>
          <p className="text-xs text-gray-500 mt-1.5">
            This account may have been removed or is unavailable to you.
          </p>
          <button
            type="button"
            onClick={() => navigate("/")}
            className="mt-5 px-4 py-2 text-xs font-semibold rounded-md bg-black hover:bg-zinc-800 text-white transition-colors cursor-pointer"
          >
            Back to Home
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="flex-1 md:px-6 max-w-4xl mx-auto font-sans text-gray-800 pt-16 xl:pt-6">
      {error && <div className="bg-red-50 text-red-600 p-3 rounded-lg mb-4 text-sm font-medium">{error}</div>}

      {/* Profilkort med avatar, statistik, bio och åtgärder */}
      <div className="w-full max-w-md mx-auto bg-white p-5 mb-4 font-sans relative">
        {/* Inställningsknapp för egen profil */}
        {isOwnProfile && (
          <button
            type="button"
            onClick={() => setShowSettingsModal(true)}
            className="absolute top-5 right-5 text-gray-400 hover:text-gray-800 transition-colors p-1.5 rounded-full hover:bg-gray-100 cursor-pointer"
            title="Account Settings"
          >
            <FiSettings size={18} />
          </button>
        )}

        {/* Menyknapp för annan användare (kräver inloggning) */}
        {!isOwnProfile && (
          <button
            type="button"
            onClick={handleOpenUserMenu}
            className="absolute top-5 right-5 text-gray-400 hover:text-gray-800 transition-colors p-1.5 rounded-full hover:bg-gray-100 cursor-pointer"
            title="Options"
          >
            <FiMoreHorizontal size={18} />
          </button>
        )}

        {showUserMenu && (
          <UserActionsMenu
            targetUser={targetUser}
            currentUser={currentUser}
            setCurrentUser={setCurrentUser}
            closeMenu={() => setShowUserMenu(false)}
            onBlockSuccess={handleUserBlockSuccess}
          />
        )}

        {/* Övre raden: profilbild, räknare och bio */}
        <div className="flex items-center gap-5">
          <div className="w-20 h-20 md:w-32 md:h-32 shrink-0 rounded-full overflow-hidden border border-gray-100">
            {isOwnProfile ? (
              <div className="relative group cursor-pointer w-full h-full" onClick={() => setShowEditProfileImage(true)}>
                <ProfileImage profileImage={targetUser?.profileImage} />
                <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity text-white text-xs">
                  <FaCamera size={14} />
                </div>
              </div>
            ) : (
              <div className="w-20 h-20 md:w-32 md:h-32 shrink-0 rounded-full overflow-hidden border border-gray-100">
                <ProfileImage profileImage={targetUser?.profileImage} />
              </div>
            )}
          </div>

          {showEditProfileImage && (
            <EditProfileImage getUserInfo={getUserInfo} currentUser={currentUser} setCurrentUser={setCurrentUser} onClose={() => setShowEditProfileImage(false)} />
          )}

          <div className="flex-1 space-y-3 text-left min-w-0 pr-6">
            <div className="flex items-center justify-between gap-3 w-full">
              <h2 className="text-base md:text-lg font-bold text-black tracking-wide leading-none truncate">
                {targetUser?.username || "Username"}
              </h2>
            </div>

            <div className="flex items-center gap-4 text-xs text-gray-600">
              <div>
                <span className="font-bold text-black text-sm">{targetUser?.posts?.length || 0}</span> posts
              </div>
              <div className="cursor-pointer" onClick={() => setFollowModalType("followers")}>
                <span className="font-bold text-black text-sm">{targetUser?.followers?.length || 0}</span> followers
              </div>
              <div className="cursor-pointer" onClick={() => setFollowModalType("following")}>
                <span className="font-bold text-black text-sm">{targetUser?.following?.length || 0}</span> following
              </div>
            </div>

            <p className="text-gray-700 text-xs leading-relaxed max-w-xs pt-0.5">
              {targetUser?.profileBio || "No bio yet."}
            </p>

            {showEditProfileModal && (
              <EditProfileModal getUserInfo={getUserInfo} currentUser={currentUser} setCurrentUser={setCurrentUser} onClose={() => setShowEditProfileModal(false)} />
            )}
          </div>
        </div>

        {/* Knapp-rad: "Edit profile" för egen profil, utgråad "Blocked" eller "Follow"/"Following" för andra */}
        <div className="mt-4 w-full">
          {isOwnProfile ? (
            <button
              type="button"
              onClick={() => setShowEditProfileModal(true)}
              className="w-full py-1.5 text-xs font-semibold rounded-md transition-all cursor-pointer bg-gray-100 hover:bg-gray-200 text-black border border-gray-300/80 shadow-xs"
            >
              Edit profile
            </button>
          ) : isTargetBlocked ? (
            <button
              type="button"
              disabled
              className="w-full py-1.5 text-xs font-semibold rounded-md bg-gray-100 text-gray-400 border border-gray-200 cursor-not-allowed"
            >
              Blocked
            </button>
          ) : (
            <button
              type="button"
              onClick={handleFollowClick}
              className={`w-full py-1.5 text-xs font-semibold rounded-md transition-all cursor-pointer ${
                isAlreadyFollowing
                  ? "bg-gray-100 hover:bg-gray-200 text-black border border-gray-300"
                  : "bg-black hover:bg-zinc-800 text-white"
              }`}
            >
              {isAlreadyFollowing ? "Following" : "Follow"}
            </button>
          )}
        </div>

        {/* Externa sociala länkar */}
        {targetUser?.socialLinks && (
          <div className="flex items-center gap-2 md:gap-3 mt-4 pt-3 border-t border-gray-100/60">
            {targetUser.socialLinks.instagram && (
              <a
                href={`https://instagram.com/${targetUser.socialLinks.instagram}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1.5 md:px-3.5 md:py-1.5 rounded-full bg-pink-50 text-pink-600 border border-pink-100 hover:bg-pink-100 transition-all shrink-0"
              >
                <svg className="w-4 h-4 text-pink-500 shrink-0" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
                </svg>
                <span className="hidden md:inline">@{targetUser.socialLinks.instagram}</span>
              </a>
            )}

            {targetUser.socialLinks.tiktok && (
              <a
                href={`https://tiktok.com/@${targetUser.socialLinks.tiktok}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1.5 md:px-3.5 md:py-1.5 rounded-full bg-gray-100 text-gray-900 border border-gray-200 hover:bg-gray-200 transition-all shrink-0"
              >
                <svg className="w-4 h-4 text-gray-900 shrink-0" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.98-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.82.56-1.31 1.56-1.27 2.56.02.82.43 1.62 1.1 2.08.79.57 1.84.7 2.76.42 1.05-.3 1.83-1.22 1.96-2.3.06-1.58.04-3.16.04-4.74V.02z" />
                </svg>
                <span className="hidden md:inline">@{targetUser.socialLinks.tiktok}</span>
              </a>
            )}

            {targetUser.socialLinks.youtube && (
              <a
                href={`https://youtube.com/@${targetUser.socialLinks.youtube}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1.5 md:px-3.5 md:py-1.5 rounded-full bg-red-50 text-red-600 border border-red-100 hover:bg-red-100 transition-all shrink-0"
              >
                <svg className="w-4 h-4 text-red-600 shrink-0" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />
                </svg>
                <span className="hidden md:inline">@{targetUser.socialLinks.youtube}</span>
              </a>
            )}
          </div>
        )}
      </div>

      {/* Användarens inläggsflöde */}
      <div>
        {isTargetBlocked ? (
          <div className="max-w-md mx-auto text-center py-10 px-4 bg-gray-50 rounded-xl border border-gray-100">
            <p className="text-sm font-semibold text-gray-800">You have blocked @{targetUser?.username}</p>
            <p className="text-xs text-gray-500 mt-1">
              Unblock this user from the menu (•••) above or in Settings to see their posts again.
            </p>
          </div>
        ) : (
          <PostFeed
            posts={posts}
            currentUser={currentUser}
            setCurrentUser={setCurrentUser}
            handleEditPost={handleEditPost}
            handleDeletePost={handleDeletePost}
            layout="grid-3x3"
            lastPostElementRef={lastPostElementRef}
            loadingMorePosts={loadingMorePosts}
            hasMorePosts={hasMorePosts}
          />
        )}
      </div>

      <FollowModal
        currentUser={currentUser}
        setCurrentUser={setCurrentUser}
        userId={targetUser?._id}
        username={targetUser?.username}
        followersCount={targetUser?.followers?.length}
        followingCount={targetUser?.following?.length}
        type={followModalType}
        isOpen={Boolean(followModalType)}
        onClose={() => setFollowModalType(null)}
      />

      {showSettingsModal && (
        <SettingsModal
          onClose={() => setShowSettingsModal(false)}
          currentUser={currentUser}
          setCurrentUser={setCurrentUser}
          getUserInfo={getUserInfo}
        />
      )}
    </section>
  );
}

export default ProfilePage;