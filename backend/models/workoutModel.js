import mongoose, { Schema } from "mongoose";

const setSchema = new Schema({
    reps: { type: Number, default: 0 }, // reps för styrkepass
    kgs: { type: Number, default: 0 }, // kgs för styrkapass
    distance: { type: Number, default: 0 }, // km för cardio
    minutes: { type: Number, default: 0 }   // minuter för cardio
});

const exerciseSchema = new Schema({
    name: { type: String, required: true },
    sets: [setSchema],
    note: { type: String, default: "", trim: true }
});

const workoutSchema = new Schema({
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, required: true },
    type: {
        type: String,
        enum: ["strength", "cardio"],
        default: "strength"
    },
    exercises: [exerciseSchema]
}, { timestamps: true });

export const Workout = mongoose.model('Workout', workoutSchema);