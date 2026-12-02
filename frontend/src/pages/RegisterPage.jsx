import { useRef, useState } from 'react';
import api from '../api/axios';
import { useNavigate, Link } from 'react-router-dom';
import { FaEye, FaEyeSlash } from 'react-icons/fa';
import {
  validatePasswordInput,
  PASSWORD_REQUIREMENTS_TEXT,
} from '../functions/user/passwordValidation';
import logo from '../assets/images/liftly-logo.png';

function RegisterPage() {

  // states for form inputs from user
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [acceptedGDPR, setAcceptedGDPR] = useState(false);
  const [website, setWebsite] = useState(""); // state för honeypot-fältet (för att förhindra bot-registreringar)
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false); // State för laddning under registrering
  const formOpenedAtRef = useRef(Date.now()); // Tidsstämpel när formuläret öppnades
  const navigate = useNavigate();

  // function to handle user registration
  const registerUser = async (e) => {
    e.preventDefault();

    // Validera lösenord och bekräftelselösenord enligt gemensamma regler
    const passwordError = validatePasswordInput(password, confirmPassword);
    if (passwordError) {
      setError(passwordError);
      return;
    }

    if (!acceptedGDPR) {
      // Visa ett felmeddelande i din UI om man försöker registrera utan att kryssa i
      setError("You must accept the GDPR terms to register.");
      return;
    }

    setIsLoading(true);
    setError("");

    try {

      // send registration data to backend (inklusive honeypot och öppningstid)
      const response = await api.post(`/users/register`, {
        username,
        email,
        password,
        confirmPassword,
        website,
        formOpenedAt: formOpenedAtRef.current,
        gdprConsent: { accepted: acceptedGDPR }
      });

      if (response.status === 201) {
        navigate('/login');
      }

    } catch (err) {
      // Hantera fel säkert med ?. så det aldrig kraschar
      const errorMessage =
        err.response?.data?.message ||
        err.response?.data ||
        err.message ||
        "Your registration attempt was unsuccessful. Please check your input and try again.";

      setError(errorMessage);
    } finally {
      setIsLoading(false); // Stäng av laddningsläget oavsett om det lyckas eller misslyckas
    }
  };

  return (
    <section className="flex min-h-screen flex-col items-center justify-center bg-[#0D0D0E] px-4 font-sans text-white">
      {/* Centrerad register-box (låst till 320px bredd) */}
      <div className="w-full max-w-xs flex flex-col items-center">

        {/* Logo & Slogan Container */}
        <div className="mb-14 flex flex-col items-center text-center">
          <img src={logo} alt="Liftly logo" className="h-9 w-auto mb-2 object-contain" />
          <p className="text-sm font-normal text-white tracking-wide">
            Where training meets community
          </p>
          <p className="text-xs font-light text-gray-400 mt-1">
            Join us today!
          </p>
        </div>

        {/* Form Container */}
        <form onSubmit={registerUser} className="w-full flex flex-col gap-3">
          {/* Username */}
          <div className="flex flex-col">
            <input
              type="text"
              placeholder="Username:"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              className="w-full rounded bg-white px-3 py-2 text-xs text-black placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-400"
            />
          </div>

          {/* Email */}
          <div className="flex flex-col">
            <input
              type="email"
              placeholder="Email:"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full rounded bg-white px-3 py-2 text-xs text-black placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-400"
            />
          </div>

          {/* Password */}
          <div className="relative flex flex-col">
            <input
              type={showPassword ? "text" : "password"}
              placeholder="Password:"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="w-full rounded bg-white pl-3 pr-10 py-2 text-xs text-black placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-400"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700 focus:outline-none"
            >
              {showPassword ? <FaEye size={14} /> : <FaEyeSlash size={14} />}
            </button>
          </div>

          {/* Confirm Password */}
          <div className="relative flex flex-col">
            <input
              type={showPassword ? "text" : "password"}
              placeholder="Confirm Password:"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              className="w-full rounded bg-white pl-3 pr-10 py-2 text-xs text-black placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-400"
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-gray-700 focus:outline-none"
            >
              {showPassword ? <FaEye size={14} /> : <FaEyeSlash size={14} />}
            </button>
          </div>

          <p className="text-[11px] text-gray-400 leading-relaxed">
            {PASSWORD_REQUIREMENTS_TEXT}
          </p>

          {/* --- DOLT HONEYPOT-FÄLT (placerat utanför bild i stället för display:none) --- */}
          <div
            aria-hidden="true"
            className="pointer-events-none fixed left-[9999px] top-0 h-0 w-0 overflow-hidden opacity-0"
          >
            <label htmlFor="website">Website</label>
            <input
              type="text"
              id="website"
              name="website"
              value={website}
              onChange={(e) => setWebsite(e.target.value)}
              tabIndex={-1}
              autoComplete="off"
            />
          </div>

          {/* GDPR Checkbox */}
          <div className="flex items-start gap-2.5 my-3">
            <input
              type="checkbox"
              id="gdpr"
              checked={acceptedGDPR}
              onChange={(e) => setAcceptedGDPR(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-zinc-700 bg-zinc-900 text-black focus:ring-zinc-400 cursor-pointer"
            />
            <label htmlFor="gdpr" className="text-xs text-zinc-400 select-none leading-tight">
              I agree that my personal data and workout information can be stored in accordance with the{' '}
              <Link
                to="/privacy"
                className="underline font-semibold text-white hover:text-zinc-200 cursor-pointer"
              >
                Privacy Policy
              </Link>{' '}
              and GDPR.
            </label>
          </div>

          {/* Sign up button */}
          <button
            type="submit"
            disabled={isLoading}
            className="mt-1 w-full rounded bg-[#4A4545] py-2 text-xs font-medium text-white transition-colors hover:bg-[#575151] focus:outline-none focus:ring-1 focus:ring-gray-400 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {isLoading ? "Signing up..." : "Sign up"}
          </button>
        </form>

        {/* Error message */}
        {error && (
          <p className="mt-3 text-xs font-semibold text-red-500 bg-red-500/10 px-2 py-1 rounded border border-red-500/20 w-full text-center">
            {error}
          </p>
        )}

        {/* Login link */}
        <div className="mt-4 text-center">
          <p className="text-xs text-gray-300">
            Already have an account?{/* {" "} renders space between the paragraph and link */}
            {" "}
            <Link to="/login" className="font-semibold text-white hover:underline">
              Login
            </Link>
          </p>
        </div>

      </div>
    </section>
  );
}

export default RegisterPage;