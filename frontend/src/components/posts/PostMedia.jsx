import React, { useRef, useState } from 'react';
import { FiChevronLeft, FiChevronRight } from 'react-icons/fi';

const DEFAULT_CROP = { x: 50, y: 20, zoom: 1 };
const SWIPE_THRESHOLD = 45; // px innan vi byter bild

const PostMedia = ({
    hasMedia,
    isVideo,
    currentMediaUrl,
    currentMediaIndex,
    post,
    isDetailView,
    handlePrevMedia,
    handleNextMedia,
    setFullsizeImage
}) => {
    const startXRef = useRef(null);
    const startYRef = useRef(null);
    const didSwipeRef = useRef(false);
    const [dragOffsetX, setDragOffsetX] = useState(0);
    const [isDragging, setIsDragging] = useState(false);

    if (!hasMedia) return null;

    const totalMedia = post.media.length;
    const canSwipe = totalMedia > 1;

    const rawCrop = post?.mediaCrops?.[currentMediaIndex];
    const crop = {
        x: Number.isFinite(Number(rawCrop?.x)) ? Number(rawCrop.x) : DEFAULT_CROP.x,
        y: Number.isFinite(Number(rawCrop?.y)) ? Number(rawCrop.y) : DEFAULT_CROP.y,
        zoom: Number.isFinite(Number(rawCrop?.zoom)) ? Number(rawCrop.zoom) : DEFAULT_CROP.zoom,
    };

    const mediaStyle = {
        objectPosition: `${crop.x}% ${crop.y}%`,
        transformOrigin: `${crop.x}% ${crop.y}%`,
        transform: crop.zoom > 1 ? `scale(${crop.zoom})` : undefined,
    };

    const handlePointerDown = (e) => {
        if (!canSwipe) return;
        // Ignorera högerklick
        if (e.pointerType === "mouse" && e.button !== 0) return;

        startXRef.current = e.clientX;
        startYRef.current = e.clientY;
        didSwipeRef.current = false;
        setIsDragging(true);
    };

    const handlePointerMove = (e) => {
        if (!isDragging || startXRef.current === null || startYRef.current === null) return;

        const deltaX = e.clientX - startXRef.current;
        const deltaY = e.clientY - startYRef.current;

        // Om användaren scrollar mer vertikalt än horisontellt, låt sidscrollen ta över
        if (Math.abs(deltaY) > Math.abs(deltaX) && Math.abs(dragOffsetX) < 10) {
            return;
        }

        if (Math.abs(deltaX) > 8) {
            didSwipeRef.current = true;
        }

        // Litet motstånd i ändarna (första/sista bilden)
        const atStart = currentMediaIndex === 0 && deltaX > 0;
        const atEnd = currentMediaIndex === totalMedia - 1 && deltaX < 0;
        const dampedDeltaX = atStart || atEnd ? deltaX * 0.25 : deltaX;

        setDragOffsetX(dampedDeltaX);
    };

    const finishSwipe = (e) => {
        if (!isDragging) return;

        const finalDeltaX = dragOffsetX;
        setIsDragging(false);
        setDragOffsetX(0);

        if (Math.abs(finalDeltaX) >= SWIPE_THRESHOLD) {
            if (finalDeltaX < 0 && currentMediaIndex < totalMedia - 1) {
                handleNextMedia(e);
            } else if (finalDeltaX > 0 && currentMediaIndex > 0) {
                handlePrevMedia(e);
            }
        }

        startXRef.current = null;
        startYRef.current = null;

        // Nollställ swipe-flaggan strax efter click-eventet så ett svep inte öppnar detaljvyn
        setTimeout(() => {
            didSwipeRef.current = false;
        }, 0);
    };

    const handleContainerClickCapture = (e) => {
        if (didSwipeRef.current) {
            e.stopPropagation();
            e.preventDefault();
            didSwipeRef.current = false;
        }
    };

    return (
        <div
            data-feed-media="true"
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={finishSwipe}
            onPointerCancel={finishSwipe}
            onClickCapture={handleContainerClickCapture}
            className="relative w-[calc(100%+2rem)] -mx-4 -mt-1 mb-3 bg-gray-100 flex items-center justify-center overflow-hidden touch-pan-y select-none"
        >
            <div
                style={{
                    transform: `translate3d(${dragOffsetX}px, 0, 0)`,
                    transition: isDragging ? "none" : "transform 200ms ease-out",
                }}
                className="w-full flex items-center justify-center"
            >
                {isVideo ? (
                    <video
                        src={currentMediaUrl}
                        controls={true}
                        loop={true}
                        playsInline={true}
                        muted={true}
                        style={mediaStyle}
                        className="w-full h-96 object-cover"
                    />
                ) : (
                    <img
                        src={currentMediaUrl}
                        alt="Post media"
                        draggable={false}
                        style={mediaStyle}
                        className={`w-full h-96 object-cover ${isDetailView ? "cursor-zoom-in" : ""}`}
                        onClick={(e) => {
                            if (didSwipeRef.current) return;
                            if (isDetailView) {
                                e.preventDefault();
                                setFullsizeImage(currentMediaUrl);
                            }
                        }}
                        onError={(e) => {
                            e.currentTarget.style.display = "none";
                        }}
                    />
                )}
            </div>

            {currentMediaIndex > 0 && (
                <button
                    type="button"
                    onClick={(e) => {
                        e.stopPropagation();
                        handlePrevMedia(e);
                    }}
                    className="absolute left-2 p-1.5 rounded-full bg-black/60 text-white hover:bg-black/80 transition-colors z-10 cursor-pointer"
                >
                    <FiChevronLeft size={18} />
                </button>
            )}

            {currentMediaIndex < totalMedia - 1 && (
                <button
                    type="button"
                    onClick={(e) => {
                        e.stopPropagation();
                        handleNextMedia(e);
                    }}
                    className="absolute right-2 p-1.5 rounded-full bg-black/60 text-white hover:bg-black/80 transition-colors z-10 cursor-pointer"
                >
                    <FiChevronRight size={18} />
                </button>
            )}

            {totalMedia > 1 && (
                <div className="absolute bottom-2 flex gap-1 z-10">
                    {post.media.map((_, idx) => (
                        <div
                            key={idx}
                            className={`w-1.5 h-1.5 rounded-full transition-all ${idx === currentMediaIndex ? "bg-white scale-125" : "bg-white/50"}`}
                        />
                    ))}
                </div>
            )}
        </div>
    );
};

export default PostMedia;