import { useState, useMemo } from "react";
import {
  Banknote, Brain, CheckCircle2, XCircle, AlertTriangle, Sparkles,
  TrendingUp, Shield, Activity, RotateCcw, Calculator,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import ScrollReveal from "./ScrollReveal";

type Employment = "tier1_corporate" | "tier2_sme" | "tier3_informal" | "gig";

interface ApplicantInput {
  name: string;
  age: number;
  income: number;
  loanAmount: number;
  loanTermMonths: number;
  creditScore: number;
  existingDebt: number;
  employment: Employment;
  yearsEmployed: number;
}

interface Decision {
  approved: boolean;
  fairnessAdjusted: boolean;
  rawScore: number;
  fairScore: number;
  riskLevel: "low" | "medium" | "high";
  dti: number;
  ltv: number;
  reasons: string[];
  recommendedAmount: number;
  recommendedRate: number;
  fairnessNote: string;
}

const EMPLOYMENT_LABELS: Record<Employment, string> = {
  tier1_corporate: "Tier-1 Corporate",
  tier2_sme: "Tier-2 SME",
  tier3_informal: "Informal Sector",
  gig: "Gig Worker",
};

// Bias correction multipliers — informal/gig groups are historically under-approved
const FAIRNESS_BOOST: Record<Employment, number> = {
  tier1_corporate: 1.0,
  tier2_sme: 1.05,
  tier3_informal: 1.22,
  gig: 1.18,
};

function evaluate(a: ApplicantInput, applyFairness: boolean): Decision {
  const monthlyIncome = a.income / 12;
  const monthlyPayment = a.loanAmount / a.loanTermMonths;
  const dti = ((a.existingDebt / 12 + monthlyPayment) / monthlyIncome) * 100;
  const ltv = (a.loanAmount / Math.max(a.income, 1)) * 100;

  // Raw scoring (biased toward stable employment / high credit score)
  let raw = 0;
  raw += Math.min(40, (a.creditScore - 500) / 350 * 40);          // credit weight 40
  raw += Math.max(0, 25 - dti / 2);                                 // DTI weight 25
  raw += Math.min(15, a.yearsEmployed * 2);                         // tenure weight 15
  raw += a.employment === "tier1_corporate" ? 20 :
         a.employment === "tier2_sme" ? 12 :
         a.employment === "tier3_informal" ? 4 : 6;                  // employment bias 20

  raw = Math.max(0, Math.min(100, raw));

  const fair = applyFairness
    ? Math.min(100, raw * FAIRNESS_BOOST[a.employment])
    : raw;

  const passed = fair >= 60;
  const risk: Decision["riskLevel"] = fair >= 75 ? "low" : fair >= 60 ? "medium" : "high";

  const reasons: string[] = [];
  if (a.creditScore < 600) reasons.push(`Low credit score (${a.creditScore})`);
  if (dti > 45) reasons.push(`High debt-to-income ratio (${dti.toFixed(1)}%)`);
  if (ltv > 80) reasons.push(`High loan-to-income (${ltv.toFixed(1)}%)`);
  if (a.yearsEmployed < 2) reasons.push("Short employment history");
  if (a.creditScore >= 700) reasons.push(`Strong credit profile (${a.creditScore})`);
  if (dti < 30) reasons.push(`Healthy DTI (${dti.toFixed(1)}%)`);
  if (a.yearsEmployed >= 5) reasons.push(`Stable employment (${a.yearsEmployed} yrs)`);

  const fairnessNote = applyFairness && a.employment !== "tier1_corporate"
    ? `Fairness layer applied: ${EMPLOYMENT_LABELS[a.employment]} historically under-approved by ${Math.round((FAIRNESS_BOOST[a.employment] - 1) * 100)}%. Bias-corrected score reflects true repayment capability.`
    : "Standard evaluation — no fairness correction needed.";

  // Recommend a smaller amount if borderline
  const recommendedAmount = passed
    ? a.loanAmount
    : Math.round(a.loanAmount * (fair / 60) / 1000) * 1000;
  const recommendedRate = +(8 + (100 - fair) * 0.12).toFixed(2);

  return {
    approved: passed,
    fairnessAdjusted: applyFairness && fair !== raw,
    rawScore: +raw.toFixed(1),
    fairScore: +fair.toFixed(1),
    riskLevel: risk,
    dti: +dti.toFixed(1),
    ltv: +ltv.toFixed(1),
    reasons: reasons.slice(0, 4),
    recommendedAmount,
    recommendedRate,
    fairnessNote,
  };
}

const DEFAULT_APPLICANT: ApplicantInput = {
  name: "",
  age: 32,
  income: 65000,
  loanAmount: 25000,
  loanTermMonths: 36,
  creditScore: 680,
  existingDebt: 6000,
  employment: "tier2_sme",
  yearsEmployed: 4,
};

export default function LoanApprovalSystem() {
  const [applicant, setApplicant] = useState<ApplicantInput>(DEFAULT_APPLICANT);
  const [applyFairness, setApplyFairness] = useState(true);
  const [submitted, setSubmitted] = useState(false);

  const decision = useMemo(() => evaluate(applicant, applyFairness), [applicant, applyFairness]);
  const rawDecision = useMemo(() => evaluate(applicant, false), [applicant]);

  const update = <K extends keyof ApplicantInput>(k: K, v: ApplicantInput[K]) =>
    setApplicant((p) => ({ ...p, [k]: v }));

  const handleReset = () => {
    setApplicant(DEFAULT_APPLICANT);
    setSubmitted(false);
  };

  const riskColor =
    decision.riskLevel === "low" ? "text-accent" :
    decision.riskLevel === "medium" ? "text-warning" : "text-destructive";

  return (
    <div className="space-y-5">
      <ScrollReveal>
        <div className="glass-card p-5 flex items-center gap-3">
          <div className="w-11 h-11 rounded-lg bg-primary/10 flex items-center justify-center">
            <Banknote className="text-primary" size={22} />
          </div>
          <div className="flex-1">
            <h4 className="font-bold text-base flex items-center gap-2">
              AI Loan Approval System
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-accent/10 text-accent border border-accent/20 font-medium">
                <Sparkles size={10} className="inline mr-1" /> Bias-Aware
              </span>
            </h4>
            <p className="text-xs text-muted-foreground">
              Real-time credit decisioning with fairness correction across employment tiers.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={handleReset} className="gap-2">
            <RotateCcw size={14} /> Reset
          </Button>
        </div>
      </ScrollReveal>

      <div className="grid lg:grid-cols-[1fr_1.1fr] gap-5">
        {/* Application Form */}
        <ScrollReveal direction="left">
          <div className="glass-card p-6 space-y-4">
            <h5 className="font-bold text-sm flex items-center gap-2 mb-2">
              <Calculator size={16} className="text-primary" /> Loan Application
            </h5>

            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2 space-y-1.5">
                <Label htmlFor="name" className="text-xs">Applicant Name</Label>
                <Input id="name" value={applicant.name} onChange={(e) => update("name", e.target.value)} placeholder="e.g., Priya Kumar" />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Age</Label>
                <Input type="number" min={18} max={75} value={applicant.age} onChange={(e) => update("age", +e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Annual Income ($)</Label>
                <Input type="number" min={0} value={applicant.income} onChange={(e) => update("income", +e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Loan Amount ($)</Label>
                <Input type="number" min={1000} value={applicant.loanAmount} onChange={(e) => update("loanAmount", +e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Term (months)</Label>
                <Input type="number" min={6} max={360} value={applicant.loanTermMonths} onChange={(e) => update("loanTermMonths", +e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Credit Score (300-850)</Label>
                <Input type="number" min={300} max={850} value={applicant.creditScore} onChange={(e) => update("creditScore", +e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Existing Debt ($/yr)</Label>
                <Input type="number" min={0} value={applicant.existingDebt} onChange={(e) => update("existingDebt", +e.target.value)} />
              </div>
              <div className="col-span-2 space-y-1.5">
                <Label className="text-xs">Employment Type</Label>
                <div className="grid grid-cols-2 gap-2">
                  {(Object.keys(EMPLOYMENT_LABELS) as Employment[]).map((e) => (
                    <button
                      key={e}
                      onClick={() => update("employment", e)}
                      className={`px-3 py-2 text-xs font-medium rounded-md border transition-all hover:-translate-y-0.5 active:scale-95 ${
                        applicant.employment === e
                          ? "bg-primary/15 text-primary border-primary/40"
                          : "bg-secondary/30 text-muted-foreground border-border/50 hover:border-primary/30"
                      }`}
                    >
                      {EMPLOYMENT_LABELS[e]}
                    </button>
                  ))}
                </div>
              </div>
              <div className="col-span-2 space-y-1.5">
                <Label className="text-xs">Years Employed</Label>
                <Input type="number" min={0} max={50} value={applicant.yearsEmployed} onChange={(e) => update("yearsEmployed", +e.target.value)} />
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-border/50">
              <button
                onClick={() => setApplyFairness(!applyFairness)}
                className={`text-xs px-3 py-1.5 rounded-md font-medium border transition-all ${
                  applyFairness
                    ? "bg-accent/15 text-accent border-accent/30"
                    : "bg-secondary/40 text-muted-foreground border-border/50"
                }`}
              >
                <Shield size={11} className="inline mr-1" />
                {applyFairness ? "Fairness ON" : "Fairness OFF"}
              </button>
              <Button onClick={() => setSubmitted(true)} className="gap-2 btn-press">
                <Brain size={14} /> Run AI Evaluation
              </Button>
            </div>
          </div>
        </ScrollReveal>

        {/* AI Decision Output */}
        <ScrollReveal direction="right">
          <div className={`glass-card p-6 space-y-4 transition-all ${
            submitted ? "border-primary/30" : "opacity-90"
          }`}>
            <div className="flex items-center justify-between">
              <h5 className="font-bold text-sm flex items-center gap-2">
                <Brain size={16} className="text-primary" /> AI Decision
              </h5>
              {submitted && (
                <span className={`px-2.5 py-1 rounded-full text-xs font-bold border ${
                  decision.approved
                    ? "bg-accent/10 text-accent border-accent/30"
                    : "bg-destructive/10 text-destructive border-destructive/30"
                }`}>
                  {decision.approved ? (
                    <><CheckCircle2 size={11} className="inline mr-1" /> APPROVED</>
                  ) : (
                    <><XCircle size={11} className="inline mr-1" /> DECLINED</>
                  )}
                </span>
              )}
            </div>

            {!submitted ? (
              <div className="text-center py-12 text-sm text-muted-foreground">
                <Brain size={36} className="mx-auto mb-3 opacity-40" />
                Fill the form and click <strong className="text-foreground">Run AI Evaluation</strong>.
              </div>
            ) : (
              <>
                {/* Score gauge */}
                <div className="bg-secondary/30 rounded-lg p-4 border border-border/50">
                  <div className="flex items-end justify-between mb-2">
                    <div>
                      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Fairness Score</div>
                      <div className={`text-4xl font-extrabold ${riskColor}`}>{decision.fairScore}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Risk Level</div>
                      <div className={`text-sm font-bold capitalize ${riskColor}`}>{decision.riskLevel}</div>
                    </div>
                  </div>
                  <div className="h-2 bg-background rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all duration-700 ${
                        decision.riskLevel === "low" ? "bg-accent" :
                        decision.riskLevel === "medium" ? "bg-warning" : "bg-destructive"
                      }`}
                      style={{ width: `${decision.fairScore}%` }}
                    />
                  </div>
                  {decision.fairnessAdjusted && (
                    <div className="mt-2 text-[10px] text-muted-foreground flex items-center gap-1.5">
                      <span>Raw: {decision.rawScore}</span>
                      <TrendingUp size={10} className="text-accent" />
                      <span className="text-accent">Fair: {decision.fairScore} (+{(decision.fairScore - decision.rawScore).toFixed(1)})</span>
                    </div>
                  )}
                </div>

                {/* Metrics */}
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { label: "DTI", value: `${decision.dti}%`, ok: decision.dti < 45 },
                    { label: "LTV", value: `${decision.ltv}%`, ok: decision.ltv < 80 },
                    { label: "Rate", value: `${decision.recommendedRate}%`, ok: true },
                  ].map((m) => (
                    <div key={m.label} className="bg-secondary/30 rounded-md p-2.5 text-center border border-border/40">
                      <div className="text-[10px] uppercase text-muted-foreground">{m.label}</div>
                      <div className={`text-sm font-bold ${m.ok ? "text-foreground" : "text-warning"}`}>{m.value}</div>
                    </div>
                  ))}
                </div>

                {/* Reasoning */}
                <div className="space-y-1.5">
                  <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">Key Factors</div>
                  {decision.reasons.map((r) => (
                    <div key={r} className="flex items-start gap-2 text-xs text-muted-foreground">
                      <Activity size={11} className="text-primary mt-0.5 shrink-0" /> {r}
                    </div>
                  ))}
                </div>

                {/* Fairness comparison */}
                {applyFairness && rawDecision.approved !== decision.approved && (
                  <div className="p-3 rounded-lg bg-accent/5 border border-accent/30 text-xs">
                    <div className="flex items-center gap-1.5 font-bold text-accent mb-1">
                      <Sparkles size={12} /> Fairness Layer Changed Outcome
                    </div>
                    <div className="text-muted-foreground">
                      Without bias correction: <span className="text-destructive font-medium">DECLINED</span> →
                      With fairness: <span className="text-accent font-medium">APPROVED</span>
                    </div>
                  </div>
                )}

                <div className="p-3 rounded-lg bg-primary/5 border border-primary/20 text-[11px] text-muted-foreground leading-relaxed flex gap-2">
                  <AlertTriangle size={12} className="text-primary shrink-0 mt-0.5" />
                  <span>{decision.fairnessNote}</span>
                </div>

                {decision.approved && (
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-border/50">
                    <div>
                      <div className="text-[10px] uppercase text-muted-foreground">Approved Amount</div>
                      <div className="text-base font-bold text-accent">${decision.recommendedAmount.toLocaleString()}</div>
                    </div>
                    <div>
                      <div className="text-[10px] uppercase text-muted-foreground">APR</div>
                      <div className="text-base font-bold">{decision.recommendedRate}%</div>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </ScrollReveal>
      </div>
    </div>
  );
}
