import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  LayoutGrid, Clock, FileText, Mail, GraduationCap, Search, Plus, X,
  Upload, Download, Edit2, Trash2, AlertTriangle, CheckCircle2, Circle,
  Send, CalendarClock, Star, Flag, Landmark, BadgeCheck, Link2, StickyNote,
  Wallet, ShieldCheck, BellRing, Stamp, ScrollText, Settings2, GripVertical,
  ChevronUp, ChevronDown, Inbox, ArrowRight, UserCircle2, FolderOpen,
  Users, HeartPulse, CalendarCheck2, FileCheck2, Copy, LogOut, Loader2,
} from "lucide-react";
import { supabase, TABLE } from "./lib/supabaseClient";

/* ============================================================================
   THEME — "field ledger" — slate, ink & brass.
============================================================================ */

const C = {
  canvas: "#10131A", surface: "#171B25", elevated: "#1E2330", elevated2: "#262C3C",
  ink: "#EAEDF4", muted: "#8791A6", faint: "#57607A", hairline: "#2A3040",
  gold: "#3FAE9B", goldDim: "#3FAE9B22",
  crimson: "#E2574A", crimsonDim: "#E2574A22",
  sage: "#6FBE8F", sageDim: "#6FBE8F22",
  steel: "#5C8DE0", steelDim: "#5C8DE022",
  fieldBg: "#0C0F16", fieldBorder: "#323A4C",
};

const DEFAULT_STAGES = ["To Apply", "Outreach Sent", "Submitted", "Interviewing", "Decisions"].map(name => ({ id: uid("stg"), name }));
const STAGE_PALETTE = [C.faint, C.steel, C.gold, "#B47FE0", C.sage, C.crimson, "#4FA0AE", "#C77DBD"];

const DOC_STATUSES = ["Not Started", "In Progress", "Ready", "Submitted"];
const DOC_COLOR = { "Not Started": C.faint, "In Progress": C.gold, "Ready": C.steel, "Submitted": C.sage };

const REF_STATUSES = ["Not Contacted", "Outreach Sent", "Awaiting Response", "Confirmed", "Letter Submitted", "Declined"];
const REF_COLOR = {
  "Not Contacted": C.faint, "Outreach Sent": C.steel, "Awaiting Response": C.gold,
  "Confirmed": "#B47FE0", "Letter Submitted": C.sage, "Declined": C.crimson,
};

const FUNDING_TYPES = ["Fully-Funded Fellowship", "Graduate Assistantship (GA)", "Research Assistantship (RA)", "Teaching Assistantship (TA)", "Mixed / Multiple", "Partial Funding", "Self-Funded"];
const OFFER_STATUSES = ["Pending", "Waitlisted", "Offered", "Accepted", "Declined", "Rejected"];
const OFFER_COLOR = {
  "Pending": C.faint, "Waitlisted": C.gold, "Offered": C.steel,
  "Accepted": C.sage, "Declined": C.crimson, "Rejected": C.crimson,
};

function uid(p = "id") { return `${p}_${Math.random().toString(36).slice(2, 9)}`; }
const todayISO = () => new Date().toISOString().slice(0, 10);

function genSyncCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no ambiguous chars
  const group = () => Array.from({ length: 4 }, () => chars[Math.floor(Math.random() * chars.length)]).join("");
  return `${group()}-${group()}`;
}

const fmtMoney = (amount, currency = "USD") => {
  if (amount === "" || amount === null || amount === undefined || isNaN(amount)) return "—";
  const symbols = { USD: "$", GBP: "£", EUR: "€", CAD: "C$", AUD: "A$" };
  return `${symbols[currency] || currency + " "}${Number(amount).toLocaleString()}`;
};

/* ---------- countdown engine ---------- */
function useNow(intervalMs = 1000) {
  const [now, setNow] = useState(new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), intervalMs); return () => clearInterval(t); }, [intervalMs]);
  return now;
}
function getCountdown(dateStr, now) {
  if (!dateStr) return null;
  const target = new Date(dateStr + "T23:59:59");
  const diff = target - now;
  const expired = diff <= 0;
  const abs = Math.abs(diff);
  return {
    expired, days: Math.floor(abs / 86400000), hours: Math.floor((abs % 86400000) / 3600000),
    mins: Math.floor((abs % 3600000) / 60000), secs: Math.floor((abs % 60000) / 1000), totalDays: diff / 86400000,
  };
}
function daysSince(dateStr, now) {
  if (!dateStr) return null;
  return Math.floor((now - new Date(dateStr + "T00:00:00")) / 86400000);
}

/* ============================================================================
   BLANK APPLICATION FACTORY
============================================================================ */

function blankApplication(stageId) {
  return {
    id: uid("app"), school: "", program: "", country: "", fundingSource: "",
    stage: stageId, deadline: "", tuitionWaiver: false, stipendPerMonth: "", currency: "USD",
    eligibilityNote: "", matchRating: 3, priority: 3, portalUrl: "", notes: "",
    fundingType: "", weeklyHours: "", contractTerm: "", healthInsuranceIncluded: false,
    startTerm: "",
    applicationFee: "", feeWaiverAvailable: false, testScores: "",
    interviewDate: "", offerReceivedDate: "", offerResponseDeadline: "", offerStatus: "Pending",
    documents: [], references: [],
  };
}

const EMPTY_PROFILE = { field: "", classification: "", gpa: "", degree: "" };
const emptyDataset = () => ({ applications: [], stages: DEFAULT_STAGES, profile: EMPTY_PROFILE });

/* ============================================================================
   GLOBAL FORM-FIELD STYLES
============================================================================ */

const GlobalFieldStyles = () => (
  <style>{`
    input, select, textarea {
      background-color: ${C.fieldBg} !important;
      color: ${C.ink} !important;
      border-color: ${C.fieldBorder} !important;
      color-scheme: dark;
    }
    input::placeholder, textarea::placeholder { color: ${C.faint} !important; opacity: 1; }
    option { background-color: ${C.surface}; color: ${C.ink}; }
    input:focus, select:focus, textarea:focus {
      outline: none !important;
      border-color: ${C.gold} !important;
      box-shadow: 0 0 0 2px ${C.goldDim};
    }
    input[type="checkbox"] { accent-color: ${C.gold}; width: 14px; height: 14px; }
  `}</style>
);

/* ============================================================================
   PRIMITIVES
============================================================================ */

const Pill = ({ children, ink = C.ink, bg = C.elevated, ring = C.hairline, className = "" }) => (
  <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium whitespace-nowrap ${className}`}
    style={{ color: ink, backgroundColor: bg, border: `1px solid ${ring}` }}>{children}</span>
);

const StageTag = ({ name, color, small }) => (
  <span className={`inline-flex items-center gap-1.5 rounded-full font-semibold whitespace-nowrap ${small ? "px-2 py-0.5 text-[10px]" : "px-2.5 py-1 text-[11px]"}`}
    style={{ color, backgroundColor: color + "1E", border: `1px solid ${color}44` }}>
    <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: color }} />{name}
  </span>
);

const StarRow = ({ value, max = 5, onChange }) => (
  <span className="inline-flex items-center gap-0.5">
    {Array.from({ length: max }).map((_, i) => (
      <Star key={i} size={onChange ? 15 : 11} style={{ color: C.gold, cursor: onChange ? "pointer" : "default" }}
        fill={i < value ? C.gold : "transparent"} strokeWidth={1.5}
        onClick={onChange ? () => onChange(i + 1) : undefined} />
    ))}
  </span>
);

const SealNumber = ({ n }) => (
  <span className="inline-flex items-center justify-center w-6 h-6 rounded-full text-[10.5px] font-bold flex-shrink-0"
    style={{ background: `radial-gradient(circle at 35% 30%, ${C.gold}, #2B7B6D)`, color: "#062420", fontFamily: "'Source Serif 4', serif" }}>{n}</span>
);

const Stamped = ({ label, color }) => (
  <span className="inline-block px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider rounded-sm"
    style={{ color, border: `1.5px solid ${color}`, transform: "rotate(-4deg)", fontFamily: "'Source Serif 4', serif", letterSpacing: "0.06em" }}>{label}</span>
);

const IconBtn = ({ icon: Icon, onClick, title, size = 15, className = "" }) => (
  <button onClick={onClick} title={title}
    className={`inline-flex items-center justify-center w-7 h-7 rounded-md transition-colors hover:bg-white/5 ${className}`}
    style={{ color: C.muted }}
    onMouseEnter={e => e.currentTarget.style.color = C.ink} onMouseLeave={e => e.currentTarget.style.color = C.muted}>
    <Icon size={size} />
  </button>
);

const Button = ({ children, onClick, variant = "primary", icon: Icon, size = "md", type = "button", className = "" }) => {
  const base = "inline-flex items-center gap-1.5 font-semibold rounded-lg transition-all whitespace-nowrap";
  const sizes = size === "sm" ? "px-2.5 py-1.5 text-[12px]" : "px-3.5 py-2 text-[13px]";
  const variants = {
    primary: "hover:brightness-110",
    secondary: "bg-white/[0.04] hover:bg-white/[0.08]",
    ghost: "hover:bg-white/5",
    danger: "bg-white/[0.04] hover:bg-[#E2574A1A]",
  };
  const styleByVariant = {
    primary: { background: `linear-gradient(135deg, ${C.gold}, #2B7B6D)`, color: "#062420" },
    secondary: { color: C.ink, border: `1px solid ${C.hairline}` },
    ghost: { color: C.muted },
    danger: { color: C.crimson, border: `1px solid ${C.crimson}44` },
  };
  return (
    <button type={type} onClick={onClick} style={styleByVariant[variant]} className={`${base} ${sizes} ${variants[variant]} ${className}`}>
      {Icon && <Icon size={14} />}{children}
    </button>
  );
};

const FieldLabel = ({ children }) => <label className="block text-[10.5px] font-semibold uppercase tracking-wider mb-1" style={{ color: C.muted }}>{children}</label>;

const fieldStyle = { backgroundColor: C.fieldBg, color: C.ink, borderColor: C.fieldBorder };
const inputCls = "w-full px-2.5 py-1.5 rounded-md border text-[13px]";
const Input = ({ style, ...props }) => <input {...props} className={`${inputCls} ${props.className || ""}`} style={{ ...fieldStyle, ...style }} />;
const Select = ({ style, ...props }) => <select {...props} className={`${inputCls} ${props.className || ""}`} style={{ ...fieldStyle, ...style }}>{props.children}</select>;
const TextArea = ({ style, ...props }) => <textarea {...props} className={`${inputCls} resize-none ${props.className || ""}`} style={{ ...fieldStyle, ...style }} />;

const Modal = ({ title, subtitle, onClose, children, wide }) => (
  <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/60 backdrop-blur-sm py-8 px-4">
    <div className={`rounded-2xl shadow-2xl border w-full ${wide ? "max-w-3xl" : "max-w-lg"} my-auto`} style={{ backgroundColor: C.surface, borderColor: C.hairline }}>
      <div className="flex items-start justify-between px-6 py-4 border-b" style={{ borderColor: C.hairline }}>
        <div>
          <h3 className="text-[15px] font-semibold" style={{ color: C.ink, fontFamily: "'Source Serif 4', serif" }}>{title}</h3>
          {subtitle && <p className="text-[12px] mt-0.5" style={{ color: C.muted }}>{subtitle}</p>}
        </div>
        <IconBtn icon={X} onClick={onClose} title="Close" />
      </div>
      <div className="px-6 py-5">{children}</div>
    </div>
  </div>
);

const EmptyState = ({ icon: Icon, title, subtitle, actionLabel, onAction }) => (
  <div className="flex flex-col items-center justify-center text-center py-20 rounded-xl border border-dashed" style={{ borderColor: C.hairline }}>
    <Icon size={26} className="mb-3" style={{ color: C.faint }} />
    <p className="text-[13.5px] font-semibold" style={{ color: C.ink }}>{title}</p>
    {subtitle && <p className="text-[12px] mt-1 max-w-xs" style={{ color: C.muted }}>{subtitle}</p>}
    {actionLabel && <div className="mt-4"><Button icon={Plus} onClick={onAction}>{actionLabel}</Button></div>}
  </div>
);

/* ============================================================================
   SYNC GATE — create or join a tracker via Supabase-backed sync code
============================================================================ */

function SyncGate({ onReady }) {
  const [mode, setMode] = useState(null); // 'create' | 'join' | null
  const [codeInput, setCodeInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const createNew = async () => {
    setBusy(true); setError("");
    const code = genSyncCode();
    const { error: err } = await supabase.from(TABLE).insert({ sync_code: code, data: emptyDataset() });
    setBusy(false);
    if (err) { setError(err.message); return; }
    localStorage.setItem("scholartrack_sync_code", code);
    onReady(code);
  };

  const join = async () => {
    const code = codeInput.trim().toUpperCase();
    if (!code) return;
    setBusy(true); setError("");
    const { data: row, error: err } = await supabase.from(TABLE).select("sync_code").eq("sync_code", code).maybeSingle();
    setBusy(false);
    if (err) { setError(err.message); return; }
    if (!row) { setError("No tracker found with that code — check it and try again."); return; }
    localStorage.setItem("scholartrack_sync_code", code);
    onReady(code);
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4" style={{ backgroundColor: C.canvas, color: C.ink, fontFamily: "'Inter', ui-sans-serif, system-ui" }}>
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Source+Serif+4:opsz,wght@8..60,500;8..60,600;8..60,700&display=swap" />
      <GlobalFieldStyles />
      <div className="w-full max-w-sm rounded-2xl border p-6" style={{ backgroundColor: C.surface, borderColor: C.hairline }}>
        <div className="flex items-center gap-2.5 mb-5">
          <div className="w-9 h-9 rounded-lg flex items-center justify-center" style={{ background: `linear-gradient(135deg, ${C.gold}, #2B7B6D)` }}><GraduationCap size={17} color="#062420" /></div>
          <div>
            <p className="text-[14.5px] font-semibold leading-none" style={{ fontFamily: "'Source Serif 4', serif" }}>ScholarTrack HQ</p>
            <p className="text-[10.5px] mt-0.5" style={{ color: C.faint }}>Synced across your devices</p>
          </div>
        </div>

        {mode === null && (
          <div className="space-y-2.5">
            <Button className="w-full justify-center" onClick={() => setMode("create")}>Start a new tracker</Button>
            <Button variant="secondary" className="w-full justify-center" onClick={() => setMode("join")}>I already have a sync code</Button>
          </div>
        )}

        {mode === "create" && (
          <div className="space-y-3">
            <p className="text-[12.5px]" style={{ color: C.muted }}>This creates a fresh tracker and gives you a sync code. Save that code — it's how you (or another device) get back in.</p>
            <Button className="w-full justify-center" onClick={createNew}>{busy ? "Creating..." : "Create my tracker"}</Button>
            <button className="text-[12px] w-full text-center" style={{ color: C.muted }} onClick={() => setMode(null)}>Back</button>
          </div>
        )}

        {mode === "join" && (
          <div className="space-y-3">
            <div>
              <FieldLabel>Sync Code</FieldLabel>
              <Input value={codeInput} onChange={e => setCodeInput(e.target.value)} placeholder="e.g. AB12-CD34" onKeyDown={e => e.key === "Enter" && join()} />
            </div>
            <Button className="w-full justify-center" onClick={join}>{busy ? "Checking..." : "Continue"}</Button>
            <button className="text-[12px] w-full text-center" style={{ color: C.muted }} onClick={() => setMode(null)}>Back</button>
          </div>
        )}

        {error && <p className="text-[12px] mt-3" style={{ color: C.crimson }}>{error}</p>}
      </div>
    </div>
  );
}

/* ============================================================================
   MANAGE STAGES
============================================================================ */

function StagesModal({ stages, onSave, onClose }) {
  const [list, setList] = useState(stages.map(s => ({ ...s })));
  const [newName, setNewName] = useState("");
  const rename = (id, name) => setList(l => l.map(s => s.id === id ? { ...s, name } : s));
  const remove = (id) => setList(l => l.filter(s => s.id !== id));
  const move = (idx, dir) => setList(l => {
    const next = [...l]; const j = idx + dir;
    if (j < 0 || j >= next.length) return l;
    [next[idx], next[j]] = [next[j], next[idx]];
    return next;
  });
  const add = () => { if (!newName.trim()) return; setList(l => [...l, { id: uid("stg"), name: newName.trim() }]); setNewName(""); };

  return (
    <Modal title="Manage Pipeline Stages" subtitle="Add, rename, reorder, or remove board columns" onClose={onClose}>
      <div className="space-y-2 max-h-[50vh] overflow-y-auto pr-1">
        {list.map((s, i) => (
          <div key={s.id} className="flex items-center gap-2">
            <span className="text-[11px] font-mono w-5 text-center" style={{ color: C.faint }}>{i + 1}</span>
            <Input value={s.name} onChange={e => rename(s.id, e.target.value)} />
            <IconBtn icon={ChevronUp} onClick={() => move(i, -1)} />
            <IconBtn icon={ChevronDown} onClick={() => move(i, 1)} />
            <IconBtn icon={Trash2} onClick={() => remove(s.id)} />
          </div>
        ))}
      </div>
      <div className="flex items-center gap-2 mt-3 pt-3 border-t" style={{ borderColor: C.hairline }}>
        <Input value={newName} onChange={e => setNewName(e.target.value)} placeholder="New stage name..." onKeyDown={e => e.key === "Enter" && add()} />
        <Button variant="secondary" icon={Plus} onClick={add}>Add</Button>
      </div>
      <div className="flex justify-end gap-2 pt-5 mt-2 border-t" style={{ borderColor: C.hairline }}>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button onClick={() => onSave(list)}>Save Stages</Button>
      </div>
    </Modal>
  );
}

/* ============================================================================
   PROFILE MODAL
============================================================================ */

function ProfileModal({ initial, onSave, onClose }) {
  const [f, setF] = useState(initial);
  return (
    <Modal title="Your Applicant Profile" subtitle="Shown against every program so match ratings have context" onClose={onClose}>
      <div className="space-y-3">
        <div><FieldLabel>Field of Study</FieldLabel><Input value={f.field} onChange={e => setF({ ...f, field: e.target.value })} placeholder="Social Work" /></div>
        <div className="grid grid-cols-2 gap-3">
          <div><FieldLabel>Degree</FieldLabel><Input value={f.degree} onChange={e => setF({ ...f, degree: e.target.value })} placeholder="BSW (Hons)" /></div>
          <div><FieldLabel>Classification</FieldLabel><Input value={f.classification} onChange={e => setF({ ...f, classification: e.target.value })} placeholder="First Class" /></div>
        </div>
        <div><FieldLabel>GPA</FieldLabel><Input value={f.gpa} onChange={e => setF({ ...f, gpa: e.target.value })} placeholder="4.67" /></div>
      </div>
      <div className="flex justify-end gap-2 pt-5 mt-2 border-t" style={{ borderColor: C.hairline }}>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button onClick={() => onSave(f)}>Save Profile</Button>
      </div>
    </Modal>
  );
}

/* ============================================================================
   COUNTDOWN HERO
============================================================================ */

function CountdownDigit({ value, label }) {
  return (
    <div className="flex flex-col items-center">
      <div className="px-2.5 py-1.5 rounded-md text-[22px] leading-none font-bold tabular-nums"
        style={{ backgroundColor: "#0C0F16", color: C.gold, fontFamily: "'JetBrains Mono', monospace", border: `1px solid ${C.hairline}` }}>
        {String(value).padStart(2, "0")}
      </div>
      <span className="text-[9px] uppercase tracking-widest mt-1" style={{ color: C.muted }}>{label}</span>
    </div>
  );
}

function CountdownHero({ applications, now, onOpen, onAdd }) {
  const withDeadlines = applications.filter(a => a.deadline)
    .map(a => ({ app: a, cd: getCountdown(a.deadline, now) }))
    .filter(x => !x.cd.expired)
    .sort((a, b) => a.cd.totalDays - b.cd.totalDays);
  const next = withDeadlines[0];
  const ribbon = withDeadlines.slice(0, 6);
  const urgent = next && next.cd.totalDays <= 14;

  return (
    <div className="relative rounded-2xl overflow-hidden border mb-6" style={{ borderColor: C.hairline }}>
      <div className="absolute inset-0" style={{ background: `radial-gradient(circle at 15% 20%, ${C.elevated2} 0%, ${C.surface} 55%), radial-gradient(circle at 90% 90%, ${urgent ? C.crimsonDim : C.goldDim} 0%, transparent 60%)` }} />
      <div className="relative px-6 py-5">
        <div className="flex items-center gap-2 mb-1">
          <ScrollText size={13} style={{ color: C.gold }} />
          <p className="text-[10.5px] uppercase tracking-[0.18em] font-semibold" style={{ color: C.muted }}>Next hard deadline</p>
        </div>
        {next ? (
          <div className="flex items-center justify-between flex-wrap gap-4">
            <button onClick={() => onOpen(next.app)} className="text-left group">
              <p className="text-[19px] font-semibold group-hover:opacity-80 transition-opacity" style={{ color: C.ink, fontFamily: "'Source Serif 4', serif" }}>
                {next.app.school || "Untitled application"}
              </p>
              <p className="text-[12.5px]" style={{ color: C.muted }}>{next.app.program || "—"} · due {next.app.deadline}</p>
              {urgent && <span className="inline-flex items-center gap-1 mt-1.5 text-[10.5px] font-bold uppercase tracking-wide" style={{ color: C.crimson }}><AlertTriangle size={11} /> Urgent — within 14 days</span>}
            </button>
            <div className="flex items-center gap-2">
              <CountdownDigit value={next.cd.days} label="Days" /><span style={{ color: C.faint }} className="text-lg pb-4">:</span>
              <CountdownDigit value={next.cd.hours} label="Hrs" /><span style={{ color: C.faint }} className="text-lg pb-4">:</span>
              <CountdownDigit value={next.cd.mins} label="Min" /><span style={{ color: C.faint }} className="text-lg pb-4">:</span>
              <CountdownDigit value={next.cd.secs} label="Sec" />
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between flex-wrap gap-3 py-1">
            <p className="text-[13.5px]" style={{ color: C.muted }}>No upcoming deadlines yet — add an application with a due date to start the clock.</p>
            <Button size="sm" icon={Plus} onClick={onAdd}>Add Application</Button>
          </div>
        )}
        {ribbon.length > 1 && (
          <div className="flex items-center gap-2 mt-4 pt-4 border-t overflow-x-auto" style={{ borderColor: C.hairline }}>
            {ribbon.slice(1).map(({ app, cd }) => (
              <button key={app.id} onClick={() => onOpen(app)} className="flex-shrink-0 flex items-center gap-2 px-2.5 py-1.5 rounded-lg border hover:brightness-110 transition-all"
                style={{ borderColor: cd.totalDays <= 14 ? C.crimson + "55" : C.hairline, backgroundColor: cd.totalDays <= 14 ? C.crimsonDim : "transparent" }}>
                <span className="text-[11.5px] font-semibold" style={{ color: C.ink }}>{app.school || "Untitled"}</span>
                <span className="text-[11px] font-mono" style={{ color: cd.totalDays <= 14 ? C.crimson : C.muted }}>{cd.days}d</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/* ============================================================================
   INLINE EDITABLE SUB-LISTS
============================================================================ */

function DocumentChecklist({ items, onChange }) {
  const [draft, setDraft] = useState("");
  const add = () => { if (!draft.trim()) return; onChange([...items, { id: uid("doc"), label: draft.trim(), status: "Not Started" }]); setDraft(""); };
  const update = (id, patch) => onChange(items.map(d => d.id === id ? { ...d, ...patch } : d));
  const remove = (id) => onChange(items.filter(d => d.id !== id));

  return (
    <div>
      {items.length === 0 && <p className="text-[12px] mb-2" style={{ color: C.faint }}>No documents added yet — list what this program needs below.</p>}
      <div className="space-y-1.5">
        {items.map(d => (
          <div key={d.id} className="flex items-center gap-2 group">
            <Input value={d.label} onChange={e => update(d.id, { label: e.target.value })} className="flex-1 !py-1" />
            <select value={d.status} onChange={e => update(d.id, { status: e.target.value })}
              className="text-[11px] font-semibold rounded-full px-2 py-1 border-0 focus:outline-none flex-shrink-0"
              style={{ color: DOC_COLOR[d.status], backgroundColor: DOC_COLOR[d.status] + "1E" }}>
              {DOC_STATUSES.map(s => <option key={s} style={{ color: "#000" }}>{s}</option>)}
            </select>
            <IconBtn icon={Trash2} onClick={() => remove(d.id)} className="opacity-0 group-hover:opacity-100" />
          </div>
        ))}
      </div>
      <div className="flex items-center gap-2 mt-2">
        <Input value={draft} onChange={e => setDraft(e.target.value)} placeholder="e.g. Official transcript, SOP, reference letter..." onKeyDown={e => e.key === "Enter" && add()} className="!py-1" />
        <Button size="sm" variant="secondary" icon={Plus} onClick={add}>Add</Button>
      </div>
    </div>
  );
}

function ReferencesList({ items, onChange, now }) {
  const [draftOpen, setDraftOpen] = useState(false);
  const [draft, setDraft] = useState({ name: "", email: "", institution: "" });
  const add = () => {
    if (!draft.name.trim()) return;
    onChange([...items, { id: uid("ref"), ...draft, status: "Not Contacted", dateContacted: "", lastActionDate: "", notes: "" }]);
    setDraft({ name: "", email: "", institution: "" }); setDraftOpen(false);
  };
  const update = (id, patch) => onChange(items.map(r => r.id === id ? { ...r, ...patch } : r));
  const remove = (id) => onChange(items.filter(r => r.id !== id));
  const logFollowUp = (id) => update(id, { lastActionDate: todayISO(), status: items.find(r => r.id === id).status === "Not Contacted" ? "Outreach Sent" : items.find(r => r.id === id).status });

  return (
    <div>
      {items.length === 0 && <p className="text-[12px] mb-2" style={{ color: C.faint }}>No references or outreach contacts yet — add professors or recommenders below.</p>}
      <div className="space-y-2.5">
        {items.map(r => {
          const needsFollowUp = (r.status === "Outreach Sent" || r.status === "Awaiting Response");
          const d = needsFollowUp ? daysSince(r.lastActionDate, now) : null;
          const overdue = d !== null && d >= 14;
          const due = d !== null && d >= 10 && d < 14;
          return (
            <div key={r.id} className="rounded-lg border p-3" style={{ borderColor: overdue ? C.crimson + "55" : due ? C.gold + "55" : C.hairline, backgroundColor: C.elevated }}>
              <div className="flex items-start gap-2">
                <div className="flex-1 grid grid-cols-2 gap-2">
                  <Input value={r.name} onChange={e => update(r.id, { name: e.target.value })} placeholder="Name" className="!py-1" />
                  <Input value={r.institution} onChange={e => update(r.id, { institution: e.target.value })} placeholder="Institution / role" className="!py-1" />
                </div>
                <IconBtn icon={Trash2} onClick={() => remove(r.id)} />
              </div>
              <Input value={r.email} onChange={e => update(r.id, { email: e.target.value })} placeholder="Email" className="!py-1 mt-1.5" />
              <div className="flex items-center gap-2 mt-2 flex-wrap">
                <select value={r.status} onChange={e => update(r.id, { status: e.target.value })}
                  className="text-[11px] font-semibold rounded-full px-2 py-0.5 border-0 focus:outline-none"
                  style={{ color: REF_COLOR[r.status], backgroundColor: REF_COLOR[r.status] + "1E" }}>
                  {REF_STATUSES.map(s => <option key={s} style={{ color: "#000" }}>{s}</option>)}
                </select>
                <span className="text-[10.5px]" style={{ color: C.muted }}>Last action: {r.lastActionDate || "—"}</span>
                {needsFollowUp && (
                  <span className="text-[10.5px] font-semibold flex items-center gap-1" style={{ color: overdue ? C.crimson : due ? C.gold : C.muted }}>
                    <CalendarClock size={11} />{d === null ? "no contact logged" : overdue ? `overdue — ${d}d` : due ? `follow-up due — ${d}d` : `${d}d since contact`}
                  </span>
                )}
                <Button size="sm" variant="secondary" icon={Send} onClick={() => logFollowUp(r.id)} className="ml-auto">Log follow-up today</Button>
              </div>
            </div>
          );
        })}
      </div>
      {draftOpen ? (
        <div className="rounded-lg border p-3 mt-2" style={{ borderColor: C.hairline, backgroundColor: C.elevated }}>
          <div className="grid grid-cols-2 gap-2">
            <Input autoFocus value={draft.name} onChange={e => setDraft({ ...draft, name: e.target.value })} placeholder="Name" className="!py-1" />
            <Input value={draft.institution} onChange={e => setDraft({ ...draft, institution: e.target.value })} placeholder="Institution / role" className="!py-1" />
          </div>
          <Input value={draft.email} onChange={e => setDraft({ ...draft, email: e.target.value })} placeholder="Email" className="!py-1 mt-1.5" onKeyDown={e => e.key === "Enter" && add()} />
          <div className="flex justify-end gap-2 mt-2">
            <Button size="sm" variant="ghost" onClick={() => setDraftOpen(false)}>Cancel</Button>
            <Button size="sm" onClick={add}>Add Reference</Button>
          </div>
        </div>
      ) : (
        <Button size="sm" variant="secondary" icon={Plus} onClick={() => setDraftOpen(true)} className="mt-2">Add reference / contact</Button>
      )}
    </div>
  );
}

/* ============================================================================
   APPLICATION FORM MODAL
============================================================================ */

function ApplicationFormModal({ initial, stages, onSave, onClose }) {
  const [f, setF] = useState(initial);
  const set = (k, v) => setF(prev => ({ ...prev, [k]: v }));
  return (
    <Modal title={initial.school || initial.program ? "Edit Application" : "New Application"} subtitle="Everything you'd need for a fully-funded scholarship, GA, or RA application" onClose={onClose} wide>
      <div className="grid grid-cols-2 gap-4 max-h-[65vh] overflow-y-auto pr-1">

        <p className="col-span-2 text-[10.5px] font-semibold uppercase tracking-wider pt-1" style={{ color: C.gold }}>Basics</p>
        <div><FieldLabel>School / Institution</FieldLabel><Input value={f.school} onChange={e => set("school", e.target.value)} placeholder="e.g. University of Manitoba" /></div>
        <div><FieldLabel>Program</FieldLabel><Input value={f.program} onChange={e => set("program", e.target.value)} placeholder="e.g. MSW — Graduate Assistantship" /></div>
        <div><FieldLabel>Country</FieldLabel><Input value={f.country} onChange={e => set("country", e.target.value)} placeholder="e.g. Canada" /></div>
        <div><FieldLabel>Funding Source</FieldLabel><Input value={f.fundingSource} onChange={e => set("fundingSource", e.target.value)} placeholder="e.g. Commonwealth, Erasmus, GA, self-funded..." /></div>
        <div><FieldLabel>Pipeline Stage</FieldLabel>
          <Select value={f.stage} onChange={e => set("stage", e.target.value)}>
            {stages.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
          </Select>
        </div>
        <div><FieldLabel>Application Deadline</FieldLabel><Input type="date" value={f.deadline} onChange={e => set("deadline", e.target.value)} /></div>
        <div><FieldLabel>Intended Start Term</FieldLabel><Input value={f.startTerm} onChange={e => set("startTerm", e.target.value)} placeholder="e.g. Fall 2027" /></div>

        <div className="col-span-2 h-px mt-1" style={{ backgroundColor: C.hairline }} />
        <p className="col-span-2 text-[10.5px] font-semibold uppercase tracking-wider pt-1" style={{ color: C.gold }}>Funding Structure</p>
        <div><FieldLabel>Funding Type</FieldLabel>
          <Select value={f.fundingType} onChange={e => set("fundingType", e.target.value)}>
            <option value="">Select...</option>
            {FUNDING_TYPES.map(t => <option key={t}>{t}</option>)}
          </Select>
        </div>
        <div><FieldLabel>Weekly Work Hours (GA/RA/TA)</FieldLabel><Input value={f.weeklyHours} onChange={e => set("weeklyHours", e.target.value)} placeholder="e.g. 20 hrs/week" /></div>
        <label className="flex items-center gap-2 text-[13px] col-span-2" style={{ color: C.ink }}>
          <input type="checkbox" checked={f.tuitionWaiver} onChange={e => set("tuitionWaiver", e.target.checked)} /> Tuition waiver included
        </label>
        <div><FieldLabel>Stipend / Month</FieldLabel><Input type="number" value={f.stipendPerMonth} onChange={e => set("stipendPerMonth", e.target.value)} /></div>
        <div><FieldLabel>Currency</FieldLabel>
          <Select value={f.currency} onChange={e => set("currency", e.target.value)}>{["USD", "GBP", "EUR", "CAD", "AUD"].map(c => <option key={c}>{c}</option>)}</Select>
        </div>
        <div><FieldLabel>Contract Term / Renewal</FieldLabel><Input value={f.contractTerm} onChange={e => set("contractTerm", e.target.value)} placeholder="e.g. 1 year, renewable annually" /></div>
        <label className="flex items-center gap-2 text-[13px]" style={{ color: C.ink }}>
          <input type="checkbox" checked={f.healthInsuranceIncluded} onChange={e => set("healthInsuranceIncluded", e.target.checked)} /> Health insurance included
        </label>

        <div className="col-span-2 h-px mt-1" style={{ backgroundColor: C.hairline }} />
        <p className="col-span-2 text-[10.5px] font-semibold uppercase tracking-wider pt-1" style={{ color: C.gold }}>Fees, Tests & Eligibility</p>
        <div><FieldLabel>Application Fee</FieldLabel><Input value={f.applicationFee} onChange={e => set("applicationFee", e.target.value)} placeholder="e.g. $75" /></div>
        <label className="flex items-center gap-2 text-[13px] mt-5" style={{ color: C.ink }}>
          <input type="checkbox" checked={f.feeWaiverAvailable} onChange={e => set("feeWaiverAvailable", e.target.checked)} /> Fee waiver available
        </label>
        <div className="col-span-2"><FieldLabel>Test Scores Required / Submitted</FieldLabel>
          <Input value={f.testScores} onChange={e => set("testScores", e.target.value)} placeholder="e.g. GRE 320 (submitted), IELTS 7.5 required" />
        </div>
        <div className="col-span-2"><FieldLabel>Eligibility Note (vs. your profile)</FieldLabel>
          <Input value={f.eligibilityNote} onChange={e => set("eligibilityNote", e.target.value)} placeholder="e.g. First Class required, 3.5+ GPA preferred..." />
        </div>
        <div><FieldLabel>Match Rating (1–5)</FieldLabel>
          <Select value={f.matchRating} onChange={e => set("matchRating", Number(e.target.value))}>{[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{n}</option>)}</Select>
        </div>
        <div><FieldLabel>Priority (1–5)</FieldLabel>
          <Select value={f.priority} onChange={e => set("priority", Number(e.target.value))}>{[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{n}</option>)}</Select>
        </div>

        <div className="col-span-2 h-px mt-1" style={{ backgroundColor: C.hairline }} />
        <p className="col-span-2 text-[10.5px] font-semibold uppercase tracking-wider pt-1" style={{ color: C.gold }}>Interview & Decision</p>
        <div><FieldLabel>Interview Date</FieldLabel><Input type="date" value={f.interviewDate} onChange={e => set("interviewDate", e.target.value)} /></div>
        <div><FieldLabel>Offer Status</FieldLabel>
          <Select value={f.offerStatus} onChange={e => set("offerStatus", e.target.value)}>{OFFER_STATUSES.map(s => <option key={s}>{s}</option>)}</Select>
        </div>
        <div><FieldLabel>Offer Received Date</FieldLabel><Input type="date" value={f.offerReceivedDate} onChange={e => set("offerReceivedDate", e.target.value)} /></div>
        <div><FieldLabel>Offer Response Deadline</FieldLabel><Input type="date" value={f.offerResponseDeadline} onChange={e => set("offerResponseDeadline", e.target.value)} /></div>

        <div className="col-span-2 h-px mt-1" style={{ backgroundColor: C.hairline }} />
        <div className="col-span-2"><FieldLabel>Portal URL</FieldLabel><Input value={f.portalUrl} onChange={e => set("portalUrl", e.target.value)} placeholder="https://..." /></div>
        <div className="col-span-2"><FieldLabel>Notes</FieldLabel><TextArea rows={2} value={f.notes} onChange={e => set("notes", e.target.value)} placeholder="Free-form notes..." /></div>
      </div>
      <div className="flex justify-end gap-2 pt-5 mt-2 border-t" style={{ borderColor: C.hairline }}>
        <Button variant="secondary" onClick={onClose}>Cancel</Button>
        <Button onClick={() => onSave(f)}>Save Application</Button>
      </div>
    </Modal>
  );
}

/* ============================================================================
   APPLICATION DETAIL
============================================================================ */

function ApplicationDetailModal({ app, stages, now, onClose, onEdit, onDelete, onChangeStage, onUpdateDocs, onUpdateRefs }) {
  const cd = getCountdown(app.deadline, now);
  const offerCd = getCountdown(app.offerResponseDeadline, now);
  const stage = stages.find(s => s.id === app.stage);
  const stageColor = stage ? STAGE_PALETTE[stages.findIndex(s => s.id === stage.id) % STAGE_PALETTE.length] : C.faint;
  const doneCount = app.documents.filter(d => d.status === "Submitted").length;

  return (
    <Modal title={app.school || "Untitled application"} subtitle={app.program} onClose={onClose} wide>
      <div className="flex items-center gap-2 flex-wrap -mt-2 mb-4">
        <Select value={app.stage} onChange={e => onChangeStage(app.id, e.target.value)} className="!w-auto !py-1 !text-[11px]">
          {stages.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
        </Select>
        {app.fundingSource && <Pill ink={C.gold} bg={C.goldDim} ring={C.gold + "44"}><Landmark size={11} />{app.fundingSource}</Pill>}
        {app.fundingType && <Pill ink={C.steel} bg={C.steelDim} ring={C.steel + "55"}><Users size={11} />{app.fundingType}</Pill>}
        {app.offerStatus && app.offerStatus !== "Pending" && (
          <Pill ink={OFFER_COLOR[app.offerStatus]} bg={OFFER_COLOR[app.offerStatus] + "1E"} ring={OFFER_COLOR[app.offerStatus] + "55"}>
            <FileCheck2 size={11} />{app.offerStatus}
          </Pill>
        )}
        <Pill><Flag size={11} style={{ color: C.crimson }} />Priority {app.priority}</Pill>
        <Pill><StarRow value={app.matchRating} /></Pill>
        {app.deadline && cd && !cd.expired && (
          <Pill ink={cd.totalDays <= 14 ? C.crimson : C.ink} bg={cd.totalDays <= 14 ? C.crimsonDim : C.elevated} ring={cd.totalDays <= 14 ? C.crimson + "55" : C.hairline}>
            <Clock size={11} />{cd.days}d {cd.hours}h left
          </Pill>
        )}
        {app.offerResponseDeadline && offerCd && !offerCd.expired && (
          <Pill ink={C.gold} bg={C.goldDim} ring={C.gold + "55"}><CalendarCheck2 size={11} />Offer reply due {offerCd.days}d</Pill>
        )}
      </div>

      <div className="max-h-[62vh] overflow-y-auto pr-1 space-y-4">
        <section className="rounded-xl border p-4" style={{ backgroundColor: C.elevated, borderColor: C.hairline }}>
          <div className="grid grid-cols-3 gap-4">
            <div><FieldLabel>Country</FieldLabel><p className="text-[13px]" style={{ color: C.ink }}>{app.country || "—"}</p></div>
            <div><FieldLabel>Deadline</FieldLabel><p className="text-[13px]" style={{ color: C.ink }}>{app.deadline || "—"}</p></div>
            <div><FieldLabel>Start Term</FieldLabel><p className="text-[13px]" style={{ color: C.ink }}>{app.startTerm || "—"}</p></div>
            <div><FieldLabel>Weekly Hours</FieldLabel><p className="text-[13px]" style={{ color: C.ink }}>{app.weeklyHours || "—"}</p></div>
            <div><FieldLabel>Contract Term</FieldLabel><p className="text-[13px]" style={{ color: C.ink }}>{app.contractTerm || "—"}</p></div>
            <div><FieldLabel>Eligibility Note</FieldLabel><p className="text-[13px]" style={{ color: C.ink }}>{app.eligibilityNote || "—"}</p></div>
            <div><FieldLabel>Application Fee</FieldLabel><p className="text-[13px]" style={{ color: C.ink }}>{app.applicationFee || "—"}{app.feeWaiverAvailable && <span style={{ color: C.sage }}> · waiver available</span>}</p></div>
            <div className="col-span-2"><FieldLabel>Test Scores</FieldLabel><p className="text-[13px]" style={{ color: C.ink }}>{app.testScores || "—"}</p></div>
          </div>
          <div className="flex items-center gap-2 mt-3 pt-3 border-t flex-wrap" style={{ borderColor: C.hairline }}>
            <Pill ink={app.tuitionWaiver ? C.sage : C.faint} bg={app.tuitionWaiver ? C.sageDim : C.elevated} ring={app.tuitionWaiver ? C.sage + "55" : C.hairline}>
              <ShieldCheck size={11} />Tuition {app.tuitionWaiver ? "Waived" : "Not waived"}
            </Pill>
            {app.stipendPerMonth && <Pill ink={C.steel} bg={C.steelDim} ring={C.steel + "55"}><Wallet size={11} />{fmtMoney(app.stipendPerMonth, app.currency)}/mo</Pill>}
            <Pill ink={app.healthInsuranceIncluded ? C.sage : C.faint} bg={app.healthInsuranceIncluded ? C.sageDim : C.elevated} ring={app.healthInsuranceIncluded ? C.sage + "55" : C.hairline}>
              <HeartPulse size={11} />Health insurance {app.healthInsuranceIncluded ? "included" : "not confirmed"}
            </Pill>
            {app.portalUrl && <a href={app.portalUrl} target="_blank" rel="noreferrer"><Pill ink={C.gold} bg={C.goldDim} ring={C.gold + "44"}><Link2 size={11} />Portal</Pill></a>}
          </div>
        </section>

        <section className="rounded-xl border p-4" style={{ backgroundColor: C.elevated, borderColor: C.hairline }}>
          <p className="text-[10.5px] font-semibold uppercase tracking-wider mb-2 flex items-center gap-1.5" style={{ color: C.muted }}><CalendarCheck2 size={12} /> Interview & Offer</p>
          <div className="grid grid-cols-3 gap-4">
            <div><FieldLabel>Interview Date</FieldLabel><p className="text-[13px]" style={{ color: C.ink }}>{app.interviewDate || "—"}</p></div>
            <div><FieldLabel>Offer Received</FieldLabel><p className="text-[13px]" style={{ color: C.ink }}>{app.offerReceivedDate || "—"}</p></div>
            <div><FieldLabel>Reply Deadline</FieldLabel><p className="text-[13px]" style={{ color: C.ink }}>{app.offerResponseDeadline || "—"}</p></div>
          </div>
        </section>

        <section className="rounded-xl border p-4" style={{ backgroundColor: C.elevated, borderColor: C.hairline }}>
          <div className="flex items-center justify-between mb-2">
            <p className="text-[10.5px] font-semibold uppercase tracking-wider flex items-center gap-1.5" style={{ color: C.muted }}><FileText size={12} /> Documents Needed</p>
            {app.documents.length > 0 && <span className="text-[11px]" style={{ color: C.muted }}>{doneCount}/{app.documents.length} submitted</span>}
          </div>
          <DocumentChecklist items={app.documents} onChange={(docs) => onUpdateDocs(app.id, docs)} />
        </section>

        <section className="rounded-xl border p-4" style={{ backgroundColor: C.elevated, borderColor: C.hairline }}>
          <p className="text-[10.5px] font-semibold uppercase tracking-wider mb-2 flex items-center gap-1.5" style={{ color: C.muted }}><Mail size={12} /> References & Faculty Outreach</p>
          <ReferencesList items={app.references} onChange={(refs) => onUpdateRefs(app.id, refs)} now={now} />
        </section>

        {app.notes && (
          <section className="rounded-xl border p-4" style={{ backgroundColor: C.goldDim, borderColor: C.gold + "44" }}>
            <p className="text-[10.5px] font-semibold uppercase tracking-wider mb-1.5 flex items-center gap-1.5" style={{ color: C.gold }}><StickyNote size={12} /> Notes</p>
            <p className="text-[12.5px]" style={{ color: C.ink }}>{app.notes}</p>
          </section>
        )}
      </div>

      <div className="flex justify-between pt-5 mt-2 border-t" style={{ borderColor: C.hairline }}>
        <Button variant="danger" icon={Trash2} onClick={() => onDelete(app.id)}>Delete</Button>
        <div className="flex gap-2">
          <Button variant="secondary" onClick={onClose}>Close</Button>
          <Button icon={Edit2} onClick={() => onEdit(app)}>Edit Details</Button>
        </div>
      </div>
    </Modal>
  );
}

/* ============================================================================
   VIEW: PIPELINE
============================================================================ */

function PipelineView({ applications, stages, now, onOpen, onAdd, onManageStages, onChangeStage }) {
  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-[17px] font-semibold" style={{ color: C.ink, fontFamily: "'Source Serif 4', serif" }}>Application Pipeline</h2>
          <p className="text-[12px]" style={{ color: C.muted }}>{applications.length} application{applications.length !== 1 ? "s" : ""} — your board, your columns</p>
        </div>
        <div className="flex gap-2">
          <Button variant="secondary" icon={Settings2} onClick={onManageStages}>Manage Stages</Button>
          <Button icon={Plus} onClick={onAdd}>New Application</Button>
        </div>
      </div>
      {applications.length === 0 ? (
        <EmptyState icon={Inbox} title="No applications yet" subtitle="Add your first scholarship or GA target to start tracking it through your pipeline." actionLabel="Add Application" onAction={onAdd} />
      ) : (
        <div className="flex gap-3 overflow-x-auto pb-2">
          {stages.map((stage, idx) => {
            const color = STAGE_PALETTE[idx % STAGE_PALETTE.length];
            const items = applications.filter(a => a.stage === stage.id);
            return (
              <div key={stage.id} className="flex-shrink-0 w-72 rounded-xl border flex flex-col max-h-[calc(100vh-260px)]" style={{ backgroundColor: C.surface + "AA", borderColor: C.hairline }}>
                <div className="flex items-center gap-2 px-3 py-2.5 border-b" style={{ borderColor: C.hairline }}>
                  <SealNumber n={idx + 1} />
                  <span className="text-[12.5px] font-semibold flex-1" style={{ color: C.ink }}>{stage.name}</span>
                  <span className="text-[11px] font-medium" style={{ color: C.muted }}>{items.length}</span>
                </div>
                <div className="p-2 space-y-2 overflow-y-auto">
                  {items.length === 0 && <p className="text-center text-[11px] py-6" style={{ color: C.faint }}>Nothing here yet</p>}
                  {items.map(a => {
                    const cd = getCountdown(a.deadline, now);
                    const urgent = cd && !cd.expired && cd.totalDays <= 14;
                    return (
                      <div key={a.id} className="rounded-lg border p-3 transition-all hover:brightness-110" style={{ backgroundColor: C.elevated, borderColor: urgent ? C.crimson + "55" : C.hairline }}>
                        <button onClick={() => onOpen(a)} className="w-full text-left">
                          <div className="flex items-start justify-between gap-2">
                            <p className="text-[13px] font-semibold leading-snug" style={{ color: C.ink }}>{a.school || "Untitled"}</p>
                            <StarRow value={a.matchRating} />
                          </div>
                          <p className="text-[11.5px] mt-0.5 leading-snug" style={{ color: C.muted }}>{a.program || "—"}</p>
                          <div className="flex items-center gap-1 flex-wrap mt-2">
                            {a.fundingSource && <Pill ink={C.gold} bg={C.goldDim} ring={C.gold + "33"}>{a.fundingSource}</Pill>}
                            {a.fundingType && <Pill ink={C.steel} bg={C.steelDim} ring={C.steel + "33"}>{a.fundingType.replace(" (GA)", "").replace(" (RA)", "")}</Pill>}
                          </div>
                          {a.deadline && cd && (
                            <div className="mt-2 flex items-center gap-1 text-[11px] font-mono" style={{ color: urgent ? C.crimson : C.muted }}>
                              <Clock size={11} /> {cd.expired ? "Deadline passed" : `${cd.days}d ${cd.hours}h left`}
                            </div>
                          )}
                        </button>
                        <select value={a.stage} onChange={e => onChangeStage(a.id, e.target.value)}
                          className="mt-2 w-full text-[10.5px] rounded-md px-1.5 py-1 border focus:outline-none" style={{ borderColor: C.hairline, backgroundColor: C.fieldBg, color: C.muted }}>
                          {stages.map(s => <option key={s.id} value={s.id}>Move to: {s.name}</option>)}
                        </select>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ============================================================================
   VIEW: DEADLINES
============================================================================ */

function DeadlinesView({ applications, stages, now, onOpen, onAdd }) {
  const items = applications.filter(a => a.deadline).map(a => ({ app: a, cd: getCountdown(a.deadline, now) })).sort((a, b) => a.cd.totalDays - b.cd.totalDays);
  const allRefs = applications.flatMap(a => a.references.map(r => ({ app: a, ref: r })));
  const overdueFollowUps = allRefs.filter(({ ref }) => ref.status === "Outreach Sent" || ref.status === "Awaiting Response")
    .map(x => ({ ...x, days: daysSince(x.ref.lastActionDate, now) })).filter(x => x.days !== null && x.days >= 10).sort((a, b) => b.days - a.days);

  return (
    <div>
      <CountdownHero applications={applications} now={now} onOpen={onOpen} onAdd={onAdd} />
      {overdueFollowUps.length > 0 && (
        <div className="rounded-xl border p-4 mb-6" style={{ backgroundColor: C.crimsonDim, borderColor: C.crimson + "44" }}>
          <p className="text-[11px] font-semibold uppercase tracking-wider mb-2 flex items-center gap-1.5" style={{ color: C.crimson }}><BellRing size={13} /> Follow-ups due — the 10–14 day rule</p>
          <div className="flex flex-wrap gap-2">
            {overdueFollowUps.map(({ ref, app, days }) => (
              <button key={ref.id} onClick={() => onOpen(app)}><Pill ink={C.crimson} bg="transparent" ring={C.crimson + "66"}>{ref.name || "Unnamed contact"} · {app.school} · {days}d</Pill></button>
            ))}
          </div>
        </div>
      )}
      <h3 className="text-[13.5px] font-semibold mb-2" style={{ color: C.ink, fontFamily: "'Source Serif 4', serif" }}>All Deadlines, Ranked</h3>
      {items.length === 0 ? (
        <EmptyState icon={Clock} title="No deadlines yet" subtitle="Deadlines you set on an application will show up here, ranked soonest first." />
      ) : (
        <div className="rounded-xl border overflow-hidden" style={{ backgroundColor: C.surface, borderColor: C.hairline }}>
          {items.map(({ app, cd }) => {
            const stage = stages.find(s => s.id === app.stage);
            const stageColor = stage ? STAGE_PALETTE[stages.findIndex(s => s.id === stage.id) % STAGE_PALETTE.length] : C.faint;
            return (
              <button key={app.id} onClick={() => onOpen(app)} className="w-full flex items-center gap-4 px-4 py-3 border-b last:border-0 hover:bg-white/[0.03] text-left" style={{ borderColor: C.hairline }}>
                <span className="w-2 h-2 rounded-full flex-shrink-0" style={{ backgroundColor: cd.expired ? C.faint : cd.totalDays <= 14 ? C.crimson : C.sage }} />
                <div className="flex-1 min-w-0"><p className="text-[13px] font-medium truncate" style={{ color: C.ink }}>{app.school || "Untitled"}</p><p className="text-[11.5px] truncate" style={{ color: C.muted }}>{app.program}</p></div>
                {stage && <StageTag name={stage.name} color={stageColor} small />}
                <span className="text-[12px] font-mono w-24 text-right" style={{ color: cd.expired ? C.faint : cd.totalDays <= 14 ? C.crimson : C.ink }}>{cd.expired ? "passed" : `${cd.days}d ${cd.hours}h`}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ============================================================================
   VIEW: DOCUMENTS
============================================================================ */

function DocumentsView({ applications, onUpdateDocs, onOpen }) {
  return (
    <div>
      <h2 className="text-[17px] font-semibold mb-1" style={{ color: C.ink, fontFamily: "'Source Serif 4', serif" }}>Document & Requirements Checklist</h2>
      <p className="text-[12px] mb-4" style={{ color: C.muted }}>Each list is specific to what that program actually asks for</p>
      {applications.length === 0 ? (
        <EmptyState icon={FolderOpen} title="Nothing to show yet" subtitle="Documents you add to an application will roll up here automatically." />
      ) : (
        <div className="space-y-4">
          {applications.map(a => {
            const done = a.documents.filter(d => d.status === "Submitted").length;
            return (
              <div key={a.id} className="rounded-xl border overflow-hidden" style={{ backgroundColor: C.surface, borderColor: C.hairline }}>
                <div className="flex items-center justify-between px-4 py-3 border-b" style={{ borderColor: C.hairline, backgroundColor: C.elevated }}>
                  <button onClick={() => onOpen(a)} className="text-left"><p className="text-[13px] font-semibold hover:opacity-80" style={{ color: C.ink }}>{a.school || "Untitled"}</p><p className="text-[11px]" style={{ color: C.muted }}>{a.program}</p></button>
                  {a.documents.length > 0 && (
                    <div className="flex items-center gap-2">
                      <span className="text-[11px]" style={{ color: C.muted }}>{done}/{a.documents.length}</span>
                      <div className="w-24 h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: C.hairline }}><div className="h-full" style={{ width: `${(done / a.documents.length) * 100}%`, backgroundColor: C.sage }} /></div>
                    </div>
                  )}
                </div>
                <div className="p-4"><DocumentChecklist items={a.documents} onChange={(docs) => onUpdateDocs(a.id, docs)} /></div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ============================================================================
   VIEW: FACULTY / REFERENCES ROLLUP
============================================================================ */

function FacultyView({ applications, now, onUpdateRefs, onOpen }) {
  const rows = applications.flatMap(a => a.references.map(r => ({ app: a, ref: r })));
  return (
    <div>
      <h2 className="text-[17px] font-semibold mb-1" style={{ color: C.ink, fontFamily: "'Source Serif 4', serif" }}>Faculty & Reference Outreach</h2>
      <p className="text-[12px] mb-4" style={{ color: C.muted }}>Every contact you've logged across all applications, in one correspondence log</p>
      {rows.length === 0 ? (
        <EmptyState icon={UserCircle2} title="No contacts logged yet" subtitle="Add references or professors you're cold-emailing from inside any application's page, and they'll appear here." />
      ) : (
        <div className="grid grid-cols-2 gap-3">
          {rows.map(({ app, ref }) => {
            const needsFollowUp = ref.status === "Outreach Sent" || ref.status === "Awaiting Response";
            const d = needsFollowUp ? daysSince(ref.lastActionDate, now) : null;
            const overdue = d !== null && d >= 14;
            const due = d !== null && d >= 10 && d < 14;
            return (
              <div key={ref.id} className="relative rounded-xl border p-4" style={{ backgroundColor: C.surface, borderColor: overdue ? C.crimson + "66" : due ? C.gold + "66" : C.hairline }}>
                <div className="absolute top-3 right-3"><Stamped label={ref.status} color={REF_COLOR[ref.status]} /></div>
                <p className="text-[14px] font-semibold pr-24" style={{ color: C.ink, fontFamily: "'Source Serif 4', serif" }}>{ref.name || "Unnamed contact"}</p>
                <p className="text-[12px]" style={{ color: C.muted }}>{ref.institution}</p>
                <button onClick={() => onOpen(app)}><Pill className="mt-2" ink={C.gold} bg={C.goldDim} ring={C.gold + "33"}><Link2 size={10} />{app.school || "Untitled application"}</Pill></button>
                {needsFollowUp && (
                  <div className="mt-2 flex items-center gap-1.5 text-[11px] font-semibold" style={{ color: overdue ? C.crimson : due ? C.gold : C.muted }}>
                    <CalendarClock size={12} />{d === null ? "no contact logged yet" : overdue ? `overdue — ${d}d since last contact` : due ? `follow-up due — ${d}d since last contact` : `${d}d since last contact`}
                  </div>
                )}
                <div className="mt-3"><Button size="sm" variant="secondary" icon={Send} onClick={() => onUpdateRefs(app.id, app.references.map(r => r.id === ref.id ? { ...r, lastActionDate: todayISO(), status: r.status === "Not Contacted" ? "Outreach Sent" : r.status } : r))}>Log follow-up today</Button></div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ============================================================================
   VIEW: MATCH REPOSITORY
============================================================================ */

function RepositoryView({ applications, profile, onEditProfile, onOpen }) {
  const [sortKey, setSortKey] = useState("matchRating");
  const sorted = [...applications].sort((a, b) => {
    if (sortKey === "matchRating") return b.matchRating - a.matchRating;
    if (sortKey === "deadline") return (a.deadline || "9999").localeCompare(b.deadline || "9999");
    if (sortKey === "stipend") return (b.stipendPerMonth || 0) - (a.stipendPerMonth || 0);
    return 0;
  });
  const hasProfile = profile.field || profile.classification || profile.gpa;

  return (
    <div>
      <div className="flex items-center justify-between mb-4 flex-wrap gap-3">
        <div>
          <h2 className="text-[17px] font-semibold" style={{ color: C.ink, fontFamily: "'Source Serif 4', serif" }}>Scholarship Match & Eligibility Repository</h2>
          <p className="text-[12px]" style={{ color: C.muted }}>Every program's coverage, stipend, and fit — sortable</p>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={onEditProfile} className="flex items-center gap-2 px-3 py-1.5 rounded-full border hover:brightness-110" style={{ borderColor: C.gold + "44", backgroundColor: C.goldDim }}>
            <BadgeCheck size={13} style={{ color: C.gold }} />
            <span className="text-[11.5px] font-semibold" style={{ color: C.ink }}>{hasProfile ? `${profile.field} · ${profile.classification} · GPA ${profile.gpa}` : "Set up your profile"}</span>
          </button>
          <Select value={sortKey} onChange={e => setSortKey(e.target.value)} className="!w-40">
            <option value="matchRating">Sort: Best match</option><option value="deadline">Sort: Deadline</option><option value="stipend">Sort: Stipend</option>
          </Select>
        </div>
      </div>
      {applications.length === 0 ? (
        <EmptyState icon={GraduationCap} title="Repository is empty" subtitle="Every application you add will appear here for side-by-side comparison." />
      ) : (
        <div className="rounded-xl border overflow-hidden overflow-x-auto" style={{ backgroundColor: C.surface, borderColor: C.hairline }}>
          <table className="w-full text-[12.5px]">
            <thead><tr className="text-[10.5px] uppercase tracking-wider" style={{ backgroundColor: C.elevated, color: C.muted }}>
              <th className="text-left px-4 py-2.5 font-semibold">Program</th><th className="text-left px-4 py-2.5 font-semibold">Funding Type</th>
              <th className="text-left px-4 py-2.5 font-semibold">Tuition</th><th className="text-left px-4 py-2.5 font-semibold">Stipend / mo</th>
              <th className="text-left px-4 py-2.5 font-semibold">Offer Status</th><th className="text-left px-4 py-2.5 font-semibold">Match</th>
            </tr></thead>
            <tbody>
              {sorted.map(a => (
                <tr key={a.id} className="border-t hover:bg-white/[0.02] cursor-pointer" style={{ borderColor: C.hairline }} onClick={() => onOpen(a)}>
                  <td className="px-4 py-2.5"><p className="font-medium" style={{ color: C.ink }}>{a.school || "Untitled"}</p><p className="text-[11px]" style={{ color: C.muted }}>{a.program}</p></td>
                  <td className="px-4 py-2.5">{a.fundingType ? <Pill ink={C.steel} bg={C.steelDim} ring={C.steel + "33"}>{a.fundingType}</Pill> : "—"}</td>
                  <td className="px-4 py-2.5">{a.tuitionWaiver ? <Pill ink={C.sage} bg={C.sageDim} ring={C.sage + "44"}><CheckCircle2 size={11} />Waived</Pill> : <Pill ink={C.faint} bg={C.elevated} ring={C.hairline}><Circle size={11} />Not waived</Pill>}</td>
                  <td className="px-4 py-2.5 font-mono" style={{ color: C.ink }}>{fmtMoney(a.stipendPerMonth, a.currency)}</td>
                  <td className="px-4 py-2.5">{a.offerStatus && a.offerStatus !== "Pending" ? <Pill ink={OFFER_COLOR[a.offerStatus]} bg={OFFER_COLOR[a.offerStatus] + "1E"} ring={OFFER_COLOR[a.offerStatus] + "55"}>{a.offerStatus}</Pill> : <Pill ink={C.faint} bg={C.elevated} ring={C.hairline}>Pending</Pill>}</td>
                  <td className="px-4 py-2.5"><StarRow value={a.matchRating} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/* ============================================================================
   SIDEBAR + TOP BAR
============================================================================ */

const NAV = [
  { key: "deadlines", label: "Deadlines", icon: Clock },
  { key: "pipeline", label: "Pipeline", icon: LayoutGrid },
  { key: "documents", label: "Documents", icon: FileText },
  { key: "faculty", label: "Faculty Outreach", icon: Mail },
  { key: "repository", label: "Match Repository", icon: GraduationCap },
];

function Sidebar({ active, setActive, applications, now, profile, onEditProfile, syncCode, onSwitchCode }) {
  const [copied, setCopied] = useState(false);
  const urgentCount = applications.filter(a => { const cd = getCountdown(a.deadline, now); return cd && !cd.expired && cd.totalDays <= 14; }).length;
  const allRefs = applications.flatMap(a => a.references);
  const followUpCount = allRefs.filter(r => { const d = daysSince(r.lastActionDate, now); return (r.status === "Outreach Sent" || r.status === "Awaiting Response") && d !== null && d >= 10; }).length;
  const badgeFor = { deadlines: urgentCount, faculty: followUpCount };
  const hasProfile = profile.field || profile.classification || profile.gpa;

  const copyCode = () => { navigator.clipboard?.writeText(syncCode); setCopied(true); setTimeout(() => setCopied(false), 1500); };

  return (
    <aside className="w-60 flex-shrink-0 border-r flex flex-col h-screen sticky top-0" style={{ backgroundColor: C.surface, borderColor: C.hairline }}>
      <div className="px-4 py-4 flex items-center gap-2.5 border-b" style={{ borderColor: C.hairline }}>
        <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: `linear-gradient(135deg, ${C.gold}, #2B7B6D)` }}><GraduationCap size={16} color="#062420" /></div>
        <div><p className="text-[13.5px] font-semibold leading-none" style={{ color: C.ink, fontFamily: "'Source Serif 4', serif" }}>ScholarTrack HQ</p><p className="text-[10px] mt-0.5" style={{ color: C.faint }}>Your application command post</p></div>
      </div>
      <button onClick={onEditProfile} className="mx-3 mt-3 px-3 py-2.5 rounded-lg border text-left hover:brightness-110" style={{ borderColor: C.gold + "33", backgroundColor: C.goldDim }}>
        <p className="text-[10px] uppercase tracking-wider font-semibold" style={{ color: C.gold }}>Applicant profile</p>
        {hasProfile ? (
          <>
            <p className="text-[12px] mt-0.5" style={{ color: C.ink }}>{profile.field} — {profile.classification}</p>
            <p className="text-[11px]" style={{ color: C.muted }}>GPA {profile.gpa} · {profile.degree}</p>
          </>
        ) : <p className="text-[11.5px] mt-0.5" style={{ color: C.muted }}>Click to set up your profile</p>}
      </button>
      <nav className="flex-1 px-2 py-3 space-y-0.5 mt-1">
        {NAV.map(n => (
          <button key={n.key} onClick={() => setActive(n.key)} className="w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] font-medium transition-colors"
            style={active === n.key ? { backgroundColor: C.goldDim, color: C.gold } : { color: C.muted }}>
            <n.icon size={15} />{n.label}
            {badgeFor[n.key] > 0 && <span className="ml-auto text-[10px] font-bold rounded-full w-4.5 h-4.5 px-1 flex items-center justify-center" style={{ backgroundColor: C.crimson, color: "#fff" }}>{badgeFor[n.key]}</span>}
          </button>
        ))}
      </nav>
      <div className="px-3 py-3 border-t" style={{ borderColor: C.hairline }}>
        <p className="text-[9.5px] uppercase tracking-wider font-semibold mb-1" style={{ color: C.faint }}>Sync code</p>
        <div className="flex items-center gap-1.5">
          <span className="flex-1 text-[12px] font-mono px-2 py-1 rounded-md border truncate" style={{ borderColor: C.hairline, color: C.ink, backgroundColor: C.fieldBg }}>{syncCode}</span>
          <IconBtn icon={Copy} onClick={copyCode} title="Copy code" />
          <IconBtn icon={LogOut} onClick={onSwitchCode} title="Switch tracker" />
        </div>
        {copied && <p className="text-[10px] mt-1" style={{ color: C.sage }}>Copied!</p>}
        <p className="text-[9.5px] mt-1.5" style={{ color: C.faint }}>Use this code on another device to sync</p>
      </div>
    </aside>
  );
}

function TopBar({ search, setSearch, onExport, onImport }) {
  const fileRef = useRef(null);
  return (
    <div className="flex items-center gap-3 px-6 py-3.5 border-b sticky top-0 z-10 backdrop-blur" style={{ borderColor: C.hairline, backgroundColor: C.canvas + "E6" }}>
      <div className="relative flex-1 max-w-sm">
        <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2" style={{ color: C.faint }} />
        <Input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search your applications..." className="!pl-8" />
      </div>
      <div className="flex-1" />
      <Button variant="secondary" size="sm" icon={Upload} onClick={() => fileRef.current?.click()}>Import JSON</Button>
      <input ref={fileRef} type="file" accept="application/json" className="hidden" onChange={onImport} />
      <Button variant="secondary" size="sm" icon={Download} onClick={onExport}>Export JSON</Button>
    </div>
  );
}

/* ============================================================================
   TRACKER APP — everything once a sync code is active. Loads its dataset
   from Supabase, keeps it live via realtime, and debounce-saves edits back.
============================================================================ */

function TrackerApp({ syncCode, onSwitchCode }) {
  const [data, setData] = useState(null);
  const [loaded, setLoaded] = useState(false);
  const [active, setActive] = useState("pipeline");
  const [search, setSearch] = useState("");
  const [detailApp, setDetailApp] = useState(null);
  const [formApp, setFormApp] = useState(undefined);
  const [stagesOpen, setStagesOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const now = useNow(1000);

  const skipNextSave = useRef(true);
  const savingRef = useRef(false);
  const saveTimer = useRef(null);

  // Initial load + realtime subscription for this sync code
  useEffect(() => {
    let active = true;
    setLoaded(false);
    (async () => {
      const { data: row, error } = await supabase.from(TABLE).select("data").eq("sync_code", syncCode).maybeSingle();
      if (!active) return;
      if (error || !row) {
        setData(emptyDataset());
      } else {
        setData(row.data);
      }
      skipNextSave.current = true;
      setLoaded(true);
    })();

    const channel = supabase
      .channel(`scholartrack-${syncCode}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: TABLE, filter: `sync_code=eq.${syncCode}` }, (payload) => {
        if (savingRef.current) return; // ignore the echo of our own write
        skipNextSave.current = true;
        setData(payload.new.data);
      })
      .subscribe();

    return () => { active = false; supabase.removeChannel(channel); };
  }, [syncCode]);

  // Debounced save to Supabase whenever local data changes
  useEffect(() => {
    if (!loaded || data === null) return;
    if (skipNextSave.current) { skipNextSave.current = false; return; }
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      savingRef.current = true;
      await supabase.from(TABLE).update({ data }).eq("sync_code", syncCode);
      setTimeout(() => { savingRef.current = false; }, 500);
    }, 600);
    return () => clearTimeout(saveTimer.current);
  }, [data, loaded, syncCode]);

  const filteredApps = useMemo(() => {
    if (!data) return [];
    return data.applications.filter(a =>
      !search || [a.school, a.program, a.country, a.fundingSource, a.fundingType].join(" ").toLowerCase().includes(search.toLowerCase())
    );
  }, [data, search]);

  const saveApplication = (app) => {
    setData(d => { const exists = d.applications.some(a => a.id === app.id); return { ...d, applications: exists ? d.applications.map(a => a.id === app.id ? app : a) : [...d.applications, app] }; });
    setFormApp(undefined); setDetailApp(app);
  };
  const deleteApplication = (id) => { setData(d => ({ ...d, applications: d.applications.filter(a => a.id !== id) })); setDetailApp(null); };
  const changeStage = (id, stageId) => {
    setData(d => ({ ...d, applications: d.applications.map(a => a.id === id ? { ...a, stage: stageId } : a) }));
    setDetailApp(prev => prev && prev.id === id ? { ...prev, stage: stageId } : prev);
  };
  const updateDocs = (id, docs) => {
    setData(d => ({ ...d, applications: d.applications.map(a => a.id === id ? { ...a, documents: docs } : a) }));
    setDetailApp(prev => prev && prev.id === id ? { ...prev, documents: docs } : prev);
  };
  const updateRefs = (id, refs) => {
    setData(d => ({ ...d, applications: d.applications.map(a => a.id === id ? { ...a, references: refs } : a) }));
    setDetailApp(prev => prev && prev.id === id ? { ...prev, references: refs } : prev);
  };
  const saveStages = (stages) => { setData(d => ({ ...d, stages })); setStagesOpen(false); };
  const saveProfile = (profile) => { setData(d => ({ ...d, profile })); setProfileOpen(false); };

  const handleExport = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob); const a = document.createElement("a");
    a.href = url; a.download = `scholartrack-hq-export-${todayISO()}.json`; a.click(); URL.revokeObjectURL(url);
  };
  const handleImport = (e) => {
    const file = e.target.files?.[0]; if (!file) return;
    const reader = new FileReader();
    reader.onload = (evt) => {
      try { const parsed = JSON.parse(evt.target.result); if (parsed.applications && parsed.stages) setData(parsed); else alert("This file doesn't look like a ScholarTrack HQ export."); }
      catch (err) { alert("Couldn't parse that JSON file."); }
    };
    reader.readAsText(file); e.target.value = "";
  };

  const openNewApp = () => setFormApp(blankApplication(data?.stages[0]?.id || ""));

  if (!loaded || !data) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ backgroundColor: C.canvas, color: C.muted }}>
        <div className="flex items-center gap-2 text-[13px]"><Loader2 size={16} className="animate-spin" /> Loading your tracker...</div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen" style={{ backgroundColor: C.canvas, color: C.ink, fontFamily: "'Inter', ui-sans-serif, system-ui" }}>
      <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=Source+Serif+4:opsz,wght@8..60,500;8..60,600;8..60,700&family=JetBrains+Mono:wght@500;700&display=swap" />
      <GlobalFieldStyles />
      <Sidebar active={active} setActive={setActive} applications={data.applications} now={now} profile={data.profile} onEditProfile={() => setProfileOpen(true)} syncCode={syncCode} onSwitchCode={onSwitchCode} />
      <div className="flex-1 min-w-0">
        <TopBar search={search} setSearch={setSearch} onExport={handleExport} onImport={handleImport} />
        <main className="px-6 py-6">
          {active === "deadlines" && <DeadlinesView applications={filteredApps} stages={data.stages} now={now} onOpen={setDetailApp} onAdd={openNewApp} />}
          {active === "pipeline" && <PipelineView applications={filteredApps} stages={data.stages} now={now} onOpen={setDetailApp} onAdd={openNewApp} onManageStages={() => setStagesOpen(true)} onChangeStage={changeStage} />}
          {active === "documents" && <DocumentsView applications={filteredApps} onUpdateDocs={updateDocs} onOpen={setDetailApp} />}
          {active === "faculty" && <FacultyView applications={filteredApps} now={now} onUpdateRefs={updateRefs} onOpen={setDetailApp} />}
          {active === "repository" && <RepositoryView applications={filteredApps} profile={data.profile} onEditProfile={() => setProfileOpen(true)} onOpen={setDetailApp} />}
        </main>
      </div>

      {detailApp && (
        <ApplicationDetailModal app={data.applications.find(a => a.id === detailApp.id) || detailApp} stages={data.stages} now={now}
          onClose={() => setDetailApp(null)} onEdit={(a) => { setDetailApp(null); setFormApp(a); }} onDelete={deleteApplication}
          onChangeStage={changeStage} onUpdateDocs={updateDocs} onUpdateRefs={updateRefs} />
      )}
      {formApp !== undefined && <ApplicationFormModal initial={formApp} stages={data.stages} onSave={saveApplication} onClose={() => setFormApp(undefined)} />}
      {stagesOpen && <StagesModal stages={data.stages} onSave={saveStages} onClose={() => setStagesOpen(false)} />}
      {profileOpen && <ProfileModal initial={data.profile} onSave={saveProfile} onClose={() => setProfileOpen(false)} />}
    </div>
  );
}

/* ============================================================================
   ROOT APP — routes between the sync gate and the tracker
============================================================================ */

export default function ScholarTrackHQ() {
  const [syncCode, setSyncCode] = useState(() => localStorage.getItem("scholartrack_sync_code") || "");

  if (!syncCode) return <SyncGate onReady={setSyncCode} />;

  return (
    <TrackerApp
      syncCode={syncCode}
      onSwitchCode={() => { localStorage.removeItem("scholartrack_sync_code"); setSyncCode(""); }}
    />
  );
}
