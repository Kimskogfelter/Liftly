import React, { useState } from "react";
import api from "../../api/axios";
import { FiTrash2, FiPlus } from "react-icons/fi";
import { IoClose } from "react-icons/io5";

function EditWorkoutModal({ onClose, handleEditWorkout, workout, currentUser }) {

    const workoutId = workout._id;
    const [title, setTitle] = useState(workout.title || "");
    // Djuplokal kopia av exercises-arrayen för att undvika mutate-buggar
    const [exercises, setExercises] = useState(
        workout.exercises ? JSON.parse(JSON.stringify(workout.exercises)) : []
    );
    const [error, setError] = useState("");
    const [isSubmitting, setIsSubmitting] = useState(false);

    // --- HANDLERS FOR EXERCISES & SETS ---

    // 1. Ändra övningens namn
    const handleExerciseNameChange = (exIndex, value) => {
        const updated = [...exercises];
        updated[exIndex].name = value;
        setExercises(updated);
    };

    // 2. Ändra övningens valfria notis
    const handleExerciseNoteChange = (exIndex, value) => {
        const updated = [...exercises];
        updated[exIndex].note = value;
        setExercises(updated);
    };

    // 3. Ändra reps eller kgs för ett enskilt set
    const handleSetChange = (exIndex, setIndex, field, value) => {
        const updated = [...exercises];
        updated[exIndex].sets[setIndex][field] = value;
        setExercises(updated);
    };

    // 4. Lägg till nytt set i en övning
    const addSet = (exIndex) => {
        const updated = [...exercises];
        updated[exIndex].sets.push({ reps: 10, kgs: 0 });
        setExercises(updated);
    };

    // 5. Ta bort ett set från en övning
    const removeSet = (exIndex, setIndex) => {
        const updated = [...exercises];
        updated[exIndex].sets.splice(setIndex, 1);
        setExercises(updated);
    };

    // 6. Lägg till en helt ny övning
    const addExercise = () => {
        setExercises([...exercises, { name: "", note: "", sets: [{ reps: 10, kgs: 0 }] }]);
    };

    // 7. Ta bort en hel övning
    const removeExercise = (exIndex) => {
        const updated = exercises.filter((_, index) => index !== exIndex);
        setExercises(updated);
    };

    // 8. Sanera övningarna så reps, kgs och note blir rena innan de skickas
    const sanitizedExercises = exercises.map((ex) => ({
        ...ex,
        note: typeof ex.note === "string" ? ex.note.trim() : "",
        sets: ex.sets.map((s) => ({
            ...s,
            reps: Number(s.reps) || 0,
            kgs: Number(s.kgs) || 0,
        })),
    }));

    // --- SUBMIT ---
    const editWorkout = async (e) => {
        e.preventDefault();
        setIsSubmitting(true);
        setError("");

        try {
            const response = await api.patch(`/workouts/${workoutId}/update`, { title, exercises: sanitizedExercises });
            const updatedWorkout = response.data.workout;

            handleEditWorkout(updatedWorkout);
            onClose();
        } catch (err) {
            setError(err.response?.data?.message || "Could not update workout.");
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <div
            className="fixed inset-0 z-50 flex items-start sm:items-center justify-center p-0 sm:p-4 font-sans bg-black/40 backdrop-blur-sm overflow-y-auto"
            onClick={onClose}
        >
            <div
                className="w-full min-h-screen sm:min-h-0 sm:max-w-lg bg-white rounded-none sm:rounded-lg p-5 pt-6 sm:p-5 shadow-none sm:shadow-xl border-0 sm:border border-gray-100 text-left sm:max-h-[85vh] overflow-y-auto"
                onClick={(e) => e.stopPropagation()}
            >
                <div className="flex items-center justify-between mb-3">
                    <h3 className="text-sm font-bold text-gray-900">Edit Workout Routine</h3>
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

                <form onSubmit={editWorkout} className="space-y-4">
                    {/* Title */}
                    <div>
                        <label className="text-[11px] font-bold text-zinc-500 uppercase tracking-wider block mb-1">Title</label>
                        <input
                            type="text"
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            className="w-full text-xs text-gray-800 border border-zinc-200 rounded-lg p-2.5 bg-gray-50/30 focus:outline-none focus:border-zinc-400"
                            required
                        />
                    </div>

                    {/* Exercises Section */}
                    <div className="pt-2">
                        <label className="text-[11px] font-bold text-zinc-500 uppercase tracking-wider block mb-2">Exercises</label>

                        <div className="space-y-4">
                            {exercises.map((ex, exIndex) => (
                                <div key={ex._id || exIndex} className="p-3 bg-zinc-50 rounded-xl border border-zinc-200/60">

                                    {/* Exercise Header */}
                                    <div className="flex items-center justify-between gap-2 mb-2.5">
                                        <input
                                            type="text"
                                            placeholder="Exercise Name (e.g. Bench Press)"
                                            value={ex.name}
                                            onChange={(e) => handleExerciseNameChange(exIndex, e.target.value)}
                                            className="flex-1 text-xs font-semibold bg-white border border-zinc-200 rounded-lg p-2 focus:outline-none"
                                            required
                                        />
                                        <button
                                            type="button"
                                            onClick={() => removeExercise(exIndex)}
                                            className="w-8 h-8 flex items-center justify-center text-zinc-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-colors shrink-0 cursor-pointer"
                                        >
                                            <FiTrash2 size={15} />
                                        </button>
                                    </div>

                                    {/* Sets List */}
                                    <div className="space-y-2 pl-1">
                                        {ex.sets?.map((set, setIndex) => (
                                            <div key={set._id || setIndex} className="flex items-center gap-2 text-xs">
                                                <span className="text-zinc-400 font-medium w-10 shrink-0">Set {setIndex + 1}</span>

                                                {/* Reps */}
                                                <div className="flex items-center gap-1">
                                                    <input
                                                        type="number"
                                                        value={set.reps ?? ""}
                                                        onChange={(e) => handleSetChange(exIndex, setIndex, "reps", e.target.value)}
                                                        className="w-14 bg-white border border-zinc-200 rounded-md py-1.5 px-1 text-center font-medium"
                                                    />
                                                    <span className="text-zinc-400 text-[10px]">reps</span>
                                                </div>

                                                {/* Weight (kgs) */}
                                                <div className="flex items-center gap-1">
                                                    <input
                                                        type="number"
                                                        step="0.5"
                                                        value={set.kgs ?? ""}
                                                        onChange={(e) => handleSetChange(exIndex, setIndex, "kgs", e.target.value)}
                                                        className="w-14 bg-white border border-zinc-200 rounded-md py-1.5 px-1 text-center font-medium"
                                                    />
                                                    <span className="text-zinc-400 text-[10px]">kg</span>
                                                </div>

                                                {/* Remove Set */}
                                                {ex.sets.length > 1 && (
                                                    <button
                                                        type="button"
                                                        onClick={() => removeSet(exIndex, setIndex)}
                                                        className="w-7 h-7 flex items-center justify-center bg-zinc-200/60 hover:bg-red-100 text-zinc-500 hover:text-red-600 rounded-md transition-colors ml-auto shrink-0 text-sm font-bold cursor-pointer"
                                                        title="Ta bort set"
                                                    >
                                                        ×
                                                    </button>
                                                )}
                                            </div>
                                        ))}
                                    </div>

                                    {/* Add Set Button */}
                                    <button
                                        type="button"
                                        onClick={() => addSet(exIndex)}
                                        className="mt-2.5 text-xs text-zinc-600 font-semibold hover:text-black flex items-center gap-1 py-1 cursor-pointer"
                                    >
                                        <FiPlus size={12} /> Add Set
                                    </button>

                                    {/* Valfri notis för övningen */}
                                    <div className="mt-2.5 pt-2.5 border-t border-zinc-200/60">
                                        <span className="text-[9px] font-semibold text-zinc-400 block mb-0.5">Note (optional)</span>
                                        <input
                                            type="text"
                                            value={ex.note || ""}
                                            placeholder="e.g. Per dumbbell"
                                            onChange={(e) => handleExerciseNoteChange(exIndex, e.target.value)}
                                            className="w-full text-xs bg-white border border-zinc-200 rounded-md px-2.5 py-1.5 text-gray-800 placeholder-gray-400 outline-none focus:border-zinc-400"
                                        />
                                    </div>
                                </div>
                            ))}
                        </div>

                        {/* Add Exercise Button */}
                        <button
                            type="button"
                            onClick={addExercise}
                            className="mt-3 w-full py-2.5 bg-zinc-100 hover:bg-zinc-200 text-zinc-700 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                            <FiPlus size={14} /> Add Exercise
                        </button>
                    </div>

                    {/* Error Message */}
                    {error && (
                        <div className="bg-red-50 text-red-600 text-[11px] p-2.5 rounded-lg font-medium border border-red-100">
                            {error}
                        </div>
                    )}

                    {/* Action Button */}
                    <div className="pt-3 border-t border-gray-100">
                        <button
                            type="submit"
                            disabled={isSubmitting}
                            className="w-full py-2.5 px-4 bg-black hover:bg-zinc-800 text-white font-semibold rounded-xl transition-all cursor-pointer text-xs disabled:opacity-50"
                        >
                            {isSubmitting ? "Updating..." : "Update Workout Routine"}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

export default EditWorkoutModal;