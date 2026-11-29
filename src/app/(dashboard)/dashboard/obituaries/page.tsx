import type { Metadata } from "next";
import { Suspense } from "react";
import "@/styles/pages/dash-obituaries.css";
import { ObituariesPage } from "@/views/dashboard/obituaries/ObituariesPage";

export const metadata: Metadata = { title: "Obituaries · T-6" };

function ObituariesSkeleton() {
  return <div className="space-y-6" aria-busy="true" aria-label="Loading memorial notices"><div className="h-64 animate-pulse rounded-[28px] bg-surface-2"/><div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{[1,2,3].map((item)=><div key={item} className="h-60 animate-pulse rounded-3xl bg-surface-2"/>)}</div></div>;
}

export default function ObituariesRoute() {
  return <div className="page-dash-obituaries"><Suspense fallback={<ObituariesSkeleton/>}><ObituariesPage/></Suspense></div>;
}
