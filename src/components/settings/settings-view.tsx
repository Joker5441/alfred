"use client";

import { ArchiveRestore, Archive, Bot, BookOpen, Calendar, Camera, Database, Globe, KeyRound, Lock, Mail, MessageCircle, Moon, Palette, Play, Plug, RotateCcw, ShieldCheck, Sparkles, Sun, Trash2 } from "lucide-react";
import Link from "next/link";
import * as React from "react";
import { PageHeader } from "@/components/shared/page-header";
import { ProjectIcon } from "@/components/shared/project-bits";
import { WELCOME_TOUR_EVENT } from "@/components/shared/welcome-tour";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, Switch } from "@/components/ui/overlays";
import { Badge, Card, Input, Select } from "@/components/ui/primitives";
import type { CommandOf } from "@/core/commands/schema";
import { fmtLongDate } from "@/core/format";
import { pickVoice, useSpeechSynthesis } from "@/hooks/use-speech";
import { INTEGRATIONS } from "@/integrations/registry";
import type { IntegrationInfo } from "@/integrations/types";
import { cn } from "@/lib/utils";
import { useAlfred } from "@/store/alfred-store";

function Section({ id, icon, title, description, children }: { id: string; icon: React.ReactNode; title: string; description?: string; children: React.ReactNode }) {
  return (
    <Card id={id} className="scroll-mt-20 animate-rise">
      <div className="flex items-start gap-3 border-b border-line px-5 py-4">
        <span className="flex size-8 items-center justify-center rounded-lg bg-surface-2 text-fg-2 [&_svg]:size-4">{icon}</span>
        <div>
          <h2 className="text-[15px] font-semibold tracking-tight text-fg">{title}</h2>
          {description && <p className="mt-0.5 text-[13px] text-muted">{description}</p>}
        </div>
      </div>
      <div className="px-5 py-4">{children}</div>
    </Card>
  );
}

function Row({ title, description, control, disabled }: { title: React.ReactNode; description?: React.ReactNode; control: React.ReactNode; disabled?: boolean }) {
  return (
    <div className={cn("flex items-center justify-between gap-6 py-3 first:pt-0 last:pb-0", disabled && "opacity-50")}>
      <div className="min-w-0">
        <p className="text-[13.5px] font-medium text-fg">{title}</p>
        {description && <p className="mt-0.5 text-[12.5px] text-muted">{description}</p>}
      </div>
      <div className="shrink-0">{control}</div>
    </div>
  );
}

const INTEGRATION_ICON: Record<string, React.ReactNode> = {
  Email: <Mail />,
  Calendar: <Calendar />,
  Social: <Camera />,
  Messaging: <MessageCircle />,
  Property: <KeyRound />,
  Website: <Globe />,
  AI: <Sparkles />,
};

function IntegrationCard({ info }: { info: IntegrationInfo }) {
  const [open, setOpen] = React.useState(false);
  return (
    <div className="flex flex-col rounded-xl border border-line bg-surface-2/40 p-4">
      <div className="flex items-start justify-between gap-2">
        <span className="flex size-9 items-center justify-center rounded-lg border border-line bg-surface text-fg-2 [&_svg]:size-4">{INTEGRATION_ICON[info.category]}</span>
        {info.status === "demo" ? <Badge tone="demo">Demo data</Badge> : <Badge tone="outline">Not connected</Badge>}
      </div>
      <p className="mt-3 text-[13.5px] font-semibold text-fg">{info.name}</p>
      <p className="mt-0.5 flex-1 text-[12.5px] text-muted">{info.description}</p>
      <Button variant="ghost" size="sm" className="mt-3 -ml-2 self-start" onClick={() => setOpen(true)}>
        <Plug /> How connecting would work
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent title={`Connecting ${info.name}`} description="Not connected in this demo. This is how a future version could do it.">
          <div className="space-y-4 p-5 text-[13.5px]">
            <div>
              <p className="mb-1.5 text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">What it would enable</p>
              <ul className="space-y-1 text-fg-2">{info.wouldEnable.map((w) => <li key={w}>• {w}</li>)}</ul>
            </div>
            <div>
              <p className="mb-1.5 text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">Steps</p>
              <ol className="list-decimal space-y-1 pl-5 text-fg-2">{info.howToConnect.map((w) => <li key={w}>{w}</li>)}</ol>
            </div>
            <p className="rounded-lg border border-line bg-surface-2 px-3 py-2 text-[12.5px] text-muted">
              Developer note: the connector implements <code className="font-mono text-fg-2">{info.implements}</code> from <code className="font-mono text-fg-2">src/integrations/types.ts</code>.
            </p>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/** Moves freely while dragging and saves once, when the slider is released. */
function RateSlider({ value, onCommit }: { value: number; onCommit: (rate: number) => void }) {
  const [draft, setDraft] = React.useState<number | null>(null);
  const shown = draft ?? value;
  const commit = () => {
    if (draft !== null && draft !== value) onCommit(draft);
    setDraft(null);
  };
  return (
    <div className="flex items-center gap-3">
      <input
        type="range"
        min={0.7}
        max={1.4}
        step={0.05}
        value={shown}
        onChange={(e) => setDraft(Number(e.target.value))}
        onPointerUp={commit}
        onKeyUp={commit}
        onBlur={commit}
        className="w-40 accent-[var(--accent)]"
        aria-label="Speaking speed"
      />
      <span className="w-10 text-[12.5px] text-muted tabular-nums">{shown.toFixed(2)}×</span>
    </div>
  );
}

type KeyField = { id: string; label: string; group: "voice" | "news" | "assistant"; secret: boolean; placeholder?: string; help?: string };
type KeyStatus = { id: string; configured: boolean; source: "saved" | "env" | "default" | "none" };
type VoiceStatus = { available: boolean; provider?: string; voice?: string };
type KeysResponse = { fields?: KeyField[]; status: KeyStatus[]; voice: VoiceStatus };

const KEY_GROUPS: { id: KeyField["group"]; title: string; note: string }[] = [
  { id: "voice", title: "Natural voice", note: "Text-to-speech. ElevenLabs is used when set, otherwise OpenAI." },
  { id: "news", title: "News", note: "The feed read aloud for the morning news rundown." },
  { id: "assistant", title: "Assistant (Claude)", note: "For a future real Claude brain. The demo assistant doesn't use it yet." },
];

const toStatusMap = (list: KeyStatus[]) => Object.fromEntries(list.map((s) => [s.id, s])) as Record<string, KeyStatus>;
const sourceLabel = (source: KeyStatus["source"]) => (source === "saved" ? "Saved" : source === "default" ? "Built-in" : "From file");

/** Lets the user enter service API keys. Values are stored server-side and never sent back to the browser. */
function ApiKeysSection() {
  const [fields, setFields] = React.useState<KeyField[]>([]);
  const [status, setStatus] = React.useState<Record<string, KeyStatus>>({});
  const [voice, setVoice] = React.useState<VoiceStatus | null>(null);
  const [drafts, setDrafts] = React.useState<Record<string, string>>({});
  const [reveal, setReveal] = React.useState(false);
  const [saving, setSaving] = React.useState(false);
  const [message, setMessage] = React.useState<{ tone: "ok" | "error"; text: string } | null>(null);

  React.useEffect(() => {
    let live = true;
    void (async () => {
      try {
        const res = await fetch("/api/settings/keys");
        if (!res.ok) throw new Error();
        const data = (await res.json()) as KeysResponse;
        if (!live) return;
        setFields(data.fields ?? []);
        setStatus(toStatusMap(data.status));
        setVoice(data.voice);
      } catch {
        if (live) setMessage({ tone: "error", text: "Couldn't load the key settings." });
      }
    })();
    return () => {
      live = false;
    };
  }, []);

  const save = async (values: Record<string, string>) => {
    setSaving(true);
    setMessage(null);
    try {
      const res = await fetch("/api/settings/keys", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ values }) });
      if (!res.ok) throw new Error();
      const data = (await res.json()) as KeysResponse;
      setStatus(toStatusMap(data.status));
      setVoice(data.voice);
      setDrafts({});
      setMessage({ tone: "ok", text: "Saved. Keys are kept on this computer only and never shown in the browser." });
    } catch {
      setMessage({ tone: "error", text: "Couldn't save. Please try again." });
    } finally {
      setSaving(false);
    }
  };

  const dirtyValues = Object.fromEntries(Object.entries(drafts).filter(([, v]) => v.trim() !== ""));
  const dirty = Object.keys(dirtyValues).length > 0;

  return (
    <Section id="apikeys" icon={<KeyRound />} title="API keys" description="Add service keys here. They're stored on this computer only, never shown in the browser or sent anywhere except the service itself.">
      <div className="space-y-5">
        {KEY_GROUPS.map((group) => {
          const groupFields = fields.filter((f) => f.group === group.id);
          if (!groupFields.length) return null;
          return (
            <div key={group.id}>
              <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                <p className="text-[12.5px] font-semibold text-fg">{group.title}</p>
                {group.id === "voice" && voice && (
                  <Badge tone={voice.available ? "demo" : "outline"}>{voice.available ? `Natural voice ready: ${voice.voice} (${voice.provider})` : "Browser voice"}</Badge>
                )}
              </div>
              <p className="mb-2 text-[12px] text-muted">{group.note}</p>
              <div className="divide-y divide-line">
                {groupFields.map((f) => {
                  const st = status[f.id];
                  return (
                    <div key={f.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2.5">
                      <div className="min-w-0">
                        <p className="text-[13px] font-medium text-fg">{f.label}</p>
                        {f.help && <p className="mt-0.5 text-[12px] text-muted">{f.help}</p>}
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        {st?.configured && <Badge tone="outline">{sourceLabel(st.source)}</Badge>}
                        <Input
                          type={f.secret && !reveal ? "password" : "text"}
                          value={drafts[f.id] ?? ""}
                          onChange={(e) => setDrafts((d) => ({ ...d, [f.id]: e.target.value }))}
                          placeholder={st?.configured ? "Leave blank to keep" : f.placeholder}
                          className="w-52"
                          autoComplete="off"
                          spellCheck={false}
                          aria-label={f.label}
                        />
                        {st?.source === "saved" && (
                          <Button variant="ghost" size="sm" disabled={saving} onClick={() => void save({ [f.id]: "" })}>
                            Remove
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <label className="flex items-center gap-2 text-[12.5px] text-muted">
            <input type="checkbox" checked={reveal} onChange={(e) => setReveal(e.target.checked)} className="accent-[var(--accent)]" />
            Show keys while typing
          </label>
          <Button variant="primary" disabled={saving || !dirty} onClick={() => void save(dirtyValues)}>
            {saving ? "Saving…" : "Save keys"}
          </Button>
        </div>
        {message && <p className={cn("text-[12.5px]", message.tone === "ok" ? "text-fg-2" : "text-critical")}>{message.text}</p>}
        <p className="flex gap-2 rounded-xl border border-line bg-surface-2/50 p-3 text-[12px] leading-relaxed text-muted">
          <Lock className="mt-0.5 size-3.5 shrink-0" />
          Keys are saved in a private file on this computer, never committed to git. A new voice key works on the next phrase Alfred speaks; reload Alfred if the voice-engine toggle above hasn&apos;t caught up.
        </p>
      </div>
    </Section>
  );
}

export function SettingsView({ claudeReady, dataFile }: { claudeReady: boolean; dataFile: string }) {
  const { state, dispatch, resetDemo, now } = useAlfred();
  const s = state.settings;
  const speech = useSpeechSynthesis();
  const [confirmReset, setConfirmReset] = React.useState(false);
  const [name, setName] = React.useState(s.userName);
  const [address, setAddress] = React.useState(s.addressAs);
  const update = (patch: CommandOf<"settings.update">["patch"], message?: string) => dispatch({ type: "settings.update", patch }, { message: message ?? "Settings saved." });
  const englishVoices = speech.voices.filter((v) => v.lang.startsWith("en"));
  const activeVoice = pickVoice(speech.voices, s.voice.voiceName);
  const professional = state.projects.filter((p) => p.professional && p.status === "active");
  const archived = state.projects.filter((p) => p.status === "archived");

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Settings" description="Make Alfred yours: appearance, voice, privacy, integrations and the demo data." />
      <nav className="mb-6 flex flex-wrap gap-2 text-[12.5px]" aria-label="Settings sections">
        {[
          ["#appearance", "Appearance"],
          ["#assistant", "Alfred & voice"],
          ["#apikeys", "API keys"],
          ["#privacy", "Privacy"],
          ["#integrations", "Integrations"],
          ["#workspaces", "Workspaces"],
          ["#demo", "Demo data"],
        ].map(([href, label]) => (
          <a key={href} href={href} className="rounded-full border border-line bg-surface px-3 py-1 text-fg-2 transition hover:text-fg">
            {label}
          </a>
        ))}
      </nav>
      <div className="space-y-6">
        <Section id="appearance" icon={<Palette />} title="Profile & appearance">
          <div className="divide-y divide-line">
            <Row
              title="Your name"
              description="Used in greetings and briefings."
              control={
                <form
                  className="flex gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (name.trim()) void update({ userName: name.trim() });
                  }}
                >
                  <Input value={name} onChange={(e) => setName(e.target.value)} className="w-36" aria-label="Your name" />
                  <Button type="submit" size="md" variant="secondary" disabled={name.trim() === s.userName}>
                    Save
                  </Button>
                </form>
              }
            />
            <Row
              title="Layout"
              description="Minimal: greeting, voice orb and project tiles. Classic: the full dashboard with a sidebar."
              control={
                <div className="inline-flex rounded-xl border border-line bg-surface-2/60 p-1">
                  {(["minimal", "classic"] as const).map((u) => (
                    <button
                      key={u}
                      onClick={() => update({ uiStyle: u }, u === "minimal" ? "Minimal layout." : "Classic layout.")}
                      className={cn("inline-flex h-7 items-center rounded-lg px-3 text-[13px] capitalize transition", s.uiStyle === u ? "bg-surface text-fg shadow-sm" : "text-muted hover:text-fg")}
                    >
                      {u}
                    </button>
                  ))}
                </div>
              }
            />
            <Row
              title="Theme"
              description="Dark is the default."
              control={
                <div className="inline-flex rounded-xl border border-line bg-surface-2/60 p-1">
                  {(["dark", "light"] as const).map((t) => (
                    <button
                      key={t}
                      onClick={() => update({ theme: t }, "Theme updated.")}
                      className={cn("inline-flex h-7 items-center gap-1.5 rounded-lg px-3 text-[13px] capitalize transition", s.theme === t ? "bg-surface text-fg shadow-sm" : "text-muted hover:text-fg")}
                    >
                      {t === "dark" ? <Moon className="size-3.5" /> : <Sun className="size-3.5" />}
                      {t}
                    </button>
                  ))}
                </div>
              }
            />
            <Row
              title="Welcome tour"
              description="Replay the first-run introduction to Alfred."
              control={
                <Button variant="secondary" size="md" onClick={() => window.dispatchEvent(new Event(WELCOME_TOUR_EVENT))}>
                  Show tour
                </Button>
              }
            />
          </div>
        </Section>

        <Section id="assistant" icon={<Bot />} title="Alfred & voice" description="Who answers your questions, and how Alfred sounds.">
          <div className="divide-y divide-line">
            <Row
              title="Assistant brain"
              description={
                claudeReady
                  ? "An API key is configured on the server. The real Claude provider is a planned next step (see docs/ROADMAP.md)."
                  : "The demo assistant is rule-based: it understands a set of questions and answers only from Alfred's data. No AI service or API key is used."
              }
              control={
                <Select value={s.assistantProvider} onChange={(e) => update({ assistantProvider: e.target.value as "mock" | "claude" })} className="w-56" aria-label="Assistant provider">
                  <option value="mock">Demo assistant (built in)</option>
                  <option value="claude" disabled={!claudeReady}>
                    Claude API {claudeReady ? "(experimental)" : "(not configured)"}
                  </option>
                </Select>
              }
            />
            <Row
              title="How Alfred addresses you"
              description={`Used when Alfred speaks, e.g. "Good morning, ${s.addressAs}."`}
              control={
                <form
                  className="flex gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (address.trim()) void update({ addressAs: address.trim() });
                  }}
                >
                  <Input value={address} onChange={(e) => setAddress(e.target.value)} className="w-36" aria-label="How Alfred addresses you" />
                  <Button type="submit" size="md" variant="secondary" disabled={address.trim() === s.addressAs}>
                    Save
                  </Button>
                </form>
              }
            />
            <Row
              title="Voice engine"
              description={
                speech.natural.available
                  ? `Natural voice: ${speech.natural.voice} (${speech.natural.provider}). Falls back to the browser voice if offline.`
                  : "Natural voice isn't set up yet. Add an ElevenLabs or OpenAI API key to .env.local (see the handover guide). Using the free browser voice."
              }
              control={
                <div className="inline-flex rounded-xl border border-line bg-surface-2/60 p-1">
                  {(["natural", "browser"] as const).map((eng) => (
                    <button
                      key={eng}
                      disabled={eng === "natural" && !speech.natural.available}
                      onClick={() => update({ voice: { engine: eng } }, eng === "natural" ? "Natural voice on." : "Browser voice on.")}
                      className={cn(
                        "inline-flex h-7 items-center rounded-lg px-3 text-[13px] capitalize transition disabled:cursor-not-allowed disabled:opacity-40",
                        (s.voice.engine === eng && (eng === "browser" || speech.natural.available)) || (eng === "browser" && !speech.natural.available)
                          ? "bg-surface text-fg shadow-sm"
                          : "text-muted hover:text-fg",
                      )}
                    >
                      {eng}
                    </button>
                  ))}
                </div>
              }
            />
            <Row title="Read replies aloud" description="Alfred speaks every answer. Spoken questions are always answered aloud." control={<Switch checked={s.voice.autoSpeak} onCheckedChange={(v) => update({ voice: { autoSpeak: v } })} aria-label="Read replies aloud" />} />
            <Row
              title="Browser voice"
              description={speech.supported ? `Free fallback voice: ${activeVoice?.name ?? "browser default"}` : "Speech isn't supported in this browser."}
              disabled={!speech.supported}
              control={
                <div className="flex items-center gap-2">
                  <Select value={s.voice.voiceName} onChange={(e) => update({ voice: { voiceName: e.target.value } }, "Voice updated.")} className="w-52" aria-label="Voice">
                    <option value="">Best British voice</option>
                    {englishVoices.map((v) => (
                      <option key={v.name} value={v.name}>
                        {v.name} ({v.lang})
                      </option>
                    ))}
                  </Select>
                  <Button variant="secondary" size="icon" aria-label="Test voice" onClick={() => speech.speak(`Good ${now.getHours() < 12 ? "morning" : "afternoon"}, ${s.addressAs}. This is how I sound.`)}>
                    <Play />
                  </Button>
                </div>
              }
            />
            <Row
              title="Speaking speed"
              control={
                <RateSlider value={s.voice.rate} onCommit={(rate) => update({ voice: { rate } }, "Speed updated.")} />
              }
            />
          </div>
        </Section>

        <ApiKeysSection />

        <Section id="privacy" icon={<ShieldCheck />} title="Privacy: professional work" description="Decide whether your employer work is part of Alfred at all.">
          <div className="divide-y divide-line">
            <Row
              title="Include professional work"
              description="When off, HMRC and UK Nuclear Agency data is excluded from the dashboard, unified lists and everything Alfred can see or say. It isn't just hidden."
              control={<Switch checked={s.includeProfessional} onCheckedChange={(v) => update({ includeProfessional: v }, v ? "Professional work included." : "Professional work excluded from Alfred.")} aria-label="Include professional work" />}
            />
            {professional.map((p) => (
              <Row
                key={p.id}
                disabled={!s.includeProfessional}
                title={
                  <span className="flex items-center gap-2">
                    <ProjectIcon project={p} size="sm" /> {p.shortName}
                  </span>
                }
                description={p.tagline}
                control={
                  <Switch
                    checked={s.includeProfessional && s.projectAccess[p.id] !== false}
                    disabled={!s.includeProfessional}
                    onCheckedChange={(v) => update({ projectAccess: { [p.id]: v } }, `${p.shortName} ${v ? "included" : "excluded"}.`)}
                    aria-label={`Include ${p.shortName}`}
                  />
                }
              />
            ))}
          </div>
          <p className="mt-4 flex gap-2 rounded-xl border border-line bg-surface-2/50 p-3 text-[12.5px] leading-relaxed text-muted">
            <Lock className="mt-0.5 size-3.5 shrink-0" />
            In this demo, excluded data stays in the local data file so you can switch it back on. A real version connected to work accounts would also need proper permission management, a way to disconnect accounts, and controls to delete imported data. Always check your employer&apos;s policies before connecting work systems.
          </p>
        </Section>

        <Section id="integrations" icon={<Plug />} title="Integrations" description="No real accounts are connected. These cards show what each connection would do.">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {INTEGRATIONS.map((i) => (
              <IntegrationCard key={i.id} info={i} />
            ))}
          </div>
        </Section>

        <Section id="workspaces" icon={<Archive />} title="Workspaces" description="Archive workspaces you don't need. Archived ones disappear from navigation and summaries.">
          <div className="divide-y divide-line">
            {state.projects.filter((p) => p.status === "active").map((p) => (
              <Row
                key={p.id}
                title={
                  <span className="flex items-center gap-2">
                    <ProjectIcon project={p} size="sm" /> {p.name}
                  </span>
                }
                description={p.builtIn ? "Starting workspace" : "Created by you"}
                control={
                  <div className="flex gap-1.5">
                    <Button variant="ghost" size="sm" onClick={() => dispatch({ type: "project.archive", projectId: p.id })}>
                      <Archive /> Archive
                    </Button>
                    {!p.builtIn && (
                      <Button variant="ghost" size="sm" className="text-critical hover:text-critical" onClick={() => dispatch({ type: "project.delete", projectId: p.id })}>
                        <Trash2 /> Delete
                      </Button>
                    )}
                  </div>
                }
              />
            ))}
            {archived.map((p) => (
              <Row
                key={p.id}
                title={<span className="flex items-center gap-2 opacity-60"><ProjectIcon project={p} size="sm" /> {p.name}</span>}
                description="Archived"
                control={
                  <Button variant="secondary" size="sm" onClick={() => dispatch({ type: "project.restore", projectId: p.id })}>
                    <ArchiveRestore /> Restore
                  </Button>
                }
              />
            ))}
          </div>
        </Section>

        <Section id="demo" icon={<Database />} title="Demo data" description="Everything in Alfred is fictional and stored in one local file.">
          <div className="divide-y divide-line">
            <Row
              title="Keep demo dates current"
              description="Moves the whole scenario forward each new day, so meetings and deadlines stay relative to today. Turn off once you use real data."
              control={<Switch checked={s.rollingDates} onCheckedChange={(v) => update({ rollingDates: v })} aria-label="Keep demo dates current" />}
            />
            <Row
              title="Reset demo data"
              description={`Restores the original fictional scenario for today. Removes your changes and created projects. Scenario day: ${fmtLongDate(state.meta.anchorDate)}.`}
              control={
                <Button variant="secondary" onClick={() => setConfirmReset(true)}>
                  <RotateCcw /> Reset…
                </Button>
              }
            />
            <Row title="Data file" description={<code className="font-mono text-[12px]">{dataFile}</code>} control={<Badge tone="outline">Local only</Badge>} />
          </div>
        </Section>

        <Card className="flex flex-wrap items-center justify-between gap-4 p-5">
          <div className="flex items-center gap-3">
            <span className="flex size-9 items-center justify-center rounded-lg bg-accent-soft text-accent">
              <BookOpen className="size-4" />
            </span>
            <div>
              <p className="text-[14px] font-semibold text-fg">For Shalin: making Alfred your own</p>
              <p className="text-[12.5px] text-muted">How to run, change and extend Alfred with Claude Code.</p>
            </div>
          </div>
          <Button variant="primary" asChild>
            <Link href="/handover">Open the handover guide</Link>
          </Button>
        </Card>
      </div>

      <Dialog open={confirmReset} onOpenChange={setConfirmReset}>
        <DialogContent title="Reset demo data?" description="This restores the original fictional scenario, dated from today.">
          <div className="space-y-4 p-5">
            <p className="text-[13.5px] text-fg-2">Completed tasks, approvals, created projects and other changes will be replaced. Your chat history in this browser is kept.</p>
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setConfirmReset(false)}>
                Cancel
              </Button>
              <Button
                variant="danger"
                onClick={async () => {
                  setConfirmReset(false);
                  await resetDemo();
                }}
              >
                <RotateCcw /> Reset demo data
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
