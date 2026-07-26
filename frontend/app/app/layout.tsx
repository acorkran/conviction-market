"use client";

import dynamic from "next/dynamic";

const AppHeader = dynamic(
  () => import("@/components/layout/AppHeader").then((mod) => mod.AppHeader),
  { ssr: false, loading: () => <div className="h-16 bg-gray-900 border-b border-gray-800" /> }
);

export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <AppHeader />
      <main className="container mx-auto px-4 py-8">
        {children}
      </main>
    </>
  );
}
