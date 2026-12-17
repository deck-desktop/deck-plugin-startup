// Startup's tab on Deck's phone app (the `Mobile` export), drawn with Deck's phone kit: the programs that start at
// logon, each switched on or off in its row, and a screen per program for its app, days and hours. The list is the
// PC's own config ("startup"), read when the tab opens and written half a second after an edit, as the PC tab does.
// Browsing for a program is the PC's (a file dialog there); the phone picks from the PC's installed apps or takes a path.
import { useEffect, useRef, useState } from "react";
import { AnimatePresence } from "framer-motion";
import { AppWindow, Check, Plus, Power, Search, Trash2 } from "lucide-react";
import { configRead, configWrite, listInstalled, type AppProc, type StartupProgram } from "../../shim/bridge.js";
import { Button, Group, Row, Sheet, Stack, Switch, toast, useNav } from "../../shim/mobile.js";
import { launchesNow, summarizeDays } from "../StartupManager";
import { fmtTime } from "../timeFormat";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
const EMPTY: StartupProgram = { Name: "", Path: "", Args: [], Days: DAYS.slice(0, 5), Start: "08:00", End: "17:00", Enabled: true };
const field = "h-11 w-full rounded-[10px] border border-subtle bg-app px-3 text-[16px] text-text-primary outline-none focus:border-[var(--accent)]";
const base = (p: string) => p.split(/[\\/]/).pop() || p;
type Set = (i: number, p: StartupProgram | null) => void;

function AppPicker({ onPick }: { onPick: (path: string, name: string) => void }) {
  const nav = useNav();
  const [apps, setApps] = useState<AppProc[] | null>(null);
  const [q, setQ] = useState("");
  useEffect(() => { listInstalled().then(setApps, (e) => { console.warn("[startup] installed apps load failed", e); setApps([]); }); }, []);
  const want = q.trim().toLowerCase();
  const shown = (apps ?? []).filter((a) => !want || a.name.toLowerCase().includes(want)).slice(0, 80);
  const pick = (path: string, name: string) => { onPick(path, name); nav.back(); };
  return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-6">
      <div className="mx-4 mt-3 flex h-11 items-center gap-2 rounded-[10px] bg-panel px-3">
        <Search size={16} className="shrink-0 text-text-muted" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Find an installed app, or type a path" autoFocus
          autoCapitalize="off" autoCorrect="off" spellCheck={false} className="min-w-0 flex-1 bg-transparent text-[15px] text-text-primary outline-none placeholder:text-text-muted" />
      </div>
      {/[\\/]/.test(q) && <Group><Row icon={<AppWindow size={19} />} label={`Use "${q.trim()}"`} note="A path on the PC" chevron={false} onClick={() => pick(q.trim(), base(q.trim()).replace(/\.exe$/i, ""))} /></Group>}
      <Group title="Installed on the PC">
        {apps === null ? <p className="px-4 py-3 text-[14px] text-text-muted">Reading the PC's apps…</p>
          : !shown.length ? <p className="px-4 py-3 text-[14px] text-text-muted">None match.</p>
          : shown.map((a) => <Row key={a.path} icon={<AppWindow size={19} />} label={a.name} chevron={false} onClick={() => pick(a.path, a.name)} />)}
      </Group>
    </div>
  );
}

function Program({ i, first, set }: { i: number; first: StartupProgram; set: Set }) {
  const nav = useNav();
  const [p, setP] = useState(first);
  const [ask, setAsk] = useState(false);
  const [app, setApp] = useState(base(first.Path));
  const up = (patch: Partial<StartupProgram>) => setP((cur) => { const next = { ...cur, ...patch }; set(i, next); return next; });
  return (
    <div className="min-h-0 flex-1 overflow-y-auto pb-8">
      <Group title="Program">
        <div className="flex flex-col gap-3 p-3">
          <input value={p.Name} onChange={(e) => up({ Name: e.target.value })} placeholder="Name" aria-label="Name" className={field} />
          <input value={p.Args.join(" ")} onChange={(e) => up({ Args: e.target.value.split(" ").filter(Boolean) })} placeholder="Arguments (optional)" aria-label="Arguments"
            autoCapitalize="off" autoCorrect="off" spellCheck={false} className={field} />
        </div>
        <Row icon={<AppWindow size={19} />} label="Application" value={<span className="block max-w-[45vw] truncate">{app || "Pick one"}</span>}
          onClick={() => nav.push(<AppPicker onPick={(path, name) => { setApp(name); up({ Path: path, Name: p.Name || name }); }} />, "Application")} />
        <Row label="Starts at logon" right={<Switch on={p.Enabled} set={(v: boolean) => up({ Enabled: v })} label="Starts at logon" />} />
      </Group>
      <Group title="Days">
        <div className="grid grid-cols-7 gap-1 p-3">
          {DAYS.map((d) => {
            const on = p.Days.includes(d);
            return <button key={d} onClick={() => up({ Days: on ? p.Days.filter((x) => x !== d) : DAYS.filter((x) => x === d || p.Days.includes(x)) })}
              className={"h-9 min-w-0 rounded-full text-[13px] " + (on ? "text-white" : "bg-card text-text-secondary")} style={on ? { background: "var(--accent)" } : undefined}>{d.slice(0, 3)}</button>;
          })}
        </div>
      </Group>
      <Group title="Hours" foot="It starts at logon only within these hours.">
        <div className="grid grid-cols-2 gap-3 p-3">
          <label className="block"><span className="mb-1 block text-[13px] text-text-muted">From</span><input type="time" value={p.Start} onChange={(e) => up({ Start: e.target.value })} className={field} /></label>
          <label className="block"><span className="mb-1 block text-[13px] text-text-muted">Until</span><input type="time" value={p.End} onChange={(e) => up({ End: e.target.value })} className={field} /></label>
        </div>
      </Group>
      <div className="mx-4 mt-6"><Button kind="danger" icon={<Trash2 size={17} />} onClick={() => setAsk(true)} className="w-full">Remove program</Button></div>
      <AnimatePresence>
        {ask && (
          <Sheet title={`Remove ${p.Name || "this program"}?`} onClose={() => setAsk(false)}>
            <p className="px-4 pb-3 text-[14px] leading-[1.5] text-text-secondary">It will no longer start when you log in. The program itself stays installed.</p>
            <div className="flex flex-col gap-2 px-4 pb-[max(16px,env(safe-area-inset-bottom))]">
              <Button kind="danger" onClick={() => { set(i, null); setAsk(false); nav.back(); toast(`Removed ${p.Name || "the program"}`); }} className="w-full">Remove</Button>
              <Button onClick={() => setAsk(false)} className="w-full">Cancel</Button>
            </div>
          </Sheet>
        )}
      </AnimatePresence>
    </div>
  );
}

function Home() {
  const nav = useNav();
  const [list, setList] = useState<StartupProgram[] | null>(null);
  const synced = useRef<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    configRead("startup").then((t) => {
      const a = t.trim() ? JSON.parse(t) : [];
      const arr = Array.isArray(a) ? a : [];
      synced.current = JSON.stringify(arr);
      setList(arr);
    }).catch((e) => { console.warn("[startup] list load failed", e); setList([]); });
  }, []);
  // Written when it differs from what was read or last written, half a second after the last edit.
  useEffect(() => {
    if (!list || synced.current === null) return;
    const cur = JSON.stringify(list);
    if (cur === synced.current) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      synced.current = cur;
      configWrite("startup", JSON.stringify(list, null, 2)).catch((e) => { console.warn("[startup] save failed", e); toast("Could not save the startup list"); });
    }, 500);
  }, [list]);
  const set: Set = (i, p) => setList((l) => (l ?? []).flatMap((x, k) => (k !== i ? [x] : p ? [p] : [])));
  const open = (i: number, p: StartupProgram) => nav.push(<Program i={i} first={p} set={set} />, p.Name || "New program");
  const add = () => { const i = list?.length ?? 0; setList((l) => [...(l ?? []), { ...EMPTY }]); open(i, { ...EMPTY }); };
  if (!list) return <p className="mx-5 mt-6 text-[14px] text-text-muted">Reading the startup list…</p>;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto pb-6">
        {list.length === 0
          ? <div className="mx-5 mt-6 flex items-start gap-3 text-[14px] leading-snug text-text-muted"><Power size={19} className="mt-0.5 shrink-0" />Nothing starts at logon yet. Add a program, then pick its days and hours: Deck starts it when you log in within them.</div>
          : <Group title="Starts at logon">
            {list.map((p, i) => (
              <Row key={i} icon={launchesNow(p) ? <Check size={19} style={{ color: "rgb(var(--tone-green-400))" }} /> : <Power size={19} />}
                label={p.Name || "(unnamed)"} note={`${summarizeDays(p.Days)} · ${fmtTime(p.Start)}–${fmtTime(p.End)}`} onClick={() => open(i, p)}
                right={<Switch on={p.Enabled} set={(v: boolean) => set(i, { ...p, Enabled: v })} label={`Start ${p.Name} at logon`} />} />
            ))}
          </Group>}
      </div>
      <div className="shrink-0 px-4 pb-[max(12px,env(safe-area-inset-bottom))] pt-2">
        <Button kind="primary" icon={<Plus size={18} />} onClick={add} className="w-full">New program</Button>
      </div>
    </div>
  );
}

export function Mobile() {
  return <div className="flex h-full min-h-0 flex-col bg-app text-text-primary"><Stack root={<Home />} /></div>;
}
