import React from "react";

function PostWorkoutSessionShare({ workoutShare }) {
    if (!workoutShare) return null;

    const isCardio = workoutShare.type === "cardio";
    const duration = workoutShare.durationFormatted || "";

    return (
        <div className="mt-3 mb-2 min-w-0 overflow-hidden bg-zinc-50 border border-zinc-200/80 rounded-xl p-3 sm:p-4 text-gray-800 shadow-xs">
            <div className="flex items-center justify-between gap-2 mb-3 min-w-0">
                <h4 className="text-sm font-bold text-zinc-900 truncate min-w-0 flex-1">
                    {workoutShare.title}
                </h4>
                {workoutShare.date && (
                    <span className="text-[11px] font-medium text-zinc-400 shrink-0">
                        {workoutShare.date}
                    </span>
                )}
            </div>

            {isCardio ? (
                <div className={`grid ${duration ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-2"} gap-1.5 sm:gap-2 text-left`}>
                    {duration && (
                        <div className="min-w-0 overflow-hidden bg-white border border-zinc-200/80 rounded-lg px-2 sm:px-3 py-2">
                            <p className="text-[10px] font-semibold text-zinc-400 truncate">Session Time</p>
                            <p className="text-xs sm:text-sm font-bold text-zinc-900 mt-0.5 truncate tabular-nums">
                                {duration}
                                {Number(workoutShare.plannedMinutes) > 0 && (
                                    <span className="text-[11px] font-semibold text-zinc-400 ml-1">
                                        / {workoutShare.plannedMinutes}m
                                    </span>
                                )}
                            </p>
                        </div>
                    )}

                    {Number(workoutShare.totalDistance) > 0 && (
                        <div className="min-w-0 overflow-hidden bg-white border border-zinc-200/80 rounded-lg px-2 sm:px-3 py-2">
                            <p className="text-[10px] font-semibold text-zinc-400 truncate">Distance</p>
                            <p className="text-xs sm:text-sm font-bold text-zinc-900 mt-0.5 truncate">
                                {workoutShare.totalDistance} km
                            </p>
                        </div>
                    )}

                    <div className="min-w-0 overflow-hidden bg-white border border-zinc-200/80 rounded-lg px-2 sm:px-3 py-2">
                        <p className="text-[10px] font-semibold text-zinc-400 truncate">Activities Done</p>
                        <p className="text-xs sm:text-sm font-bold text-zinc-900 mt-0.5 truncate">
                            {workoutShare.completedActivitiesCount ?? workoutShare.completedSetsCount ?? 0}/
                            {workoutShare.exercisesCount ?? workoutShare.totalSetsCount ?? 0}
                        </p>
                    </div>
                </div>
            ) : (
                <div className={`grid ${duration ? "grid-cols-2 sm:grid-cols-4" : "grid-cols-3"} gap-1.5 sm:gap-2 text-left`}>
                    <div className="min-w-0 overflow-hidden bg-white border border-zinc-200/80 rounded-lg px-2 sm:px-3 py-2">
                        <p className="text-[10px] font-semibold text-zinc-400 truncate">Total Lifted</p>
                        <p className="text-xs sm:text-sm font-bold text-zinc-900 mt-0.5 truncate">
                            {Number(workoutShare.totalVolume || 0).toLocaleString()} kg
                        </p>
                    </div>

                    <div className="min-w-0 overflow-hidden bg-white border border-zinc-200/80 rounded-lg px-2 sm:px-3 py-2">
                        <p className="text-[10px] font-semibold text-zinc-400 truncate">Exercises</p>
                        <p className="text-xs sm:text-sm font-bold text-zinc-900 mt-0.5 truncate">
                            {workoutShare.exercisesCount ?? 0}
                        </p>
                    </div>

                    <div className="min-w-0 overflow-hidden bg-white border border-zinc-200/80 rounded-lg px-2 sm:px-3 py-2">
                        <p className="text-[10px] font-semibold text-zinc-400 truncate">Sets Done</p>
                        <p className="text-xs sm:text-sm font-bold text-zinc-900 mt-0.5 truncate">
                            {workoutShare.completedSetsCount ?? 0}/{workoutShare.totalSetsCount ?? 0}
                        </p>
                    </div>

                    {duration && (
                        <div className="min-w-0 overflow-hidden bg-white border border-zinc-200/80 rounded-lg px-2 sm:px-3 py-2">
                            <p className="text-[10px] font-semibold text-zinc-400 truncate">Session Time</p>
                            <p className="text-xs sm:text-sm font-bold text-zinc-900 mt-0.5 truncate tabular-nums">
                                {duration}
                            </p>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}

export default PostWorkoutSessionShare;