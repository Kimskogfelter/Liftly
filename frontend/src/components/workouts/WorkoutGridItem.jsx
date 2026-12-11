import React, { useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { LuDumbbell } from "react-icons/lu";
import { FiEdit2, FiTrash2, FiPlay, FiShare2 } from "react-icons/fi";

import DeleteWorkoutModal from "./DeleteWorkoutModal";
import EditWorkoutModal from "./EditWorkoutModal";
import ShareWorkoutTemplateModal from "./ShareWorkoutTemplateModal";

function WorkoutGridItem({ workout, handleDeleteWorkout, handleEditWorkout, currentUser }) {
  const [showEditWorkoutModal, setShowEditWorkoutModal] = useState(false);
  const [showDeleteWorkoutModal, setShowDeleteWorkoutModal] = useState(false);
  const [showShareTemplateModal, setShowShareTemplateModal] = useState(false);

  return (
    <>
      <div className="bg-white rounded-lg p-5 border border-gray-100 shadow-sm hover:border-zinc-300 transition-all flex flex-col justify-between text-left group">

        {/* Header-sektion med titel till vänster och knappar till höger */}
        <div className="flex items-start justify-between gap-2 mb-4">
          <div>
            <h3 className="text-base font-bold text-zinc-900 tracking-wide">
              {workout.title}
            </h3>
            <p className="text-xs text-zinc-400 font-medium flex items-center gap-1.5 mt-0.5">
              <LuDumbbell size={13} className="text-zinc-500" />
              <span>{workout.exercises?.length || 0} exercises</span>
            </p>
          </div>

          {/* Action-knappar (Dela rutin / Redigera / Ta bort) till höger */}
          <div className="flex items-center gap-0.5 sm:gap-1 opacity-90 sm:opacity-80 sm:group-hover:opacity-100 transition-opacity shrink-0 -mr-1.5">
            <button
              type="button"
              onClick={() => setShowShareTemplateModal(true)}
              className="p-2 text-zinc-400 hover:text-black active:bg-zinc-200 hover:bg-zinc-100 rounded-lg transition-colors cursor-pointer"
              title="Share routine"
              aria-label="Share routine"
            >
              <FiShare2 size={15} className="sm:w-3.5 sm:h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setShowEditWorkoutModal(true)}
              className="p-2 text-zinc-400 hover:text-black active:bg-zinc-200 hover:bg-zinc-100 rounded-lg transition-colors cursor-pointer"
              title="Edit routine"
              aria-label="Edit routine"
            >
              <FiEdit2 size={15} className="sm:w-3.5 sm:h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => setShowDeleteWorkoutModal(true)}
              className="p-2 text-zinc-400 hover:text-red-600 active:bg-red-100 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
              title="Delete routine"
              aria-label="Delete routine"
            >
              <FiTrash2 size={15} className="sm:w-3.5 sm:h-3.5" />
            </button>
          </div>
        </div>

        {/* Starta pass-knapp */}
        <Link to={`/workouts/${workout._id}`} className="w-full">
          <button className="w-full py-2.5 bg-zinc-900 hover:bg-black text-white font-semibold text-xs rounded-xl flex items-center justify-center gap-2 transition-colors cursor-pointer shadow-xs">
            <FiPlay size={13} className="fill-white" />
            <span>Start Workout</span>
          </button>
        </Link>
      </div>

      {/* --- SHARE WORKOUT TEMPLATE MODAL PORTAL --- */}
      {showShareTemplateModal &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4 font-sans">
            <ShareWorkoutTemplateModal
              currentUser={currentUser}
              workout={workout}
              onClose={() => setShowShareTemplateModal(false)}
            />
          </div>,
          document.body
        )}

      {/* --- EDIT WORKOUT MODAL PORTAL --- */}
      {showEditWorkoutModal &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4 font-sans">
            <EditWorkoutModal
              currentUser={currentUser}
              workout={workout}
              handleEditWorkout={handleEditWorkout}
              onClose={() => setShowEditWorkoutModal(false)}
            />
          </div>,
          document.body
        )}

      {/* --- DELETE WORKOUT MODAL PORTAL --- */}
      {showDeleteWorkoutModal &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm p-4 font-sans">
            <DeleteWorkoutModal
              currentUser={currentUser}
              workout={workout}
              handleDeleteWorkout={handleDeleteWorkout}
              onClose={() => setShowDeleteWorkoutModal(false)}
            />
          </div>,
          document.body
        )}
    </>
  );
}

export default WorkoutGridItem;