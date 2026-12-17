import React, { useState, useEffect, useCallback } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { LuDumbbell, LuTimer } from "react-icons/lu";
import { FiRotateCcw } from "react-icons/fi";
import api from "../api/axios";
import WorkoutCard from "../components/workouts/WorkoutCard";
import ShareWorkoutSessionModal from "../components/workouts/ShareWorkoutSessionModal";
import WorkoutSummaryModal from "../components/workouts/WorkoutSummaryModal";

const formatDuration = (totalSeconds = 0) => {
    const safeSec = Math.max(0, Math.floor(Number(totalSeconds) || 0));
    const hours = Math.floor(safeSec / 3600);
    const minutes = Math.floor((safeSec % 3600) / 60);
    const seconds = safeSec % 60;

    if (hours > 0) {
        return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
    }
    return `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;
};

const getTimerStorageKey = (workoutId) => `liftly_active_workout_timer_${workoutId}`;

const readStoredTimer = (workoutId) => {
    if (!workoutId) return null;
    try {
        const raw = localStorage.getItem(getTimerStorageKey(workoutId));
        if (!raw) return null;
        return JSON.parse(raw);
    } catch {
        return null;
    }
};

const writeStoredTimer = (workoutId, data) => {
    if (!workoutId) return;
    try {
        localStorage.setItem(getTimerStorageKey(workoutId), JSON.stringify(data));
    } catch {
        // Ignorera lagringsfel om storage är fullt/otillgängligt
    }
};

const clearStoredTimer = (workoutId) => {
    if (!workoutId) return;
    try {
        localStorage.removeItem(getTimerStorageKey(workoutId));
    } catch {
        // Ignorera lagringsfel
    }
};

const computeElapsedSecondsFromState = (state) => {
    if (!state) return 0;
    const baseMs = Number(state.accumulatedMs) || 0;
    if (state.isPaused || !state.startedAt) {
        return Math.max(0, Math.floor(baseMs / 1000));
    }
    const runningMs = Math.max(0, Date.now() - Number(state.startedAt));
    return Math.max(0, Math.floor((baseMs + runningMs) / 1000));
};

function SingleWorkoutPage({ currentUser }) {
    const { workoutId } = useParams();
    const navigate = useNavigate();
    const [workout, setWorkout] = useState(null);
    const [liveExercises, setLiveExercises] = useState([]);
    const [error, setError] = useState("");
    const [isFinishing, setIsFinishing] = useState(false);
    const [showSummaryModal, setShowSummaryModal] = useState(false);
    const [showShareModal, setShowShareModal] = useState(false);

    const [elapsedSeconds, setElapsedSeconds] = useState(0);
    const [isTimerPaused, setIsTimerPaused] = useState(false);

    const token = currentUser?.token;
    const isCardio = workout?.type === "cardio";

    const syncTimerFromStorage = useCallback(() => {
        const stored = readStoredTimer(workoutId);
        if (!stored) {
            const freshState = {
                startedAt: Date.now(),
                accumulatedMs: 0,
                isPaused: false,
            };
            writeStoredTimer(workoutId, freshState);
            setIsTimerPaused(false);
            setElapsedSeconds(0);
            return;
        }

        setIsTimerPaused(Boolean(stored.isPaused));
        setElapsedSeconds(computeElapsedSecondsFromState(stored));
    }, [workoutId]);

    // Function to fetch workout details from backend
    const getWorkout = async () => {
        try {
            const response = await api.get(`/workouts/${workoutId}`);
            const fetchedWorkout = response.data.workout || response.data;
            setWorkout(fetchedWorkout);
            setLiveExercises(fetchedWorkout?.exercises || []);
            syncTimerFromStorage();
        } catch (err) {
            setError("Could not fetch workout details.");
        }
    };

    useEffect(() => {
        if (token && workoutId) {
            getWorkout();
        }
    }, [workoutId, token]);

    // Uppdatera tiden direkt när appen/fliken kommer tillbaka från bakgrunden
    useEffect(() => {
        if (!workout || !workoutId) return;

        const handleVisibilityOrFocus = () => {
            if (document.visibilityState === "hidden") return;
            const stored = readStoredTimer(workoutId);
            if (stored) {
                setIsTimerPaused(Boolean(stored.isPaused));
                setElapsedSeconds(computeElapsedSecondsFromState(stored));
            }
        };

        document.addEventListener("visibilitychange", handleVisibilityOrFocus);
        window.addEventListener("focus", handleVisibilityOrFocus);
        return () => {
            document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
            window.removeEventListener("focus", handleVisibilityOrFocus);
        };
    }, [workout, workoutId]);

    // Ticka visningen varje sekund baserat på verklig tidsskillnad (inte +1)
    useEffect(() => {
        if (!workout || !workoutId || isTimerPaused || showSummaryModal) return;

        const updateFromRealTime = () => {
            const stored = readStoredTimer(workoutId);
            if (stored) {
                setElapsedSeconds(computeElapsedSecondsFromState(stored));
            } else {
                setElapsedSeconds((prev) => prev + 1);
            }
        };

        updateFromRealTime();
        const interval = setInterval(updateFromRealTime, 1000);

        return () => clearInterval(interval);
    }, [workout, workoutId, isTimerPaused, showSummaryModal]);

    const setPausedState = useCallback(
        (nextPaused) => {
            const stored = readStoredTimer(workoutId) || {
                startedAt: Date.now(),
                accumulatedMs: 0,
                isPaused: false,
            };

            if (nextPaused) {
                const currentTotalMs = stored.isPaused
                    ? Number(stored.accumulatedMs) || 0
                    : (Number(stored.accumulatedMs) || 0) +
                      Math.max(0, Date.now() - (Number(stored.startedAt) || Date.now()));

                const pausedState = {
                    startedAt: null,
                    accumulatedMs: currentTotalMs,
                    isPaused: true,
                };
                writeStoredTimer(workoutId, pausedState);
                setIsTimerPaused(true);
                setElapsedSeconds(Math.max(0, Math.floor(currentTotalMs / 1000)));
            } else {
                const baseMs = Number(stored.accumulatedMs) || 0;
                const resumedState = {
                    startedAt: Date.now(),
                    accumulatedMs: baseMs,
                    isPaused: false,
                };
                writeStoredTimer(workoutId, resumedState);
                setIsTimerPaused(false);
                setElapsedSeconds(Math.max(0, Math.floor(baseMs / 1000)));
            }
        },
        [workoutId]
    );

    const handleToggleTimerPause = useCallback(() => {
        setPausedState(!isTimerPaused);
    }, [isTimerPaused, setPausedState]);

    const handleResetSessionTimer = () => {
        const resetState = {
            startedAt: Date.now(),
            accumulatedMs: 0,
            isPaused: false,
        };
        writeStoredTimer(workoutId, resetState);
        setElapsedSeconds(0);
        setIsTimerPaused(false);
    };

    // Räkna ut total vikt (kgs * reps) på slutförda set
    const completedVolume = liveExercises.reduce((total, exercise) => {
        const exerciseVolume = (exercise.sets || []).reduce((sum, set) => {
            if (!set.completed) return sum;
            const kgs = Number(set.kgs) || 0;
            const reps = Number(set.reps) || 0;
            return sum + kgs * reps;
        }, 0);
        return total + exerciseVolume;
    }, 0);

    // Räkna ut total distans (km) och målminuter på slutförda cardio-aktiviteter
    const completedCardioDistance = liveExercises.reduce((total, exercise) => {
        const exDist = (exercise.sets || []).reduce((sum, set) => {
            if (!set.completed) return sum;
            return sum + (Number(set.distance) || 0);
        }, 0);
        return total + exDist;
    }, 0);

    const plannedCardioMinutes = liveExercises.reduce((total, exercise) => {
        const exMin = (exercise.sets || []).reduce((sum, set) => {
            if (!set.completed) return sum;
            return sum + (Number(set.minutes) || 0);
        }, 0);
        return total + exMin;
    }, 0);

    const allSets = liveExercises.flatMap((exercise) => exercise.sets || []);
    const completedSetsCount = allSets.filter((set) => Boolean(set.completed)).length;
    const completedActivitiesCount = liveExercises.filter(
        (ex) => Boolean(ex.completed) || (ex.sets || []).some((s) => Boolean(s.completed))
    ).length;
    const todayStr = new Date().toISOString().split("T")[0];

    const workoutSharePayload = {
        title: workout?.title || "",
        type: workout?.type || "strength",
        date: todayStr,
        durationSeconds: elapsedSeconds,
        durationFormatted: formatDuration(elapsedSeconds),
        totalVolume: isCardio ? 0 : completedVolume,
        totalDistance: isCardio ? completedCardioDistance : 0,
        plannedMinutes: isCardio ? plannedCardioMinutes : 0,
        completedActivitiesCount: isCardio ? completedActivitiesCount : 0,
        exercisesCount: liveExercises.length,
        completedSetsCount,
        totalSetsCount: allSets.length,
    };

    // Function to finish workout and update calendar
    const handleFinishWorkout = async () => {
        setError("");
        setIsFinishing(true);
        setPausedState(true);

        try {
            await api.post("/workouts/finish", {
                workoutId,
                date: todayStr,
                duration: elapsedSeconds,
            });

            clearStoredTimer(workoutId);
            setShowSummaryModal(true);
        } catch (err) {
            console.error("Error finishing workout:", err);
            setError("Could not save finished workout.");
            setPausedState(false);
        } finally {
            setIsFinishing(false);
        }
    };

    return (
        <section className="flex-1 px-2 md:px-6 max-w-2xl mx-auto pt-16 md:pt-24 xl:pt-8 pb-24 font-sans text-gray-800">
            {error && (
                <div className="w-full bg-red-50 text-red-600 border border-red-100 p-3 rounded-xl mb-6 text-xs font-medium">
                    {error}
                </div>
            )}

            {workout && (
                <div className="mt-4 flex flex-col items-center">
                    <div className="w-full max-w-lg text-center pb-5 mb-6 border-b border-gray-100">
                        <div className="inline-flex items-center justify-center gap-2.5">
                            <div className="p-2 bg-black text-white rounded-xl shadow-xs shrink-0">
                                {isCardio ? <LuTimer size={18} /> : <LuDumbbell size={18} />}
                            </div>
                            <h1 className="text-xl sm:text-2xl font-bold text-zinc-900 tracking-tight">
                                {workout.title}
                            </h1>
                        </div>
                        <p className="text-xs text-zinc-500 mt-1.5">
                            {isCardio
                                ? `${liveExercises.length} ${liveExercises.length === 1 ? "activity" : "activities"} · Track your time & check off when done`
                                : `${liveExercises.length} ${liveExercises.length === 1 ? "exercise" : "exercises"} · Check off each set as you go`}
                        </p>

                        {!isCardio && (
                            <div className="inline-flex items-center gap-2.5 mt-3 px-3.5 py-1 rounded-full bg-zinc-100 text-zinc-700 text-xs font-medium">
                                <LuTimer size={13} className="text-zinc-500 shrink-0" />
                                <span className="tabular-nums font-semibold">
                                    {formatDuration(elapsedSeconds)}
                                </span>
                                <button
                                    type="button"
                                    onClick={handleToggleTimerPause}
                                    className="text-[11px] font-semibold text-zinc-500 hover:text-zinc-900 underline cursor-pointer py-0.5"
                                >
                                    {isTimerPaused ? "Resume" : "Pause"}
                                </button>
                                <button
                                    type="button"
                                    onClick={handleResetSessionTimer}
                                    className="inline-flex items-center justify-center p-1.5 -mr-1 rounded-full text-zinc-400 hover:text-zinc-800 hover:bg-zinc-200/60 transition-colors cursor-pointer"
                                    title="Reset session timer"
                                    aria-label="Reset session timer"
                                >
                                    <FiRotateCcw size={12} />
                                </button>
                            </div>
                        )}
                    </div>

                    <div className="w-full max-w-lg">
                        <WorkoutCard
                            workout={workout}
                            currentUser={currentUser}
                            onExercisesChange={setLiveExercises}
                            sessionSeconds={elapsedSeconds}
                            isSessionPaused={isTimerPaused}
                            onToggleSessionPause={handleToggleTimerPause}
                            onResetSessionTimer={handleResetSessionTimer}
                        />

                        <button
                            type="button"
                            onClick={handleFinishWorkout}
                            disabled={isFinishing}
                            className="w-full mt-6 bg-black text-white py-2.5 rounded-xl font-medium text-sm hover:opacity-90 transition shadow-xs cursor-pointer disabled:opacity-50"
                        >
                            {isFinishing ? "Finishing..." : "Finish Workout"}
                        </button>
                    </div>
                </div>
            )}

            {showSummaryModal && (
                <WorkoutSummaryModal
                    workout={workout}
                    isCardio={isCardio}
                    elapsedSeconds={elapsedSeconds}
                    formatDuration={formatDuration}
                    completedVolume={completedVolume}
                    plannedCardioMinutes={plannedCardioMinutes}
                    completedCardioDistance={completedCardioDistance}
                    completedActivitiesCount={completedActivitiesCount}
                    completedSetsCount={completedSetsCount}
                    totalSetsCount={allSets.length}
                    exercisesCount={liveExercises.length}
                    onClose={() => setShowSummaryModal(false)}
                    onOpenShare={() => {
                        setShowSummaryModal(false);
                        setShowShareModal(true);
                    }}
                />
            )}

            {showShareModal && (
                <ShareWorkoutSessionModal
                    workoutData={workoutSharePayload}
                    onClose={() => setShowShareModal(false)}
                    onShared={() => {
                        setShowShareModal(false);
                        setShowSummaryModal(false);
                        navigate("/");
                    }}
                />
            )}
        </section>
    );
}

export default SingleWorkoutPage;