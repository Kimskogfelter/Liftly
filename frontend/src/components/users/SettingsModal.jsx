import React, { useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import ContactModal from "./ContactModal";
import DeleteAccountModal from "./DeleteAccountModal";
import EditAccountModal from "./EditAccountModal";
import ChangePasswordModal from "./ChangePasswordModal";
import BlockedUsersModal from "./BlockedUsersModal";
import { FiUser, FiLock, FiTrash2, FiX, FiMail, FiShield, FiLogOut, FiSlash } from "react-icons/fi";
import { logout } from "../../functions/user/logout";
import { getIosModalTopBorderStyle } from "../../functions/iosSafeArea";

function SettingsModal({ onClose, currentUser, setCurrentUser, getUserInfo }) {
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showContactModal, setShowContactModal] = useState(false);
  const [showEditAccountModal, setShowEditAccountModal] = useState(false);
  const [showChangePasswordModal, setShowChangePasswordModal] = useState(false);
  const [showBlockedUsersModal, setShowBlockedUsersModal] = useState(false);
  const navigate = useNavigate();

  const backdropClasses =
    "fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/40 backdrop-blur-md p-0 sm:p-4 overflow-y-auto animate-in fade-in duration-200";

  const handleLogoutClick = async () => {
    onClose();
    await logout(setCurrentUser, navigate);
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
              Account Settings
            </h3>
            <p className="text-xs text-gray-500 mt-0.5 text-left">
              Manage your preferences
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

        {/* Huvudmeny */}
        <div className="flex flex-col gap-2 my-2">

          {/* Edit Account Details (Användarnamn & E-post) */}
          <button
            type="button"
            onClick={() => setShowEditAccountModal(true)}
            className="w-full flex items-center justify-between p-3.5 bg-gray-50 hover:bg-gray-100 rounded-lg transition-colors text-left cursor-pointer group"
          >
            <div className="flex items-center gap-3">
              <div className="p-2 bg-white rounded-xl shadow-xs text-gray-700 group-hover:scale-105 transition-transform">
                <FiUser size={16} />
              </div>
              <div>
                <p className="text-xs font-bold text-gray-800">Account Details</p>
                <p className="text-[10px] text-gray-400">
                  Update your username and email address
                </p>
              </div>
            </div>
          </button>

          {/* Change Password */}
          <button
            type="button"
            onClick={() => setShowChangePasswordModal(true)}
            className="w-full flex items-center justify-between p-3.5 bg-gray-50 hover:bg-gray-100 rounded-lg transition-colors text-left cursor-pointer group"
          >
            <div className="flex items-center gap-3">
              <div className="p-2 bg-white rounded-xl shadow-xs text-gray-700 group-hover:scale-105 transition-transform">
                <FiLock size={16} />
              </div>
              <div>
                <p className="text-xs font-bold text-gray-800">Change Password</p>
                <p className="text-[10px] text-gray-400">
                  Update your password securely
                </p>
              </div>
            </div>
          </button>

          {/* Blocked Users */}
          <button
            type="button"
            onClick={() => setShowBlockedUsersModal(true)}
            className="w-full flex items-center justify-between p-3.5 bg-gray-50 hover:bg-gray-100 rounded-lg transition-colors text-left cursor-pointer group"
          >
            <div className="flex items-center gap-3">
              <div className="p-2 bg-white rounded-xl shadow-xs text-gray-700 group-hover:scale-105 transition-transform">
                <FiSlash size={16} />
              </div>
              <div>
                <p className="text-xs font-bold text-gray-800">Blocked Users</p>
                <p className="text-[10px] text-gray-400">
                  View and unblock accounts you have blocked
                </p>
              </div>
            </div>
          </button>

          {/* Contact & Feedback */}
          <button
            type="button"
            onClick={() => setShowContactModal(true)}
            className="w-full flex items-center justify-between p-3.5 bg-gray-50 hover:bg-gray-100 rounded-lg transition-colors text-left cursor-pointer group"
          >
            <div className="flex items-center gap-3">
              <div className="p-2 bg-white rounded-xl shadow-xs text-gray-700 group-hover:scale-105 transition-transform">
                <FiMail size={16} />
              </div>
              <div>
                <p className="text-xs font-bold text-gray-800">Contact & Feedback</p>
                <p className="text-[10px] text-gray-400">
                  Report bugs, share ideas or collaborations
                </p>
              </div>
            </div>
          </button>

          {/* Privacy Policy */}
          <button
            type="button"
            onClick={() => {
              navigate("/privacy");
              onClose();
            }}
            className="w-full flex items-center justify-between p-3.5 bg-gray-50 hover:bg-gray-100 rounded-lg transition-colors text-left cursor-pointer group"
          >
            <div className="flex items-center gap-3">
              <div className="p-2 bg-white rounded-xl shadow-xs text-gray-700 group-hover:scale-105 transition-transform">
                <FiShield size={16} />
              </div>
              <div>
                <p className="text-xs font-bold text-gray-800">Privacy Policy</p>
                <p className="text-[10px] text-gray-400">
                  Read our data protection and GDPR terms
                </p>
              </div>
            </div>
          </button>

          {/* Delete Account */}
          <button
            type="button"
            onClick={() => setShowDeleteModal(true)}
            className="w-full flex items-center justify-between p-3.5 bg-gray-50 hover:bg-gray-100 rounded-lg transition-colors text-left cursor-pointer group"
          >
            <div className="flex items-center gap-3">
              <div className="p-2 bg-white rounded-xl shadow-xs text-gray-700 group-hover:scale-105 transition-transform">
                <FiTrash2 size={16} />
              </div>
              <div>
                <p className="text-xs font-bold text-gray-800">Delete Account</p>
                <p className="text-[10px] text-gray-400">
                  Permanently remove your account and data
                </p>
              </div>
            </div>
          </button>

          {/* Log out */}
          <button
            type="button"
            onClick={handleLogoutClick}
            className="w-full flex items-center justify-between p-3.5 bg-gray-50 hover:bg-gray-100 rounded-lg transition-colors text-left cursor-pointer group"
          >
            <div className="flex items-center gap-3">
              <div className="p-2 bg-white rounded-xl shadow-xs text-gray-700 group-hover:scale-105 transition-transform">
                <FiLogOut size={16} />
              </div>
              <div>
                <p className="text-xs font-bold text-gray-800">Log out</p>
                <p className="text-[10px] text-gray-400">
                  Sign out of your account
                </p>
              </div>
            </div>
          </button>
        </div>
      </div>

      {/* Modaler som renderas vid behov */}

      {showEditAccountModal && (
        <EditAccountModal
          onClose={() => setShowEditAccountModal(false)}
          currentUser={currentUser}
          setCurrentUser={setCurrentUser}
          getUserInfo={getUserInfo}
        />
      )}

      {showChangePasswordModal && (
        <ChangePasswordModal onClose={() => setShowChangePasswordModal(false)} />
      )}

      {showBlockedUsersModal && (
        <BlockedUsersModal
          onClose={() => setShowBlockedUsersModal(false)}
          currentUser={currentUser}
          setCurrentUser={setCurrentUser}
          getUserInfo={getUserInfo}
        />
      )}

      {showContactModal && (
        <ContactModal onClose={() => setShowContactModal(false)} />
      )}

      {showDeleteModal && (
        <DeleteAccountModal
          onClose={() => setShowDeleteModal(false)}
          currentUser={currentUser}
          setCurrentUser={setCurrentUser}
        />
      )}
    </div>,
    document.body
  );
}

export default SettingsModal;