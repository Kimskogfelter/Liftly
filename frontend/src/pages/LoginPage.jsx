import { useState } from 'react';
import { Capacitor } from '@capacitor/core';
import api from '../api/axios';
import { useNavigate, Link } from 'react-router-dom';
import logo from '../assets/images/liftly-logo.png';
import { registerPushToken } from '../functions/user/registerPushToken';

// Nyckel som används i localStorage för att spara användarnamnet om "Remember me" är ikryssat
const REMEMBERED_USERNAME_KEY = "rememberedUsername";
// Nyckel för att spara roterad refreshToken i native-miljö där cross-origin cookies kan utelämnas
const NATIVE_REFRESH_TOKEN_KEY = "liftlyNativeRefreshToken";

function LoginPage({ setCurrentUser }) {
  // Hämtar ev. sparat användarnamn från localStorage vid sidladdning (tom sträng om inget finns)
  const savedUsername = localStorage.getItem(REMEMBERED_USERNAME_KEY) || "";

  // States för formulärfält, "Remember me"-bock, felmeddelande och laddningsstatus
  const [username, setUsername] = useState(savedUsername);
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(Boolean(savedUsername)); // Ikryssad automatiskt om ett sparat namn fanns
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const navigate = useNavigate();

  // Hanterar inloggningsformuläret vid submit
  const loginUser = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");

    try {
      // Tar bort eventuella mellanslag före/efter användarnamnet
      const cleanUsername = username.trim();
      // Kontrollera om appen körs som native-app (Android/iOS via Capacitor)
      const isNative = Capacitor.isNativePlatform();

      // Skickar inloggningsuppgifter till backend
      const response = await api.post(`/users/login`, {
        username: cleanUsername,
        password,
        isNative,
      });

      if (response.status === 200) {
        // Sparar användarnamnet i localStorage om "Remember me" är ikryssat, annars tas det bort
        if (rememberMe) {
          localStorage.setItem(REMEMBERED_USERNAME_KEY, cleanUsername);
        } else {
          localStorage.removeItem(REMEMBERED_USERNAME_KEY);
        }

        // Separera native refreshToken från currentUser-objektet så användardatan hålls ren
        const { refreshToken: nativeRefreshToken, ...userWithoutRefresh } = response.data;
        if (isNative && nativeRefreshToken) {
          localStorage.setItem(NATIVE_REFRESH_TOKEN_KEY, nativeRefreshToken);
        } else {
          localStorage.removeItem(NATIVE_REFRESH_TOKEN_KEY);
        }

        // Sparar inloggad användardata + access token i localStorage och i App-state
        localStorage.setItem("currentUser", JSON.stringify(userWithoutRefresh));
        setCurrentUser(userWithoutRefresh);

        // Registrerar push-token för notiser vid lyckad inloggning
        registerPushToken();
        navigate('/home');
      }
    } catch (err) {
      // Visar felmeddelande från backend eller ett standardmeddelande om något gick fel
      const errorResponse = err.response?.data;
      setError(
        errorResponse?.message ||
          "Your login attempt was unsuccessful. Please check your credentials and try again."
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <section className="flex min-h-screen flex-col items-center justify-center bg-[#0D0D0E] px-4 font-sans text-white">
      {/* Centrerad login-box */}
      <div className="w-full max-w-xs flex flex-col items-center">

        {/* Logotyp & slogan */}
        <div className="mb-14 flex flex-col items-center text-center">
          <img src={logo} alt="Liftly logo" className="h-9 w-auto mb-2 object-contain" />
          <p className="text-sm font-normal text-white tracking-wide">
            Where training meets community
          </p>
        </div>

        {/* Inloggningsformulär */}
        <form onSubmit={loginUser} className="w-full flex flex-col gap-3">
          {/* Användarnamn */}
          <div className="flex flex-col">
            <input
              type="text"
              name="username"
              autoComplete="username"
              placeholder="Username:"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              className="w-full rounded bg-white px-3 py-2 text-xs text-black placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-400"
            />
          </div>

          {/* Lösenord */}
          <div className="flex flex-col">
            <input
              type="password"
              name="password"
              autoComplete="current-password"
              placeholder="Password:"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="w-full rounded bg-white px-3 py-2 text-xs text-black placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-400"
            />
          </div>

          {/* "Remember me"-kryssruta för att komma ihåg användarnamnet lokalt */}
          <label className="inline-flex items-center gap-2 text-xs text-zinc-500 hover:text-white font-medium transition-colors cursor-pointer select-none pt-0.5 w-fit">
            {/* Wrapper som centrerar vår egna SVG-bock ovanpå checkbox-rutan */}
            <span className="relative flex items-center justify-center">
              {/* appearance-none tar bort webbläsarens standardruta så vi kan styla den mörk; "peer" låter SVG:n reagera när den bockas i */}
              <input
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="peer appearance-none h-3.5 w-3.5 rounded-sm border border-zinc-700 bg-zinc-900 checked:bg-zinc-600 checked:border-zinc-500 transition-colors cursor-pointer"
              />
              {/* Vektor-yta (12x12) för bocken; dold tills checkboxen ("peer") är ikryssad och släpper igenom klick */}
              <svg
                viewBox="0 0 12 12"
                fill="none"
                className="pointer-events-none absolute h-2.5 w-2.5 text-white opacity-0 peer-checked:opacity-100 transition-opacity"
              >
                {/* Själva linjen som ritar bocken (✓) mellan tre koordinatpunkter */}
                <path
                  d="M2.5 6L5 8.5L9.5 3.5"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            <span>Remember me</span>
          </label>

          {/* Logga in-knapp */}
          <button
            type="submit"
            disabled={isLoading}
            className="mt-1 w-full rounded bg-[#4A4545] py-2 text-xs font-medium text-white transition-colors hover:bg-[#575151] focus:outline-none focus:ring-1 focus:ring-gray-400 disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isLoading ? "Logging in..." : "Log in"}
          </button>
        </form>

        {/* Felmeddelande vid misslyckad inloggning */}
        {error && (
          <p className="mt-3 text-xs font-semibold text-red-500 bg-red-500/10 px-2 py-1 rounded border border-red-500/20 w-full text-center">
            {error}
          </p>
        )}

        {/* Länk till registrering */}
        <div className="mt-4 text-center">
          <p className="text-xs text-gray-300">
            Don’t have an account?{" "}
            <a href="/register" className="font-semibold text-white hover:underline"> Sign up </a>
          </p>
        </div>

        {/* Länk till glömt lösenord */}
        <div className="flex justify-end mt-1">
          <Link
            to="/forgot-password"
            className="text-xs text-zinc-500 hover:text-white font-medium transition-colors"
          >
            Forgot password?
          </Link>
        </div>

      </div>
    </section>
  );
}

export default LoginPage;