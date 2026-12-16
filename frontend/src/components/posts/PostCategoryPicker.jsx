import React, { useRef, useEffect, useState } from "react";
import { FiChevronDown } from "react-icons/fi";

const POST_CATEGORIES = [
  { name: "General", subCategories: [] },
  {
    name: "Food",
    hasSelfSubCategory: true,
    subCategories: ["Breakfast", "Lunch & Dinner", "Desserts", "Candy", "Snacks"],
  },
  { name: "Supplements", subCategories: [] },
  {
    name: "Training",
    hasSelfSubCategory: true,
    subCategories: ["Cardio", "Lifting", "CrossFit", "Powerlifting", "Running", "Other"],
  },
  {
    name: "Music",
    hasSelfSubCategory: true,
    subCategories: ["Electronic", "Rock", "Metal", "HipHop", "Pop", "R&B", "Reggaeton", "Other"],
  },
  { name: "Activewear", subCategories: [] },
  { name: "Mindset & Recovery", subCategories: [] },
  { name: "Helpme", subCategories: [] },
];

function PostCategoryPicker({
  category,
  subCategory,
  onSelectCategory,
}) {
  const dropdownRef = useRef(null);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [expandedCategory, setExpandedCategory] = useState(null);

  useEffect(() => {
    const handleClickOutside = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setIsDropdownOpen(false);
        setExpandedCategory(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const getDisplayCategoryText = () => {
    if (subCategory && subCategory !== category) {
      return `Category: ${category} → ${subCategory}`;
    }
    return `Category: ${category}`;
  };

  const handleSelect = (nextCategory, nextSubCategory = "") => {
    onSelectCategory(nextCategory, nextSubCategory);
    setIsDropdownOpen(false);
    setExpandedCategory(null);
  };

  return (
    <div className="relative w-full" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsDropdownOpen((prev) => !prev)}
        className="w-full h-10 bg-zinc-100 hover:bg-zinc-200 text-zinc-700 text-xs font-semibold px-3 pr-7 rounded-lg flex items-center justify-between cursor-pointer outline-none transition-colors relative"
      >
        <span className="truncate">{getDisplayCategoryText()}</span>
        <FiChevronDown
          className="absolute right-3 top-1/2 -translate-y-1/2 text-zinc-500 shrink-0"
          size={12}
        />
      </button>

      {isDropdownOpen && (
        <div className="absolute left-0 bottom-full mb-1 w-full bg-white rounded-xl shadow-xl border border-zinc-100 py-1.5 z-50 text-xs font-medium text-zinc-700 max-h-64 overflow-y-auto">
          {POST_CATEGORIES.map((item) => {
            const hasSubs = item.subCategories.length > 0;
            const isExpanded = expandedCategory === item.name;
            const isSelected = category === item.name;

            if (!hasSubs) {
              return (
                <button
                  key={item.name}
                  type="button"
                  onClick={() => handleSelect(item.name, "")}
                  className={`w-full text-left px-3.5 py-2 hover:bg-zinc-100 transition-colors ${
                    isSelected ? "bg-zinc-50 font-semibold text-black" : ""
                  }`}
                >
                  {item.name}
                </button>
              );
            }

            return (
              <div key={item.name}>
                <div
                  onClick={() =>
                    setExpandedCategory(isExpanded ? null : item.name)
                  }
                  className={`w-full text-left px-3.5 py-2 hover:bg-zinc-100 transition-colors flex items-center justify-between cursor-pointer ${
                    isSelected ? "bg-zinc-50 font-semibold text-black" : ""
                  }`}
                >
                  <span
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSelect(
                        item.name,
                        item.hasSelfSubCategory ? item.name : ""
                      );
                    }}
                  >
                    {item.name}
                  </span>
                  <FiChevronDown
                    size={12}
                    className={`text-zinc-400 transition-transform ${
                      isExpanded ? "rotate-180" : ""
                    }`}
                  />
                </div>

                {isExpanded && (
                  <div className="bg-zinc-50/80 py-1 border-y border-zinc-100">
                    {item.subCategories.map((sub) => (
                      <button
                        key={sub}
                        type="button"
                        onClick={() => handleSelect(item.name, sub)}
                        className={`w-full text-left pl-7 pr-3.5 py-1.5 hover:bg-zinc-200/50 transition-colors text-zinc-600 ${
                          subCategory === sub
                            ? "font-semibold text-black bg-zinc-200/40"
                            : ""
                        }`}
                      >
                        └ {sub}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default PostCategoryPicker;