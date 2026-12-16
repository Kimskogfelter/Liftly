import { Capacitor } from '@capacitor/core';
import api from '../../api/axios'; // Importera din anpassade axios-instans med withCredentials
import { getStoredPushToken, clearStoredPushToken } from '../user/registerPushToken';

// Nyckel för native refreshToken i localStorage
const NATIVE_REFRESH_TOKEN_KEY = 'liftlyNativeRefreshToken';

export const logout = async (setCurrentUser, navigate, fcmToken = null) => {
    const pushTokenToRemove = fcmToken || getStoredPushToken();
    const isNative = Capacitor.isNativePlatform();
    const storedNativeRefreshToken = isNative
        ? localStorage.getItem(NATIVE_REFRESH_TOKEN_KEY)
        : null;

    try {
        // 1. Skicka med ev. pushToken (och native refreshToken om det är en native-klient)
        // så backend kan ta bort dem från kontot innan sessionen rensas i MongoDB
        const payload = {
            ...(pushTokenToRemove ? { pushToken: pushTokenToRemove } : {}),
            ...(storedNativeRefreshToken ? { refreshToken: storedNativeRefreshToken } : {}),
        };

        await api.post('/users/logout', payload);
    } catch (error) {
        // console.error("Fel vid utloggning på servern:", error);
    } finally {
        // 2. Rensa lokalt i React och localStorage oavsett vad backend svarade
        clearStoredPushToken();
        localStorage.removeItem(NATIVE_REFRESH_TOKEN_KEY);
        localStorage.removeItem("currentUser");
        setCurrentUser(null);
        navigate("/home");
    }
};