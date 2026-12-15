import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { IoClose } from "react-icons/io5";
import { LuDumbbell } from "react-icons/lu";
import api from "../../api/axios";
import { getIosModalTopBorderStyle } from "../../functions/iosSafeArea";

// ============================================================================
// KOMPONENT: SHAREWORKOUTTEMPLATEMODAL
// Visar en förhandsvisning av en sparad rutin och låter användaren dela den
// som en träningsmall i flödet med valfri caption.
// ============================================================================
function ShareWorkoutTemplateModal({ workout, currentUser, onClose, onShared }) {
  const navigate = useNavigate();
  const [content, setContent] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState("");

  const workoutType = workout?.type === "cardio" ? "cardio" : "strength";
  const isCardio = workoutType === "cardio";
  const exercises = Array.isArray(workout?.exercises) ? workout.exercises : [];

  // Bygger payloaden som createPost förväntar sig i `workoutTemplate`
  const buildTemplatePayload = () => ({
    title: workout?.title || "Untitled Workout",
    type: workoutType,
    exercises: exercises.map((ex) => ({
      name: ex?.name || "",
      note: ex?.note || "",
      sets: Array.isArray(ex?.sets)
        ? ex.sets.map((s) =>
            isCardio
              ? {
                  distance: Number(s?.distance) || 0,
                  minutes: Number(s?.minutes) || 0,
                }
              : {
                  reps: Number(s?.reps) || 0,
                  kgs: Number(s?.kgs) || 0,
                }
          )
        : [],
    })),
  });

  // Skickar inlägget till /posts/create, meddelar flödet och navigerar till startsidan
  const handleSubmit = async (e) => {
    e.preventDefault();

    if (exercises.length === 0) {
      setError("This routine has no exercises to share.");
      return;
    }

    setIsSubmitting(true);
    setError("");

    try {
      const formData = new FormData();
      const trimmedText = content.trim();

      // createPost kräver text eller media, så vi sätter en standardtext om fältet är tomt
      formData.append(
        "content",
        trimmedText || `Shared workout routine: ${workout.title}`
      );
      formData.append("category", "Training");
      formData.append(
        "workoutTemplate",
        JSON.stringify(buildTemplatePayload())
      );

      const config = currentUser?.token
        ? { headers: { Authorization: `Bearer ${currentUser.token}` } }
        : undefined;

      const response = await api.post("/posts/create", formData, config);
      const createdPost = response.data?.newPost;

      if (onShared) {
        onShared(createdPost);
      }
      window.dispatchEvent(new CustomEvent("postCreated", { detail: createdPost }));
      onClose();
      navigate("/", { state: { newPost: createdPost } });
    } catch (err) {
      setError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          "Could not share workout routine."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/40 backdrop-blur-sm p-0 sm:p-3 font-sans overflow-y-auto"
      onClick={onClose}
    >
      <div
        style={getIosModalTopBorderStyle()}
        className="w-full min-h-screen sm:min-h-0 sm:max-w-md bg-white rounded-none sm:rounded-lg p-4 pt-4 sm:p-5 shadow-none sm:shadow-xl border-0 sm:border border-gray-100 text-left sm:max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="overflow-y-auto pr-0.5 flex flex-col">
          {/* Header */}
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-gray-900">
              Share Workout Routine
            </h3>
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="text-gray-400 hover:text-black p-1 rounded-full hover:bg-gray-100 transition-colors cursor-pointer disabled:opacity-50"
              title="Close"
            >
              <IoClose size={20} />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5 flex flex-col">
            <div className="space-y-3.5">
              {/* Förhandsvisning av rutinen */}
              <div className="p-3 bg-zinc-50 rounded-xl border border-zinc-200/70 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-zinc-900 truncate">
                    {workout?.title}
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-white border border-zinc-200 text-zinc-600 shrink-0">
                    {workoutType}
                  </span>
                </div>

                <p className="text-[11px] text-zinc-500 font-medium flex items-center gap-1.5">
                  <LuDumbbell size={12} className="text-zinc-500" />
                  <span>
                    {exercises.length} {exercises.length === 1 ? "exercise" : "exercises"}
                  </span>
                </p>

                {exercises.length > 0 && (
                  <ul className="pt-1.5 border-t border-zinc-200/60 space-y-1 max-h-36 overflow-y-auto text-xs text-zinc-700">
                    {exercises.map((ex, idx) => {
                      const setsCount = Array.isArray(ex?.sets) ? ex.sets.length : 0;
                      const itemLabel = isCardio
                        ? "Activity"
                        : setsCount > 0
                          ? `${setsCount} ${setsCount === 1 ? "set" : "sets"}`
                          : "";

                      return (
                        <li
                          key={ex?._id || idx}
                          className="flex items-center justify-between gap-2"
                        >
                          <span className="truncate font-medium">{ex?.name}</span>
                          {itemLabel && (
                            <span className="text-[10px] text-zinc-400 shrink-0">
                              {itemLabel}
                            </span>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              {/* Valfri caption */}
              <div>
                <label
                  htmlFor="template-post-content"
                  className="block text-[10px] font-bold text-gray-500 uppercase mb-1"
                >
                  Caption
                </label>
                <textarea
                  id="template-post-content"
                  rows={3}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Add a note..."
                  className="w-full text-xs text-gray-800 placeholder-gray-400 bg-gray-50/50 border border-zinc-200 rounded-lg p-2.5 outline-none focus:border-zinc-400 transition-colors resize-none"
                />
              </div>

              {error && (
                <div className="bg-red-50 text-red-600 text-[11px] p-2.5 rounded-lg font-medium border border-red-100">
                  {error}
                </div>
              )}
            </div>

            {/* Sektion med avskiljande linje och knapp direkt under innehållet */}
            <div className="pt-3 border-t border-gray-100 mt-3">
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-2.5 px-4 bg-black hover:bg-zinc-800 text-white font-semibold rounded-xl transition-all cursor-pointer text-xs disabled:opacity-50"
              >
                {isSubmitting ? "Sharing..." : "Share to Feed"}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}

export default ShareWorkoutTemplateModal;