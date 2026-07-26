"use client";

export type MarketCategory = "all" | "trending" | "crypto" | "sports" | "politics" | "pop-culture";

interface CategoryTabsProps {
  selected: MarketCategory;
  onChange: (category: MarketCategory) => void;
}

const categories: { id: MarketCategory; label: string; icon?: string }[] = [
  { id: "all", label: "All" },
  { id: "trending", label: "Trending" },
  { id: "crypto", label: "Crypto" },
  { id: "sports", label: "Sports" },
  { id: "politics", label: "Politics" },
  { id: "pop-culture", label: "Pop Culture" },
];

export function CategoryTabs({ selected, onChange }: CategoryTabsProps) {
  return (
    <div className="flex gap-2 overflow-x-auto pb-2 -mx-4 px-4 sm:mx-0 sm:px-0 scrollbar-hide">
      {categories.map((cat) => (
        <button
          key={cat.id}
          onClick={() => onChange(cat.id)}
          className={`px-3 sm:px-4 py-2.5 sm:py-2 rounded-lg text-sm font-medium whitespace-nowrap transition min-h-[44px] flex items-center ${
            selected === cat.id
              ? "bg-blue-600 text-white"
              : "bg-gray-800 text-gray-400 hover:bg-gray-700 hover:text-white"
          }`}
        >
          {cat.label}
        </button>
      ))}
    </div>
  );
}
