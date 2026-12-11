import { Workout } from "../models/workoutModel.js";
import { User } from "../models/userModel.js";
import { CalendarLog } from "../models/calendarModel.js";
import { Post } from "../models/postModel.js";
import { HttpError } from "../models/errorModel.js";
import mongoose from "mongoose";

// Tillåtna pass-typer så att bara giltiga värden sparas i databasen
const ALLOWED_WORKOUT_TYPES = ["strength", "cardio"];

// Säkerställer att namn och anteckning (note) på varje övning är rena, trimmade strängar
const sanitizeExercises = (exercises = []) =>
    exercises.map((ex) => ({
        ...ex,
        name: typeof ex?.name === "string" ? ex.name.trim() : "",
        note: typeof ex?.note === "string" ? ex.note.trim() : "",
    }));

// Rensar pass-typen: faller tillbaka till "strength" om värdet saknas eller är ogiltigt
const sanitizeWorkoutType = (type) =>
    ALLOWED_WORKOUT_TYPES.includes(type) ? type : "strength";

// ---------------------------- CREATE WORKOUT --------------------------- 
// POST req: api/workouts/create
// PROTECTED
export const createWorkout = async (req, res, next) => {
    try {
        const { title, exercises, type } = req.body;

        // Validation: Check if required fields exist
        if (!title || !exercises || exercises.length === 0) {
            return next(new HttpError("Please provide a title and at least one exercise.", 422));
        }

        // Skapar passet med sanerad typ och övningar
        const newWorkout = await Workout.create({
            createdBy: req.user.id,
            title,
            type: sanitizeWorkoutType(type),
            exercises: sanitizeExercises(exercises)
        });

        return res.status(201).json({
            message: "Workout created successfully",
            workout: newWorkout
        });

    } catch (error) {
        return next(new HttpError(error.message || error, 500));
    }
};

// ---------------------------- SAVE WORKOUT TEMPLATE ---------------------------
// POST req: api/workouts/save-workout/:postId
// PROTECTED
// Klonar en delad träningsmall från ett inlägg till den inloggade användarens egna pass,
// med rensade fält och utan gamla _id:n så att ett helt fristående pass skapas.
export const saveWorkoutTemplate = async (req, res, next) => {
    try {
        const { postId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(postId)) {
            return next(new HttpError("Invalid post ID", 400));
        }

        const post = await Post.findById(postId).select("workoutTemplate");
        if (!post || !post.workoutTemplate) {
            return next(new HttpError("Workout template not found on this post.", 404));
        }

        const { title, type, exercises } = post.workoutTemplate;
        const cleanType = sanitizeWorkoutType(type);

        if (!title || !Array.isArray(exercises) || exercises.length === 0) {
            return next(new HttpError("Invalid workout template data.", 400));
        }

        const clonedExercises = exercises
            .filter((ex) => typeof ex?.name === "string" && ex.name.trim().length > 0)
            .map((ex) => {
                // Bygger nya rena set-objekt utan gamla _id:n beroende på pass-typ
                const sets =
                    cleanType === "cardio"
                        ? (ex.cardioSets || []).map((s) => ({
                              distance: Number.isFinite(Number(s?.distance)) ? Number(s.distance) : 0,
                              minutes: Number.isFinite(Number(s?.minutes)) ? Number(s.minutes) : 0
                          }))
                        : (ex.strengthSets || []).map((s) => ({
                              reps: Number.isFinite(Number(s?.reps)) ? Number(s.reps) : 0,
                              kgs: Number.isFinite(Number(s?.kgs)) ? Number(s.kgs) : 0
                          }));

                return {
                    name: ex.name.trim(),
                    note: typeof ex?.note === "string" ? ex.note.trim() : "",
                    sets
                };
            });

        if (clonedExercises.length === 0) {
            return next(new HttpError("Workout template has no valid exercises.", 400));
        }

        const clonedWorkout = await Workout.create({
            createdBy: req.user.id,
            title: title.trim(),
            type: cleanType,
            exercises: clonedExercises
        });

        return res.status(201).json({
            message: "Workout saved to your workouts!",
            workout: clonedWorkout
        });
    } catch (error) {
        return next(new HttpError(error.message || "Could not save workout template", 500));
    }
};


// ---------------------------- FINISH WORKOUT --------------------------- 
// POST req: api/workouts/finish
// PROTECTED
// Markerar ett träningspass som slutfört för valt datum i kalendern och sparar ev. passtid.
export const finishWorkout = async (req, res, next) => {
    try {
        const userId = req.user.id;
        // Tar emot valfri duration (i sekunder) från passets passtimer
        const { workoutId, date, duration } = req.body;

        if (!workoutId || !date) {
            return res.status(400).json({ message: "Workout ID and date are required." });
        }

        const workoutDoc = await Workout.findById(workoutId);
        if (!workoutDoc) {
            return res.status(404).json({ message: "Workout not found." });
        }

        // Säkerställer att duration är ett giltigt icke-negativt heltal innan det sparas
        const parsedDuration =
            typeof duration === "number" && Number.isFinite(duration) && duration >= 0
                ? Math.round(duration)
                : undefined;

        // 1. Leta efter en befintlig oavslutad post som matchar både datum och specifikt pass-ID
        let calendarEntry = await CalendarLog.findOne({ 
            user: userId, 
            date, 
            workout: workoutId, 
            completed: false 
        });

        // 2. Om ingen specifik hittades, leta efter valfri post på datumet (för bakåtkompatibilitet)
        if (!calendarEntry) {
            calendarEntry = await CalendarLog.findOne({ user: userId, date, completed: false });
        }

        if (calendarEntry) {
            // Uppdatera den hittade posten till avklarad och spara duration om den skickats med
            calendarEntry.workout = workoutId;
            calendarEntry.title = workoutDoc.title;
            calendarEntry.completed = true;
            if (parsedDuration !== undefined) {
                calendarEntry.duration = parsedDuration;
            }
            await calendarEntry.save();
        } else {
            // Skapa en ny kalenderpost med duration om den skickats med
            calendarEntry = await CalendarLog.create({
                user: userId,
                date,
                title: workoutDoc.title,
                workout: workoutId,
                completed: true,
                ...(parsedDuration !== undefined ? { duration: parsedDuration } : {})
            });
        }

        res.status(200).json({ 
            success: true, 
            message: "Workout finished and saved to calendar!", 
            calendarEntry 
        });

    } catch (error) {
        return next(new HttpError(error.message || "Server error while finishing workout", 500));
    }
};

// ---------------------------- GET USER WORKOUTS --------------------------- 
// GET req: api/workouts/user
// PROTECTED
export const getWorkouts = async (req, res, next) => {
    try {
        // Fetch all workout routines created by the logged-in user
        const workouts = await Workout.find({ createdBy: req.user.id })
            .sort({ createdAt: -1 });

        return res.status(200).json({
            message: "Workouts fetched successfully",
            workouts
        });

    } catch (error) {
        return next(new HttpError(error.message || "Could not fetch workouts", 500));
    }
};

// ---------------------------- GET SINGLE WORKOUT --------------------------- 
// GET req: api/workouts/:workoutId
// PROTECTED
export const getWorkout = async (req, res, next) => {
    try {
        const { workoutId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(workoutId)) {
            return next(new HttpError("Invalid workout ID", 400));
        }

        const workout = await Workout.findById(workoutId);

        if (!workout) {
            return next(new HttpError("Workout not found", 404));
        }

        // 🔒 Ägarkontroll på rått ObjectId innan populate
        if (!workout.createdBy.equals(req.user.id)) {
            return next(new HttpError("You are not authorized to view this workout", 403));
        }

        // Populera säkert efter behörighetskontrollen
        await workout.populate("createdBy", "username profileImage");

        return res.status(200).json({
            message: "Workout found",
            workout
        });

    } catch (error) {
        return next(new HttpError(error.message || "Could not fetch workout", 500));
    }
};

// ---------------------------- UPDATE WORKOUT --------------------------- 
// PATCH req: api/workouts/:workoutId/update
// PROTECTED
export const updateWorkout = async (req, res, next) => {
    try {
        const { workoutId } = req.params;
        const { title, exercises, type } = req.body;

        if (!mongoose.Types.ObjectId.isValid(workoutId)) {
            return next(new HttpError("Invalid workout ID", 400));
        }

        const workout = await Workout.findById(workoutId);

        if (!workout) {
            return next(new HttpError("Workout not found", 404));
        }

        // Check ownership
        if (!workout.createdBy.equals(req.user.id)) {
            return next(new HttpError("You are not authorized to update this workout", 403));
        }

        // Uppdaterar bara fält som faktiskt skickats med i requesten
        const updateFields = {};
        if (title) updateFields.title = title;
        if (type !== undefined) updateFields.type = sanitizeWorkoutType(type);
        if (exercises) updateFields.exercises = sanitizeExercises(exercises);

        const updatedWorkout = await Workout.findByIdAndUpdate(
            workoutId,
            { $set: updateFields },
            { new: true, runValidators: true }
        );

        return res.status(200).json({
            message: "Workout updated successfully",
            workout: updatedWorkout
        });

    } catch (error) {
        return next(new HttpError(error.message || "Could not update workout", 500));
    }
};

// ---------------------------- DELETE WORKOUT --------------------------- 
// DELETE req: api/workouts/:workoutId
// PROTECTED
export const deleteWorkout = async (req, res, next) => {
    try {
        const { workoutId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(workoutId)) {
            return next(new HttpError("Invalid workout ID", 400));
        }

        const workout = await Workout.findById(workoutId);

        if (!workout) {
            return next(new HttpError("Workout not found", 404));
        }

        // Check ownership
        if (!workout.createdBy.equals(req.user.id)) {
            return next(new HttpError("You are not authorized to delete this workout", 403));
        }

        await Workout.findByIdAndDelete(workoutId);

        return res.status(200).json({
            message: `Workout with ID ${workoutId} successfully deleted`
        });

    } catch (error) {
        return next(new HttpError(error.message || "Could not delete workout", 500));
    }
};