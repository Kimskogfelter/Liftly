import { useState, useRef, useEffect } from "react";
import { useNavigate, useLocation, Link } from "react-router-dom";
import { CiSearch } from "react-icons/ci";
import { FiHome, FiBookmark, FiPlusSquare, FiLogOut, FiChevronDown, FiBell } from "react-icons/fi";
import { IoBarbellOutline } from "react-icons/io5";
import logo from '../../assets/images/liftly-logo.png';
import ProfileImage from "../users/ProfileImage";
import { Capacitor } from "@capacitor/core";

// Navigation i mobil och desktop med kategorifilter, aktiv sidmarkering och auth-läge
function Navbar({ currentUser, onOpenCreatePost, onOpenNotifications, unreadCount }) {
  const navigate = useNavigate();
  const location = useLocation();
  const currentPath = location.pathname;
  const isIOS = Capacitor.getPlatform() === "ios";

  // Användar-ID och profilsökväg: skickar till /login om användaren är utloggad
  const currentUserId = currentUser?.id || currentUser?._id;
  const profilePath = currentUserId ? `/users/${currentUserId}` : "/login";

  // Undersidor som hör till Training & Health-hubben (justera vid behov efter App.jsx)
  const trainingPaths = [
    "/training",
    "/workouts",
    "/calendar",
    "/activityCalendar",
    "/foodLog",
    "/food-log",
    "/foodlog",
  ];

  // Aktiv rutt-kontroll för mobil- och desktopmenyn
  const isHomeActive = currentPath === "/home" || currentPath === "/";
  const isSavedActive = currentPath === "/savedPosts";
  const isTrainingActive = trainingPaths.some((path) =>
    currentPath.toLowerCase().startsWith(path.toLowerCase())
  );
  const isProfileActive = Boolean(currentUserId && currentPath === `/users/${currentUserId}`);
  const isSearchActive = currentPath === "/search";
  const isCategoryActive = currentPath.startsWith("/category");

  // State för mobilens kategoridropdown
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [expandedCategory, setExpandedCategory] = useState(null);

  // State för desktopens kategoridropdown
  const [isDesktopDropdownOpen, setIsDesktopDropdownOpen] = useState(false);
  const [expandedDesktopCategory, setExpandedDesktopCategory] = useState(null);

  const dropdownRef = useRef(null);
  const desktopDropdownRef = useRef(null);

  // Stänger öppna kategorimenyer vid klick utanför respektive dropdown
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsDropdownOpen(false);
        setExpandedCategory(null);
      }
      if (desktopDropdownRef.current && !desktopDropdownRef.current.contains(event.target)) {
        setIsDesktopDropdownOpen(false);
        setExpandedDesktopCategory(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);

    // Städar bort global muslyssnare när komponenten avmonteras
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Stänger menyn och navigerar till vald kategori eller startsida
  const handleSelect = (category, subCategory = null, isDesktop = false) => {
    if (isDesktop) {
      setIsDesktopDropdownOpen(false);
      setExpandedDesktopCategory(null);
    } else {
      setIsDropdownOpen(false);
      setExpandedCategory(null);
    }

    if (category === "All") {
      navigate("/home");
    } else if (subCategory) {
      // URL-koda underkategorin så tecken som "&" i "Lunch & Dinner" inte tolkas som query-avgränsare
      navigate(`/category/${encodeURIComponent(category)}?sub=${encodeURIComponent(subCategory)}`);
    } else {
      navigate(`/category/${encodeURIComponent(category)}`);
    }
  };

  // Återanvändbar kategorimeny för både mobil och desktop
  const renderCategoryMenu = (isDesktop = false) => {
    const setExp = isDesktop ? setExpandedDesktopCategory : setExpandedCategory;
    const expVal = isDesktop ? expandedDesktopCategory : expandedCategory;

    const standardButtonStyle = "w-full text-left px-3.5 py-1.5 hover:bg-zinc-800 transition-colors text-zinc-300 hover:text-white cursor-pointer";
    const accordionStyle = "w-full text-left px-3.5 py-1.5 hover:bg-zinc-800 transition-colors flex items-center justify-between cursor-pointer text-zinc-300 hover:text-white";

    return (
      <div className="absolute left-0 top-full mt-1 w-52 bg-zinc-900 border border-zinc-800 rounded-xl shadow-2xl py-1 z-50 text-xs text-zinc-300 max-h-72 overflow-y-auto [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-track]:bg-transparent [&::-webkit-scrollbar-thumb]:bg-zinc-700 [&::-webkit-scrollbar-thumb]:rounded-full">

        <button
          type="button"
          onClick={() => handleSelect("All", null, isDesktop)}
          className={`${standardButtonStyle} font-semibold`}
        >
          All
        </button>

        <button
          type="button"
          onClick={() => handleSelect("General", null, isDesktop)}
          className={standardButtonStyle}
        >
          General
        </button>

        {/* FOOD */}
        <div>
          <div
            onClick={() => setExp(expVal === "Food" ? null : "Food")}
            className={accordionStyle}
          >
            <span onClick={(e) => { e.stopPropagation(); handleSelect("Food", null, isDesktop); }}>
              Food <span className="text-xs text-zinc-400 font-normal">(All)</span>
            </span>
            <FiChevronDown size={11} className={`text-zinc-500 transition-transform ${expVal === "Food" ? "rotate-180" : ""}`} />
          </div>
          {expVal === "Food" && (
            <div className="bg-zinc-950/60 py-0.5">
              {["Breakfast", "Lunch & Dinner", "Desserts", "Candy", "Snacks"].map((sub) => (
                <button
                  key={sub}
                  type="button"
                  onClick={() => handleSelect("Food", sub, isDesktop)}
                  className="w-full text-left pl-7 pr-3.5 py-1.5 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 text-xs transition-colors cursor-pointer"
                >
                  └ {sub}
                </button>
              ))}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => handleSelect("Supplements", null, isDesktop)}
          className={standardButtonStyle}
        >
          Supplements
        </button>

        {/* TRAINING */}
        <div>
          <div
            onClick={() => setExp(expVal === "Training" ? null : "Training")}
            className={accordionStyle}
          >
            <span onClick={(e) => { e.stopPropagation(); handleSelect("Training", null, isDesktop); }}>
              Training <span className="text-xs text-zinc-400 font-normal">(All)</span>
            </span>
            <FiChevronDown size={11} className={`text-zinc-500 transition-transform ${expVal === "Training" ? "rotate-180" : ""}`} />
          </div>
          {expVal === "Training" && (
            <div className="bg-zinc-950/60 py-0.5">
              {["Cardio", "Lifting", "CrossFit", "Powerlifting", "Running", "Other"].map((sub) => (
                <button
                  key={sub}
                  type="button"
                  onClick={() => handleSelect("Training", sub, isDesktop)}
                  className="w-full text-left pl-7 pr-3.5 py-1.5 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 text-xs transition-colors cursor-pointer"
                >
                  └ {sub}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* MUSIC */}
        <div>
          <div
            onClick={() => setExp(expVal === "Music" ? null : "Music")}
            className={accordionStyle}
          >
            <span onClick={(e) => { e.stopPropagation(); handleSelect("Music", null, isDesktop); }}>
              Music <span className="text-xs text-zinc-400 font-normal">(All)</span>
            </span>
            <FiChevronDown size={11} className={`text-zinc-500 transition-transform ${expVal === "Music" ? "rotate-180" : ""}`} />
          </div>
          {expVal === "Music" && (
            <div className="bg-zinc-950/60 py-0.5">
              {["Electronic", "Rock", "HipHop", "Pop", "R&B", "Reggaeton", "Other"].map((sub) => (
                <button
                  key={sub}
                  type="button"
                  onClick={() => handleSelect("Music", sub, isDesktop)}
                  className="w-full text-left pl-7 pr-3.5 py-1.5 hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 text-xs transition-colors cursor-pointer"
                >
                  └ {sub}
                </button>
              ))}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => handleSelect("Activewear", null, isDesktop)}
          className={standardButtonStyle}
        >
          Activewear
        </button>

        <button
          type="button"
          onClick={() => handleSelect("Mindset & Recovery", null, isDesktop)}
          className={standardButtonStyle}
        >
          Mindset & Recovery
        </button>

        <button
          type="button"
          onClick={() => handleSelect("Helpme", null, isDesktop)}
          className={standardButtonStyle}
        >
          Helpme
        </button>

      </div>
    );
  };

  return (
    <>
      {/* =========================================================================
          1. MOBILVY (Topplist + Bottenmeny)
          ========================================================================= */}
      <div className="block xl:hidden">
        <header
          style={
            isIOS
              ? { paddingTop: "max(env(safe-area-inset-top), 44px)" }
              : undefined
          }
          className="fixed top-0 left-0 w-full bg-[#0D0D0E] border-b border-zinc-800 z-50"
        >
          <div className="h-14 flex items-center justify-between px-4">
            {/* Kategoriväljare i mobilens topplist */}
            <div className="relative" ref={dropdownRef}>
              <button
                type="button"
                onClick={() => setIsDropdownOpen((prev) => !prev)}
                className={`text-xs bg-zinc-900 border rounded-lg px-2.5 py-1.5 flex items-center gap-1.5 focus:outline-none cursor-pointer transition-colors ${isCategoryActive ? "border-zinc-600 text-white" : "border-zinc-800 text-zinc-300"
                  }`}
              >
                <span>Categories</span>
                <FiChevronDown size={12} className="text-zinc-400" />
              </button>

              {isDropdownOpen && renderCategoryMenu(false)}
            </div>

            {/* Sök samt notiser (inloggad) eller logga in (utloggad) */}
            <div className="flex items-center gap-1.5">
              <Link
                to="/search"
                className={`p-2 transition-colors ${isSearchActive ? "text-white" : "text-zinc-400 hover:text-white"
                  }`}
                aria-label="Search"
              >
                <CiSearch size={22} />
              </Link>

              {currentUser ? (
                <button
                  type="button"
                  onClick={onOpenNotifications}
                  className="text-zinc-400 hover:text-white p-2 transition-colors cursor-pointer relative"
                  title="Notifications"
                  aria-label="Notifications"
                >
                  <FiBell size={20} />
                  {unreadCount > 0 && (
                    <span className="absolute top-1 right-1 bg-red-500 text-white text-[9px] font-bold px-1 min-w-4 h-4 flex items-center justify-center rounded-full ring-2 ring-[#0D0D0E]">
                      {unreadCount}
                    </span>
                  )}
                </button>
              ) : (
                <Link
                  to="/login"
                  className="text-xs font-semibold bg-zinc-800 text-zinc-200 px-2.5 py-1 rounded-lg hover:bg-zinc-700 transition-colors"
                >
                  Log in
                </Link>
              )}
            </div>
          </div>
        </header>

        {/* Bottenmeny på mobil (5 ikoner med centrerad vit Träning-knapp) */}
        <nav className="fixed bottom-0 left-0 w-full h-16 bg-[#0D0D0E] border-t border-zinc-800 flex items-center justify-around px-2 z-50">
          {/* Home */}
          <Link
            to="/home"
            className={`p-2 transition-colors flex items-center justify-center ${isHomeActive ? "text-white" : "text-zinc-500 hover:text-zinc-300"
              }`}
            aria-label="Home"
          >
            <FiHome size={22} />
          </Link>

          {/* Saved */}
          <Link
            to="/savedPosts"
            className={`p-2 transition-colors flex items-center justify-center ${isSavedActive ? "text-white" : "text-zinc-500 hover:text-zinc-300"
              }`}
            aria-label="Saved"
          >
            <FiBookmark size={22} />
          </Link>

          {/* Training (centrerad vit huvudknapp) */}
          <Link
            to="/training"
            className={`w-11 h-11 rounded-full bg-white text-black flex items-center justify-center shadow-md hover:bg-zinc-200 active:scale-95 transition-all ${isTrainingActive ? "ring-2 ring-white/50 ring-offset-2 ring-offset-[#0D0D0E]" : ""
              }`}
            aria-label="Training"
          >
            <IoBarbellOutline size={22} />
          </Link>

          {/* Create */}
          <button
            type="button"
            onClick={onOpenCreatePost}
            className="text-zinc-500 hover:text-zinc-300 p-2 transition-colors flex items-center justify-center cursor-pointer"
            aria-label="Create post"
          >
            <FiPlusSquare size={22} />
          </button>

          {/* Profile */}
          <Link
            to={profilePath}
            className="p-2 flex items-center justify-center"
            aria-label="Profile"
          >
            <div
              className={`w-6 h-6 rounded-full overflow-hidden shrink-0 transition-all ${isProfileActive ? "ring-2 ring-white" : "border border-zinc-800 opacity-80"
                }`}
            >
              <ProfileImage currentUser={currentUser} />
            </div>
          </Link>
        </nav>
      </div>

      {/* =========================================================================
          2. DESKTOPVY (Sidomeny till vänster)
          ========================================================================= */}
      <nav className="hidden xl:flex flex-col justify-between items-center w-34 h-screen bg-[#0D0D0E] p-4 border-r border-zinc-800 fixed top-0 left-0 z-50 font-sans">
        <div className="flex flex-col items-start w-full gap-5">
          {/* Logotyp */}
          <div className="shrink-0 pl-1.5">
            <Link to="/home">
              <img className="h-7 w-auto object-contain" src={logo} alt="Liftly logo" />
            </Link>
          </div>

          {/* Sök */}
          <Link
            to="/search"
            className={`flex items-center gap-2.5 w-full py-2 px-2 rounded-lg transition-all ${isSearchActive
              ? "bg-zinc-900 text-white font-semibold"
              : "text-zinc-400 hover:text-white hover:bg-zinc-900/50 font-medium"
              }`}
          >
            <CiSearch size={16} className="shrink-0" />
            <span className="text-xs tracking-wide">Search</span>
          </Link>

          {/* Huvudmeny */}
          <ul className="flex flex-col items-start gap-0.5 w-full">
            {/* Profil-länk: leder till egen profil som inloggad, annars till /login */}
            <li className="w-full">
              <Link
                to={profilePath}
                className={`flex items-center gap-2.5 w-full py-2 px-2 rounded-lg transition-all ${isProfileActive
                  ? "bg-zinc-900 text-white font-semibold"
                  : "text-zinc-400 hover:text-white md:hover:bg-zinc-900/50 font-medium"
                  }`}
              >
                <div
                  className={`w-5 h-5 rounded-full overflow-hidden shrink-0 ${isProfileActive ? "ring-1 ring-white" : "border border-zinc-800"
                    }`}
                >
                  <ProfileImage currentUser={currentUser} />
                </div>
                <span className="text-xs tracking-wide">Profile</span>
              </Link>
            </li>

            <li className="w-full">
              <Link
                to="/savedPosts"
                className={`flex items-center gap-2.5 w-full py-2 px-2 rounded-lg transition-all ${isSavedActive
                  ? "bg-zinc-900 text-white font-semibold"
                  : "text-zinc-400 hover:text-white md:hover:bg-zinc-900/50 font-medium"
                  }`}
              >
                <FiBookmark size={16} className="shrink-0" />
                <span className="text-xs tracking-wide">Saved</span>
              </Link>
            </li>

            <li className="w-full">
              <Link
                to="/training"
                className={`flex items-center gap-2.5 w-full py-2 px-2 rounded-lg transition-all ${isTrainingActive
                  ? "bg-zinc-900 text-white font-semibold"
                  : "text-zinc-400 hover:text-white md:hover:bg-zinc-900/50 font-medium"
                  }`}
              >
                <IoBarbellOutline size={16} className="shrink-0" />
                <span className="text-xs tracking-wide">Training</span>
              </Link>
            </li>

            <li className="w-full">
              <button
                type="button"
                onClick={onOpenNotifications}
                className="flex items-center justify-between w-full py-2 px-2 text-zinc-400 hover:text-white md:hover:bg-zinc-900/50 rounded-lg transition-all cursor-pointer relative"
              >
                <div className="flex items-center gap-2.5 relative">
                  <FiBell size={16} className="shrink-0" />
                  <span className="text-xs font-medium tracking-wide">Notifications</span>
                  {unreadCount > 0 && (
                    <span className="absolute -top-1.5 left-3.5 bg-red-500 text-white text-[9px] font-bold px-1 min-w-3.75 h-3.5 flex items-center justify-center rounded-full ring-2 ring-[#0D0D0E]">
                      {unreadCount}
                    </span>
                  )}
                </div>
              </button>
            </li>

            <li className="w-full">
              <button
                type="button"
                onClick={onOpenCreatePost}
                className="flex items-center gap-2.5 w-full text-left py-2 px-2 text-zinc-400 hover:text-white md:hover:bg-zinc-900/50 rounded-lg transition-all cursor-pointer"
              >
                <FiPlusSquare size={16} className="shrink-0" />
                <span className="text-xs font-medium tracking-wide">Create</span>
              </button>
            </li>

            {/* Kategoridropdown på desktop */}
            <li className="w-full relative mt-2" ref={desktopDropdownRef}>
              <div className="px-2 mb-0.5">
                <span className="text-[10px] font-bold tracking-wider uppercase text-zinc-600">Category</span>
              </div>
              <button
                type="button"
                onClick={() => setIsDesktopDropdownOpen((prev) => !prev)}
                className={`w-full text-xs px-2 py-1.5 rounded-lg flex items-center justify-between cursor-pointer transition-colors ${isCategoryActive
                  ? "bg-zinc-900 text-white font-semibold"
                  : "text-zinc-400 hover:text-white hover:bg-zinc-900/50 font-medium"
                  }`}
              >
                <span>All</span>
                <FiChevronDown size={12} />
              </button>

              {isDesktopDropdownOpen && renderCategoryMenu(true)}
            </li>
          </ul>
        </div>

        {/* Logga in längst ner i sidomenyn när användaren är utloggad */}
        {!currentUser && (
          <div className="w-full border-t border-zinc-900 pt-2">
            <Link
              to="/login"
              className="flex items-center gap-2.5 w-full py-2 px-2 text-zinc-500 hover:text-white transition-colors text-xs font-medium cursor-pointer rounded-lg hover:bg-zinc-900/50"
            >
              <FiLogOut size={14} className="shrink-0" />
              <span>Log in</span>
            </Link>
          </div>
        )}
      </nav>
    </>
  );
}

export default Navbar;