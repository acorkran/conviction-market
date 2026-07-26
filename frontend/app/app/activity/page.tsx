"use client";

import dynamic from "next/dynamic";

const ActivityContent = dynamic(
  () => import("@/components/app/ActivityContent"),
  { ssr: false, loading: () => <div className="min-h-screen animate-pulse bg-gray-900" /> }
);

export default function ActivityPage() {
  return <ActivityContent />;
}
