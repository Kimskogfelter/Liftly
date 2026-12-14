import React from "react";
import { IoClose } from "react-icons/io5";

// Visar en sammanfattning av det avslutade passet (tid, vikt/distans och slutförda set)
// med möjlighet att dela passet direkt i flödet eller stänga rutan.
function WorkoutSummaryModal({
  workout,
  isCardio,
  elapsedSeconds,
  formatDuration,
  completedVolume,
  plannedCardioMinutes,
  completedCardioDistance,
  completedActivitiesCount,
  completedSetsCount,
  totalSetsCount,
  exercisesCount,
  onClose,
  onOpenShare,
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-md p-4 animate-in fade-in duration-200"
      onClick={onClose}
    >
      {/* Stoppa klickbubbling så modalen bara stängs när man klickar utanför kortet */}
      <div
        className="w-full max-w-sm bg-white rounded-xl p-5 sm:p-6 shadow-xl border border-zinc-100 text-left animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Rubrik och stäng-knapp */}
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <span className="inline-block text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 border border-emerald-200/70 px-2 py-0.5 rounded-md mb-1.5">
              Session Saved
            </span>
            <h3 className="text-base font-bold text-zinc-900 leading-tight">
              Workout Completed
            </h3>
            <p className="text-xs text-zinc-500 mt-0.5">{workout?.title}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full text-zinc-400 hover:text-zinc-700 hover:bg-zinc-100 transition-colors cursor-pointer shrink-0"
            title="Close"
          >
            <IoClose size={20} />
          </button>
        </div>

        {/* Huvudkort: Visar total tid för cardio eller total lyft vikt för styrka */}
        {isCardio ? (
          <div className="bg-zinc-50 border border-zinc-200/80 rounded-xl p-4 mb-3">
            <p className="text-[11px] font-semibold text-zinc-500">
              Total session time
            </p>
            <div className="flex items-baseline gap-2 mt-1">
              <span className="text-3xl font-bold text-zinc-900 tabular-nums tracking-tight">
                {formatDuration(elapsedSeconds)}
              </span>
              {plannedCardioMinutes > 0 && (
                <span className="text-xs font-semibold text-zinc-400">
                  / {plannedCardioMinutes} min goal
                </span>
              )}
            </div>
          </div>
        ) : (
          <div className="bg-zinc-50 border border-zinc-200/80 rounded-xl p-4 mb-3">
            <p className="text-[11px] font-semibold text-zinc-500">
              Total weight lifted
            </p>
            <div className="flex items-baseline gap-1.5 mt-1">
              <span className="text-3xl font-bold text-zinc-900 tracking-tight">
                {completedVolume.toLocaleString()}
              </span>
              <span className="text-xs font-semibold text-zinc-500">kg</span>
            </div>
            <p className="text-[11px] font-medium text-zinc-500 mt-1.5 tabular-nums">
              Session time:{" "}
              <span className="font-semibold text-zinc-800">
                {formatDuration(elapsedSeconds)}
              </span>
            </p>
          </div>
        )}

        {/* Tvåkolumns-detaljer för distans/övningar samt slutförda aktiviteter/set */}
        <div className="grid grid-cols-2 gap-2.5 mb-5">
          <div className="bg-zinc-50/70 border border-zinc-200/60 rounded-xl px-3.5 py-2.5">
            <p className="text-[10px] font-semibold text-zinc-400">
              {isCardio ? "Distance logged" : "Exercises"}
            </p>
            <p className="text-sm font-bold text-zinc-800 mt-0.5 tabular-nums">
              {isCardio ? `${completedCardioDistance} km` : exercisesCount}
            </p>
          </div>
          <div className="bg-zinc-50/70 border border-zinc-200/60 rounded-xl px-3.5 py-2.5">
            <p className="text-[10px] font-semibold text-zinc-400">
              {isCardio ? "Activities done" : "Completed sets"}
            </p>
            <p className="text-sm font-bold text-zinc-800 mt-0.5 tabular-nums">
              {isCardio
                ? `${completedActivitiesCount}/${exercisesCount}`
                : `${completedSetsCount}/${totalSetsCount}`}
            </p>
          </div>
        </div>

        {/* Åtgärdsknappar: Dela pass eller stäng sammanfattningen */}
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={onOpenShare}
            className="flex-1 py-2.5 px-4 bg-zinc-900 hover:bg-zinc-800 text-white font-semibold rounded-xl transition-colors cursor-pointer text-xs"
          >
            Share Session
          </button>
          <button
            type="button"
            onClick={onClose}
            className="py-2.5 px-4 bg-zinc-100 hover:bg-zinc-200 text-zinc-700 font-semibold rounded-xl transition-colors cursor-pointer text-xs"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

export default WorkoutSummaryModal;