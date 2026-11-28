import type { ReactNode } from "react";
import { DashboardShell } from "@/components/shell/DashboardShell";
import { PrefsProvider } from "@/components/shell/PrefsProvider";
import { ToastProvider } from "@/components/ui/overlay";
import { ToastProvider as HeritageToastProvider } from "@/components/ui/Toast";

export const metadata = {
  title: "Nalyanya · Family dashboard",
};

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <ToastProvider>
      <HeritageToastProvider>
        <PrefsProvider>
          <DashboardShell>{children}</DashboardShell>
        </PrefsProvider>
      </HeritageToastProvider>
    </ToastProvider>
  );
}
