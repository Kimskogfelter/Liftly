import React, { useState, useEffect, useRef, useCallback } from "react";
import { FiPlay, FiPause, FiRotateCcw } from "react-icons/fi";
import { Capacitor } from "@capacitor/core";
import { Haptics, ImpactStyle, NotificationType } from "@capacitor/haptics";
import { LocalNotifications } from "@capacitor/local-notifications";
import api from "../../api/axios";

// ============================================================================
// KONSTANTER & HJÄLPFUNKTIONER
// ============================================================================
const REST_PRESETS = [
    { label: "1m", seconds: 60 },
    { label: "1.5m", seconds: 90 },
    { label: "2m", seconds: 120 },
    { label: "3m", seconds: 180 },
    { label: "5m", seconds: 300 },
];

// Fast ID för vilotimerns lokala notis så nya tider ersätter gamla utan dubbletter
const REST_TIMER_NOTIF_ID = 101;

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

const normalizeExercisesForView = (workout) => {
    const list = workout?.exercises || [];
    if (workout?.type !== "cardio") return list;

    return list.map((ex) => ({
        ...ex,
        sets:
            Array.isArray(ex.sets) && ex.sets.length > 0
                ? ex.sets
                : [{ distance: 0, minutes: 0 }],
    }));
};

// ============================================================================
// HAPTIK & LOKALA NOTISER (INNE I APPEN VS. UTANFÖR APPEN)
// - Inne i appen: triggerHaptic + Web Audio används när timern går ut.
// - Utanför appen: LocalNotifications ger systemnotis med ljud och vibration.
// ============================================================================
const triggerHaptic = async (type) => {
    try {
        if (Capacitor.isNativePlatform()) {
            if (type === "setComplete") {
                await Haptics.impact({ style: ImpactStyle.Medium });
            } else if (type === "restComplete") {
                await Haptics.notification({ type: NotificationType.Success });
                // Extra vibration (400 ms) på Android som komplement för att verkligen kännas
                await Haptics.vibrate({ duration: 400 });
            }
            return;
        }

        // Webb-fallback (fungerar på Android Chrome, ignoreras tyst på iOS Safari)
        if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
            if (type === "stop") {
                navigator.vibrate(0);
            } else if (type === "setComplete") {
                navigator.vibrate(90);
            } else if (type === "restComplete") {
                navigator.vibrate([250, 120, 250]);
            }
        }
    } catch {
        // Ignorera om enheten eller webbläsaren blockerar haptik/vibration
    }
};

const ensureRestNotificationPermission = async () => {
    if (!Capacitor.isNativePlatform()) return false;

    try {
        const permStatus = await LocalNotifications.checkPermissions();
        if (permStatus.display === "granted") {
            return true;
        }
        if (permStatus.display === "prompt" || permStatus.display === "prompt-with-rationale") {
            const requested = await LocalNotifications.requestPermissions();
            return requested.display === "granted";
        }
        return false;
    } catch {
        return false;
    }
};

const scheduleRestTimerNotification = async (seconds) => {
    if (!Capacitor.isNativePlatform()) return;

    const cleanSec = Math.max(1, Math.floor(Number(seconds) || 0));
    try {
        // Rensa ev. tidigare schemalagd notis eller gammal levererad notis innan ny läggs
        await LocalNotifications.cancel({ notifications: [{ id: REST_TIMER_NOTIF_ID }] });
        await LocalNotifications.removeDeliveredNotifications({
            notifications: [{ id: REST_TIMER_NOTIF_ID }],
        });

        const hasPermission = await ensureRestNotificationPermission();
        if (!hasPermission) return;

        await LocalNotifications.schedule({
            notifications: [
                {
                    id: REST_TIMER_NOTIF_ID,
                    title: "Rest finished!",
                    body: "Time for your next set.",
                    schedule: {
                        at: new Date(Date.now() + cleanSec * 1000),
                        allowWhileIdle: true,
                    },
                },
            ],
        });
    } catch {
        // Ignorera om plattformen blockerar schemaläggning
    }
};

const cancelRestTimerNotification = async () => {
    if (!Capacitor.isNativePlatform()) return;

    try {
        await LocalNotifications.cancel({ notifications: [{ id: REST_TIMER_NOTIF_ID }] });
        await LocalNotifications.removeDeliveredNotifications({
            notifications: [{ id: REST_TIMER_NOTIF_ID }],
        });
    } catch {
        // Ignorera vid avbokning/rensning
    }
};

// ============================================================================
// KOMPONENT: WORKOUTCARD
// ============================================================================
function WorkoutCard({
    workout,
    currentUser,
    onExercisesChange,
    sessionSeconds = 0,
    isSessionPaused = false,
    onToggleSessionPause,
    onResetSessionTimer,
}) {
    const workoutType = workout?.type === "cardio" ? "cardio" : "strength";
    const isCardio = workoutType === "cardio";

    const [exercises, setExercises] = useState(() => normalizeExercisesForView(workout));

    // --- Vilotimer-state ---
    const [restSecondsLeft, setRestSecondsLeft] = useState(0);
    const [selectedRestPreset, setSelectedRestPreset] = useState(60);
    const [isRestRunning, setIsRestRunning] = useState(false);
    const [isRestComplete, setIsRestComplete] = useState(false);

    // --- Refs för ljud, alarm-loop och timer-övergångar ---
    const wasRestRunningRef = useRef(false);
    const audioCtxRef = useRef(null);
    const alertIntervalRef = useRef(null);

    // ------------------------------------------------------------------------
    // LJUD (WEB AUDIO) & ALARM-LOOP INNE I APPEN
    // ------------------------------------------------------------------------
    const unlockAudioContext = useCallback(async () => {
        try {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            if (!AudioCtx) return null;

            if (!audioCtxRef.current || audioCtxRef.current.state === "closed") {
                audioCtxRef.current = new AudioCtx();
            }

            const ctx = audioCtxRef.current;
            if (ctx.state === "suspended") {
                await ctx.resume();
            }

            const buffer = ctx.createBuffer(1, 1, 22050);
            const source = ctx.createBufferSource();
            source.buffer = buffer;
            source.connect(ctx.destination);
            source.start(0);

            return ctx;
        } catch {
            return null;
        }
    }, []);

    const playRestCompleteSound = useCallback(async (ctx) => {
        try {
            const targetCtx = ctx || audioCtxRef.current;
            if (!targetCtx || targetCtx.state === "closed") return;

            if (targetCtx.state === "suspended") {
                await targetCtx.resume();
            }

            const now = targetCtx.currentTime;
            // Tre distinkta toner så det hörs tydligare även med musik i lurarna
            [880, 1174.66, 1318.51].forEach((freq, idx) => {
                const osc = targetCtx.createOscillator();
                const gain = targetCtx.createGain();
                const startAt = now + idx * 0.13;

                osc.type = "sine";
                osc.frequency.setValueAtTime(freq, startAt);

                gain.gain.setValueAtTime(0.3, startAt);
                gain.gain.exponentialRampToValueAtTime(0.001, startAt + 0.13);

                osc.connect(gain);
                gain.connect(targetCtx.destination);

                osc.start(startAt);
                osc.stop(startAt + 0.14);
            });
        } catch {
            // Ignorera om webbläsaren blockerar ljud
        }
    }, []);

    const stopRestAlertLoop = useCallback(() => {
        if (alertIntervalRef.current) {
            clearInterval(alertIntervalRef.current);
            alertIntervalRef.current = null;
        }
        void triggerHaptic("stop");
    }, []);

    useEffect(() => {
        return () => {
            stopRestAlertLoop();
            void cancelRestTimerNotification();
            audioCtxRef.current?.close();
        };
    }, [stopRestAlertLoop]);

    useEffect(() => {
        setExercises(normalizeExercisesForView(workout));
    }, [workout]);

    // ------------------------------------------------------------------------
    // VILOTIMER: NEDRÄKNING, SLUT-DETEKTION & ALARM-LOOP
    // ------------------------------------------------------------------------
    useEffect(() => {
        if (!isRestRunning || restSecondsLeft <= 0) {
            if (restSecondsLeft <= 0 && isRestRunning) {
                setIsRestRunning(false);
            }
            return;
        }

        const interval = setInterval(() => {
            setRestSecondsLeft((prev) => {
                if (prev <= 1) {
                    setIsRestRunning(false);
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);

        return () => clearInterval(interval);
    }, [isRestRunning, restSecondsLeft]);

    // När timern går från aktiv nedräkning till 0: aktivera kvitteringsläge
    useEffect(() => {
        if (isRestRunning) {
            wasRestRunningRef.current = true;
            return;
        }

        if (wasRestRunningRef.current && restSecondsLeft === 0) {
            wasRestRunningRef.current = false;
            setIsRestComplete(true);
        }
    }, [isRestRunning, restSecondsLeft]);

    // Upprepa ljud + native haptik/vibration var 1.6s tills användaren klickar på "Got it"
    useEffect(() => {
        if (!isRestComplete || isCardio) {
            stopRestAlertLoop();
            return;
        }

        const fireAlert = () => {
            void playRestCompleteSound(audioCtxRef.current);
            void triggerHaptic("restComplete");
        };

        fireAlert();
        alertIntervalRef.current = setInterval(fireAlert, 1600);

        return () => {
            stopRestAlertLoop();
        };
    }, [isRestComplete, isCardio, playRestCompleteSound, stopRestAlertLoop]);

    // ------------------------------------------------------------------------
    // VILOTIMER-KONTROLLER (START, PAUSE/RESUME, -15s/+15s, CLEAR, GOT IT)
    // ------------------------------------------------------------------------
    const startRestTimer = (seconds = selectedRestPreset) => {
        void unlockAudioContext();
        stopRestAlertLoop();
        const cleanSec = Math.max(5, Number(seconds) || 60);
        setIsRestComplete(false);
        setSelectedRestPreset(cleanSec);
        setRestSecondsLeft(cleanSec);
        setIsRestRunning(true);
        void scheduleRestTimerNotification(cleanSec);
    };

    const handleToggleRestPause = () => {
        if (restSecondsLeft <= 0) return;

        if (isRestRunning) {
            // Pausa timern och avboka notisen så den inte plingar under paus
            setIsRestRunning(false);
            void cancelRestTimerNotification();
        } else {
            // Återuppta timern och schemalägg notis för återstående sekunder
            void unlockAudioContext();
            setIsRestRunning(true);
            void scheduleRestTimerNotification(restSecondsLeft);
        }
    };

    const adjustRestTimer = (deltaSeconds) => {
        void unlockAudioContext();
        stopRestAlertLoop();
        setIsRestComplete(false);

        const nextSec = Math.max(0, restSecondsLeft + deltaSeconds);
        setRestSecondsLeft(nextSec);

        if (nextSec === 0) {
            setIsRestRunning(false);
            void cancelRestTimerNotification();
            return;
        }

        // Om timern redan är igång, uppdatera även den schemalagda notisen till ny sluttid
        if (isRestRunning) {
            void scheduleRestTimerNotification(nextSec);
        }
    };

    const clearRestTimer = () => {
        wasRestRunningRef.current = false;
        stopRestAlertLoop();
        setIsRestRunning(false);
        setIsRestComplete(false);
        setRestSecondsLeft(0);
        void cancelRestTimerNotification();
    };

    const acknowledgeRestComplete = () => {
        wasRestRunningRef.current = false;
        stopRestAlertLoop();
        setIsRestComplete(false);
        setRestSecondsLeft(0);
        void cancelRestTimerNotification();
    };

    // ------------------------------------------------------------------------
    // ÖVNINGAR, SET & AUTOSAVE
    // ------------------------------------------------------------------------
    const updateExercisesState = (updatedExercises) => {
        setExercises(updatedExercises);
        onExercisesChange?.(updatedExercises);
    };

    const handleSetChange = (exerciseIndex, setIndex, field, value) => {
        const parsedValue = value === "" ? "" : Number(value);
        const updatedExercises = exercises.map((exercise, exIdx) => {
            if (exIdx !== exerciseIndex) return exercise;
            const updatedSets = (exercise.sets || []).map((set, sIdx) =>
                sIdx === setIndex ? { ...set, [field]: parsedValue } : set
            );
            return { ...exercise, sets: updatedSets };
        });
        updateExercisesState(updatedExercises);
    };

    const handleExerciseNoteChange = (exerciseIndex, value) => {
        const updatedExercises = exercises.map((exercise, exIdx) => {
            if (exIdx !== exerciseIndex) return exercise;
            return { ...exercise, note: value };
        });
        updateExercisesState(updatedExercises);
    };

    const autoSaveWorkout = async (exerciseList) => {
        try {
            await api.patch(`/workouts/${workout._id}/update`, {
                exercises: exerciseList,
            });
        } catch (err) {
            // console.error("Auto-save failed:", err);
        }
    };

    const toggleSetComplete = (exerciseIndex, setIndex) => {
        // Lås upp AudioContext tidigt vid användarinteraktion så framtida timer-ljud funkar pålitligt
        void unlockAudioContext();

        let markingAsDone = false;
        const updatedExercises = exercises.map((exercise, exIdx) => {
            if (exIdx !== exerciseIndex) return exercise;
            const updatedSets = (exercise.sets || []).map((set, sIdx) => {
                if (sIdx !== setIndex) return set;
                const nextCompleted = !set.completed;
                if (nextCompleted) markingAsDone = true;
                return { ...set, completed: nextCompleted };
            });
            return { ...exercise, sets: updatedSets };
        });

        // Taktil haptik när ett set bockas av som klart
        if (markingAsDone) {
            void triggerHaptic("setComplete");
        }

        updateExercisesState(updatedExercises);
        autoSaveWorkout(updatedExercises);
    };

    const allSets = exercises.flatMap((ex) => ex.sets || []);
    const completedSetsCount = allSets.filter((s) => Boolean(s.completed)).length;
    const liveVolume = allSets.reduce((sum, s) => {
        if (!s.completed) return sum;
        return sum + (Number(s.kgs) || 0) * (Number(s.reps) || 0);
    }, 0);

    const liveDistance = allSets.reduce((sum, s) => {
        if (!s.completed) return sum;
        return sum + (Number(s.distance) || 0);
    }, 0);

    return (
        <div className="bg-white rounded-lg p-4 sm:p-6 border border-gray-100 max-w-lg mx-auto shadow-xs w-full">
            {/* Toppdel: anpassad för Cardio vs Strength */}
            {isCardio ? (
                <div className="mb-5 pb-4 border-b border-zinc-100">
                    <div className="flex items-center justify-between gap-3 bg-zinc-50 border border-zinc-200/70 rounded-xl p-3.5">
                        <div>
                            <p className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                                Cardio Session Timer
                            </p>
                            <p className="text-2xl font-bold text-zinc-900 tabular-nums mt-0.5">
                                {formatDuration(sessionSeconds)}
                            </p>
                        </div>

                        <div className="flex items-center gap-1.5">
                            <button
                                type="button"
                                onClick={onToggleSessionPause}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold transition-colors cursor-pointer"
                            >
                                {isSessionPaused ? <FiPlay size={13} /> : <FiPause size={13} />}
                                <span>{isSessionPaused ? "Resume" : "Pause"}</span>
                            </button>
                            <button
                                type="button"
                                onClick={onResetSessionTimer}
                                className="p-2 rounded-lg bg-white hover:bg-zinc-100 text-zinc-600 border border-zinc-200 transition-colors cursor-pointer"
                                title="Reset timer"
                            >
                                <FiRotateCcw size={13} />
                            </button>
                        </div>
                    </div>

                    <div className="flex items-center justify-between text-xs mt-3 mb-2">
                        <span className="font-semibold text-zinc-500">
                            {completedSetsCount} of {allSets.length}{" "}
                            {allSets.length === 1 ? "activity" : "activities"} done
                        </span>
                        <span className="font-bold text-zinc-900">
                            {liveDistance > 0 ? `${liveDistance} km logged` : "Time-based session"}
                        </span>
                    </div>
                    <div className="w-full h-1.5 bg-zinc-100 rounded-full overflow-hidden">
                        <div
                            className="h-full bg-black transition-all duration-300 rounded-full"
                            style={{
                                width: allSets.length
                                    ? `${(completedSetsCount / allSets.length) * 100}%`
                                    : "0%",
                            }}
                        />
                    </div>
                </div>
            ) : (
                <>
                    {/* Vilotimer högst upp på styrkepass */}
                    <div className="mb-4 bg-zinc-50 border border-zinc-200/70 rounded-xl p-3">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                            <div>
                                <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400 block">
                                    Rest Timer
                                </span>
                                <span
                                    className={`text-lg font-bold tabular-nums ${
                                        restSecondsLeft > 0 ? "text-zinc-900" : "text-zinc-500"
                                    }`}
                                >
                                    {formatDuration(restSecondsLeft)}
                                </span>
                            </div>

                            <div className="flex items-center gap-1 flex-wrap">
                                {REST_PRESETS.map((preset) => (
                                    <button
                                        key={preset.seconds}
                                        type="button"
                                        onClick={() => startRestTimer(preset.seconds)}
                                        className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors cursor-pointer ${
                                            selectedRestPreset === preset.seconds && restSecondsLeft > 0
                                                ? "bg-zinc-900 text-white"
                                                : "bg-white hover:bg-zinc-100 text-zinc-700 border border-zinc-200"
                                        }`}
                                    >
                                        {preset.label}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="flex items-center justify-between gap-2 mt-2.5 pt-2 border-t border-zinc-200/60">
                            <div className="flex items-center gap-1">
                                <button
                                    type="button"
                                    onClick={() => adjustRestTimer(-15)}
                                    className="px-2 py-1 rounded-md bg-white hover:bg-zinc-100 text-zinc-600 border border-zinc-200 text-[11px] font-semibold cursor-pointer"
                                >
                                    -15s
                                </button>
                                <button
                                    type="button"
                                    onClick={() => adjustRestTimer(15)}
                                    className="px-2 py-1 rounded-md bg-white hover:bg-zinc-100 text-zinc-600 border border-zinc-200 text-[11px] font-semibold cursor-pointer"
                                >
                                    +15s
                                </button>
                            </div>

                            {restSecondsLeft > 0 && (
                                <div className="flex items-center gap-1.5">
                                    <button
                                        type="button"
                                        onClick={handleToggleRestPause}
                                        className="px-2.5 py-1 rounded-md bg-zinc-900 hover:bg-zinc-800 text-white text-[11px] font-semibold cursor-pointer"
                                    >
                                        {isRestRunning ? "Pause" : "Resume"}
                                    </button>
                                    <button
                                        type="button"
                                        onClick={clearRestTimer}
                                        className="px-2 py-1 rounded-md bg-zinc-200/70 hover:bg-zinc-300/70 text-zinc-700 text-[11px] font-semibold cursor-pointer"
                                    >
                                        Clear
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Progress-bar & live-stats för styrkepass */}
                    <div className="mb-5 pb-4 border-b border-zinc-100">
                        <div className="flex items-center justify-between text-xs mb-2">
                            <span className="font-semibold text-zinc-500">
                                {completedSetsCount} of {allSets.length} sets done
                            </span>
                            <span className="font-bold text-zinc-900">
                                {liveVolume.toLocaleString()} kg lifted
                            </span>
                        </div>
                        <div className="w-full h-1.5 bg-zinc-100 rounded-full overflow-hidden">
                            <div
                                className="h-full bg-black transition-all duration-300 rounded-full"
                                style={{
                                    width: allSets.length
                                        ? `${(completedSetsCount / allSets.length) * 100}%`
                                        : "0%",
                                }}
                            />
                        </div>
                    </div>
                </>
            )}

            {/* Lista med övningar / cardio-aktiviteter */}
            <div className="space-y-4">
                {exercises.map((exercise, exIdx) => (
                    <div
                        key={exercise._id || exIdx}
                        className="bg-zinc-50/80 rounded-xl p-3.5 sm:p-4 border border-zinc-100"
                    >
                        <div className="mb-3">
                            <h3 className="font-bold text-sm text-zinc-900">
                                {exercise.name}
                            </h3>
                            <input
                                type="text"
                                value={exercise.note || ""}
                                onChange={(e) => handleExerciseNoteChange(exIdx, e.target.value)}
                                onBlur={() => autoSaveWorkout(exercises)}
                                placeholder={
                                    isCardio
                                        ? "Add note (e.g. incline 12%, speed 4)"
                                        : "Add note (e.g. per dumbbell)"
                                }
                                className="mt-2 w-full bg-white/70 focus:bg-white text-[11px] text-zinc-600 placeholder-zinc-400 border border-zinc-200/80 focus:border-zinc-400 rounded-lg px-2.5 py-1.5 outline-none transition-colors"
                            />
                        </div>

                        {/* Samma rad-design för båda: (km + min) för cardio, (kg + reps) för strength */}
                        <div className="space-y-2.5">
                            {(exercise.sets || []).map((set, setIdx) => (
                                <div
                                    key={set._id || setIdx}
                                    className="flex items-center gap-1.5 sm:gap-3 text-xs w-full"
                                >
                                    <span className="font-semibold text-zinc-400 w-10 sm:w-12 shrink-0 text-[11px] sm:text-xs">
                                        {isCardio ? "Goal" : `Set ${setIdx + 1}`}
                                    </span>

                                    <div className="flex items-center gap-1 flex-1 min-w-0">
                                        <input
                                            type="number"
                                            step={isCardio ? "0.1" : "0.5"}
                                            value={isCardio ? (set.distance || "") : (set.kgs || "")}
                                            onChange={(e) =>
                                                handleSetChange(
                                                    exIdx,
                                                    setIdx,
                                                    isCardio ? "distance" : "kgs",
                                                    e.target.value
                                                )
                                            }
                                            onBlur={() => autoSaveWorkout(exercises)}
                                            placeholder="0"
                                            className="w-full min-w-9 max-w-14 p-1.5 bg-white border border-zinc-200 rounded-lg text-center font-medium text-xs focus:outline-none focus:border-zinc-400"
                                        />
                                        <span className="text-[10px] font-semibold text-zinc-400 shrink-0">
                                            {isCardio ? "km" : "kg"}
                                        </span>
                                    </div>

                                    <div className="flex items-center gap-1 flex-1 min-w-0">
                                        <input
                                            type="number"
                                            value={isCardio ? (set.minutes || "") : (set.reps || "")}
                                            onChange={(e) =>
                                                handleSetChange(
                                                    exIdx,
                                                    setIdx,
                                                    isCardio ? "minutes" : "reps",
                                                    e.target.value
                                                )
                                            }
                                            onBlur={() => autoSaveWorkout(exercises)}
                                            placeholder="0"
                                            className="w-full min-w-9 max-w-14 p-1.5 bg-white border border-zinc-200 rounded-lg text-center font-medium text-xs focus:outline-none focus:border-zinc-400"
                                        />
                                        <span className="text-[10px] font-semibold text-zinc-400 shrink-0">
                                            {isCardio ? "min" : "reps"}
                                        </span>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={() => toggleSetComplete(exIdx, setIdx)}
                                        className={`shrink-0 px-2.5 sm:px-3 py-1.5 rounded-lg font-semibold text-[11px] sm:text-xs cursor-pointer transition-all active:scale-95 ${
                                            set.completed
                                                ? "bg-emerald-500 text-white shadow-xs"
                                                : "bg-zinc-200 hover:bg-zinc-300 text-zinc-700"
                                        }`}
                                    >
                                        {set.completed ? "Done ✓" : "Check"}
                                    </button>
                                </div>
                            ))}
                        </div>
                    </div>
                ))}
            </div>

            {/* Centrerad popup när vilotimern är klar */}
            {!isCardio && isRestComplete && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/25 backdrop-blur-[2px] px-4">
                    <div className="w-full max-w-72.5 sm:max-w-xs rounded-lg border border-zinc-200 bg-white p-4 shadow-xl text-center">
                        <p className="text-sm font-bold text-zinc-900">
                            Rest finished!
                        </p>
                        <p className="text-xs text-zinc-500 mt-1 mb-3.5">
                            Time for your next set.
                        </p>

                        <button
                            type="button"
                            onClick={acknowledgeRestComplete}
                            className="w-full py-2 px-4 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-xs font-semibold transition-colors cursor-pointer"
                        >
                            Got it
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
}

export default WorkoutCard;