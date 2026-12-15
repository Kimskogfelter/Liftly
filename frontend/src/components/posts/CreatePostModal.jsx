import React, { useState, useEffect, useMemo } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import api from "../../api/axios";
import { FiImage } from "react-icons/fi";
import { IoClose, IoCloseCircle } from "react-icons/io5";
import { BsSpotify } from "react-icons/bs";
import RecipeForm from "./RecipeForm";
import PostMediaSection from "./PostMediaSection";
import PostCategoryPicker from "./PostCategoryPicker";
import PostHashtagInput from "./PostHashtagInput";
import { Capacitor } from "@capacitor/core";
import { Camera } from "@capacitor/camera";
import { getIosModalTopBorderStyle } from "../../functions/iosSafeArea";

const DEFAULT_CROP = { x: 50, y: 20, zoom: 1 };
// Matchar maxantalet filer i upload.array("media", 10) på backend
const MAX_MEDIA_FILES = 10;

function CreatePostModal({ onClose }) {
  const navigate = useNavigate();
  const location = useLocation();

  // -----------------------------------------------------------------
  // 1. STATES: Grundläggande inläggsfält
  // -----------------------------------------------------------------
  const [content, setContent] = useState("");
  const [media, setMedia] = useState([]);
  const [mediaCrops, setMediaCrops] = useState([]);
  const [activeMediaIndex, setActiveMediaIndex] = useState(0);
  const [hashtags, setHashtags] = useState([]);
  const [spotifyUrl, setSpotifyUrl] = useState(null);
  const [showSpotifyInput, setShowSpotifyInput] = useState(false);

  // -----------------------------------------------------------------
  // 2. STATES: Kategorier & UI-kontroller
  // -----------------------------------------------------------------
  const [category, setCategory] = useState("General");
  const [subCategory, setSubCategory] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  // -----------------------------------------------------------------
  // 3. STATES: Recept-formulär & Sparad data
  // -----------------------------------------------------------------
  const [showRecipeView, setShowRecipeView] = useState(false);
  const [recipeTitle, setRecipeTitle] = useState("");
  const [prepTimeMinutes, setPrepTimeMinutes] = useState("");
  const [calories, setCalories] = useState("");
  const [protein, setProtein] = useState("");
  const [ingredients, setIngredients] = useState([""]);
  const [instructions, setInstructions] = useState([""]);

  const [savedRecipeData, setSavedRecipeData] = useState(null);

  // Skapa stabila preview-URL:er för valda filer och städa upp gamla
  const mediaPreviews = useMemo(
    () => media.map((file) => URL.createObjectURL(file)),
    [media]
  );

  useEffect(() => {
    return () => {
      mediaPreviews.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [mediaPreviews]);

  // Hantera bildval via Capacitor på mobil
  const handleNativeMediaPick = async () => {
    if (Capacitor.isNativePlatform()) {
      try {
        // Förhindra tyst att fler filer än backendens gräns på 10 läggs till
        if (media.length >= MAX_MEDIA_FILES) {
          return;
        }

        const image = await Camera.getPhoto({
          quality: 90,
          allowEditing: false,
          resultType: "uri",
          source: "PROMPT",
        });

        if (image.webPath) {
          const response = await fetch(image.webPath);
          const blob = await response.blob();
          const file = new File([blob], "post-camera.jpg", { type: blob.type });
          setMedia((prev) => {
            const next = [...prev, file];
            setActiveMediaIndex(next.length - 1);
            return next;
          });
          setMediaCrops((prev) => [...prev, { ...DEFAULT_CROP }]);
          setError("");
        }
      } catch (err) {
        console.log("User cancelled or error occurred:", err);
      }
    }
  };

  const removeMediaFile = (indexToRemove) => {
    setMedia((prev) => {
      const next = prev.filter((_, index) => index !== indexToRemove);
      setActiveMediaIndex((currentIdx) =>
        next.length === 0 ? 0 : Math.min(currentIdx, next.length - 1)
      );
      return next;
    });
    setMediaCrops((prev) => prev.filter((_, index) => index !== indexToRemove));
  };

  const handleSaveRecipe = () => {
    const recipeData = {
      title: recipeTitle,
      prepTimeMinutes: Number(prepTimeMinutes) || 0,
      nutrition: {
        calories: Number(calories) || 0,
        protein: Number(protein) || 0,
      },
      ingredients: ingredients
        .filter((item) => item.trim() !== "")
        .map((item) => ({
          name: item.trim(),
          amount: 1,
          unit: "",
        })),
      instructions: instructions.filter((step) => step.trim() !== ""),
    };

    setSavedRecipeData(recipeData);
    setShowRecipeView(false);
  };

  const handleBackWithoutSaving = () => {
    setShowRecipeView(false);
  };

  const handleClearAndClose = () => {
    setRecipeTitle("");
    setPrepTimeMinutes("");
    setCalories("");
    setProtein("");
    setIngredients([""]);
    setInstructions([""]);
    setSavedRecipeData(null);
    setShowRecipeView(false);
  };

  const createPost = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    setError("");

    try {
      // Extra skydd innan FormData skickas om antalet filer av någon anledning överstiger maxgränsen
      if (media.length > MAX_MEDIA_FILES) {
        setError(`You can attach up to ${MAX_MEDIA_FILES} media files per post.`);
        setIsSubmitting(false);
        return;
      }

      const formData = new FormData();
      formData.append("content", content);
      formData.append("category", category);
      formData.append("subCategory", subCategory);
      formData.append("spotifyUrl", spotifyUrl || "");
      formData.append("hashtags", JSON.stringify(hashtags));

      if (savedRecipeData) {
        formData.append("recipe", JSON.stringify(savedRecipeData));
      }

      if (media.length > 0) {
        media.forEach((file) => {
          formData.append("media", file);
        });

        const syncedCrops = media.map((_, idx) => ({
          ...DEFAULT_CROP,
          ...(mediaCrops[idx] || {}),
        }));
        formData.append("mediaCrops", JSON.stringify(syncedCrops));
      }

      const response = await api.post(`/posts/create`, formData);

      if (response.status === 201) {
        window.dispatchEvent(new Event("postCreated"));
        onClose();

        if (location.pathname !== "/") {
          navigate("/");
        }
      }
    } catch (err) {
      const errorResponse = err.response?.data;
      setError(
        errorResponse?.message ||
        "Your post could not be created. Please try again."
      );
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/40 backdrop-blur-sm p-0 sm:p-4 font-sans overflow-y-auto">
      <div
        style={getIosModalTopBorderStyle()}
        className="w-full min-h-screen sm:min-h-0 sm:max-w-md sm:max-h-[90vh] bg-white rounded-none sm:rounded-lg p-5 pt-4 sm:pt-5 shadow-none sm:shadow-2xl border-0 sm:border border-gray-100 text-left overflow-y-auto"
      >
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-bold text-gray-900">
            {showRecipeView ? "Add Recipe" : "Create Post"}
          </h3>
          <button
            type="button"
            onClick={showRecipeView ? handleBackWithoutSaving : onClose}
            disabled={isSubmitting}
            className="text-gray-400 hover:text-black p-1 rounded-full hover:bg-gray-100 transition-colors cursor-pointer disabled:opacity-50"
            title={showRecipeView ? "Back to post" : "Close"}
          >
            <IoClose size={20} />
          </button>
        </div>

        <form onSubmit={createPost} className="space-y-3">
          {showRecipeView ? (
            <RecipeForm
              recipeTitle={recipeTitle}
              setRecipeTitle={setRecipeTitle}
              prepTimeMinutes={prepTimeMinutes}
              setPrepTimeMinutes={setPrepTimeMinutes}
              calories={calories}
              setCalories={setCalories}
              protein={protein}
              setProtein={setProtein}
              ingredients={ingredients}
              setIngredients={setIngredients}
              instructions={instructions}
              setInstructions={setInstructions}
              onSave={handleSaveRecipe}
              onCancel={handleBackWithoutSaving}
              onClear={handleClearAndClose}
            />
          ) : (
            <>
              {/* ----------------------------------------------------------------- */}
              {/* INLÄGGSTEXT: Huvudtextfältet för inlägget                         */}
              {/* ----------------------------------------------------------------- */}
              <div className="relative">
                <textarea
                  name="content"
                  placeholder="What's on your mind?"
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  className="w-full min-h-44 sm:min-h-27.5 text-xs text-gray-800 placeholder-gray-400 border border-zinc-200 rounded-lg p-3 resize-none focus:outline-none focus:border-zinc-400 bg-gray-50/30 transition-colors"
                ></textarea>
              </div>

              {/* ----------------------------------------------------------------- */}
              {/* MEDIA & BESKÄRNING: Förhandsgranskning, ta bort och framing      */}
              {/* ----------------------------------------------------------------- */}
              <PostMediaSection
                media={media}
                mediaPreviews={mediaPreviews}
                mediaCrops={mediaCrops}
                activeMediaIndex={activeMediaIndex}
                maxMediaFiles={MAX_MEDIA_FILES}
                onSelectIndex={setActiveMediaIndex}
                onRemoveFile={removeMediaFile}
                onCropsChange={setMediaCrops}
              />

              {/* ----------------------------------------------------------------- */}
              {/* HASHTAGGAR: Taggar som chippar + inmatningsfält                   */}
              {/* ----------------------------------------------------------------- */}
              <PostHashtagInput hashtags={hashtags} onChange={setHashtags} />

              {/* ----------------------------------------------------------------- */}
              {/* SPOTIFY-LÄNK: Valfritt fält för att bifoga Spotify-länk          */}
              {/* ----------------------------------------------------------------- */}
              {showSpotifyInput && (
                <div className="relative flex items-center gap-2">
                  <div className="relative flex-1">
                    <BsSpotify
                      size={14}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-emerald-500"
                    />
                    <input
                      type="text"
                      placeholder="Paste Spotify track, playlist or album URL..."
                      value={spotifyUrl || ""}
                      onChange={(e) => setSpotifyUrl(e.target.value)}
                      className="w-full pl-8 pr-3 py-1.5 text-xs border border-zinc-200 rounded-lg bg-gray-50/30 focus:outline-none focus:border-emerald-500 transition-colors"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setSpotifyUrl(null);
                      setShowSpotifyInput(false);
                    }}
                    className="text-gray-400 hover:text-gray-600 transition-colors cursor-pointer"
                  >
                    <IoCloseCircle size={18} />
                  </button>
                </div>
              )}

              {/* ----------------------------------------------------------------- */}
              {/* BILAGOR & KATEGORI: Knapprad för Media, Spotify, Recept + Kategori */}
              {/* ----------------------------------------------------------------- */}
              <div className="space-y-2 pt-2">
                <div className="flex items-center gap-2 w-full">
                  <label
                    htmlFor={Capacitor.isNativePlatform() ? undefined : "media"}
                    onClick={(e) => {
                      if (Capacitor.isNativePlatform()) {
                        e.preventDefault();
                        handleNativeMediaPick();
                      }
                    }}
                    className="flex-1 h-10 flex items-center justify-center gap-1.5 bg-zinc-100 hover:bg-zinc-200 text-zinc-700 text-xs font-semibold px-3 rounded-lg cursor-pointer transition-colors"
                  >
                    <FiImage size={15} className="text-zinc-800 shrink-0" />
                    <span>Media</span>
                    <input
                      className="hidden"
                      type="file"
                      name="media"
                      id="media"
                      accept="image/*,video/*"
                      multiple
                      onChange={(e) => {
                        if (e.target.files.length > 0) {
                          const chosenFiles = Array.from(e.target.files);
                          const remainingSlots = MAX_MEDIA_FILES - media.length;

                          if (remainingSlots <= 0) {
                            e.target.value = "";
                            return;
                          }

                          const filesToAdd = chosenFiles.slice(0, remainingSlots);

                          setMedia((prev) => {
                            const next = [...prev, ...filesToAdd];
                            setActiveMediaIndex(prev.length);
                            return next;
                          });
                          setMediaCrops((prev) => [
                            ...prev,
                            ...filesToAdd.map(() => ({ ...DEFAULT_CROP })),
                          ]);
                          setError("");
                          // Nollställ input-värdet så samma fil kan väljas igen om den tas bort
                          e.target.value = "";
                        }
                      }}
                    />
                  </label>

                  <button
                    type="button"
                    onClick={() => setShowSpotifyInput((prev) => !prev)}
                    className={`flex-1 h-10 flex items-center justify-center gap-1.5 text-xs font-semibold px-3 rounded-lg transition-colors cursor-pointer ${spotifyUrl || showSpotifyInput
                        ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                        : "bg-zinc-100 hover:bg-zinc-200 text-zinc-700"
                      }`}
                  >
                    <BsSpotify
                      size={15}
                      className={
                        spotifyUrl || showSpotifyInput
                          ? "text-emerald-500"
                          : "text-zinc-800 shrink-0"
                      }
                    />
                    <span>Spotify</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowRecipeView(true)}
                    className={`flex-1 h-10 flex items-center justify-center gap-1.5 text-xs font-semibold px-3 rounded-lg transition-colors cursor-pointer text-center ${savedRecipeData
                        ? "bg-orange-50 text-orange-700 border border-orange-200"
                        : "bg-zinc-100 hover:bg-zinc-200 text-zinc-700"
                      }`}
                  >
                    {savedRecipeData ? (
                      <span className="leading-tight">Recipe added</span>
                    ) : (
                      <span>Add Recipe</span>
                    )}
                  </button>
                </div>

                <PostCategoryPicker
                  category={category}
                  subCategory={subCategory}
                  onSelectCategory={(nextCategory, nextSubCategory) => {
                    setCategory(nextCategory);
                    setSubCategory(nextSubCategory);
                  }}
                />
              </div>

              {/* ----------------------------------------------------------------- */}
              {/* FELMEDDELANDE & SKICKA: Visas precis ovanför Post-knappen       */}
              {/* ----------------------------------------------------------------- */}
              {error && (
                <div className="bg-red-50 text-red-600 text-[11px] p-2 rounded-lg font-medium border border-red-100">
                  {error}
                </div>
              )}

              <div className="pt-3 border-t border-gray-100 mt-3">
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-2.5 px-4 bg-black hover:bg-zinc-800 text-white font-semibold rounded-xl transition-all cursor-pointer text-xs disabled:opacity-50"
                >
                  {isSubmitting ? "Posting..." : "Post"}
                </button>
              </div>
            </>
          )}
        </form>
      </div>
    </div>
  );
}

export default CreatePostModal;