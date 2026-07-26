"use client";

interface OddsBarProps {
  yesPercent: number;
  noPercent: number;
  showLabels?: boolean;
  size?: "sm" | "md" | "lg";
}

export function OddsBar({ yesPercent, noPercent, showLabels = true, size = "md" }: OddsBarProps) {
  const heights = {
    sm: "h-1.5",
    md: "h-2",
    lg: "h-3",
  };

  const textSizes = {
    sm: "text-xs",
    md: "text-sm",
    lg: "text-base",
  };

  return (
    <div className="w-full">
      {showLabels && (
        <div className={`flex justify-between mb-1.5 ${textSizes[size]}`}>
          <span className="text-green-400 font-medium">YES {yesPercent}%</span>
          <span className="text-red-400 font-medium">NO {noPercent}%</span>
        </div>
      )}
      <div className={`w-full ${heights[size]} rounded-full overflow-hidden flex bg-gray-700`}>
        <div
          className="bg-green-500 transition-all duration-300"
          style={{ width: `${yesPercent}%` }}
        />
        <div
          className="bg-red-500 transition-all duration-300"
          style={{ width: `${noPercent}%` }}
        />
      </div>
    </div>
  );
}
