import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { FiX } from "react-icons/fi";
import api from "../../api/axios";
import ProfileImage from "./ProfileImage";
import { getIosModalTopBorderStyle } from "../../functions/iosSafeArea";

function BlockedUsersModal({ onClose, currentUser, setCurrentUser, getUserInfo }) {
  const [blockedUsers, setBlockedUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [unblockingId, setUnblockingId] = useState(null);
  const [error, setError] = useState("");

  const backdropClasses =
    "fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/40 backdrop-blur-md p-0 sm:p-4 overflow-y-auto animate-in fade-in duration-200";

  useEffect(() => {
    let isMounted = true;

    const fetchBlocked = async () => {
      setLoading(true);
      setError("");
      try {
        const res = await api.get("/users/blocked");
        if (isMounted) {
          setBlockedUsers(res.data?.blockedUsers || []);
        }
      } catch (err) {
        if (isMounted) {
          setError(err.response?.data?.message || "Could not load blocked users.");
        }
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchBlocked();
    return () => {
      isMounted = false;
    };
  }, []);

  const handleUnblock = async (userId) => {
    if (!userId || unblockingId) return;
    const idStr = String(userId);
    setUnblockingId(idStr);
    setError("");

    try {
      const res = await api.delete(`/users/${idStr}/unblock`);
      setBlockedUsers((prev) => prev.filter((u) => String(u._id || u.id) !== idStr));

      setCurrentUser?.((prev) => ({
        ...prev,
        blockedUsers:
          res.data?.blockedUsers ??
          (prev?.blockedUsers || []).filter((id) => String(id) !== idStr),
      }));

      getUserInfo?.();
    } catch (err) {
      setError(err.response?.data?.message || "Could not unblock user.");
    } finally {
      setUnblockingId(null);
    }
  };

  return createPortal(
    <div className={backdropClasses} onClick={onClose}>
      <div
        style={getIosModalTopBorderStyle()}
        className="w-full min-h-screen sm:min-h-0 sm:max-w-sm bg-white rounded-none sm:rounded-lg p-5 pt-4 sm:p-6 text-gray-800 relative animate-in zoom-in-95 duration-150 shadow-none sm:shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-base font-bold tracking-tight text-left text-gray-900">
              Blocked Users
            </h3>
            <p className="text-xs text-gray-500 mt-0.5 text-left">
              Accounts whose posts and comments are hidden
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
          >
            <FiX size={18} />
          </button>
        </div>

        {error && (
          <div className="bg-red-50 text-red-600 p-2.5 rounded-lg mb-3 text-xs font-medium">
            {error}
          </div>
        )}

        {loading ? (
          <p className="text-xs text-gray-400 py-8 text-center">Loading blocked users...</p>
        ) : blockedUsers.length === 0 ? (
          <div className="py-8 text-center">
            <p className="text-xs font-semibold text-gray-700">No blocked users</p>
            <p className="text-[11px] text-gray-400 mt-1">
              You haven&apos;t blocked anyone yet.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-2 max-h-80 overflow-y-auto my-2">
            {blockedUsers.map((user) => {
              const id = String(user._id || user.id);
              const isBusy = unblockingId === id;

              return (
                <div
                  key={id}
                  className="flex items-center justify-between gap-3 p-3 bg-gray-50 rounded-lg"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-full overflow-hidden shrink-0 border border-gray-200 bg-white">
                      <ProfileImage profileImage={user.profileImage} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-gray-900 truncate">
                        @{user.username}
                      </p>
                      {user.profileBio && (
                        <p className="text-[10px] text-gray-400 truncate">
                          {user.profileBio}
                        </p>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => handleUnblock(id)}
                    className="px-3 py-1.5 text-[11px] font-semibold rounded-md bg-white hover:bg-gray-100 text-gray-800 border border-gray-200 transition-colors cursor-pointer shrink-0 disabled:opacity-50"
                  >
                    {isBusy ? "..." : "Unblock"}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}

export default BlockedUsersModal;