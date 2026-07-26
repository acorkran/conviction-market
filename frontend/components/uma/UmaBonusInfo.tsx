"use client";

import { formatUnits } from "viem";

interface UmaBonusInfoProps {
  baseAmount: bigint;
  umaBonus: bigint;
  requiresUmaStaker: boolean;
  umaBonusClaimed?: boolean;
  showDetails?: boolean;
}

export function UmaBonusInfo({
  baseAmount,
  umaBonus,
  requiresUmaStaker,
  umaBonusClaimed = false,
  showDetails = false,
}: UmaBonusInfoProps) {
  const hasBonus = umaBonus > 0n;
  const totalValue = baseAmount + umaBonus;

  // Format amounts (assuming 6 decimals for USDC)
  const formatAmount = (amount: bigint) => {
    const formatted = parseFloat(formatUnits(amount, 6));
    return formatted.toLocaleString(undefined, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
  };

  if (!hasBonus && !requiresUmaStaker) {
    return null;
  }

  return (
    <div className="flex flex-col gap-1">
      {hasBonus && (
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-green-100 text-green-800 text-xs font-medium">
            <svg className="w-3 h-3" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
            </svg>
            +${formatAmount(umaBonus)} UMA Bonus
          </span>
          {umaBonusClaimed && (
            <span className="text-xs text-gray-500">(claimed)</span>
          )}
        </div>
      )}

      {requiresUmaStaker && (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-xs font-medium w-fit">
          <svg className="w-3 h-3" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
          </svg>
          UMA Staker Required
        </span>
      )}

      {showDetails && hasBonus && (
        <div className="text-xs text-gray-500 mt-1">
          <div className="flex justify-between">
            <span>Base Bounty:</span>
            <span>${formatAmount(baseAmount)}</span>
          </div>
          <div className="flex justify-between text-green-600">
            <span>UMA Bonus:</span>
            <span>+${formatAmount(umaBonus)}</span>
          </div>
          <div className="flex justify-between font-medium text-gray-900 pt-1 border-t border-gray-200 mt-1">
            <span>Total Value:</span>
            <span>${formatAmount(totalValue)}</span>
          </div>
        </div>
      )}
    </div>
  );
}

export function UmaBonusBadge({ amount }: { amount: bigint }) {
  const formatted = parseFloat(formatUnits(amount, 6)).toLocaleString(undefined, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });

  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-green-100 text-green-800 text-xs font-medium">
      +${formatted} UMA
    </span>
  );
}
