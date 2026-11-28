import type { Metadata } from "next";
import { Suspense } from "react";
import "@/styles/pages/dashboard/command-center.css";
import { CommandCenterPage } from "@/views/dashboard/command-center/CommandCenterPage";

export const metadata: Metadata = {
  title: "Command center · T-1",
};

function CommandCenterSkeleton() {
  return (
    <div className="space-y-6" aria-busy="true" aria-label="Loading the command center">
      <div className="h-72 animate-pulse rounded-[32px] bg-surface-2" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-32 animate-pulse rounded-3xl bg-surface-2" />
        ))}
      </div>
      <div className="h-96 animate-pulse rounded-[28px] bg-surface-2" />
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<CommandCenterSkeleton />}>
      <CommandCenterPage />
    </Suspense>
  );
}
