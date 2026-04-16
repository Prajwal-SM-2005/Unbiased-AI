import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  Upload, Search, BarChart3, SlidersHorizontal, User,
  GraduationCap, Briefcase, AlertTriangle, CheckCircle, XCircle,
  ArrowRight
} from "lucide-react";
import ScrollReveal from "./ScrollReveal";

interface Candidate {
  name: string;
  education: string;
  experience: string;
  skills: string[];
  originalScore: number;
  fairScore: number;
  bias: "high" | "medium" | "low";
}

const mockCandidates: Candidate[] = [
  {
    name: "Candidate A",
    education: "Ivy League University",
    experience: "3 years at Fortune 500",
    skills: ["Python", "ML", "SQL"],
    originalScore: 92,
    fairScore: 78,
    bias: "high",
  },
  {
    name: "Candidate B",
    education: "State University",
    experience: "5 years startup",
    skills: ["Python", "ML", "SQL", "DevOps"],
    originalScore: 68,
    fairScore: 82,
    bias: "medium",
  },
  {
    name: "Candidate C",
    education: "Self-taught / Bootcamp",
    experience: "4 years freelance",
    skills: ["Python", "TensorFlow", "SQL", "Docker"],
    originalScore: 45,
    fairScore: 79,
    bias: "high",
  },
];

const pipelineSteps = [
  { icon: Upload, label: "Upload Resumes", key: "upload" },
  { icon: Search, label: "Detect Bias", key: "detect" },
  { icon: BarChart3, label: "Measure Fairness", key: "measure" },
  { icon: SlidersHorizontal, label: "Mitigate", key: "mitigate" },
];

export default function JobScreeningDemo() {
  const { t } = useTranslation();
  const [activeStep, setActiveStep] = useState(0);
  const [showFair, setShowFair] = useState(false);

  const biasColor = (b: string) =>
    b === "high" ? "text-destructive" : b === "medium" ? "text-warning" : "text-accent";

  const biasIcon = (b: string) =>
    b === "high" ? <XCircle size={14} /> : b === "medium" ? <AlertTriangle size={14} /> : <CheckCircle size={14} />;

  return (
    <div className="space-y-8">
      {/* Pipeline Steps */}
      <ScrollReveal>
        <div className="flex items-center justify-center gap-2 flex-wrap">
          {pipelineSteps.map((step, i) => (
            <button
              key={step.key}
              onClick={() => {
                setActiveStep(i);
                if (i === 3) setShowFair(true);
                if (i < 3) setShowFair(false);
              }}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-all ${
                activeStep >= i
                  ? "bg-primary/15 text-primary border border-primary/30"
                  : "bg-secondary/50 text-muted-foreground border border-border/50"
              }`}
            >
              <step.icon size={16} />
              {step.label}
              {i < pipelineSteps.length - 1 && (
                <ArrowRight size={14} className="ml-1 text-muted-foreground" />
              )}
            </button>
          ))}
        </div>
      </ScrollReveal>

      {/* Live Resume Screener */}
      <ScrollReveal delay={200}>
        <div className="glass-card p-6">
          <div className="flex items-center justify-between mb-5">
            <h4 className="text-base font-bold flex items-center gap-2">
              <Briefcase size={18} className="text-primary" />
              Live Resume Screener Demo
            </h4>
            <button
              onClick={() => setShowFair(!showFair)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-all ${
                showFair
                  ? "bg-accent/15 text-accent border border-accent/30"
                  : "bg-secondary text-muted-foreground border border-border/50"
              }`}
            >
              {showFair ? "Fair Scores Active" : "Show Fair Scores"}
            </button>
          </div>

          <div className="grid gap-4">
            {mockCandidates.map((c, i) => (
              <ScrollReveal key={c.name} delay={100 * (i + 1)} direction="left">
                <div className="bg-secondary/30 border border-border/50 rounded-lg p-4 flex items-start gap-4 hover:border-primary/30 transition-all">
                  {/* Avatar */}
                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                    <User size={18} className="text-primary" />
                  </div>

                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-semibold text-sm">{c.name}</span>
                      <span className={`flex items-center gap-1 text-xs ${biasColor(c.bias)}`}>
                        {biasIcon(c.bias)}
                        {c.bias} bias
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-xs text-muted-foreground mb-2">
                      <span className="flex items-center gap-1">
                        <GraduationCap size={12} /> {c.education}
                      </span>
                      <span className="flex items-center gap-1">
                        <Briefcase size={12} /> {c.experience}
                      </span>
                    </div>
                    <div className="flex gap-1.5 flex-wrap">
                      {c.skills.map((s) => (
                        <span key={s} className="px-2 py-0.5 text-[10px] bg-primary/10 text-primary rounded-full font-medium">
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Scores */}
                  <div className="text-right shrink-0">
                    <div className="text-xs text-muted-foreground mb-1">
                      {showFair ? "Fair Score" : "Original Score"}
                    </div>
                    <div className={`text-2xl font-bold ${
                      showFair ? "text-accent" : "text-foreground"
                    }`}>
                      {showFair ? c.fairScore : c.originalScore}
                    </div>
                    {showFair && (
                      <div className={`text-[10px] mt-0.5 ${
                        c.fairScore > c.originalScore ? "text-accent" : "text-destructive"
                      }`}>
                        {c.fairScore > c.originalScore ? "↑" : "↓"}{" "}
                        {Math.abs(c.fairScore - c.originalScore)} pts
                      </div>
                    )}
                  </div>
                </div>
              </ScrollReveal>
            ))}
          </div>

          {/* Insight bar */}
          {showFair && (
            <div className="mt-4 p-3 bg-accent/5 border border-accent/20 rounded-lg text-xs text-accent flex items-center gap-2">
              <CheckCircle size={14} />
              <span>
                <strong>Bias mitigated:</strong> Education-based proxy bias reduced by 67%. Candidate C's score
                adjusted from 45 → 79 after removing institutional prestige weighting.
              </span>
            </div>
          )}
        </div>
      </ScrollReveal>
    </div>
  );
}
