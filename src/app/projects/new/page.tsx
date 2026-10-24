"use client";

import { ArrowLeft, ArrowRight, Check, Rocket, Sparkles } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import * as React from "react";
import { PageHeader } from "@/components/shared/page-header";
import { ProjectIcon } from "@/components/shared/project-bits";
import { Button } from "@/components/ui/button";
import { Card, Input, Label, Textarea } from "@/components/ui/primitives";
import { COLOR_ORDER } from "@/config/colors";
import { ICON_CHOICES } from "@/config/icons";
import { PROJECT_TEMPLATES, SECTION_INFO, TEMPLATE_ORDER, inferIcon, inferTemplate } from "@/config/templates";
import type { ProjectColor, SectionId, TemplateId } from "@/core/types";
import { cn } from "@/lib/utils";
import { useAlfred } from "@/store/alfred-store";

const STEPS = ["Name & purpose", "Project type", "Features", "Review"];
const ALL_SECTIONS: SectionId[] = ["tasks", "milestones", "notes", "calendar", "contacts", "documents", "build"];

export default function NewProjectPage() {
  return (
    <React.Suspense>
      <Builder />
    </React.Suspense>
  );
}

function Builder() {
  const params = useSearchParams();
  const router = useRouter();
  const { state, dispatch } = useAlfred();
  const [step, setStep] = React.useState(0);
  const [name, setName] = React.useState(params.get("name") ?? "");
  const [description, setDescription] = React.useState(params.get("description") ?? "");
  const initialTemplate = (params.get("template") as TemplateId | null) ?? null;
  const [template, setTemplate] = React.useState<TemplateId>(initialTemplate && PROJECT_TEMPLATES[initialTemplate] ? initialTemplate : "general");
  const [touchedTemplate, setTouchedTemplate] = React.useState(!!initialTemplate);
  const [sections, setSections] = React.useState<SectionId[]>(PROJECT_TEMPLATES[template].defaultSections.filter((s) => s !== "overview"));
  const [features, setFeatures] = React.useState<string[]>(PROJECT_TEMPLATES[template].capabilityIdeas.slice(0, 3));
  const [goals, setGoals] = React.useState("");
  const [color, setColor] = React.useState<ProjectColor | undefined>(undefined);
  const [icon, setIcon] = React.useState<string | undefined>(undefined);
  const [creating, setCreating] = React.useState(false);

  const chooseTemplate = (t: TemplateId) => {
    setTemplate(t);
    setTouchedTemplate(true);
    setSections(PROJECT_TEMPLATES[t].defaultSections.filter((s) => s !== "overview"));
    setFeatures(PROJECT_TEMPLATES[t].capabilityIdeas.slice(0, 3));
  };

  const next = () => {
    if (step === 0 && !touchedTemplate) {
      const guess = inferTemplate(`${name} ${description}`);
      setTemplate(guess);
      setSections(PROJECT_TEMPLATES[guess].defaultSections.filter((s) => s !== "overview"));
      setFeatures(PROJECT_TEMPLATES[guess].capabilityIdeas.slice(0, 3));
    }
    setStep(step + 1);
  };

  const t = PROJECT_TEMPLATES[template];
  const finalIcon = icon ?? inferIcon(`${name} ${description}`, t.icon);
  const used = new Set(state.projects.filter((p) => p.status === "active").map((p) => p.color));
  const finalColor = color ?? COLOR_ORDER.slice(5).concat(COLOR_ORDER.slice(0, 5)).find((c) => !used.has(c)) ?? "green";
  const canNext = step === 0 ? name.trim().length > 0 : true;

  const create = async () => {
    setCreating(true);
    const result = await dispatch({
      type: "project.create",
      name: name.trim(),
      description: description.trim() || undefined,
      template,
      color: finalColor,
      icon: finalIcon,
      sections: ["overview", ...sections],
      features,
      goals: goals
        .split("\n")
        .map((g) => g.trim())
        .filter(Boolean),
      source: "shalin",
    });
    setCreating(false);
    if (result?.ref) router.push(`/projects/${result.ref.id}`);
  };

  const toggle = <T,>(list: T[], item: T, set: (v: T[]) => void) => set(list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Create a new project" description="Give Alfred a name and a purpose. You'll get a working space with tasks, milestones and notes, plus a build plan for Claude Code." />
      <ol className="mb-6 grid grid-cols-4 gap-2">
        {STEPS.map((s, i) => (
          <li key={s}>
            <button onClick={() => i < step && setStep(i)} className={cn("w-full text-left", i < step && "cursor-pointer")} disabled={i > step}>
              <span className={cn("block h-1 rounded-full transition", i <= step ? "bg-accent" : "bg-surface-3")} />
              <span className={cn("mt-2 block text-[12px]", i === step ? "font-medium text-fg" : "text-muted")}>
                {i + 1}. {s}
              </span>
            </button>
          </li>
        ))}
      </ol>

      <Card className="animate-fade-in p-6" key={step}>
        {step === 0 && (
          <div className="space-y-5">
            <div>
              <Label htmlFor="p-name">Project name</Label>
              <Input id="p-name" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Morning News" className="h-11 text-[15px]" maxLength={80} />
            </div>
            <div>
              <Label htmlFor="p-desc">What is it for?</Label>
              <Textarea id="p-desc" rows={4} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="e.g. An automated daily news podcast that's ready when I wake up." />
              <p className="mt-1.5 text-[12px] text-muted">Plain English is perfect. Alfred uses this to suggest a project type and to write the build specification.</p>
            </div>
          </div>
        )}
        {step === 1 && (
          <div className="space-y-3">
            <p className="text-[13px] text-fg-2">
              {touchedTemplate ? "Choose the closest fit:" : (
                <>
                  <Sparkles className="mr-1 inline size-3.5 text-accent" />
                  Alfred suggests <strong className="text-fg">{t.name}</strong> based on your description.
                </>
              )}
            </p>
            <div className="grid gap-2 sm:grid-cols-2">
              {TEMPLATE_ORDER.map((id) => {
                const tt = PROJECT_TEMPLATES[id];
                return (
                  <button
                    key={id}
                    onClick={() => chooseTemplate(id)}
                    className={cn("flex items-start gap-3 rounded-xl border p-4 text-left transition", template === id ? "border-accent bg-accent-soft/50 ring-1 ring-accent/40" : "border-line hover:border-line-strong")}
                  >
                    <ProjectIcon project={{ ...state.projects[0], icon: tt.icon, color: "green" }} />
                    <span className="min-w-0">
                      <span className="flex items-center gap-2 text-[14px] font-medium text-fg">
                        {tt.name}
                        {template === id && <Check className="size-4 text-accent" />}
                      </span>
                      <span className="mt-0.5 block text-[12.5px] text-muted">{tt.description}</span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
        {step === 2 && (
          <div className="space-y-6">
            <div>
              <p className="mb-2 text-[13px] font-medium text-fg">Workspace sections</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {ALL_SECTIONS.map((s) => (
                  <label key={s} className={cn("flex cursor-pointer items-start gap-3 rounded-xl border p-3 transition", sections.includes(s) ? "border-accent/50 bg-accent-soft/30" : "border-line hover:border-line-strong")}>
                    <input type="checkbox" checked={sections.includes(s)} onChange={() => toggle(sections, s, setSections)} className="mt-0.5 size-4 accent-[var(--accent)]" />
                    <span>
                      <span className="block text-[13.5px] font-medium text-fg">{SECTION_INFO[s].label}</span>
                      <span className="block text-[12px] text-muted">{SECTION_INFO[s].description}</span>
                    </span>
                  </label>
                ))}
              </div>
            </div>
            <div>
              <p className="mb-2 text-[13px] font-medium text-fg">Capabilities you&apos;d like eventually</p>
              <p className="mb-2 text-[12px] text-muted">These go into the Claude Code specification. They aren&apos;t built automatically.</p>
              <div className="flex flex-wrap gap-2">
                {t.capabilityIdeas.map((f) => (
                  <button key={f} onClick={() => toggle(features, f, setFeatures)} className={cn("rounded-full border px-3 py-1.5 text-[12.5px] transition", features.includes(f) ? "border-accent bg-accent-soft text-fg" : "border-line text-fg-2 hover:border-line-strong")}>
                    {features.includes(f) && <Check className="mr-1 inline size-3" />}
                    {f}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <Label htmlFor="p-goals">Goals (optional, one per line)</Label>
              <Textarea id="p-goals" rows={3} value={goals} onChange={(e) => setGoals(e.target.value)} placeholder={"e.g. A 5-minute episode ready by 7am\nOnly trusted UK news sources"} />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="mb-2 text-[13px] font-medium text-fg">Colour</p>
                <div className="flex flex-wrap gap-2">
                  {COLOR_ORDER.map((c) => (
                    <button key={c} onClick={() => setColor(c)} className={cn("size-7 rounded-full border-2 transition", finalColor === c ? "border-fg" : "border-transparent")} style={{ background: `var(--p-${c})` }} aria-label={`Colour ${c}`} />
                  ))}
                </div>
              </div>
              <div>
                <p className="mb-2 text-[13px] font-medium text-fg">Icon</p>
                <div className="flex flex-wrap gap-1.5">
                  {ICON_CHOICES.slice(0, 16).map((ic) => (
                    <button key={ic} onClick={() => setIcon(ic)} className={cn("rounded-lg border p-0.5 transition", finalIcon === ic ? "border-fg" : "border-transparent")} aria-label={`Icon ${ic}`}>
                      <ProjectIcon project={{ ...state.projects[0], icon: ic, color: finalColor }} size="sm" />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}
        {step === 3 && (
          <div className="space-y-5">
            <div className="flex items-center gap-4">
              <ProjectIcon project={{ ...state.projects[0], icon: finalIcon, color: finalColor }} size="lg" />
              <div>
                <p className="text-[18px] font-semibold tracking-tight text-fg">{name}</p>
                <p className="text-[13px] text-muted">{t.name} template</p>
              </div>
            </div>
            {description && <p className="text-[13.5px] leading-relaxed text-fg-2">{description}</p>}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <p className="mb-1.5 text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">Sections</p>
                <p className="text-[13px] text-fg-2">Overview, {sections.map((s) => SECTION_INFO[s].label).join(", ")}</p>
              </div>
              <div>
                <p className="mb-1.5 text-[11px] font-semibold tracking-[0.08em] text-muted uppercase">Starts with</p>
                <p className="text-[13px] text-fg-2">
                  Starter tasks, {t.starterMilestones.length} milestone{t.starterMilestones.length === 1 ? "" : "s"}, a notes page and a Claude Code specification
                </p>
              </div>
            </div>
            <p className="rounded-xl border border-line bg-surface-2/50 p-3 text-[12.5px] text-muted">The new workspace appears in your sidebar immediately, and its tasks join your unified to-do list. You can archive or delete it later in Settings.</p>
          </div>
        )}
      </Card>

      <div className="mt-5 flex items-center justify-between">
        <Button variant="ghost" onClick={() => (step === 0 ? router.back() : setStep(step - 1))}>
          <ArrowLeft /> {step === 0 ? "Cancel" : "Back"}
        </Button>
        {step < 3 ? (
          <Button variant="primary" disabled={!canNext} onClick={next}>
            Continue <ArrowRight />
          </Button>
        ) : (
          <Button variant="primary" disabled={creating} onClick={create}>
            <Rocket /> {creating ? "Creating…" : "Create project"}
          </Button>
        )}
      </div>
    </div>
  );
}
