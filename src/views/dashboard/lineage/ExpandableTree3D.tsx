"use client";

import { ArrowLeft, ArrowRight, Home, Plus, Users, UserRound, UserPlus } from "lucide-react";
import Image from "next/image";
import { useMemo, useState, type CSSProperties, type FormEvent } from "react";
import { CURRENT_USER_ID } from "@/data/heritage/lineage";
import { BRANCH_BY_ID } from "@/data/family/branches";
import { ModalDialog } from "@/components/ui/ModalDialog";
import type { FamilyGraph } from "@/lib/family/graph";
import type { Member, Gender } from "@/types/family";

const ROOT_ID = "NY-MBR-00001";
const PAGE_SIZE = 8;
type Category = "kin" | "relatives" | "friends";
type LocalMember = { member: Member; relation: string; category: Category; anchorId: string };

function spouseOf(graph: FamilyGraph, member: Member): Member | null {
  return member.spouseId ? graph.memberById.get(member.spouseId) ?? null : null;
}

function childrenOf(graph: FamilyGraph, member: Member): Member[] {
  const partner = spouseOf(graph, member);
  const ids = new Set([...(graph.childrenOf.get(member.id) ?? []), ...(partner ? graph.childrenOf.get(partner.id) ?? [] : [])]);
  return Array.from(ids).map((id) => graph.memberById.get(id)).filter((item): item is Member => Boolean(item))
    .sort((a, b) => a.birthYear - b.birthYear || a.id.localeCompare(b.id));
}

function parentsOf(graph: FamilyGraph, member: Member): Member[] {
  return member.parentId ? [graph.memberById.get(member.parentId)].filter((item): item is Member => Boolean(item)) : [];
}

function siblingsOf(graph: FamilyGraph, member: Member): Member[] {
  if (!member.parentId) return [];
  return (graph.childrenOf.get(member.parentId) ?? []).filter((id) => id !== member.id)
    .map((id) => graph.memberById.get(id)).filter((item): item is Member => Boolean(item));
}

function directKin(graph: FamilyGraph, anchor: Member): { member: Member; relation: string }[] {
  const records: { member: Member; relation: string }[] = [];
  const partner = spouseOf(graph, anchor);
  if (partner) records.push({ member: partner, relation: "Spouse" });
  parentsOf(graph, anchor).forEach((member) => records.push({ member, relation: "Parent" }));
  siblingsOf(graph, anchor).forEach((member) => records.push({ member, relation: "Sibling" }));
  childrenOf(graph, anchor).forEach((member) => records.push({ member, relation: "Child" }));
  const unique = new Map<string, { member: Member; relation: string }>();
  records.forEach((record) => unique.set(record.member.id, record));
  return Array.from(unique.values());
}

function descendantDistance(graph: FamilyGraph, ancestorId: string, memberId: string): number | null {
  let cursor = graph.memberById.get(memberId);
  let distance = 0;
  while (cursor?.parentId) {
    distance += 1;
    if (cursor.parentId === ancestorId) return distance;
    cursor = graph.memberById.get(cursor.parentId);
  }
  return null;
}

function relationBetween(graph: FamilyGraph, anchor: Member, member: Member): string {
  if (member.id === anchor.id) return "Selected member";
  if (spouseOf(graph, anchor)?.id === member.id) return "Spouse";
  if (member.parentId === anchor.id) return "Child";
  if (anchor.parentId === member.id) return "Parent";
  if (siblingsOf(graph, anchor).some((item) => item.id === member.id)) return "Sibling";
  const down = descendantDistance(graph, anchor.id, member.id);
  if (down === 2) return "Grandchild";
  if (down && down > 2) return `${"Great-".repeat(down - 2)}grandchild`;
  const up = descendantDistance(graph, member.id, anchor.id);
  if (up === 2) return "Grandparent";
  if (up && up > 2) return `${"Great-".repeat(up - 2)}grandparent`;
  return "Extended family";
}

function initials(member: Member): string {
  return `${member.firstName[0] ?? ""}${member.lastName[0] ?? ""}`.toUpperCase();
}

function MemberCard({ member, relation, selected, selectable = true, onSelect, onProfile }: {
  member: Member;
  relation: string;
  selected?: boolean;
  selectable?: boolean;
  onSelect: () => void;
  onProfile: () => void;
}) {
  const branch = BRANCH_BY_ID[member.branchId];
  return (
    <article className={`lineage-explorer-card${selected ? " is-anchor" : ""}`} style={{ "--card-accent": branch?.color ?? "#39724f" } as CSSProperties}>
      <div className="lineage-explorer-card-main">
        <span className="lineage-explorer-avatar" aria-hidden>
          {member.photo ? <Image src={member.photo} alt="" fill sizes="48px" unoptimized /> : initials(member)}
        </span>
        <span className="lineage-explorer-card-copy">
          <strong>{member.preferredName} {member.lastName}</strong>
          <span>{relation} · Generation {member.generation}</span>
        </span>
      </div>
      {selectable && <div className="lineage-explorer-card-actions"><button type="button" onClick={onSelect}>View family <ArrowRight size={14} /></button><button type="button" className="is-secondary" onClick={onProfile}>View profile</button></div>}
    </article>
  );
}

function AddMemberWizard({ open, anchor, onClose, onSave }: {
  open: boolean;
  anchor: Member;
  onClose: () => void;
  onSave: (member: Member, relation: string, category: Category) => void;
}) {
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const [values, setValues] = useState({ firstName: "", middleName: "", lastName: "", preferredName: "", gender: "female" as Gender, birthYear: "", relation: "Child", category: "kin" as Category, homeTown: "", county: "", profession: "", phone: "", email: "", photo: "", bio: "" });
  if (!open) return null;
  const set = (key: keyof typeof values, value: string) => setValues((current) => ({ ...current, [key]: value }));
  const closeWizard = () => {
    setStep(0);
    setError("");
    setValues({ firstName: "", middleName: "", lastName: "", preferredName: "", gender: "female", birthYear: "", relation: "Child", category: "kin", homeTown: "", county: "", profession: "", phone: "", email: "", photo: "", bio: "" });
    onClose();
  };
  const next = (event: FormEvent) => {
    event.preventDefault();
    if (step === 0 && (!values.firstName.trim() || !values.lastName.trim())) { setError("Enter the member’s first and last name."); return; }
    if (step === 1 && (!values.birthYear || Number(values.birthYear) < 1900 || Number(values.birthYear) > new Date().getFullYear())) { setError("Enter a valid year of birth."); return; }
    setError("");
    if (step < 2) { setStep((current) => current + 1); return; }
    const relation = values.relation;
    const category = values.category;
    const newMember: Member = {
      id: `local-${Date.now()}`, firstName: values.firstName.trim(), middleName: values.middleName.trim() || undefined,
      lastName: values.lastName.trim(), preferredName: values.preferredName.trim() || values.firstName.trim(), gender: values.gender,
      generation: anchor.generation + (relation === "Child" ? 1 : relation === "Parent" ? -1 : 0), birthYear: Number(values.birthYear),
      branchId: anchor.branchId, parentId: relation === "Child" ? anchor.id : null, spouseId: null, role: relation,
      homeTown: values.homeTown.trim(), county: values.county.trim(), profession: values.profession.trim(), phone: values.phone.trim() || undefined,
      email: values.email.trim() || undefined, photo: values.photo.trim() || undefined, whatsapp: false, preferredChannel: "WhatsApp", bio: values.bio.trim(), walletKes: 0,
      saccoShares: 0, activeLoans: 0, contributionsKes: 0, lifeEvents: [],
    };
    onSave(newMember, relation, category);
    setStep(0);
    setValues({ firstName: "", middleName: "", lastName: "", preferredName: "", gender: "female", birthYear: "", relation: "Child", category: "kin", homeTown: "", county: "", profession: "", phone: "", email: "", photo: "", bio: "" });
  };
  const field = (label: string, key: keyof typeof values, type = "text", required = false) => (
    <label className="lineage-wizard-field">{label}{required && <span aria-hidden> *</span>}
      <input autoComplete="off" required={required} type={type} value={values[key]} onChange={(event) => set(key, event.target.value)} />
    </label>
  );
  return (
    <ModalDialog open={open} onClose={closeWizard} title="Add a family member" description={`Add verified details and a relationship to ${anchor.preferredName} ${anchor.lastName}.`} size="lg">
      <div className="lineage-member-wizard">
        <div className="lineage-wizard-progress" role="list" aria-label={`Wizard progress, step ${step + 1} of 3`}>{["Identity", "Relationship", "Details"].map((label, index) => <span key={label} role="listitem" aria-current={step === index ? "step" : undefined} className={index <= step ? "is-current" : ""}><i>{index + 1}</i>{label}</span>)}</div>
        <form onSubmit={next}>
          {step === 0 && <div className="lineage-wizard-grid">{field("First name", "firstName", "text", true)}{field("Middle name", "middleName")}{field("Last name", "lastName", "text", true)}{field("Preferred name", "preferredName")}<label className="lineage-wizard-field">Gender<select value={values.gender} onChange={(event) => set("gender", event.target.value)}><option value="female">Female</option><option value="male">Male</option></select></label>{field("Year of birth", "birthYear", "number", true)}</div>}
          {step === 1 && <div className="lineage-wizard-grid"><label className="lineage-wizard-field">Relationship to {anchor.preferredName}<select value={values.relation} onChange={(event) => set("relation", event.target.value)}><option>Child</option><option>Parent</option><option>Spouse</option><option>Relative</option><option>Friend</option></select></label><label className="lineage-wizard-field">Show in category<select value={values.category} onChange={(event) => set("category", event.target.value)}><option value="kin">Kin</option><option value="relatives">Relatives</option><option value="friends">Friends</option></select></label><p className="lineage-wizard-note">This adds a local preview card linked to the selected member. It does not publish or change shared family records.</p></div>}
          {step === 2 && <div className="lineage-wizard-grid">{field("Home town", "homeTown")}{field("County", "county")}{field("Profession", "profession")}{field("Phone", "phone", "tel")}{field("Email", "email", "email")}{field("Photo URL", "photo", "url")}<label className="lineage-wizard-field lineage-wizard-wide">Short bio<textarea rows={3} value={values.bio} onChange={(event) => set("bio", event.target.value)} /></label></div>}
          {error && <p className="lineage-wizard-error" role="alert">{error}</p>}
          <footer className="lineage-wizard-footer"><button type="button" className="lineage-wizard-secondary" onClick={() => step === 0 ? closeWizard() : setStep((current) => current - 1)}>{step === 0 ? "Cancel" : "Back"}</button><span>Step {step + 1} of 3</span><button type="submit" className="lineage-wizard-primary">{step === 2 ? "Save member" : "Continue"}<ArrowRight size={16} /></button></footer>
        </form>
      </div>
    </ModalDialog>
  );
}

export type ExpandableTree3DProps = { graph: FamilyGraph; focusKey: string | null; onPick: (memberId: string, branchId?: string) => void; };

export function ExpandableTree3D({ graph, focusKey, onPick }: ExpandableTree3DProps) {
  const root = graph.memberById.get(ROOT_ID) ?? graph.members[0];
  const selectedId = focusKey?.split("@")[0] ?? null;
  const [anchorId, setAnchorId] = useState(selectedId ?? ROOT_ID);
  const [trail, setTrail] = useState<string[]>([]);
  const [category, setCategory] = useState<Category>("kin");
  const [page, setPage] = useState(0);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [localMembers, setLocalMembers] = useState<LocalMember[]>([]);
  const anchor = graph.memberById.get(anchorId) ?? root;
  const allKin = useMemo(() => directKin(graph, anchor), [graph, anchor]);
  const allRelatives = useMemo(() => graph.members.filter((member) => member.id !== anchor.id && member.branchId === anchor.branchId && !allKin.some((kin) => kin.member.id === member.id))
    .sort((a, b) => a.generation - b.generation || a.lastName.localeCompare(b.lastName)), [graph, anchor, allKin]);
  const locals = localMembers.filter((entry) => entry.category === category && entry.anchorId === anchor.id);
  const records = category === "kin" ? [...allKin.map((entry) => ({ ...entry, category })), ...locals.map((entry) => ({ member: entry.member, relation: entry.relation, category }))]
    : category === "relatives" ? [...allRelatives.map((member) => ({ member, relation: relationBetween(graph, anchor, member), category })), ...locals.map((entry) => ({ member: entry.member, relation: entry.relation, category }))]
      : locals.map((entry) => ({ member: entry.member, relation: entry.relation, category }));
  const pageCount = Math.max(1, Math.ceil(records.length / PAGE_SIZE));
  const visible = records.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  const selectAnchor = (member: Member) => {
    setTrail((current) => [...current, anchor.id]);
    setAnchorId(member.id);
    setPage(0);
  };
  const previous = () => {
    const previousId = trail.at(-1);
    if (previousId) { setTrail((current) => current.slice(0, -1)); setAnchorId(previousId); }
    else { setAnchorId(root.id); }
    setPage(0);
  };
  const goRoot = () => { setTrail([]); setAnchorId(root.id); setPage(0); };
  const goMine = () => {
    const mine = graph.memberById.get(CURRENT_USER_ID);
    if (mine) { setTrail([]); setAnchorId(mine.id); setPage(0); }
  };
  const saveMember = (member: Member, relation: string, memberCategory: Category) => {
    setLocalMembers((current) => [...current, { member, relation, category: memberCategory, anchorId: anchor.id }]);
    setCategory(memberCategory);
    setPage(0);
    setWizardOpen(false);
  };
  const emptyMessage = category === "friends" ? "Friends appear here after you add them." : category === "relatives" ? "No other recorded relatives in this branch yet." : "No recorded immediate family for this member yet.";

  return (
    <section className="lineage-explorer" aria-label="Family member explorer">
      <div className="lineage-explorer-heading"><div><span className="lineage-explorer-eyebrow">FAMILY EXPLORER · GENERATION {anchor.generation}</span><h2>{anchor.preferredName} {anchor.lastName}</h2><p>Browse verified connections and move through the family one branch at a time.</p></div><div className="lineage-explorer-anchor"><span>Viewing around</span><strong>{anchor.preferredName} {anchor.lastName}</strong></div></div>
      <nav className="lineage-explorer-navigation" aria-label="Family branch navigation"><button type="button" onClick={previous} disabled={!trail.length && anchor.id === root.id}><ArrowLeft size={17} />Previous branch</button><button type="button" onClick={goRoot}><Home size={17} />Main family</button><button type="button" onClick={goMine}><UserRound size={17} />My family</button><span className="lineage-explorer-nav-caption">{anchor.preferredName}’s circle</span></nav>
      <div className="lineage-explorer-content">
        <div className="lineage-explorer-content-top"><div className="lineage-explorer-tabs" role="tablist" aria-label="Connection type">{([ ["kin", "Kin", Users], ["relatives", "Relatives", UserRound], ["friends", "Friends", UserPlus] ] as const).map(([key, label, Icon]) => <button key={key} type="button" role="tab" aria-selected={category === key} className={category === key ? "is-active" : ""} onClick={() => { setCategory(key); setPage(0); }}><Icon size={16} />{label}<span>{key === "kin" ? allKin.length + localMembers.filter((m) => m.category === "kin").length : key === "relatives" ? allRelatives.length + localMembers.filter((m) => m.category === "relatives").length : localMembers.filter((m) => m.category === "friends").length}</span></button>)}</div><button type="button" className="lineage-explorer-add" onClick={() => setWizardOpen(true)}><Plus size={17} />Add member</button></div>
        <div className="lineage-explorer-grid" role="tabpanel" aria-label={`${category} of ${anchor.preferredName}`}>
          {visible.map(({ member, relation }) => <MemberCard key={member.id} member={member} relation={relation} selected={member.id === anchor.id} selectable={graph.memberById.has(member.id)} onSelect={() => selectAnchor(member)} onProfile={() => onPick(member.id)} />)}
          <button type="button" className="lineage-explorer-add-card" onClick={() => setWizardOpen(true)}><span className="lineage-explorer-add-icon"><Plus size={21} /></span><strong>Add a member</strong><span>Add a relative, friend, or family member to this view</span></button>
          {!visible.length && <div className="lineage-explorer-empty"><span><Users size={20} /></span><strong>No {category} to show yet</strong><p>{emptyMessage}</p><button type="button" onClick={() => setWizardOpen(true)}>Add the first member <ArrowRight size={15} /></button></div>}
        </div>
        <footer className="lineage-explorer-footer"><span>{records.length ? `Showing ${page * PAGE_SIZE + 1}–${Math.min((page + 1) * PAGE_SIZE, records.length)} of ${records.length}` : "Only recorded connections are shown"}</span><div><button type="button" onClick={() => setPage((current) => Math.max(0, current - 1))} disabled={page === 0}><ArrowLeft size={15} />Previous</button><span>Page {page + 1} of {pageCount}</span><button type="button" onClick={() => setPage((current) => Math.min(pageCount - 1, current + 1))} disabled={page >= pageCount - 1}>Next<ArrowRight size={15} /></button></div></footer>
      </div>
      <AddMemberWizard key={anchor.id} open={wizardOpen} anchor={anchor} onClose={() => setWizardOpen(false)} onSave={saveMember} />
    </section>
  );
}
