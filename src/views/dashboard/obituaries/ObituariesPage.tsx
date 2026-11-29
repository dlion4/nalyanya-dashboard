"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowDownToLine, ArrowRight, CalendarDays, Check, ChevronLeft, CirclePlus, Flower2, Heart, MapPin, MessageCircle, Pencil, Printer, Send, ShieldCheck, Users, X } from "lucide-react";
import { useMemo, useState, type FormEvent } from "react";
import { MEMBERS } from "@/data/family/people";
import { BRANCHES } from "@/data/family/branches";
import { CURRENT_USER_ID } from "@/data/heritage/lineage";
import { EVENTS_SEED, venueById } from "@/data/heritage/events";
import { ALBUMS, PHOTOS_SEED, photoUrl } from "@/data/heritage/gallery";
import { causes } from "@/data/dashboard/contributions";
import type { Member } from "@/types/family";
import { ModalDialog } from "@/components/ui/ModalDialog";
import { useToast } from "@/components/ui/Toast";

const fadeSlideUp = {
  hidden: { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.72, ease: [0.22, 1, 0.36, 1] as const } },
};
const currentYear = new Date().getFullYear();
const TODAY = "2026-11-28";

type Condolence = { id: string; author: string; memberId: string; message: string; createdAt: string; status: "pending" | "published" | "rejected" };
type Obituary = {
  id: string;
  memberId?: string;
  fullName: string;
  preferredName: string;
  photo?: string;
  birthYear: number;
  deathYear: number;
  branchId: string;
  relationship: string;
  notice: string;
  familyStatement: string;
  funeralDate: string;
  venue: string;
  program: string;
  causeId: string;
  scope: string;
  reason: string;
  source: "family record" | "local entry";
};
type AuditRow = { id: string; at: string; action: string; subject: string; reason: string };
type DetailTab = "Notice" | "Life Story" | "Funeral" | "Condolences" | "Contributions" | "Gallery";
const DETAIL_TABS: DetailTab[] = ["Notice", "Life Story", "Funeral", "Condolences", "Contributions", "Gallery"];

function memberName(member: Member): string {
  return `${member.preferredName} ${member.lastName}`;
}

function relationshipFor(member: Member): string {
  const spouse = member.spouseId ? MEMBERS.find((item) => item.id === member.spouseId) : undefined;
  if (spouse) return `Spouse of ${memberName(spouse)}`;
  return member.role.replace(/\s*\(late\)/i, "");
}

function seedObituary(member: Member): Obituary {
  const fullName = memberName(member);
  return {
    id: `obit-${member.id}`,
    memberId: member.id,
    fullName,
    preferredName: member.preferredName,
    photo: member.photo,
    birthYear: member.birthYear,
    deathYear: member.deathYear ?? currentYear,
    branchId: member.branchId,
    relationship: relationshipFor(member),
    notice: member.bio,
    familyStatement: "",
    funeralDate: "",
    venue: "",
    program: "",
    causeId: "",
    scope: "All family",
    reason: "Imported from the verified family member record.",
    source: "family record",
  };
}

const seedObituaries = MEMBERS.filter((member) => member.deathYear !== undefined).map(seedObituary);

function isoDateLabel(value: string): string {
  if (!value) return "Not recorded";
  const date = new Date(`${value}T12:00:00Z`);
  return new Intl.DateTimeFormat("en-KE", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(date);
}

function yearRange(obit: Obituary): string {
  return `${obit.birthYear}–${obit.deathYear}`;
}

function mapsUrl(query: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}

function branchName(branchId: string): string {
  return BRANCHES.find((branch) => branch.id === branchId)?.name ?? "Family branch";
}

function memorialEvent(obit: Obituary) {
  return EVENTS_SEED.find((event) => event.kind === "Memorial" && event.title.toLowerCase().includes(obit.preferredName.toLowerCase())) ?? null;
}

function nextMemorialDate(iso: string): string {
  const [, month, day] = iso.split("-").map(Number);
  const today = new Date(`${TODAY}T12:00:00Z`);
  let next = new Date(Date.UTC(today.getUTCFullYear(), month - 1, day));
  if (next.getTime() < today.getTime()) next = new Date(Date.UTC(today.getUTCFullYear() + 1, month - 1, day));
  return next.toISOString().slice(0, 10);
}

function Avatar({ obit, large = false }: { obit: Obituary; large?: boolean }) {
  return (
    <span className={`obit-avatar${large ? " is-large" : ""}`} aria-hidden="true">
      {obit.photo ? <Image src={obit.photo} alt="" fill sizes={large ? "96px" : "72px"} unoptimized /> : <Flower2 size={large ? 30 : 24} />}
    </span>
  );
}

function ObituaryCard({ obit, onOpen, index }: { obit: Obituary; onOpen: () => void; index: number }) {
  const reduceMotion = useReducedMotion();
  return (
    <motion.article variants={fadeSlideUp} initial="hidden" animate="visible" transition={{ duration: reduceMotion ? 0 : 0.72, delay: reduceMotion ? 0 : Math.min(index * 0.06, 0.3) }} className="obit-card">
      <div className="obit-card-top"><Avatar obit={obit} /><span className="obit-memory-badge ny-pulse"><Flower2 size={13} /> In memoriam</span></div>
      <div className="obit-card-copy"><p className="obit-years">{yearRange(obit)}</p><h3>{obit.fullName}</h3><p className="obit-card-relation">{obit.relationship}</p><p className="obit-card-branch">{branchName(obit.branchId)}</p></div>
      <button type="button" onClick={onOpen} className="obit-read-button">Read notice <ArrowRight size={16} /></button>
    </motion.article>
  );
}

function ObituaryWizard({ open, onClose, onPublish, editing }: {
  open: boolean;
  onClose: () => void;
  onPublish: (obit: Obituary) => void;
  editing: Obituary | null;
}) {
  const [step, setStep] = useState(0);
  const [localSequence, setLocalSequence] = useState(0);
  const [memberId, setMemberId] = useState(editing?.memberId ?? "");
  const [fullName, setFullName] = useState(editing?.fullName ?? "");
  const [preferredName, setPreferredName] = useState(editing?.preferredName ?? "");
  const [branchId, setBranchId] = useState(editing?.branchId ?? BRANCHES[0]?.id ?? "");
  const [birthYear, setBirthYear] = useState(editing ? String(editing.birthYear) : "");
  const [deathYear, setDeathYear] = useState(editing ? String(editing.deathYear) : "");
  const [photo, setPhoto] = useState(editing?.photo ?? "");
  const [notice, setNotice] = useState(editing?.notice ?? "");
  const [familyStatement, setFamilyStatement] = useState(editing?.familyStatement ?? "");
  const [funeralDate, setFuneralDate] = useState(editing?.funeralDate ?? "");
  const [venue, setVenue] = useState(editing?.venue ?? "");
  const [program, setProgram] = useState(editing?.program ?? "");
  const [causeId, setCauseId] = useState(editing?.causeId ?? "");
  const [scope, setScope] = useState(editing?.scope ?? "All family");
  const [reason, setReason] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [error, setError] = useState("");
  const deceased = MEMBERS.filter((member) => member.deathYear !== undefined);

  const selectMember = (id: string) => {
    setMemberId(id);
    const member = MEMBERS.find((item) => item.id === id);
    if (!member) return;
    setFullName(memberName(member));
    setPreferredName(member.preferredName);
    setBranchId(member.branchId);
    setBirthYear(String(member.birthYear));
    setDeathYear(member.deathYear ? String(member.deathYear) : "");
    setPhoto(member.photo ?? "");
    setNotice(member.bio);
  };
  const validateStep = () => {
    if (step === 0) {
      const birth = Number(birthYear), death = Number(deathYear);
      if (fullName.trim().length < 3) return "Enter the name exactly as the family should remember it.";
      if (!birthYear || !deathYear || birth < 1850 || death < birth || death > currentYear) return "Check the birth and passing years before continuing.";
    }
    if (step === 1 && notice.trim().length < 20) return "Add a family notice of at least 20 characters.";
    if (step === 3 && (reason.trim().length < 10 || !confirmed)) return "Add a review reason and confirm the details are verified.";
    return "";
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const issue = validateStep();
    setError(issue);
    if (issue) return;
    if (step < 3) { setStep((value) => value + 1); return; }
    const member = MEMBERS.find((item) => item.id === memberId);
    const obituary: Obituary = {
      id: editing?.id ?? `obit-local-${localSequence + 1}`, memberId: member?.id, fullName: fullName.trim(), preferredName: preferredName.trim() || fullName.trim().split(" ")[0],
      photo: photo.trim() || undefined, birthYear: Number(birthYear), deathYear: Number(deathYear), branchId,
      relationship: member ? relationshipFor(member) : editing?.relationship ?? "Family member",
      notice: notice.trim(), familyStatement: familyStatement.trim(), funeralDate, venue: venue.trim(), program: program.trim(), causeId,
      scope, reason: reason.trim(), source: editing?.source ?? "local entry",
    };
    if (!editing) setLocalSequence((value) => value + 1);
    onPublish(obituary);
    reset();
  };
  const reset = () => {
    setStep(0); setMemberId(""); setFullName(""); setPreferredName(""); setBranchId(BRANCHES[0]?.id ?? ""); setBirthYear(""); setDeathYear(""); setPhoto("");
    setNotice(""); setFamilyStatement(""); setFuneralDate(""); setVenue(""); setProgram(""); setCauseId(""); setScope("All family"); setReason(""); setConfirmed(false); setError("");
  };
  const close = () => { reset(); onClose(); };
  const stepLabels = ["Identity & dates", "Notice", "Service & support", "Publish & audit"];

  return (
    <ModalDialog open={open} onClose={close} title={editing ? "Update an obituary notice" : "Create an obituary notice"} description="Sensitive family information. Verify the record and review the audience before publishing." size="lg">
      <div className="obit-wizard">
        <ol className="obit-stepper" aria-label={`Step ${step + 1} of 4`}>{stepLabels.map((label, i) => <li key={label} aria-current={i === step ? "step" : undefined} className={i <= step ? "is-current" : ""}><span>{i + 1}</span>{label}</li>)}</ol>
        <form onSubmit={submit}>
          {step === 0 && <div className="obit-form-grid">
            <label className="obit-field obit-full">Family member record<select value={memberId} onChange={(event) => selectMember(event.target.value)}><option value="">New or unlinked identity</option><optgroup label="Recorded deceased members">{deceased.map((member) => <option key={member.id} value={member.id}>{memberName(member)} · {member.deathYear}</option>)}</optgroup><optgroup label="Other directory members">{MEMBERS.filter((member) => member.deathYear === undefined).map((member) => <option key={member.id} value={member.id}>{memberName(member)} · {member.role}</option>)}</optgroup></select><small>Choose an existing record or enter a documented identity below.</small></label>
            <label className="obit-field obit-full">Full name<input value={fullName} onChange={(event) => setFullName(event.target.value)} required autoComplete="off" /></label>
            <label className="obit-field">Preferred name<input value={preferredName} onChange={(event) => setPreferredName(event.target.value)} autoComplete="off" /></label>
            <label className="obit-field">Branch<select value={branchId} onChange={(event) => setBranchId(event.target.value)}>{BRANCHES.map((branch) => <option key={branch.id} value={branch.id}>{branch.name}</option>)}</select></label>
            <label className="obit-field">Birth year<input type="number" min="1850" max={currentYear} value={birthYear} onChange={(event) => setBirthYear(event.target.value)} required /></label>
            <label className="obit-field">Year of passing<input type="number" min="1850" max={currentYear} value={deathYear} onChange={(event) => setDeathYear(event.target.value)} required /></label>
            <label className="obit-field obit-full">Portrait URL (optional)<input type="url" value={photo} onChange={(event) => setPhoto(event.target.value)} /></label>
          </div>}
          {step === 1 && <div className="obit-form-grid">
            <label className="obit-field obit-full">Obituary notice<textarea rows={5} value={notice} onChange={(event) => setNotice(event.target.value)} required /></label>
            <label className="obit-field obit-full">Family statement<textarea rows={3} value={familyStatement} onChange={(event) => setFamilyStatement(event.target.value)} /></label>
          </div>}
          {step === 2 && <div className="obit-form-grid">
            <label className="obit-field">Service date<input type="date" value={funeralDate} onChange={(event) => setFuneralDate(event.target.value)} /></label>
            <label className="obit-field">Venue<input value={venue} onChange={(event) => setVenue(event.target.value)} /></label>
            <label className="obit-field obit-full">Programme / service notes<textarea rows={3} value={program} onChange={(event) => setProgram(event.target.value)} /></label>
            <label className="obit-field obit-full">Funeral contribution cause<select value={causeId} onChange={(event) => setCauseId(event.target.value)}><option value="">No linked cause</option>{causes.filter((cause) => cause.purpose === "funeral" && `${cause.title} ${cause.beneficiary}`.toLowerCase().includes(fullName.toLowerCase())).map((cause) => <option key={cause.id} value={cause.id}>{cause.title} · {cause.branch}</option>)}</select><small>If a cause has not been created, save this notice and start one from its Contributions tab.</small></label>
          </div>}
          {step === 3 && <div className="obit-confirm">
            <div className="obit-confirm-card"><Avatar obit={{ id: "review", fullName, preferredName, birthYear: Number(birthYear), deathYear: Number(deathYear), branchId, relationship: "", notice: "", familyStatement: "", funeralDate: "", venue: "", program: "", causeId: "", scope: "", reason: "", source: "local entry", photo: photo || undefined }} /><div><strong>{fullName}</strong><span>{birthYear}–{deathYear} · {branchName(branchId)}</span></div></div>
            <label className="obit-field">Publish scope<select value={scope} onChange={(event) => setScope(event.target.value)}><option>All family</option><option>Branch only</option></select></label>
            <label className="obit-field">Review reason (required)<textarea rows={3} value={reason} onChange={(event) => setReason(event.target.value)} /></label>
            <label className="obit-confirm-check"><input type="checkbox" checked={confirmed} onChange={(event) => setConfirmed(event.target.checked)} /><span>I confirm the family notice and audience have been reviewed with care.</span></label>
          </div>}
          {error && <p className="obit-form-error" role="alert">{error}</p>}
          <div className="obit-wizard-footer"><button type="button" className="obit-quiet-button" onClick={() => step === 0 ? close() : setStep((value) => value - 1)}>{step === 0 ? "Cancel" : <><ChevronLeft size={16} />Back</>}</button><span>Step {step + 1} of 4</span><button type="submit" className="obit-primary-button">{step === 3 ? editing ? "Save changes" : "Publish notice" : "Continue"}<ArrowRight size={16} /></button></div>
        </form>
      </div>
    </ModalDialog>
  );
}

function DetailDrawer({ obit, tab, onTab, onClose, condolences, onAddCondolence, onModerate, onCreateCause, onEdit }: {
  obit: Obituary | null;
  tab: DetailTab;
  onTab: (tab: DetailTab) => void;
  onClose: () => void;
  condolences: Condolence[];
  onAddCondolence: () => void;
  onModerate: (id: string, status: Condolence["status"]) => void;
  onCreateCause: (memberName: string, branchId: string) => void;
  onEdit: () => void;
}) {
  if (!obit) return <ModalDialog open={false} onClose={onClose} title="Memorial notice"><span /></ModalDialog>;
  const member = obit.memberId ? MEMBERS.find((item) => item.id === obit.memberId) : undefined;
  const event = memorialEvent(obit);
  const venueRecord = event ? venueById(event.venueId) : undefined;
  const linkedCause = causes.find((cause) => cause.id === obit.causeId);
  const gallery = member ? PHOTOS_SEED.filter((photo) => photo.taggedIds.includes(member.id)) : [];
  const lifeEvents = member?.lifeEvents ?? [];
  const mapPlace = obit.venue || venueRecord?.name || [member?.homeTown, member?.county].filter(Boolean).join(", ");

  return (
    <ModalDialog open={Boolean(obit)} onClose={onClose} side="right" title={obit.fullName} description={`${yearRange(obit)} · ${obit.relationship}`}>
      <div className="obit-detail">
        <div className="obit-detail-hero"><Avatar obit={obit} large /><div><span className="obit-memory-badge ny-pulse"><Flower2 size={13} /> Remembered</span><p>{branchName(obit.branchId)}</p></div></div>
        <div className="obit-detail-tabs" role="tablist" aria-label={`${obit.fullName} memorial sections`}>{DETAIL_TABS.map((name) => <button key={name} role="tab" type="button" aria-selected={tab === name} className={tab === name ? "is-active" : ""} onClick={() => onTab(name)}>{name}</button>)}</div>
        <div className="obit-detail-panel" role="tabpanel" aria-label={tab}>
          {tab === "Notice" && <div className="obit-notice-copy"><p className="obit-panel-eyebrow">IN LOVING MEMORY</p><h3>{obit.fullName}</h3><p className="obit-notice-years">{yearRange(obit)}</p>{obit.photo && <div className="obit-detail-photo"><Image src={obit.photo} alt={`Portrait of ${obit.fullName}`} fill sizes="(max-width: 640px) 100vw, 420px" unoptimized /></div>}<p className="obit-notice-text">{obit.notice}</p>{obit.familyStatement ? <blockquote>{obit.familyStatement}</blockquote> : <p className="obit-record-note">No separate family statement is on file.</p>}<p className="obit-source-note">Notice source: {obit.source === "family record" ? "verified family member record" : "local memorial entry"}.</p><button type="button" className="obit-inline-link" onClick={onEdit}><Pencil size={14}/>Edit this notice</button></div>}
          {tab === "Life Story" && <div className="obit-life-story"><p className="obit-panel-eyebrow">LIFE STORY</p><h3>A life held in the family record</h3><p>{member?.bio ?? obit.notice}</p>{lifeEvents.length ? <ol className="obit-timeline">{[...lifeEvents].sort((a, b) => a.year - b.year).map((event, index) => <li key={`${event.year}-${event.label}`}><span className="obit-timeline-year">{event.year}</span><span>{event.label}</span>{index === lifeEvents.length - 1 && <span className="obit-timeline-dot" aria-hidden />}</li>)}</ol> : <div className="obit-empty-state"><span><CalendarDays size={19} /></span><strong>No timeline entries are recorded</strong><p>The notice above preserves the life story currently shared with the family.</p></div>}</div>}
          {tab === "Funeral" && <div className="obit-funeral"><p className="obit-panel-eyebrow">SERVICE & REMEMBRANCE</p><h3>Funeral details</h3>{obit.funeralDate || obit.venue ? <dl className="obit-service-facts"><div><dt>Service date</dt><dd>{obit.funeralDate ? isoDateLabel(obit.funeralDate) : "No service date recorded"}</dd></div><div><dt>Venue</dt><dd>{obit.venue || "No service venue recorded"}</dd></div></dl> : <div className="obit-empty-state"><span><MapPin size={19} /></span><strong>Service details are not in the family archive</strong><p>Known home area: {[member?.homeTown, member?.county].filter(Boolean).join(", ") || branchName(obit.branchId)}. Only confirmed arrangements should be entered.</p><button type="button" className="obit-inline-link" onClick={onEdit}><Pencil size={14}/>Add confirmed service details</button></div>}{event && <div className="obit-record-card"><span className="obit-card-tag">RECORDED MEMORIAL EVENT</span><strong>{event.title}</strong><p>{isoDateLabel(event.date)} · {venueRecord?.name ?? "Venue recorded in events"}</p><p>{event.description}</p></div>}{obit.program && <div className="obit-program"><h4>Programme / service notes</h4><p>{obit.program}</p></div>}{mapPlace && <a className="obit-map-link" href={mapsUrl(mapPlace)} target="_blank" rel="noreferrer"><MapPin size={16} />Open {mapPlace} in Maps<ArrowRight size={14} /></a>}</div>}
          {tab === "Condolences" && <CondolenceWall obit={obit} messages={condolences} onAdd={onAddCondolence} onModerate={onModerate} compact />}
          {tab === "Contributions" && <div className="obit-contributions"><p className="obit-panel-eyebrow">FUNERAL SUPPORT</p><h3>Contributions</h3>{linkedCause ? <div className="obit-cause-card"><span className="obit-card-tag">LINKED T-7 CAUSE</span><strong>{linkedCause.title}</strong><p>{linkedCause.beneficiary} · {linkedCause.branch}</p><Link href={`/dashboard/contributions?cause=${linkedCause.id}`} className="obit-inline-link">Open contribution cause <ArrowRight size={15} /></Link></div> : <div className="obit-empty-state"><span><Heart size={19} /></span><strong>No funeral cause is linked yet</strong><p>Start a T-7 funeral cause with this person’s name and branch already filled in.</p><button type="button" className="obit-primary-button" onClick={() => onCreateCause(obit.fullName, obit.branchId)}>Create funeral contribution cause <ArrowRight size={15} /></button></div>}</div>}
          {tab === "Gallery" && <div className="obit-gallery"><p className="obit-panel-eyebrow">T-5 FAMILY GALLERY</p><h3>Photographs with a confirmed tag</h3>{gallery.length ? <div className="obit-gallery-grid">{gallery.map((photo) => {const album = ALBUMS.find((item) => item.id === photo.albumId);return <Link key={photo.id} href={`/dashboard/gallery?album=${encodeURIComponent(photo.albumId)}&img=${encodeURIComponent(photo.id)}`} className="obit-gallery-item"><span><Image src={photoUrl(photo.file)} alt={photo.caption} fill sizes="160px" unoptimized /></span><strong>{photo.caption}</strong><small>{album?.name ?? "Family album"}</small></Link>;})}</div> : <div className="obit-empty-state"><span><Users size={19} /></span><strong>No confirmed album tags yet</strong><p>Only photographs tagged to this person in T-5 appear here.</p><Link href="/dashboard/gallery" className="obit-inline-link">Browse family albums <ArrowRight size={15} /></Link></div>}</div>}
        </div>
      </div>
    </ModalDialog>
  );
}

function CondolenceWall({ obit, messages, onAdd, onModerate, compact = false }: {
  obit: Obituary;
  messages: Condolence[];
  onAdd: () => void;
  onModerate: (id: string, status: Condolence["status"]) => void;
  compact?: boolean;
}) {
  const visible = messages.filter((item) => item.status === "published");
  const pending = messages.filter((item) => item.status === "pending");
  return <section className={`obit-condolence-wall${compact ? " is-compact" : ""}`} aria-label={`Condolences for ${obit.fullName}`}><div className="obit-wall-heading"><div><p className="obit-panel-eyebrow">WORDS OF COMFORT</p><h3>Condolence wall</h3><p>Share a memory or a quiet word for the family.</p></div><button type="button" className="obit-primary-button" onClick={onAdd}><MessageCircle size={15} />Write a condolence</button></div>{visible.length ? <div className="obit-messages">{visible.map((message) => <article key={message.id} className="obit-message"><span className="obit-message-avatar">{message.author.slice(0,1).toUpperCase()}</span><div><div className="obit-message-head"><strong>{message.author}</strong><time>{isoDateLabel(message.createdAt.slice(0,10))}</time></div><p>{message.message}</p></div></article>)}</div> : <div className="obit-empty-state obit-wall-empty"><span><Heart size={19} /></span><strong>No published condolences yet</strong><p>Your words will be held for family review before they appear here.</p></div>}{pending.length > 0 && <div className="obit-moderation"><p className="obit-card-tag">AWAITING FAMILY MODERATION · {pending.length}</p>{pending.map((message) => <div key={message.id} className="obit-pending-message"><span><strong>{message.author}</strong> · {message.message}</span><div><button type="button" onClick={() => onModerate(message.id,"published")} aria-label="Approve condolence"><Check size={15} />Approve</button><button type="button" onClick={() => onModerate(message.id,"rejected")} aria-label="Remove condolence"><X size={15} />Remove</button></div></div>)}</div>}</section>;
}

function CondolenceComposer({ open, obit, onClose, onSubmit }: { open: boolean; obit: Obituary | null; onClose: () => void; onSubmit: (author: string, message: string) => void }) {
  const currentMember = MEMBERS.find((member) => member.id === CURRENT_USER_ID);
  const [author, setAuthor] = useState(() => currentMember ? memberName(currentMember) : "");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (author.trim().length < 2 || message.trim().length < 8) { setError("Add your name and a message of at least eight characters."); return; }
    onSubmit(author.trim(), message.trim());
    setAuthor(""); setMessage(""); setError("");
  };
  return <ModalDialog open={open} onClose={onClose} title="Write a condolence" description={obit ? `A note for the family remembering ${obit.preferredName}. New messages are reviewed before publication.` : "A note for the family."} size="md"><form onSubmit={submit} className="obit-compose-form"><label className="obit-field">Your name<input value={author} onChange={(event) => setAuthor(event.target.value)} autoComplete="name" /></label><button type="button" className="obit-suggest-name" onClick={() => setAuthor(currentMember ? memberName(currentMember) : "")}>Use my family profile</button><label className="obit-field">Your message<textarea rows={5} value={message} onChange={(event) => setMessage(event.target.value)} /></label>{error && <p role="alert" className="obit-form-error">{error}</p>}<div className="obit-modal-actions"><button type="button" className="obit-quiet-button" onClick={onClose}>Cancel</button><button type="submit" className="obit-primary-button"><Send size={15} />Submit for review</button></div></form></ModalDialog>;
}

function BroadcastDialog({ open, obit, date, onClose, onSend }: { open: boolean; obit: Obituary | null; date: string; onClose: () => void; onSend: (message: string) => void }) {
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const text = obit ? `Family remembrance for ${obit.preferredName} ${obit.deathYear} · ${isoDateLabel(date)}. Take a moment to remember them and share a kind word.` : "";
  const submit = (event: FormEvent) => { event.preventDefault(); if (message.trim().length < 12) { setError("Add a short message before preparing the broadcast."); return; } onSend(message.trim()); setError(""); };
  return <ModalDialog open={open} onClose={onClose} title="Prepare a remembrance broadcast" description="Review a quiet family reminder. Delivery remains a local preview until messaging is connected." size="md"><form className="obit-compose-form" onSubmit={submit}><label className="obit-field">Message<textarea rows={5} value={message || text} onChange={(event) => setMessage(event.target.value)} /></label>{error && <p role="alert" className="obit-form-error">{error}</p>}<div className="obit-modal-actions"><button type="button" className="obit-quiet-button" onClick={onClose}>Cancel</button><button type="submit" className="obit-primary-button"><Send size={15} />Prepare broadcast</button></div></form></ModalDialog>;
}

export function ObituariesPage() {
  const router = useRouter();
  const reduceMotion = useReducedMotion();
  const { notify } = useToast();
  const [obituaries, setObituaries] = useState<Obituary[]>(seedObituaries);
  const [condolences, setCondolences] = useState<Record<string, Condolence[]>>({});
  const [audit, setAudit] = useState<AuditRow[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [detailTab, setDetailTab] = useState<DetailTab>("Notice");
  const [wizardOpen, setWizardOpen] = useState(false);
  const [editingObit, setEditingObit] = useState<Obituary | null>(null);
  const [composerOpen, setComposerOpen] = useState(false);
  const [composeObitId, setComposeObitId] = useState<string | null>(null);
  const [broadcastObit, setBroadcastObit] = useState<Obituary | null>(null);
  const [archiveYear, setArchiveYear] = useState("all");
  const [archiveBranch, setArchiveBranch] = useState("all");
  const [wallObitId, setWallObitId] = useState(seedObituaries[0]?.id ?? "");
  const active = obituaries.find((obit) => obit.id === activeId) ?? null;
  const wallObit = obituaries.find((obit) => obit.id === wallObitId) ?? obituaries[0] ?? null;
  const anniversaries = useMemo(() => obituaries.map((obit) => ({ obit, event: memorialEvent(obit) })).filter((entry) => entry.event).map(({ obit, event }) => ({ obit, event: event!, nextDate: nextMemorialDate(event!.date) })).sort((a, b) => a.nextDate.localeCompare(b.nextDate)), [obituaries]);
  const years = Array.from(new Set(obituaries.map((obit) => String(obit.deathYear)))).sort((a,b) => Number(b)-Number(a));
  const archived = obituaries.filter((obit) => (archiveYear === "all" || String(obit.deathYear) === archiveYear) && (archiveBranch === "all" || obit.branchId === archiveBranch)).sort((a,b)=>b.deathYear-a.deathYear || a.fullName.localeCompare(b.fullName));

  const addAudit = (action: string, subject: string, reason: string) => setAudit((rows) => [{ id: `obit-audit-${Date.now()}`, at: new Date().toISOString(), action, subject, reason }, ...rows]);
  const openNotice = (obit: Obituary, tab: DetailTab = "Notice") => { setActiveId(obit.id); setDetailTab(tab); };
  const createCause = (name: string, branchId: string) => {
    const query = new URLSearchParams({ newCause: "funeral", beneficiary: name, branch: branchName(branchId), title: `Funeral support · ${name}` });
    router.push(`/dashboard/contributions?${query.toString()}`);
  };
  const publishObituary = (obit: Obituary) => {
    const updating = obituaries.some((row) => row.id === obit.id);
    setObituaries((rows) => updating ? rows.map((row) => row.id === obit.id ? obit : row) : [obit, ...rows]);
    setWallObitId(obit.id); setWizardOpen(false); setEditingObit(null);
    addAudit(updating ? "notice.updated" : "notice.published", obit.fullName, obit.reason);
    notify({ title: updating ? "Notice updated" : "Notice published", body: "The notice and review reason are recorded in this session. Shared storage is not connected.", tone: "success" });
  };
  const editNotice = (obit: Obituary) => { setActiveId(null); setEditingObit(obit); setWizardOpen(true); };
  const addCondolence = (obitId: string, author: string, message: string) => {
    const target = obituaries.find((obit) => obit.id === obitId);
    if (!target) return;
    const item: Condolence = { id: `cond-${Date.now()}`, author, memberId: CURRENT_USER_ID, message, createdAt: new Date().toISOString(), status: "pending" };
    setCondolences((current) => ({ ...current, [target.id]: [...(current[target.id] ?? []), item] }));
    setComposerOpen(false);
    setComposeObitId(null);
    addAudit("condolence.submitted", target.fullName, "Held for family moderation.");
    notify({ title: "Condolence sent for review", body: "It will appear on the memorial wall after family moderation.", tone: "info" });
  };
  const closeComposer = () => { setComposerOpen(false); setComposeObitId(null); };
  const moderate = (obit: Obituary, id: string, status: Condolence["status"]) => {
    setCondolences((current) => ({ ...current, [obit.id]: (current[obit.id] ?? []).map((item) => item.id === id ? { ...item, status } : item) }));
    if (status === "published") { addAudit("condolence.approved", obit.fullName, "Approved by family moderator."); notify({ title: "Condolence published", body: "It is now visible on the memorial wall.", tone: "success" }); }
    if (status === "rejected") addAudit("condolence.removed", obit.fullName, "Removed by family moderator.");
  };
  const printArchive = () => { window.print(); };
  const sendBroadcast = (obit: Obituary, message: string) => {
    addAudit("remembrance.broadcast-prepared", obit.fullName, message);
    setBroadcastObit(null);
    notify({ title: "Broadcast prepared", body: "This reminder is recorded locally; no message was sent.", tone: "info" });
  };
  const openCreateCause = (name: string, branchId: string) => createCause(name, branchId);

  const sharedMessages = wallObit ? condolences[wallObit.id] ?? [] : [];

  return (
    <div className="page-dash-obituaries">
      <motion.section className="obit-hero" variants={fadeSlideUp} initial="hidden" animate="visible" transition={{ duration: reduceMotion ? 0 : 0.78 }} aria-labelledby="obit-title">
        <div className="obit-hero-copy"><span className="obit-eyebrow"><Flower2 size={15} /> T-6 · REMEMBRANCE</span><h1 id="obit-title">In loving memory</h1><p>We honour the lives and stories held in the Nalyanya family record. Each notice is shared with care.</p><div className="obit-hero-actions"><a href="#obituary-cards" className="obit-button obit-button-primary">Read family notices <ArrowRight size={16} /></a><button type="button" onClick={() => setWizardOpen(true)} className="obit-button obit-button-quiet"><CirclePlus size={16} />Add an obituary</button></div></div>
        <div className="obit-remembered"><span className="obit-memory-badge ny-pulse"><Flower2 size={14} /> IN MEMORIAM</span><strong>{obituaries.length}</strong><span>family members remembered</span><small>Only confirmed passing records appear here.</small></div>
      </motion.section>

      <nav className="obit-section-nav" aria-label="Obituaries page sections">{[{id:"obituary-cards",label:"Notices"},{id:"condolence-wall",label:"Condolences"},{id:"anniversaries",label:"Remembrance dates"},{id:"archive",label:"Archive"},{id:"audit",label:"Review log"}].map((item)=><a key={item.id} href={`#${item.id}`}>{item.label}<ArrowRight size={13}/></a>)}</nav>

      <motion.section id="obituary-cards" className="obit-section" variants={fadeSlideUp} initial="hidden" animate="visible" transition={{ duration: reduceMotion ? 0 : 0.75 }}>
        <div className="obit-section-heading"><div><span className="obit-eyebrow">S2 · OBITUARY NOTICES</span><h2>Stories entrusted to us</h2><p>Open a notice for life details, condolences, funeral information and linked family photographs.</p></div><span className="obit-section-count">{obituaries.length} notices</span></div>
        {obituaries.length ? <div className="obit-card-grid">{obituaries.map((obit,index)=><ObituaryCard key={obit.id} obit={obit} index={index} onOpen={()=>openNotice(obit)}/>)}</div> : <div className="obit-empty-state obit-section-empty"><span><Flower2 size={22}/></span><strong>No memorial notices are in the family record</strong><p>Verified notices added by the family will appear here.</p><button type="button" className="obit-primary-button" onClick={()=>setWizardOpen(true)}>Create the first notice<ArrowRight size={15}/></button></div>}
      </motion.section>

      <motion.section id="condolence-wall" className="obit-section" variants={fadeSlideUp} initial="hidden" animate="visible" transition={{ duration: reduceMotion ? 0 : 0.75 }}>
        <div className="obit-section-heading"><div><span className="obit-eyebrow">S5 · FAMILY CONDOLENCE WALL</span><h2>Words of comfort</h2><p>Messages are reviewed by the family before they are shared on a memorial.</p></div></div>
        {wallObit ? <div className="obit-wall-shell"><label className="obit-field obit-wall-select">Memorial<select value={wallObit.id} onChange={(event)=>setWallObitId(event.target.value)}>{obituaries.map((obit)=><option key={obit.id} value={obit.id}>{obit.fullName}</option>)}</select></label><CondolenceWall obit={wallObit} messages={sharedMessages} onAdd={()=>{setComposeObitId(wallObit.id);setComposerOpen(true)}} onModerate={(id,status)=>moderate(wallObit,id,status)}/></div> : <div className="obit-empty-state"><strong>Add a verified obituary before opening its condolence wall.</strong><button type="button" className="obit-primary-button" onClick={()=>setWizardOpen(true)}>Add obituary<ArrowRight size={15}/></button></div>}
      </motion.section>

      <motion.section id="anniversaries" className="obit-section" variants={fadeSlideUp} initial="hidden" animate="visible" transition={{ duration: reduceMotion ? 0 : 0.75 }}>
        <div className="obit-section-heading"><div><span className="obit-eyebrow">S6 · ANNIVERSARY REMINDERS</span><h2>Dates held by the family</h2><p>Upcoming dates come from recorded memorial events. Passing dates are not inferred when the record only has a year.</p></div></div>
        {anniversaries.length ? <div className="obit-anniversary-list">{anniversaries.map(({obit,event,nextDate})=><article key={event.id} className="obit-anniversary-card"><span className="obit-anniversary-icon"><CalendarDays size={19}/></span><div className="obit-anniversary-copy"><span className="obit-card-tag">RECORDED MEMORIAL DATE</span><strong>{obit.preferredName} · {event.title}</strong><p>Next remembrance date: {isoDateLabel(nextDate)} · {venueById(event.venueId)?.name ?? branchName(obit.branchId)}</p></div><button type="button" className="obit-button obit-button-quiet" onClick={()=>setBroadcastObit(obit)}><Send size={15}/>Prepare reminder</button></article>)}</div> : <div className="obit-empty-state"><span><CalendarDays size={20}/></span><strong>No upcoming memorial dates are recorded</strong><p>Add confirmed service details to an obituary to surface its remembrance date here.</p><button type="button" className="obit-quiet-button" onClick={()=>setWizardOpen(true)}>Add memorial details<ArrowRight size={14}/></button></div>}
      </motion.section>

      <motion.section id="archive" className="obit-section" variants={fadeSlideUp} initial="hidden" animate="visible" transition={{ duration: reduceMotion ? 0 : 0.75 }}>
        <div className="obit-section-heading"><div><span className="obit-eyebrow">S7 · MEMORIAL ARCHIVE</span><h2>Remembered across the years</h2><p>Filter the confirmed notices by year or family branch, then print a respectful memorial archive.</p></div><button type="button" className="obit-button obit-button-quiet" onClick={printArchive}><Printer size={16}/>Print / save as PDF</button></div>
        <div className="obit-archive-filters"><label className="obit-field">Year<select value={archiveYear} onChange={(event)=>setArchiveYear(event.target.value)}><option value="all">All years</option>{years.map((year)=><option key={year} value={year}>{year}</option>)}</select></label><label className="obit-field">Branch<select value={archiveBranch} onChange={(event)=>setArchiveBranch(event.target.value)}><option value="all">All branches</option>{BRANCHES.map((branch)=><option key={branch.id} value={branch.id}>{branch.name}</option>)}</select></label><span>{archived.length} memorial records</span></div>
        {archived.length ? <div className="obit-archive-list">{archived.map((obit)=><article key={obit.id} className="obit-archive-row"><Avatar obit={obit}/><div><strong>{obit.fullName}</strong><span>{yearRange(obit)} · {branchName(obit.branchId)}</span></div><button type="button" className="obit-text-button" onClick={()=>openNotice(obit)}>Read notice<ArrowRight size={14}/></button></article>)}</div> : <div className="obit-empty-state obit-archive-empty"><span><Flower2 size={20}/></span><strong>No memorials match those filters</strong><p>Choose a different passing year or branch.</p><button type="button" className="obit-quiet-button" onClick={()=>{setArchiveYear("all");setArchiveBranch("all");}}>Clear archive filters</button></div>}
        <p className="obit-print-note"><ArrowDownToLine size={14}/> Print opens your browser’s print dialog; choose “Save as PDF” to create a local memorial copy.</p>
      </motion.section>

      <section id="audit" className="obit-audit-section"><div className="obit-section-heading"><div><span className="obit-eyebrow">S4 · SENSITIVE CHANGE LOG</span><h2>Memorial review log</h2><p>Local session activity for obituary publication and moderation. No shared audit service is connected.</p></div><ShieldCheck size={20}/></div>{audit.length ? <div className="obit-audit-list">{audit.slice(0,8).map((row)=><article key={row.id}><span className="obit-audit-mark"><Check size={14}/></span><div><strong>{row.action.replaceAll("."," · ")}</strong><p>{row.subject} · {row.reason}</p></div><time>{isoDateLabel(row.at.slice(0,10))}</time></article>)}</div> : <div className="obit-audit-empty"><ShieldCheck size={17}/><span>No obituary changes have been recorded in this session.</span><button type="button" onClick={()=>setWizardOpen(true)}>Create a notice<ArrowRight size={14}/></button></div>}</section>

      <DetailDrawer obit={active} tab={detailTab} onTab={setDetailTab} onClose={()=>setActiveId(null)} condolences={active ? condolences[active.id] ?? [] : []} onAddCondolence={()=>{if(active){setComposeObitId(active.id);setComposerOpen(true)}}} onModerate={(id,status)=>active&&moderate(active,id,status)} onCreateCause={openCreateCause} onEdit={()=>active&&editNotice(active)}/>
      <ObituaryWizard key={`${editingObit?.id ?? "new"}-${wizardOpen ? "open" : "closed"}`} open={wizardOpen} onClose={()=>{setWizardOpen(false);setEditingObit(null)}} onPublish={publishObituary} editing={editingObit}/>
      <CondolenceComposer key={`${composeObitId ?? "none"}-${composerOpen ? "open" : "closed"}`} open={composerOpen} obit={obituaries.find((obit)=>obit.id===composeObitId) ?? null} onClose={closeComposer} onSubmit={(author,message)=>composeObitId&&addCondolence(composeObitId,author,message)}/>
      <BroadcastDialog key={broadcastObit?.id ?? "closed"} open={Boolean(broadcastObit)} obit={broadcastObit} date={broadcastObit ? anniversaries.find((item)=>item.obit.id===broadcastObit.id)?.nextDate ?? TODAY : TODAY} onClose={()=>setBroadcastObit(null)} onSend={(message)=>broadcastObit&&sendBroadcast(broadcastObit,message)}/>
    </div>
  );
}
