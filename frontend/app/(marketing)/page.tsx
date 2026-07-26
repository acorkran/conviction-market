"use client";

import dynamic from "next/dynamic";

const MarketingHomeContent = dynamic(
  () => import("@/components/marketing/MarketingHomeContent"),
  { ssr: false, loading: () => <div className="min-h-screen animate-pulse bg-gray-900" /> }
);

export default function MarketingHomePage() {
  return <MarketingHomeContent />;
}
