"use client";

import dynamic from "next/dynamic";

const LeaderboardContent = dynamic(
  () => import("@/components/app/LeaderboardContent"),
  { ssr: false, loading: () => <div className="min-h-screen animate-pulse bg-gray-900" /> }
);

export default function LeaderboardPage() {
  return <LeaderboardContent />;
}
