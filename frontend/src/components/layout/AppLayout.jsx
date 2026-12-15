import Navbar from "./Navbar";
import CreatePostModal from "../posts/CreatePostModal";
import NotificationModal from "../notifications/NotificationModal";
import { useState, useEffect } from "react";
import { Outlet, useNavigate } from "react-router-dom";
import api from "../../api/axios";
import { createAppSocket, disconnectAppSocket } from "../../api/socket";
import { Capacitor } from "@capacitor/core";

function AppLayout({ currentUser, setCurrentUser }) {
    const [showCreatePost, setShowCreatePost] = useState(false);
    const [showNotifications, setShowNotifications] = useState(false);
    const [notifications, setNotifications] = useState([]);
    const [unreadCount, setUnreadCount] = useState(0);
    const navigate = useNavigate();
    const isIOS = Capacitor.getPlatform() === "ios";

    const handleOpenCreatePost = () => {
        if (!currentUser) {
            navigate("/login");
        } else {
            setShowCreatePost(true);
        }
    };

    const handleOpenNotifications = () => {
        if (!currentUser) {
            navigate("/login");
        } else {
            setShowNotifications(true);
        }
    };

    useEffect(() => {
        if (!currentUser) {
            disconnectAppSocket();
            return;
        }

        api.get("/notifications")
            .then((res) => {
                setNotifications(res.data);
                const unread = res.data.filter((n) => !n.read).length;
                setUnreadCount(unread);
            })
            .catch((err) => {
                console.log("Kunde inte hämta notiser", err.message, err.config?.baseURL);
            });

        const userId = currentUser.id || currentUser._id;
        const socket = createAppSocket(userId);

        const handleNewNotification = (newNotif) => {
            setNotifications((prev) => [newNotif, ...prev]);
            setUnreadCount((prev) => prev + 1);
        };

        const handleNotificationRead = ({ notificationId }) => {
            if (!notificationId) return;
            setNotifications((prev) => {
                const updated = prev.map((n) =>
                    String(n._id) === String(notificationId) ? { ...n, read: true } : n
                );
                setUnreadCount(updated.filter((n) => !n.read).length);
                return updated;
            });
        };

        const handleNotificationReadAll = () => {
            setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
            setUnreadCount(0);
        };

        socket.on("newNotification", handleNewNotification);
        socket.on("notification:read", handleNotificationRead);
        socket.on("notification:readAll", handleNotificationReadAll);

        return () => {
            socket.off("newNotification", handleNewNotification);
            socket.off("notification:read", handleNotificationRead);
            socket.off("notification:readAll", handleNotificationReadAll);
        };
    }, [currentUser]);

    return (
        <div className="flex min-h-screen flex-col">
            <Navbar
                currentUser={currentUser}
                setCurrentUser={setCurrentUser}
                unreadCount={unreadCount}
                onOpenCreatePost={handleOpenCreatePost}
                onOpenNotifications={handleOpenNotifications}
            />

            {showCreatePost && (
                <CreatePostModal
                    currentUser={currentUser}
                    onClose={() => setShowCreatePost(false)}
                />
            )}

            {showNotifications && (
                <NotificationModal
                    currentUser={currentUser}
                    notifications={notifications}
                    setNotifications={setNotifications}
                    unreadCount={unreadCount}
                    setUnreadCount={setUnreadCount}
                    onClose={() => setShowNotifications(false)}
                />
            )}

            <main
                style={
                    isIOS
                        ? { paddingTop: "max(env(safe-area-inset-top), 44px)" }
                        : undefined
                }
                className="flex-1"
            >
                <Outlet />
            </main>
        </div>
    );
}

export default AppLayout;