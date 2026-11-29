"use client";

import { Combobox, ComboboxInput, ComboboxOption, ComboboxOptions } from "@headlessui/react";
import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import { Avatar } from "@/components/ui/PrimitivesA";
import { searchMembers, type FamilyGraph } from "@/lib/family/graph";
import type { Member } from "@/types/family";

export interface ControlRailProps { graph: FamilyGraph; onPick: (memberId: string) => void; }

/** Search the full verified directory without competing with the card explorer's category tabs. */
export function ControlRail({ graph, onPick }: ControlRailProps) {
  const [query, setQuery] = useState("");
  const results = useMemo(() => searchMembers(graph, query, 7), [graph, query]);
  return (
    <div className="lineage-explorer-search">
      <Combobox value={null as Member | null} onChange={(member: Member | null) => { if (member) { onPick(member.id); setQuery(""); } }}>
        <div className="relative">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-text-tertiary" aria-hidden />
          <ComboboxInput aria-label="Search family members by name or member ID" placeholder="Search the family directory…" className="ny-input pl-11" displayValue={() => query} onChange={(event) => setQuery(event.target.value)} />
          <ComboboxOptions anchor="bottom start" className="z-40 mt-2 max-h-80 w-[var(--input-width)] overflow-y-auto rounded-2xl border border-hairline bg-surface-1 p-1.5 shadow-lift empty:invisible focus:outline-none">
            {results.length === 0 && <div className="px-3 py-2 text-sm text-text-secondary">No family member matches that yet.</div>}
            {results.map((member) => <ComboboxOption key={member.id} value={member} className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 data-focus:bg-surface-2"><Avatar member={member} size={34} /><span className="min-w-0"><span className="block truncate text-sm font-semibold text-text-primary">{member.preferredName} {member.lastName}</span><span className="block truncate text-xs text-text-tertiary">{member.id} · {member.role} · Gen {member.generation}</span></span></ComboboxOption>)}
          </ComboboxOptions>
        </div>
      </Combobox>
      <span>Search verified family records. Choose a person to center the explorer.</span>
    </div>
  );
}
