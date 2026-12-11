import mongoose, { Schema } from "mongoose";

// ============================================================================
// SUBSCHEMA: KALENDERDELNING (månadsöversikt från kalendern)
// ============================================================================
const calendarShareSchema = new mongoose.Schema({
    month: { type: String, required: true }, // t.ex. "October 2026"
    days: [{
        date: { type: String }, // t.ex. "2026-10-01" eller dagnummer "1"
        dayNumber: { type: Number }, // 1, 2, 3...
        title: { type: String, default: "" }, // t.ex. "Överkropp"
        completed: { type: Boolean, default: false },
        hasWorkout: { type: Boolean, default: false }
    }]
}, { _id: false });

// ============================================================================
// SUBSCHEMA: SLUTFÖRT TRÄNINGSPASS (historik/sammanfattning av genomförd session)
// ============================================================================
const workoutShareSchema = new mongoose.Schema({
    title: { type: String, required: true },
    type: { type: String, default: "strength" }, // "strength" | "cardio"
    date: { type: String, default: "" },
    durationFormatted: { type: String, default: "" },
    durationSeconds: { type: Number, default: 0 },
    totalVolume: { type: Number, default: 0 },
    exercisesCount: { type: Number, default: 0 },
    completedSetsCount: { type: Number, default: 0 },
    totalSetsCount: { type: Number, default: 0 },
    completedActivitiesCount: { type: Number, default: 0 },
    totalDistance: { type: Number, default: 0 },
    plannedMinutes: { type: Number, default: 0 }
}, { _id: false });

// ============================================================================
// SUBSCHEMA: TRÄNINGSMALL (opt-in delning av passupplägg som kan klonas)
// ============================================================================
// Set för styrkemall (reps & vikt)
const templateStrengthSetSchema = new mongoose.Schema({
    reps: { type: Number, default: 0 },
    kgs: { type: Number, default: 0 }
}, { _id: false });

// Set/aktivitet för cardiomall (distans & tid)
const templateCardioSetSchema = new mongoose.Schema({
    distance: { type: Number, default: 0 },
    minutes: { type: Number, default: 0 }
}, { _id: false });

// Övning/aktivitet i en delad träningsmall
const workoutTemplateExerciseSchema = new mongoose.Schema({
    name: { type: String, required: true, trim: true },
    note: { type: String, default: "", trim: true },
    strengthSets: [templateStrengthSetSchema],
    cardioSets: [templateCardioSetSchema]
}, { _id: false });

// Själva träningsmallen som bäddas in i inlägget
const workoutTemplateSchema = new mongoose.Schema({
    title: { type: String, required: true, trim: true },
    type: {
        type: String,
        enum: ["strength", "cardio"],
        default: "strength"
    },
    exercises: [workoutTemplateExerciseSchema]
}, { _id: false });

// ============================================================================
// SUBSCHEMA: RECEPT (ingredienser, makros och instruktioner)
// ============================================================================
const ingredientSchema = new mongoose.Schema({
    name: { type: String, required: true }
}, { _id: false });

const nutritionSchema = new mongoose.Schema({
    calories: { type: Number, default: 0 },
    protein: { type: Number, default: 0 },
    carbs: { type: Number, default: 0 },
    fat: { type: Number, default: 0 }
}, { _id: false });

const recipeSchema = new mongoose.Schema({
    title: { type: String, required: true },
    prepTimeMinutes: { type: Number, default: 0 },
    servings: { type: Number, default: 1 },
    nutrition: nutritionSchema,
    ingredients: [ingredientSchema],
    instructions: [{ type: String }]
}, { _id: false });

// ============================================================================
// SUBSCHEMA: MEDIA-BESKÄRNING (fokus/zoom per mediafil i `media`)
// ============================================================================
const mediaCropSchema = new mongoose.Schema({
    x: { type: Number, default: 50, min: 0, max: 100 },
    y: { type: Number, default: 20, min: 0, max: 100 },
    zoom: { type: Number, default: 1, min: 1, max: 3 }
}, { _id: false });

// ============================================================================
// HUVUDMODELL: POST (själva inläggsschemat startar här)
// ============================================================================
const postSchema = new mongoose.Schema({
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    media: [{ type: String }],
    // Utsnitt/fokus per media-fil i samma ordning som `media`
    mediaCrops: [mediaCropSchema],
    content: { type: String },
    spotifyUrl: { type: String, default: "" },
    comments: [{ type: Schema.Types.ObjectId, ref: "Comment" }],
    likes: [{ type: Schema.Types.ObjectId, ref: "User" }],
    savesCount: { type: Number, default: 0, min: 0 },
    hashtags: [{ type: String }],
    category: { 
        type: String, 
        enum: ["General", "Food", "Supplements", "Training", "Music", "Activewear", "Mindset & Recovery", "Helpme"],
        default: "General"
    },
    subCategory: { 
        type: String, 
        default: "" 
    },
    // Frivilligt recept-fält
    recipe: { 
        type: recipeSchema, 
        default: null 
    },
    // Skapas från delning i kalendern
    calendarShare: {
        type: calendarShareSchema,
        default: null
    },
    // Skapas från delning av slutfört träningspass
    workoutShare: {
        type: workoutShareSchema,
        default: null
    },
    // Skapas från frivillig delning av en träningsmall (opt-in)
    workoutTemplate: {
        type: workoutTemplateSchema,
        default: null
    }
}, { timestamps: true });

// Skapar och exporterar Post-modellen
export const Post = mongoose.model('Post', postSchema);