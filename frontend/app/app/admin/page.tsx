"use client";

import dynamic from "next/dynamic";

const AdminDashboard = dynamic(
  () => import("@/components/admin/AdminDashboard"),
  { ssr: false, loading: () => <div className="min-h-screen animate-pulse bg-gray-900" /> }
);

export default function AdminPage() {
  return <AdminDashboard />;
}
