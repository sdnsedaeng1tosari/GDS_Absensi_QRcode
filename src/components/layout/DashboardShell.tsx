"use client";

import React, { useState } from "react";
import Header from "@/components/layout/Header";
import Sidebar from "@/components/layout/Sidebar";

interface DashboardShellProps {
  user: {
    userId: string;
    username: string;
    fullName: string;
    schoolId: string;
    roles: string[];
    homeroomClassId?: string | null;
    guardianId?: string | null;
    teacherId?: string | null;
  };
  children: React.ReactNode;
}

export default function DashboardShell({ user, children }: DashboardShellProps) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-800">
      {/* Top Header */}
      <Header user={user} onMenuToggle={() => setSidebarOpen(!sidebarOpen)} />

      {/* Main Body */}
      <div className="flex-1 flex overflow-hidden">
        {/* Adaptive Sidebar */}
        <Sidebar
          roles={user?.roles || []}
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
        />

        {/* Main Content Viewport */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full">
          {children}
        </main>
      </div>
    </div>
  );
}
