import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { LuDumbbell } from "react-icons/lu";
import { FiBookmark, FiCheck } from "react-icons/fi";
import api from "../../api/axios";

// ============================================================================
// KOMPONENT: POSTWORKOUTTEMPLATESHARE
// Renderar en delad träningsmall (styrka eller kondition) i flödet och
// låter användaren klona/spara den till sina egna rutiner.
// ============================================================================
function PostWorkoutTemplateShare({ workoutTemplate, postId, currentUser }) {
  const navigate = useNavigate();
  const [isSaving, setIsSaving] = useState(false);
  const [isSavedToWorkouts, setIsSavedToWorkouts] = useState(false);
  const [saveError, setSaveError] = useState("");

  if (!workoutTemplate) return null;

  const templateType = workoutTemplate.type === "cardio" ? "cardio" : "strength";
  const isCardio = templateType === "cardio";
  const exercises = Array.isArray(workoutTemplate.exercises)
    ? workoutTemplate.exercises
    : [];

  // Klona träningsmallen till den inloggade användarens egna rutiner
  const handleSaveTemplate = async (e) => {
    e.preventDefault();
    e.stopPropagation();

    const userId = currentUser?.id || currentUser?._id;
    if (!userId || !currentUser?.token) {
      navigate("/login");
      return;
    }

    if (!postId || isSaving) return;

    setIsSaving(true);
    setSaveError("");

    try {
      await api.post(
        `/workouts/save-workout/${postId}`,
        {},
        {
          headers: {
            Authorization: `Bearer ${currentUser.token}`,
          },
        }
      );
      setIsSavedToWorkouts(true);
    } catch (err) {
      setSaveError(
        err.response?.data?.message ||
          err.response?.data?.error ||
          "Could not save workout."
      );
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="mt-3 mb-2 min-w-0 overflow-hidden bg-zinc-50 border border-zinc-200/70 rounded-xl p-3 sm:p-4 text-gray-800">
      {/* Header med rutintitel, typ-badge och Save-knapp */}
      <div className="flex items-start justify-between gap-2 pb-2.5 border-b border-zinc-200/60">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <h4 className="text-sm font-bold text-zinc-900 truncate">
              {workoutTemplate.title}
            </h4>
            <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-white border border-zinc-200 text-zinc-600 shrink-0">
              {templateType}
            </span>
          </div>
          <p className="text-[11px] text-zinc-500 font-medium flex items-center gap-1.5 mt-0.5">
            <LuDumbbell size={12} className="text-zinc-500" />
            <span>
              {exercises.length} {exercises.length === 1 ? "exercise" : "exercises"}
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={handleSaveTemplate}
          disabled={isSaving || isSavedToWorkouts}
          className={`px-3 py-1.5 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer ${
            isSavedToWorkouts
              ? "bg-emerald-50 text-emerald-700 border border-emerald-200 cursor-default"
              : "bg-zinc-900 hover:bg-black text-white disabled:opacity-60"
          }`}
        >
          {isSavedToWorkouts ? (
            <>
              <FiCheck size={12} />
              <span>Saved</span>
            </>
          ) : (
            <>
              <FiBookmark size={12} />
              <span>{isSaving ? "Saving..." : "Save to my workouts"}</span>
            </>
          )}
        </button>
      </div>

      {saveError && (
        <p className="text-[11px] font-medium text-red-600 mt-2">
          {saveError}
        </p>
      )}

      {/* Lista över övningar/aktiviteter och deras set eller mål */}
      {exercises.length > 0 && (
        <div className="mt-2.5 space-y-2">
          {exercises.map((ex, idx) => {
            const sets = isCardio ? ex?.cardioSets || [] : ex?.strengthSets || [];
            const rightLabel = isCardio
              ? "Activity"
              : `${sets.length} ${sets.length === 1 ? "set" : "sets"}`;

            return (
              <div
                key={ex?._id || idx}
                className="bg-white border border-zinc-200/60 rounded-lg px-3 py-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-zinc-900 truncate">
                    {ex?.name}
                  </span>
                  <span className="text-[10px] font-medium text-zinc-400 shrink-0">
                    {rightLabel}
                  </span>
                </div>

                {ex?.note && (
                  <p className="text-[11px] text-zinc-500 mt-1 wrap-break-words">
                    {ex.note}
                  </p>
                )}

                {sets.length > 0 && (
                  <div className="mt-2 pt-2 border-t border-zinc-100 space-y-1.5">
                    {sets.map((setItem, sIdx) => {
                      if (isCardio) {
                        const distance = Number(setItem?.distance) || 0;
                        const minutes = Number(setItem?.minutes) || 0;
                        const goalParts = [];
                        if (distance > 0) goalParts.push(`${distance} km`);
                        if (minutes > 0) goalParts.push(`${minutes} min`);

                        return (
                          <div
                            key={setItem?._id || sIdx}
                            className="flex items-center justify-between gap-2 text-[11px] py-1 px-2.5 rounded-md bg-zinc-50 border border-zinc-200/50 tabular-nums"
                          >
                            <span className="font-medium text-zinc-500">
                              Goal
                            </span>
                            <span className="font-semibold text-zinc-800">
                              {goalParts.length > 0
                                ? goalParts.join(" · ")
                                : `Goal ${sIdx + 1}`}
                            </span>
                          </div>
                        );
                      }

                      const reps = Number(setItem?.reps) || 0;
                      const kgs = Number(setItem?.kgs) || 0;

                      return (
                        <div
                          key={setItem?._id || sIdx}
                          className="flex items-center justify-between gap-2 text-[11px] py-1 px-2.5 rounded-md bg-zinc-50 border border-zinc-200/50 tabular-nums"
                        >
                          <span className="font-medium text-zinc-500">
                            Set {sIdx + 1}
                          </span>
                          <span className="font-semibold text-zinc-800">
                            {reps} reps · {kgs} kg
                          </span>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default PostWorkoutTemplateShare;