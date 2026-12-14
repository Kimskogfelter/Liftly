import React, { useState, useEffect } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { IoClose } from "react-icons/io5";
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

function SingleWorkoutPage({ currentUser }) {
    const { workoutId } = useParams(); // get workout ID from URL parameters
    const navigate = useNavigate();
    const [workout, setWorkout] = useState(null); // Workout is an object -> null as initial state
    const [liveExercises, setLiveExercises] = useState([]);
    const [error, setError] = useState("");
    const [isFinishing, setIsFinishing] = useState(false);
    const [showSummaryModal, setShowSummaryModal] = useState(false);
    const [showShareModal, setShowShareModal] = useState(false);

    // Passtimer i sekunder (tickar upp under aktivt pass)
    const [elapsedSeconds, setElapsedSeconds] = useState(0);
    const [isTimerPaused, setIsTimerPaused] = useState(false);

    const token = currentUser?.token;
    const isCardio = workout?.type === "cardio";

    // Function to fetch workout details from backend
    const getWorkout = async () => {
        try {
            const response = await api.get(`/workouts/${workoutId}`);
            const fetchedWorkout = response.data.workout || response.data;
            setWorkout(fetchedWorkout);
            setLiveExercises(fetchedWorkout?.exercises || []);
            setElapsedSeconds(0);
            setIsTimerPaused(false);
        } catch (err) {
            setError("Could not fetch workout details.");
        }
    };

    // Call getWorkout when component loads or when workoutId/token changes
    useEffect(() => {
        if (token && workoutId) {
            getWorkout();
        }
    }, [workoutId, token]);

    // Ticka passtimer när passet är laddat och inte pausat eller i sammanfattningsvy
    useEffect(() => {
        if (!workout || isTimerPaused || showSummaryModal) return;

        const interval = setInterval(() => {
            setElapsedSeconds((prev) => prev + 1);
        }, 1000);

        return () => clearInterval(interval);
    }, [workout, isTimerPaused, showSummaryModal]);

    const handleResetSessionTimer = () => {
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
        setIsTimerPaused(true);

        try {
            await api.post("/workouts/finish", {
                workoutId,
                date: todayStr,
                duration: elapsedSeconds,
            });

            setShowSummaryModal(true);
        } catch (err) {
            console.error("Error finishing workout:", err);
            setError("Could not save finished workout.");
            setIsTimerPaused(false);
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

            {/* if workout exists execute below code */}
            {workout && (
                <div className="mt-4 flex flex-col items-center">
                    {/* Centrerat sidhuvud anpassat efter Strength / Cardio */}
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

                        {/* Kompakt passtimer-pill för styrkepass */}
                        {!isCardio && (
                            <div className="inline-flex items-center gap-2.5 mt-3 px-3.5 py-1 rounded-full bg-zinc-100 text-zinc-700 text-xs font-medium">
                                <LuTimer size={13} className="text-zinc-500 shrink-0" />
                                <span className="tabular-nums font-semibold">
                                    {formatDuration(elapsedSeconds)}
                                </span>
                                <button
                                    type="button"
                                    onClick={() => setIsTimerPaused((prev) => !prev)}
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
                            onToggleSessionPause={() => setIsTimerPaused((prev) => !prev)}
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