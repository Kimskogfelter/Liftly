import React, { useState } from "react";
import { IoClose } from "react-icons/io5";

// Parsar text med mellanslag eller kommatecken så mobila tangentbord (t.ex. Gboard) skapar taggar pålitligt
function parseHashtagText(rawValue, existingTags) {
  const endsWithSeparator = /[\s,]$/.test(rawValue);
  const parts = rawValue.split(/[\s,]+/);
  const completedParts = endsWithSeparator ? parts : parts.slice(0, -1);
  const remainder = endsWithSeparator ? "" : parts[parts.length - 1] || "";

  const formattedNew = completedParts
    .map((tag) => {
      const cleanTag = tag.trim().replace(/^#+/, "");
      return cleanTag ? `#${cleanTag.toLowerCase()}` : "";
    })
    .filter(Boolean);

  const updatedTags =
    formattedNew.length > 0
      ? [...new Set([...existingTags, ...formattedNew])]
      : existingTags;

  return { updatedTags, remainder };
}

function PostHashtagInput({ hashtags, onChange }) {
  const [hashtagInput, setHashtagInput] = useState("");

  const handleInputChange = (e) => {
    const { updatedTags, remainder } = parseHashtagText(e.target.value, hashtags);
    onChange(updatedTags);
    setHashtagInput(remainder);
  };

  const commitCurrentInput = () => {
    const cleanTag = hashtagInput.trim().replace(/^#+/, "");
    if (!cleanTag) {
      setHashtagInput("");
      return;
    }

    const nextList = [...new Set([...hashtags, `#${cleanTag.toLowerCase()}`])];
    onChange(nextList);
    setHashtagInput("");
  };

  return (
    <div className="space-y-1">
      <div className="flex flex-wrap items-center gap-1.5 border border-zinc-200 bg-gray-50/30 rounded-lg p-2.5 focus-within:border-zinc-400 transition-colors">
        {hashtags.map((tag) => (
          <span
            key={tag}
            className="inline-flex items-center gap-1 bg-zinc-200/70 text-zinc-800 text-[11px] font-medium py-0.5 px-2 rounded-md"
          >
            <span>{tag}</span>
            <button
              type="button"
              onClick={() => onChange(hashtags.filter((item) => item !== tag))}
              className="text-zinc-500 hover:text-black cursor-pointer"
              aria-label={`Remove ${tag}`}
            >
              <IoClose size={12} />
            </button>
          </span>
        ))}

        <input
          type="text"
          name="hashtags"
          value={hashtagInput}
          placeholder={hashtags.length === 0 ? "Add hashtags" : ""}
          onChange={handleInputChange}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              commitCurrentInput();
            } else if (
              e.key === "Backspace" &&
              !hashtagInput &&
              hashtags.length > 0
            ) {
              onChange(hashtags.slice(0, -1));
            }
          }}
          onBlur={commitCurrentInput}
          className="flex-1 min-w-28 bg-transparent text-xs text-gray-800 placeholder-gray-400 focus:outline-none py-0.5"
        />
      </div>
      <p className="text-[10px] text-zinc-400 px-1">
        Press Space to add hashtag
      </p>
    </div>
  );
}

export default PostHashtagInput;