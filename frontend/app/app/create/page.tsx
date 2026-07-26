"use client";

import dynamic from "next/dynamic";

const CreateBountyContent = dynamic(
  () => import("@/components/app/CreateBountyContent"),
  { ssr: false, loading: () => <div className="min-h-screen animate-pulse bg-gray-900" /> }
);

export default function CreateBountyPage() {
  return <CreateBountyContent />;
}
