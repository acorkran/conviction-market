import { formatUnits } from "viem";

// Format USDC amount (6 decimals)
export function formatUSDC(amount: bigint): string {
  return parseFloat(formatUnits(amount, 6)).toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

// Parse USDC string to bigint
export function parseUSDC(amount: string): bigint {
  const num = parseFloat(amount);
  return BigInt(Math.floor(num * 1_000_000));
}

// Format address for display
export function formatAddress(address: string): string {
  return `${address.slice(0, 6)}...${address.slice(-4)}`;
}

// Format time remaining
export function formatTimeRemaining(timestamp: bigint): string {
  const now = BigInt(Math.floor(Date.now() / 1000));
  const diff = timestamp - now;

  if (diff <= 0n) {
    return "Expired";
  }

  const seconds = Number(diff);
  const days = Math.floor(seconds / 86400);
  const hours = Math.floor((seconds % 86400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);

  if (days > 0) {
    return `${days}d ${hours}h`;
  } else if (hours > 0) {
    return `${hours}h ${minutes}m`;
  } else {
    return `${minutes}m`;
  }
}

// Format timestamp to date string
export function formatDate(timestamp: bigint): string {
  return new Date(Number(timestamp) * 1000).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}

// Format timestamp to datetime string
export function formatDateTime(timestamp: bigint): string {
  return new Date(Number(timestamp) * 1000).toLocaleString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// Calculate ROI percentage
// ROI% = ((bountyAmount * (100 - feePercent) / 100) / minStakeRequired) * 100
export function calculateROI(bountyAmount: bigint, stakeRequired: bigint, feePercent: number = 3): number {
  if (stakeRequired === 0n) return 0;
  const netPayout = Number(bountyAmount) * (100 - feePercent) / 100;
  return (netPayout / Number(stakeRequired)) * 100;
}

// Get ROI color class based on percentage
// Green for >5%, yellow for 2-5%, gray for <2%
export function getROIColor(roi: number): string {
  if (roi > 5) return "text-green-400";
  if (roi >= 2) return "text-yellow-400";
  return "text-gray-400";
}

// Get ROI background color for badges
export function getROIBgColor(roi: number): string {
  if (roi > 5) return "bg-green-900/50 border-green-700";
  if (roi >= 2) return "bg-yellow-900/50 border-yellow-700";
  return "bg-gray-800 border-gray-600";
}

// Check if bounty is expired
export function isBountyExpired(expiresAt: bigint): boolean {
  const now = BigInt(Math.floor(Date.now() / 1000));
  return expiresAt <= now;
}

// Get outcome label
export function getOutcomeLabel(outcome: number): string {
  return outcome === 0 ? "YES" : "NO";
}

// Get outcome color
export function getOutcomeColor(outcome: number): string {
  return outcome === 0 ? "text-green-400" : "text-red-400";
}

// Copy to clipboard
export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
