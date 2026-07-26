"use client";

import dynamic from "next/dynamic";

const AppHomeContent = dynamic(
  () => import("@/components/app/AppHomeContent"),
  { ssr: false, loading: () => <div className="min-h-screen animate-pulse bg-gray-900" /> }
);

export default function AppHomePage() {
  return <AppHomeContent />;
}
