import { Capacitor } from "@capacitor/core";
import { PushNotifications } from "@capacitor/push-notifications";

const PENDING_PUSH_ROUTE_KEY = "liftly_pending_push_route";
const PENDING_PUSH_COMMENT_KEY = "liftly_pending_push_comment";
const PENDING_PUSH_NOTIFICATION_KEY = "liftly_pending_push_notification";

let pendingRouteMemory = null;
let pendingCommentMemory = null;
let pendingNotificationMemory = null;
const listeners = new Set();

const notifyListeners = (payload) => {
    listeners.forEach((cb) => cb(payload));
};

export const setPendingPushDestination = ({ route, commentId = null, notificationId = null }) => {
    if (!route || typeof route !== "string" || !route.startsWith("/")) return;

    pendingRouteMemory = route;
    pendingCommentMemory = commentId || null;
    pendingNotificationMemory = notificationId || null;

    try {
        sessionStorage.setItem(PENDING_PUSH_ROUTE_KEY, route);

        if (commentId) {
            sessionStorage.setItem(PENDING_PUSH_COMMENT_KEY, String(commentId));
        } else {
            sessionStorage.removeItem(PENDING_PUSH_COMMENT_KEY);
        }

        if (notificationId) {
            sessionStorage.setItem(PENDING_PUSH_NOTIFICATION_KEY, String(notificationId));
        } else {
            sessionStorage.removeItem(PENDING_PUSH_NOTIFICATION_KEY);
        }
    } catch {
        // Ignorera om sessionStorage inte är tillgängligt
    }

    notifyListeners({
        route,
        commentId: pendingCommentMemory,
        notificationId: pendingNotificationMemory,
    });
};

export const getPendingPushDestination = () => {
    let route = pendingRouteMemory;
    let commentId = pendingCommentMemory;
    let notificationId = pendingNotificationMemory;

    try {
        if (!route) {
            route = sessionStorage.getItem(PENDING_PUSH_ROUTE_KEY);
            if (route) pendingRouteMemory = route;
        }
        if (!commentId) {
            commentId = sessionStorage.getItem(PENDING_PUSH_COMMENT_KEY);
            if (commentId) pendingCommentMemory = commentId;
        }
        if (!notificationId) {
            notificationId = sessionStorage.getItem(PENDING_PUSH_NOTIFICATION_KEY);
            if (notificationId) pendingNotificationMemory = notificationId;
        }
    } catch {
        // Ignorera
    }

    if (!route) return null;
    return {
        route,
        commentId: commentId || null,
        notificationId: notificationId || null,
    };
};

export const clearPendingPushDestination = () => {
    pendingRouteMemory = null;
    pendingCommentMemory = null;
    pendingNotificationMemory = null;
    try {
        sessionStorage.removeItem(PENDING_PUSH_ROUTE_KEY);
        sessionStorage.removeItem(PENDING_PUSH_COMMENT_KEY);
        sessionStorage.removeItem(PENDING_PUSH_NOTIFICATION_KEY);
    } catch {
        // Ignorera
    }
};

export const subscribePendingPushDestination = (callback) => {
    listeners.add(callback);
    return () => listeners.delete(callback);
};

export const resolvePushDestination = (data = {}) => {
    const commentId = data.commentId ? String(data.commentId) : "";
    const replyId = data.replyId ? String(data.replyId) : "";
    const notificationId = data.notificationId ? String(data.notificationId) : null;

    const buildPostUrl = (postId) => {
        const params = new URLSearchParams();
        if (commentId) params.set("commentId", commentId);
        if (replyId) params.set("replyId", replyId);
        const query = params.toString();
        return query ? `/posts/${postId}?${query}` : `/posts/${postId}`;
    };

    if (typeof data.route === "string" && data.route.startsWith("/")) {
        if (data.route.startsWith("/posts/") && !data.route.includes("?") && (commentId || replyId)) {
            const postId = data.route.replace("/posts/", "").split("/")[0];
            return {
                route: buildPostUrl(postId),
                commentId: commentId || null,
                notificationId,
            };
        }
        return {
            route: data.route,
            commentId: commentId || null,
            notificationId,
        };
    }

    if (data.postId) {
        return {
            route: buildPostUrl(String(data.postId)),
            commentId: commentId || null,
            notificationId,
        };
    }

    if (data.userId || data.senderId) {
        return {
            route: `/users/${data.userId || data.senderId}`,
            commentId: null,
            notificationId,
        };
    }

    return {
        route: "/home",
        commentId: null,
        notificationId,
    };
};

let pushActionListenerRegistered = false;

export const initPushActionListener = async () => {
    if (!Capacitor.isNativePlatform() || pushActionListenerRegistered) return;
    pushActionListenerRegistered = true;

    await PushNotifications.addListener("pushNotificationActionPerformed", (event) => {
        const data = event?.notification?.data || {};
        const destination = resolvePushDestination(data);
        setPendingPushDestination(destination);
    });
};