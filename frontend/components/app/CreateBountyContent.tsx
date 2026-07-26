"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { CreateBountyForm } from "@/components/bounty/CreateBountyForm";

function CreateBountyInner() {
  const searchParams = useSearchParams();
  const preselectedMarket = searchParams.get("market");

  return (
    <CreateBountyForm preselectedConditionId={preselectedMarket || undefined} />
  );
}

export default function CreateBountyContent() {
  return (
    <div className="max-w-2xl mx-auto">
      <h1 className="text-3xl font-bold text-white mb-2">Create Bounty</h1>
      <p className="text-gray-400 mb-8">
        Deposit USDC to incentivize someone to take a position on Polymarket.
      </p>
      <Suspense fallback={<div className="animate-pulse bg-gray-800 rounded-lg h-96" />}>
        <CreateBountyInner />
      </Suspense>
    </div>
  );
}
