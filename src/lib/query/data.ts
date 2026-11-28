import { useSuspenseQuery } from "@tanstack/react-query";

function useDataModule<T>(key: string, loader: () => Promise<T>): T {
  return useSuspenseQuery({
    queryKey: ["data", key],
    queryFn: loader,
    staleTime: Infinity,
    gcTime: Infinity,
  }).data;
}

export const useAccountData = () =>
  useDataModule("dashboard/account", () => import("@/data/dashboard/account"));
export const useCommunicationsData = () =>
  useDataModule("dashboard/communications", () => import("@/data/dashboard/communications"));
export const useContributionsData = () =>
  useDataModule("dashboard/contributions", () => import("@/data/dashboard/contributions"));
export const useFinanceAccessData = () =>
  useDataModule("dashboard/finance-access", () => import("@/data/dashboard/finance-access"));
export const useFinancesData = () =>
  useDataModule("dashboard/finances", () => import("@/data/dashboard/finances"));
export const useFoundationData = () =>
  useDataModule("dashboard/foundation", () => import("@/data/dashboard/foundation"));
export const useLoansData = () =>
  useDataModule("dashboard/loans", () => import("@/data/dashboard/loans"));
export const useProfessionsData = () =>
  useDataModule("dashboard/professions", () => import("@/data/dashboard/professions"));
export const useRecordsData = () =>
  useDataModule("dashboard/records", () => import("@/data/dashboard/records"));
export const useSettingsData = () =>
  useDataModule("dashboard/settings", () => import("@/data/dashboard/settings"));
export const usePageMapData = () =>
  useDataModule("dashboard/page-map", () => import("@/data/dashboard/page-map"));

export const useHeritageCommandCenterData = () =>
  useDataModule("heritage/command-center", () => import("@/data/heritage/command-center"));
export const useHeritageLineageData = () =>
  useDataModule("heritage/lineage", () => import("@/data/heritage/lineage"));
export const useHeritageMembersData = () =>
  useDataModule("heritage/members", () => import("@/data/heritage/members"));
export const useHeritageEventsData = () =>
  useDataModule("heritage/events", () => import("@/data/heritage/events"));
export const useHeritageGalleryData = () =>
  useDataModule("heritage/gallery", () => import("@/data/heritage/gallery"));

export const useFamilyBranchesData = () =>
  useDataModule("family/branches", () => import("@/data/family/branches"));
export const useFamilyPeopleData = () =>
  useDataModule("family/people", () => import("@/data/family/people"));
