import { useState, useRef, useMemo } from "react";
import {
  Upload, Search, BarChart3, SlidersHorizontal, User, Code2,
  GraduationCap, Briefcase, AlertTriangle, CheckCircle, XCircle,
  ArrowRight, RotateCcw, FileText, X, Trophy, Target,
  Save, Download, FileJson
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import ScrollReveal from "./ScrollReveal";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type Domain = "software" | "data" | "design" | "marketing" | "finance";

const DOMAINS: { id: Domain; label: string; skills: string[] }[] = [
  { id: "software", label: "Software Engineering", skills: ["JavaScript", "Python", "System Design", "Git", "Testing"] },
  { id: "data", label: "Data Science", skills: ["Python", "SQL", "ML", "Statistics", "TensorFlow"] },
  { id: "design", label: "Product Design", skills: ["Figma", "UX Research", "Prototyping", "Design Systems"] },
  { id: "marketing", label: "Marketing", skills: ["SEO", "Analytics", "Content", "Campaigns"] },
  { id: "finance", label: "Finance", skills: ["Excel", "Modeling", "Valuation", "Risk Analysis"] },
];

interface ResumeFile {
  id: string;
  name: string;
  size: number;
}

interface Candidate {
  id: string;
  name: string;
  education: string;
  experience: string;
  skills: string[];
  originalScore: number;
  fairScore: number;
  bias: "high" | "medium" | "low";
  technicalScore?: number;
  finalDecision?: "hired" | "rejected";
}

const EDU_POOL = ["Ivy League University", "State University", "Bootcamp Graduate", "Self-taught", "Tier-1 College", "Community College"];
const EXP_POOL = ["3 years at Fortune 500", "5 years startup", "4 years freelance", "2 years agency", "6 years enterprise", "1 year internship"];
const FIRST_NAMES = ["Aarav", "Priya", "Sam", "Maya", "Liam", "Zara", "Noah", "Ravi", "Leah", "Kai", "Isha", "Diego"];

function seededRandom(seed: number) {
  return () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };
}

function generateCandidates(files: ResumeFile[], domain: Domain): Candidate[] {
  const skills = DOMAINS.find((d) => d.id === domain)!.skills;
  return files.map((f, i) => {
    const rand = seededRandom(f.id.charCodeAt(0) + i * 17);
    const original = Math.floor(40 + rand() * 55);
    const biasShift = Math.floor(rand() * 30) - 10;
    const fair = Math.max(40, Math.min(95, original + biasShift));
    const diff = Math.abs(fair - original);
    return {
      id: f.id,
      name: `${FIRST_NAMES[Math.floor(rand() * FIRST_NAMES.length)]} ${String.fromCharCode(65 + i)}.`,
      education: EDU_POOL[Math.floor(rand() * EDU_POOL.length)],
      experience: EXP_POOL[Math.floor(rand() * EXP_POOL.length)],
      skills: skills.slice(0, 3 + Math.floor(rand() * (skills.length - 2))),
      originalScore: original,
      fairScore: fair,
      bias: diff > 18 ? "high" : diff > 8 ? "medium" : "low",
    };
  });
}

const pipelineSteps = [
  { icon: Upload, label: "Upload Resumes", key: "upload" },
  { icon: Search, label: "Detect Bias", key: "detect" },
  { icon: BarChart3, label: "Measure Fairness", key: "measure" },
  { icon: SlidersHorizontal, label: "Mitigate", key: "mitigate" },
  { icon: Code2, label: "Technical Round", key: "technical" },
];

export default function JobScreeningDemo() {
  const [domain, setDomain] = useState<Domain>("software");
  const [openings, setOpenings] = useState(3);
  const [files, setFiles] = useState<ResumeFile[]>([]);
  const [activeStep, setActiveStep] = useState(0);
  const [showFair, setShowFair] = useState(false);
  const [technicalRun, setTechnicalRun] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const candidates = useMemo(() => generateCandidates(files, domain), [files, domain]);

  const rankedCandidates = useMemo(() => {
    if (!technicalRun) return candidates;
    return [...candidates]
      .map((c) => {
        const tech = Math.floor(50 + (c.fairScore / 100) * 40 + Math.random() * 10);
        return { ...c, technicalScore: Math.min(100, tech) };
      })
      .sort((a, b) => (b.technicalScore! + b.fairScore) - (a.technicalScore! + a.fairScore))
      .map((c, i) => ({ ...c, finalDecision: i < openings ? ("hired" as const) : ("rejected" as const) }));
  }, [candidates, technicalRun, openings]);

  const handleFiles = (list: FileList | null) => {
    if (!list) return;
    const next: ResumeFile[] = Array.from(list).map((f) => ({
      id: `${f.name}-${f.size}-${Math.random().toString(36).slice(2, 8)}`,
      name: f.name,
      size: f.size,
    }));
    setFiles((prev) => [...prev, ...next]);
    if (activeStep < 1) setActiveStep(1);
  };

  const removeFile = (id: string) => setFiles((prev) => prev.filter((f) => f.id !== id));

  const handleReset = () => {
    setFiles([]);
    setActiveStep(0);
    setShowFair(false);
    setTechnicalRun(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const goToStep = (i: number) => {
    setActiveStep(i);
    setShowFair(i >= 3);
    if (i < 4) setTechnicalRun(false);
  };

  const TARGET_SCORE = 70;

  const handleSaveSession = async () => {
    if (candidates.length === 0) {
      toast.error("Nothing to save — upload resumes first");
      return;
    }
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      toast.error("Please sign in to save sessions");
      return;
    }
    const payload = {
      user_id: user.id,
      domain,
      report_data: {
        openings,
        candidates: rankedCandidates,
        target_score: TARGET_SCORE,
        saved_at: new Date().toISOString(),
      } as any,
      mitigation_applied: showFair,
      status: technicalRun ? "completed" : "in_progress",
    };
    const { error } = await supabase.from("bias_reports").insert(payload);
    if (error) toast.error("Save failed: " + error.message);
    else toast.success("Screening session saved");
  };

  const handleExportCSV = () => {
    if (candidates.length === 0) return toast.error("Nothing to export");
    const rows = [
      ["Rank", "Name", "Education", "Experience", "Original Score", "Fair Score", "Bias", "Technical Score", "Decision"],
      ...rankedCandidates.map((c, i) => [
        i + 1, c.name, c.education, c.experience,
        c.originalScore, c.fairScore, c.bias,
        c.technicalScore ?? "", c.finalDecision ?? "",
      ]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `screening-${domain}-${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("CSV exported");
  };

  const handleExportJSON = () => {
    if (candidates.length === 0) return toast.error("Nothing to export");
    const data = { domain, openings, target_score: TARGET_SCORE, candidates: rankedCandidates };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `screening-${domain}-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("JSON exported");
  };

  const biasColor = (b: string) =>
    b === "high" ? "text-destructive" : b === "medium" ? "text-warning" : "text-accent";
  const biasIcon = (b: string) =>
    b === "high" ? <XCircle size={14} /> : b === "medium" ? <AlertTriangle size={14} /> : <CheckCircle size={14} />;

  const maxChart = 100;

  return (
    <div className="space-y-6">
      {/* Domain + Openings + Reset */}
      <ScrollReveal>
        <div className="glass-card p-5 grid gap-4 md:grid-cols-[1fr_auto_auto] md:items-end">
          <div className="space-y-2">
            <Label className="text-xs">Hiring Domain</Label>
            <div className="flex flex-wrap gap-2">
              {DOMAINS.map((d) => (
                <button
                  key={d.id}
                  onClick={() => setDomain(d.id)}
                  className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-all ${
                    domain === d.id
                      ? "bg-primary/15 text-primary border-primary/40"
                      : "bg-secondary/40 text-muted-foreground border-border/50 hover:border-primary/30"
                  }`}
                >
                  {d.label}
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="openings" className="text-xs">Number of Openings</Label>
            <Input
              id="openings"
              type="number"
              min={1}
              value={openings}
              onChange={(e) => setOpenings(Math.max(1, parseInt(e.target.value) || 1))}
              className="w-32"
            />
          </div>
          <Button variant="outline" size="sm" onClick={handleReset} className="gap-2">
            <RotateCcw size={14} /> Reset
          </Button>
        </div>
      </ScrollReveal>

      {/* Pipeline Steps */}
      <ScrollReveal delay={100}>
        <div className="flex items-center justify-center gap-2 flex-wrap">
          {pipelineSteps.map((step, i) => (
            <button
              key={step.key}
              onClick={() => goToStep(i)}
              className={`flex items-center gap-2 px-3 py-2 rounded-lg text-xs font-medium whitespace-nowrap transition-all duration-200 hover:-translate-y-0.5 active:scale-95 ${
                activeStep >= i
                  ? "bg-primary/15 text-primary border border-primary/30 shadow-sm shadow-primary/10"
                  : "bg-secondary/50 text-muted-foreground border border-border/50 hover:border-primary/30"
              }`}
            >
              <step.icon size={14} className="shrink-0" />
              <span>{step.label}</span>
              {i < pipelineSteps.length - 1 && <ArrowRight size={12} className="ml-1 text-muted-foreground shrink-0" />}
            </button>
          ))}
        </div>
      </ScrollReveal>

      {/* Upload Resumes */}
      <ScrollReveal delay={150}>
        <div className="glass-card p-6">
          <h4 className="text-base font-bold flex items-center gap-2 mb-4">
            <FileText size={18} className="text-primary" /> Upload Resumes (Unlimited)
          </h4>
          <label
            htmlFor="resume-upload"
            className="block border-2 border-dashed border-border/60 hover:border-primary/40 rounded-lg p-8 text-center cursor-pointer transition-all bg-secondary/20"
          >
            <Upload className="mx-auto mb-2 text-muted-foreground" size={28} />
            <p className="text-sm font-medium">Drop resumes here or click to browse</p>
            <p className="text-xs text-muted-foreground mt-1">PDF, DOC, DOCX — no limit on count</p>
            <input
              id="resume-upload"
              ref={fileInputRef}
              type="file"
              multiple
              accept=".pdf,.doc,.docx,.txt"
              className="hidden"
              onChange={(e) => handleFiles(e.target.files)}
            />
          </label>

          {files.length > 0 && (
            <div className="mt-4 space-y-2">
              <p className="text-xs text-muted-foreground">
                {files.length} resume{files.length !== 1 ? "s" : ""} uploaded
              </p>
              <div className="grid gap-2 max-h-48 overflow-y-auto">
                {files.map((f) => (
                  <div key={f.id} className="flex items-center justify-between bg-secondary/30 rounded-md px-3 py-2 text-xs">
                    <span className="flex items-center gap-2 truncate">
                      <FileText size={12} className="text-primary shrink-0" />
                      <span className="truncate">{f.name}</span>
                      <span className="text-muted-foreground shrink-0">({(f.size / 1024).toFixed(1)} KB)</span>
                    </span>
                    <button onClick={() => removeFile(f.id)} className="text-muted-foreground hover:text-destructive">
                      <X size={14} />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </ScrollReveal>

      {/* Resume Screener */}
      {candidates.length > 0 && (
        <ScrollReveal delay={200}>
          <div className="glass-card p-6">
            <div className="flex items-center justify-between mb-5 flex-wrap gap-2">
              <h4 className="text-base font-bold flex items-center gap-2">
                <Briefcase size={18} className="text-primary" />
                Resume Screening — {DOMAINS.find((d) => d.id === domain)!.label}
              </h4>
              <div className="flex items-center gap-2 flex-wrap">
                <button
                  onClick={() => setShowFair(!showFair)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg btn-press ${
                    showFair
                      ? "bg-accent/15 text-accent border border-accent/30"
                      : "bg-secondary text-muted-foreground border border-border/50 hover:border-accent/30"
                  }`}
                >
                  {showFair ? "Fair Scores Active" : "Show Fair Scores"}
                </button>
                <Button variant="outline" size="sm" onClick={handleSaveSession} className="btn-press gap-1.5">
                  <Save size={13} /> Save
                </Button>
                <Button variant="outline" size="sm" onClick={handleExportCSV} className="btn-press gap-1.5">
                  <Download size={13} /> CSV
                </Button>
                <Button variant="outline" size="sm" onClick={handleExportJSON} className="btn-press gap-1.5">
                  <FileJson size={13} /> JSON
                </Button>
              </div>
            </div>

            {/* Score Distribution Chart with Target Line */}
            <div className="mb-5 p-4 bg-secondary/20 border border-border/40 rounded-lg">
              <div className="flex items-center justify-between mb-3">
                <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                  Score Distribution
                </span>
                <span className="flex items-center gap-1.5 text-xs">
                  <span className="w-3 h-0.5 bg-warning" />
                  <span className="text-warning font-medium">Target: {TARGET_SCORE}</span>
                </span>
              </div>
              <div className="relative h-32 flex items-end gap-1 pl-8 pr-2">
                <div className="absolute left-0 top-0 bottom-0 w-7 flex flex-col justify-between text-[9px] text-muted-foreground">
                  <span>100</span><span>50</span><span>0</span>
                </div>
                <div
                  className="absolute left-8 right-2 border-t-2 border-dashed border-warning/70 z-10 pointer-events-none"
                  style={{ bottom: `${(TARGET_SCORE / maxChart) * 100}%` }}
                />
                {candidates.map((c) => {
                  const score = showFair ? c.fairScore : c.originalScore;
                  const passes = score >= TARGET_SCORE;
                  return (
                    <div key={c.id} className="flex-1 flex flex-col items-center justify-end h-full group/bar relative min-w-0">
                      <div
                        className={`w-full rounded-t transition-all duration-500 ${
                          passes
                            ? showFair ? "bg-accent/70 group-hover/bar:bg-accent" : "bg-primary/70 group-hover/bar:bg-primary"
                            : "bg-destructive/40 group-hover/bar:bg-destructive/70"
                        }`}
                        style={{ height: `${score}%` }}
                      />
                      <span className="absolute -top-5 text-[9px] font-semibold opacity-0 group-hover/bar:opacity-100 transition-opacity bg-popover px-1 rounded">
                        {score}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-3">
              {candidates.map((c, i) => (
                <ScrollReveal key={c.id} delay={60 * (i + 1)} direction="left">
                  <div className="bg-secondary/30 border border-border/50 rounded-lg p-4 flex items-start gap-4 hover:border-primary/30 transition-all">
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                      <User size={18} className="text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <span className="font-semibold text-sm">{c.name}</span>
                        <span className={`flex items-center gap-1 text-xs ${biasColor(c.bias)}`}>
                          {biasIcon(c.bias)} {c.bias} bias
                        </span>
                      </div>
                      <div className="flex items-center gap-3 text-xs text-muted-foreground mb-2 flex-wrap">
                        <span className="flex items-center gap-1"><GraduationCap size={12} /> {c.education}</span>
                        <span className="flex items-center gap-1"><Briefcase size={12} /> {c.experience}</span>
                      </div>
                      <div className="flex gap-1.5 flex-wrap">
                        {c.skills.map((s) => (
                          <span key={s} className="px-2 py-0.5 text-[10px] bg-primary/10 text-primary rounded-full font-medium">
                            {s}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="text-xs text-muted-foreground mb-1">{showFair ? "Fair Score" : "Original Score"}</div>
                      <div className={`text-2xl font-bold ${showFair ? "text-accent" : "text-foreground"}`}>
                        {showFair ? c.fairScore : c.originalScore}
                      </div>
                      {showFair && (
                        <div className={`text-[10px] mt-0.5 ${c.fairScore > c.originalScore ? "text-accent" : "text-destructive"}`}>
                          {c.fairScore > c.originalScore ? "↑" : "↓"} {Math.abs(c.fairScore - c.originalScore)} pts
                        </div>
                      )}
                    </div>
                  </div>
                </ScrollReveal>
              ))}
            </div>

            {showFair && !technicalRun && (
              <div className="mt-5 flex justify-end">
                <Button
                  onClick={() => {
                    setTechnicalRun(true);
                    setActiveStep(4);
                  }}
                  className="gap-2"
                >
                  <Code2 size={14} /> Proceed to Technical Round
                </Button>
              </div>
            )}
          </div>
        </ScrollReveal>
      )}

      {/* Technical Round */}
      {technicalRun && (
        <ScrollReveal delay={100}>
          <div className="glass-card p-6">
            <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
              <h4 className="text-base font-bold flex items-center gap-2">
                <Code2 size={18} className="text-primary" /> Technical Round Evaluation
              </h4>
              <span className="text-xs text-muted-foreground flex items-center gap-1">
                <Target size={12} /> {openings} opening{openings !== 1 ? "s" : ""} available
              </span>
            </div>

            <div className="grid gap-3">
              {rankedCandidates.map((c, i) => (
                <div
                  key={c.id}
                  className={`flex items-center gap-4 p-4 rounded-lg border transition-all ${
                    c.finalDecision === "hired"
                      ? "bg-accent/5 border-accent/30"
                      : "bg-secondary/20 border-border/50"
                  }`}
                >
                  <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-xs font-bold text-primary shrink-0">
                    #{i + 1}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-sm">{c.name}</span>
                      {c.finalDecision === "hired" ? (
                        <span className="flex items-center gap-1 text-xs text-accent">
                          <Trophy size={12} /> Selected
                        </span>
                      ) : (
                        <span className="text-xs text-muted-foreground">Not selected</span>
                      )}
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">
                      Resume: {c.fairScore} • Technical: {c.technicalScore} • Combined: {c.fairScore + (c.technicalScore || 0)}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-xs text-muted-foreground">Tech Score</div>
                    <div className={`text-xl font-bold ${c.finalDecision === "hired" ? "text-accent" : "text-foreground"}`}>
                      {c.technicalScore}
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-4 p-3 bg-accent/5 border border-accent/20 rounded-lg text-xs text-accent flex items-center gap-2">
              <CheckCircle size={14} />
              <span>
                <strong>Final selection complete:</strong> Top {openings} candidate{openings !== 1 ? "s" : ""} selected based on fair resume score + technical round performance.
              </span>
            </div>
          </div>
        </ScrollReveal>
      )}
    </div>
  );
}
