import React, { useState } from "react";
import { createPortal } from "react-dom";
import { FiFlag, FiSlash, FiX } from "react-icons/fi";
import ReportUserModal from "./ReportUserModal";
import api from "../../api/axios";

function UserActionsMenu({ targetUser, currentUser, setCurrentUser, closeMenu, onBlockSuccess }) {
    const [showReportUserModal, setShowReportUserModal] = useState(false);
    const [showConfirmBlock, setShowConfirmBlock] = useState(false);
    const [loadingBlock, setLoadingBlock] = useState(false);
    const [feedbackError, setFeedbackError] = useState("");

    const backdropClasses = "fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-md p-4 animate-in fade-in duration-200";

    const targetId = String(targetUser?._id || targetUser?.id || "");
    const isBlocked = Boolean(
        currentUser?.blockedUsers?.some((id) => String(id) === targetId)
    );

    const handleConfirmToggleBlock = async () => {
        if (!targetId || loadingBlock) return;
        setLoadingBlock(true);
        setFeedbackError("");

        try {
            if (isBlocked) {
                const res = await api.delete(`/users/${targetId}/unblock`);
                setCurrentUser?.((prev) => ({
                    ...prev,
                    blockedUsers:
                        res.data?.blockedUsers ??
                        (prev?.blockedUsers || []).filter((id) => String(id) !== targetId),
                }));
                onBlockSuccess?.(targetId, false);
            } else {
                const res = await api.post(`/users/${targetId}/block`);
                setCurrentUser?.((prev) => ({
                    ...prev,
                    blockedUsers:
                        res.data?.blockedUsers ??
                        [...new Set([...(prev?.blockedUsers || []), targetId])],
                    following: (prev?.following || []).filter((id) => String(id) !== targetId),
                    followers: (prev?.followers || []).filter((id) => String(id) !== targetId),
                }));
                onBlockSuccess?.(targetId, true);
            }

            setShowConfirmBlock(false);
            closeMenu();
        } catch (err) {
            setFeedbackError(err.response?.data?.message || "Could not update block status.");
        } finally {
            setLoadingBlock(false);
        }
    };

    return (
        <>
            {/* 1. Huvudmenyn (Profile Options) */}
            {!showReportUserModal && !showConfirmBlock && createPortal(
                <div
                    className={backdropClasses}
                    onClick={closeMenu}
                >
                    <div
                        className="w-full max-w-sm bg-white rounded-lg p-6 text-gray-800 relative animate-in zoom-in-95 duration-150 shadow-xl"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between mb-4">
                            <div>
                                <h3 className="text-base font-bold text-gray-900 tracking-tight">
                                    Profile Options
                                </h3>
                                <p className="text-xs text-gray-500 mt-0.5">
                                    Actions for @{targetUser?.username}
                                </p>
                            </div>
                            <button
                                type="button"
                                onClick={closeMenu}
                                className="p-1.5 rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
                            >
                                <FiX size={18} />
                            </button>
                        </div>

                        <div className="flex flex-col gap-2 my-2">
                            <button
                                type="button"
                                onClick={() => setShowReportUserModal(true)}
                                className="w-full flex items-center justify-between p-3.5 bg-gray-50 hover:bg-gray-100 rounded-lg transition-colors text-left cursor-pointer group"
                            >
                                <div className="flex items-center gap-3">
                                    <div className="p-2 bg-white rounded-lg shadow-xs text-gray-700 group-hover:scale-105 transition-transform">
                                        <FiFlag size={16} />
                                    </div>
                                    <div>
                                        <p className="text-xs font-bold text-gray-800">Report User</p>
                                        <p className="text-[10px] text-gray-400">Flag inappropriate profile</p>
                                    </div>
                                </div>
                            </button>

                            <button
                                type="button"
                                onClick={() => {
                                    setFeedbackError("");
                                    setShowConfirmBlock(true);
                                }}
                                className="w-full flex items-center justify-between p-3.5 bg-gray-50 hover:bg-gray-100 rounded-lg transition-colors text-left cursor-pointer group"
                            >
                                <div className="flex items-center gap-3">
                                    <div className="p-2 bg-white rounded-lg shadow-xs text-gray-700 group-hover:scale-105 transition-transform">
                                        <FiSlash size={16} />
                                    </div>
                                    <div>
                                        <p className="text-xs font-bold text-gray-800">
                                            {isBlocked ? "Unblock User" : "Block User"}
                                        </p>
                                        <p className="text-[10px] text-gray-400">
                                            {isBlocked
                                                ? "Allow this user to appear again"
                                                : "Hide their posts and comments"}
                                        </p>
                                    </div>
                                </div>
                            </button>
                        </div>
                    </div>
                </div>,
                document.body
            )}

            {/* 2. Bekräftelseruta före blockering/avblockering */}
            {showConfirmBlock && createPortal(
                <div
                    className={backdropClasses}
                    onClick={() => !loadingBlock && setShowConfirmBlock(false)}
                >
                    <div
                        className="w-full max-w-sm bg-white rounded-lg p-6 text-gray-800 relative animate-in zoom-in-95 duration-150 shadow-xl text-center"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <h3 className="text-base font-bold text-gray-900 tracking-tight">
                            {isBlocked
                                ? `Unblock @${targetUser?.username}?`
                                : `Block @${targetUser?.username}?`}
                        </h3>

                        <p className="text-xs text-gray-500 leading-relaxed mt-2.5">
                            {isBlocked
                                ? "Their posts and comments will become visible in your feeds again. You will not automatically follow each other."
                                : "Their posts and comments will be hidden from your feeds, and any mutual follows will be removed. They will not be notified that you blocked them."}
                        </p>

                        {feedbackError && (
                            <p className="text-xs text-red-600 bg-red-50 p-2.5 rounded-lg mt-3 font-medium">
                                {feedbackError}
                            </p>
                        )}

                        <div className="grid grid-cols-2 gap-2.5 mt-5">
                            <button
                                type="button"
                                disabled={loadingBlock}
                                onClick={() => setShowConfirmBlock(false)}
                                className="w-full py-2.5 px-4 rounded-xl text-xs font-semibold bg-gray-100 hover:bg-gray-200 text-gray-800 transition-colors cursor-pointer disabled:opacity-50"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={loadingBlock}
                                onClick={handleConfirmToggleBlock}
                                className={`w-full py-2.5 px-4 rounded-xl text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                                    isBlocked
                                        ? "bg-black hover:bg-zinc-800 text-white"
                                        : "bg-red-600 hover:bg-red-700 text-white"
                                }`}
                            >
                                {loadingBlock
                                    ? "Please wait..."
                                    : isBlocked
                                    ? "Unblock"
                                    : "Block"}
                            </button>
                        </div>
                    </div>
                </div>,
                document.body
            )}

            {/* 3. Report-modal */}
            <ReportUserModal
                isOpen={showReportUserModal}
                userId={targetUser?._id}
                username={targetUser?.username}
                onClose={() => {
                    setShowReportUserModal(false);
                    closeMenu();
                }}
            />
        </>
    );
}

export default UserActionsMenu;