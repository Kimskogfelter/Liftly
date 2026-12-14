import React from "react";
import { IoCloseCircle } from "react-icons/io5";
import MediaCropPicker from "./MediaCropPicker";

function PostMediaSection({
  media,
  mediaPreviews,
  mediaCrops,
  activeMediaIndex,
  maxMediaFiles,
  onSelectIndex,
  onRemoveFile,
  onCropsChange,
}) {
  if (!media || media.length === 0) return null;

  return (
    <>
      {/* Visar antal valda filer av backendens maxgräns */}
      <div className="flex items-center justify-between px-0.5">
        <span className="text-[11px] font-medium text-zinc-500">
          Media ({media.length}/{maxMediaFiles})
        </span>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-2 pt-1 px-0.5">
        {media.map((file, index) => {
          const isVideoFile = file.type.startsWith("video/");
          const fileUrl = mediaPreviews[index];
          const isSelected = index === activeMediaIndex;

          return (
            <div
              key={index}
              onClick={() => onSelectIndex(index)}
              className={`relative shrink-0 w-24 h-24 rounded-xl overflow-hidden shadow-sm cursor-pointer transition-all ${
                isSelected
                  ? "ring-2 ring-black border border-black"
                  : "border border-gray-100 opacity-80 hover:opacity-100"
              }`}
            >
              {isVideoFile ? (
                <video
                  src={fileUrl}
                  className="w-full h-full object-cover"
                  controls={false}
                  muted
                />
              ) : (
                <img
                  src={fileUrl}
                  alt="Preview"
                  className="w-full h-full object-cover"
                />
              )}
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onRemoveFile(index);
                }}
                className="absolute top-1 right-1 bg-black/60 text-white rounded-full p-0.5 hover:bg-black transition-colors cursor-pointer"
              >
                <IoCloseCircle size={16} />
              </button>
            </div>
          );
        })}
      </div>

      <MediaCropPicker
        previews={mediaPreviews}
        crops={mediaCrops}
        activeIndex={activeMediaIndex}
        onChange={onCropsChange}
      />
    </>
  );
}

export default PostMediaSection;