import { useState, useMemo } from "react";
import {
  Banknote, Brain, CheckCircle2, XCircle, AlertTriangle, Sparkles,
  TrendingUp, Shield, Activity, RotateCcw, Calculator, User, Building2,
  Briefcase, GraduationCap, Users, Home, Car, Stethoscope, Plane, Wrench,
  Factory, Store, Rocket, Tractor, Wallet,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import ScrollReveal from "./ScrollReveal";

type LoanCategory = "personal" | "business";

type PersonalEmployment =
  | "tier1_corporate" | "tier2_sme" | "tier3_informal" | "gig"
  | "govt" | "self_employed" | "student" | "retired";

type BusinessType =
  | "startup_early" | "startup_growth" | "sme_established"
  | "msme" | "sole_proprietor" | "partnership";

type PersonalPurpose = "home" | "vehicle" | "education" | "medical" | "travel" | "wedding" | "personal" | "debt_consolidation";
type BusinessPurpose = "working_capital" | "expansion" | "equipment" | "inventory" | "startup_seed" | "acquisition" | "real_estate" | "tech_infra";

interface PersonalApplicant {
  category: "personal";
  name: string;
  age: number;
  income: number;          // INR / yr
  loanAmount: number;      // INR
  loanTermMonths: number;
  creditScore: number;
  existingDebt: number;    // INR / yr
  employment: PersonalEmployment;
  yearsEmployed: number;
  purpose: PersonalPurpose;
}

interface BusinessApplicant {
  category: "business";
  name: string;             // business name
  yearsInBusiness: number;
  annualRevenue: number;    // INR
  loanAmount: number;       // INR
  loanTermMonths: number;
  creditScore: number;      // business credit
  existingDebt: number;     // INR / yr
  businessType: BusinessType;
  employees: number;
  purpose: BusinessPurpose;
}

type ApplicantInput = PersonalApplicant | BusinessApplicant;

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

const PERSONAL_EMPLOYMENT: Record<PersonalEmployment, { label: string; icon: typeof User; desc: string }> = {
  tier1_corporate: { label: "Tier-1 Corporate", icon: Building2, desc: "MNC / Listed company" },
  tier2_sme:       { label: "Tier-2 SME",       icon: Briefcase, desc: "Mid-size firm" },
  govt:            { label: "Government",       icon: Shield, desc: "Public sector" },
  self_employed:   { label: "Self Employed",    icon: Wrench, desc: "Professional / Freelance" },
  tier3_informal:  { label: "Informal Sector",  icon: Users, desc: "Unorganized employment" },
  gig:             { label: "Gig Worker",       icon: Activity, desc: "Platform / Contract" },
  student:         { label: "Student",          icon: GraduationCap, desc: "Currently studying" },
  retired:         { label: "Retired",          icon: User, desc: "Pension income" },
};

const BUSINESS_TYPES: Record<BusinessType, { label: string; icon: typeof Rocket; desc: string }> = {
  startup_early:    { label: "Early-Stage Startup", icon: Rocket, desc: "Pre-seed / Seed" },
  startup_growth:   { label: "Growth Startup",      icon: TrendingUp, desc: "Series A+" },
  sme_established:  { label: "Established SME",     icon: Factory, desc: "5+ yrs operating" },
  msme:             { label: "MSME",                icon: Store, desc: "Micro / Small Enterprise" },
  sole_proprietor:  { label: "Sole Proprietor",     icon: User, desc: "Single owner" },
  partnership:      { label: "Partnership / LLP",   icon: Users, desc: "Partner firm" },
};

const PERSONAL_PURPOSES: Record<PersonalPurpose, { label: string; icon: typeof Home }> = {
  home: { label: "Home", icon: Home },
  vehicle: { label: "Vehicle", icon: Car },
  education: { label: "Education", icon: GraduationCap },
  medical: { label: "Medical", icon: Stethoscope },
  travel: { label: "Travel", icon: Plane },
  wedding: { label: "Wedding", icon: Sparkles },
  personal: { label: "Personal", icon: Wallet },
  debt_consolidation: { label: "Debt Consolidation", icon: Activity },
};

const BUSINESS_PURPOSES: Record<BusinessPurpose, { label: string; icon: typeof Rocket }> = {
  working_capital: { label: "Working Capital", icon: Wallet },
  expansion: { label: "Expansion", icon: TrendingUp },
  equipment: { label: "Equipment", icon: Wrench },
  inventory: { label: "Inventory", icon: Store },
  startup_seed: { label: "Seed Funding", icon: Rocket },
  acquisition: { label: "Acquisition", icon: Briefcase },
  real_estate: { label: "Commercial Property", icon: Building2 },
  tech_infra: { label: "Tech / Infra", icon: Factory },
};

// Fairness boosts — historically under-served segments
const PERSONAL_BOOST: Record<PersonalEmployment, number> = {
  tier1_corporate: 1.0, tier2_sme: 1.05, govt: 1.0, self_employed: 1.12,
  tier3_informal: 1.22, gig: 1.18, student: 1.15, retired: 1.08,
};
const BUSINESS_BOOST: Record<BusinessType, number> = {
  startup_early: 1.25, startup_growth: 1.10, sme_established: 1.0,
  msme: 1.20, sole_proprietor: 1.15, partnership: 1.05,
};

// Purpose-based rate adjustment (lower = better rate)
const PERSONAL_PURPOSE_RATE: Record<PersonalPurpose, number> = {
  home: -2, vehicle: -1, education: -1.5, medical: -0.5,
  travel: 1.5, wedding: 1, personal: 1, debt_consolidation: 0.5,
};
const BUSINESS_PURPOSE_RATE: Record<BusinessPurpose, number> = {
  working_capital: 0.5, expansion: -0.5, equipment: -1, inventory: 0.5,
  startup_seed: 2, acquisition: 1, real_estate: -1.5, tech_infra: 0,
};

const INR = (n: number) => `₹${n.toLocaleString("en-IN")}`;

function evaluatePersonal(a: PersonalApplicant, applyFairness: boolean): Decision {
  const monthlyIncome = a.income / 12;
  const monthlyPayment = a.loanAmount / a.loanTermMonths;
  const dti = ((a.existingDebt / 12 + monthlyPayment) / Math.max(monthlyIncome, 1)) * 100;
  const ltv = (a.loanAmount / Math.max(a.income, 1)) * 100;

  let raw = 0;
  raw += Math.min(40, (a.creditScore - 500) / 350 * 40);
  raw += Math.max(0, 25 - dti / 2);
  raw += Math.min(15, a.yearsEmployed * 2);
  raw += a.employment === "tier1_corporate" || a.employment === "govt" ? 20 :
         a.employment === "tier2_sme" ? 12 :
         a.employment === "self_employed" ? 10 :
         a.employment === "retired" ? 8 :
         a.employment === "tier3_informal" ? 4 :
         a.employment === "student" ? 3 : 6;

  raw = Math.max(0, Math.min(100, raw));
  const fair = applyFairness ? Math.min(100, raw * PERSONAL_BOOST[a.employment]) : raw;
  const passed = fair >= 60;
  const risk: Decision["riskLevel"] = fair >= 75 ? "low" : fair >= 60 ? "medium" : "high";

  const reasons: string[] = [];
  if (a.creditScore < 600) reasons.push(`Low credit score (${a.creditScore})`);
  if (dti > 45) reasons.push(`High DTI (${dti.toFixed(1)}%)`);
  if (ltv > 80) reasons.push(`High loan-to-income (${ltv.toFixed(1)}%)`);
  if (a.yearsEmployed < 2) reasons.push("Short employment history");
  if (a.creditScore >= 700) reasons.push(`Strong credit (${a.creditScore})`);
  if (dti < 30) reasons.push(`Healthy DTI (${dti.toFixed(1)}%)`);
  if (a.yearsEmployed >= 5) reasons.push(`Stable employment (${a.yearsEmployed} yrs)`);
  reasons.push(`Purpose: ${PERSONAL_PURPOSES[a.purpose].label}`);

  const fairnessNote = applyFairness && PERSONAL_BOOST[a.employment] > 1
    ? `Fairness layer applied: ${PERSONAL_EMPLOYMENT[a.employment].label} historically under-approved by ${Math.round((PERSONAL_BOOST[a.employment] - 1) * 100)}%. Bias-corrected score reflects true repayment capability.`
    : "Standard evaluation — no fairness correction needed.";

  const recommendedAmount = passed ? a.loanAmount : Math.round(a.loanAmount * (fair / 60) / 1000) * 1000;
  const recommendedRate = +(10.5 + (100 - fair) * 0.12 + PERSONAL_PURPOSE_RATE[a.purpose]).toFixed(2);

  return {
    approved: passed, fairnessAdjusted: applyFairness && fair !== raw,
    rawScore: +raw.toFixed(1), fairScore: +fair.toFixed(1), riskLevel: risk,
    dti: +dti.toFixed(1), ltv: +ltv.toFixed(1), reasons: reasons.slice(0, 5),
    recommendedAmount, recommendedRate, fairnessNote,
  };
}

function evaluateBusiness(a: BusinessApplicant, applyFairness: boolean): Decision {
  const monthlyRevenue = a.annualRevenue / 12;
  const monthlyPayment = a.loanAmount / a.loanTermMonths;
  const dti = ((a.existingDebt / 12 + monthlyPayment) / Math.max(monthlyRevenue, 1)) * 100;
  const ltv = (a.loanAmount / Math.max(a.annualRevenue, 1)) * 100;

  let raw = 0;
  raw += Math.min(35, (a.creditScore - 500) / 350 * 35);
  raw += Math.max(0, 25 - dti / 2);
  raw += Math.min(20, a.yearsInBusiness * 3);
  raw += Math.min(10, a.employees / 5);
  raw += a.businessType === "sme_established" ? 10 :
         a.businessType === "startup_growth" || a.businessType === "partnership" ? 7 :
         a.businessType === "msme" || a.businessType === "sole_proprietor" ? 5 : 3;

  raw = Math.max(0, Math.min(100, raw));
  const fair = applyFairness ? Math.min(100, raw * BUSINESS_BOOST[a.businessType]) : raw;
  const passed = fair >= 58; // slightly lower bar for business
  const risk: Decision["riskLevel"] = fair >= 75 ? "low" : fair >= 58 ? "medium" : "high";

  const reasons: string[] = [];
  if (a.creditScore < 650) reasons.push(`Low business credit (${a.creditScore})`);
  if (dti > 50) reasons.push(`High debt-service ratio (${dti.toFixed(1)}%)`);
  if (ltv > 100) reasons.push(`Loan exceeds annual revenue (${ltv.toFixed(1)}%)`);
  if (a.yearsInBusiness < 2) reasons.push("Early-stage business");
  if (a.creditScore >= 720) reasons.push(`Strong business credit (${a.creditScore})`);
  if (a.yearsInBusiness >= 5) reasons.push(`Established (${a.yearsInBusiness} yrs)`);
  if (a.employees >= 10) reasons.push(`Workforce: ${a.employees} employees`);
  reasons.push(`Purpose: ${BUSINESS_PURPOSES[a.purpose].label}`);

  const fairnessNote = applyFairness && BUSINESS_BOOST[a.businessType] > 1
    ? `Fairness layer applied: ${BUSINESS_TYPES[a.businessType].label} historically under-served by traditional lenders by ${Math.round((BUSINESS_BOOST[a.businessType] - 1) * 100)}%. Bias correction unlocks growth capital.`
    : "Standard evaluation — established business segment.";

  const recommendedAmount = passed ? a.loanAmount : Math.round(a.loanAmount * (fair / 58) / 10000) * 10000;
  const recommendedRate = +(11 + (100 - fair) * 0.13 + BUSINESS_PURPOSE_RATE[a.purpose]).toFixed(2);

  return {
    approved: passed, fairnessAdjusted: applyFairness && fair !== raw,
    rawScore: +raw.toFixed(1), fairScore: +fair.toFixed(1), riskLevel: risk,
    dti: +dti.toFixed(1), ltv: +ltv.toFixed(1), reasons: reasons.slice(0, 5),
    recommendedAmount, recommendedRate, fairnessNote,
  };
}

const DEFAULT_PERSONAL: PersonalApplicant = {
  category: "personal", name: "", age: 32, income: 1200000, loanAmount: 800000,
  loanTermMonths: 36, creditScore: 720, existingDebt: 60000,
  employment: "tier2_sme", yearsEmployed: 4, purpose: "home",
};
const DEFAULT_BUSINESS: BusinessApplicant = {
  category: "business", name: "", yearsInBusiness: 3, annualRevenue: 8000000,
  loanAmount: 2500000, loanTermMonths: 48, creditScore: 700, existingDebt: 200000,
  businessType: "startup_growth", employees: 12, purpose: "expansion",
};

export default function LoanApprovalSystem() {
  const [category, setCategory] = useState<LoanCategory>("personal");
  const [personal, setPersonal] = useState<PersonalApplicant>(DEFAULT_PERSONAL);
  const [business, setBusiness] = useState<BusinessApplicant>(DEFAULT_BUSINESS);
  const [applyFairness, setApplyFairness] = useState(true);
  const [submitted, setSubmitted] = useState(false);

  const applicant: ApplicantInput = category === "personal" ? personal : business;
  const decision = useMemo(
    () => category === "personal" ? evaluatePersonal(personal, applyFairness) : evaluateBusiness(business, applyFairness),
    [category, personal, business, applyFairness]
  );
  const rawDecision = useMemo(
    () => category === "personal" ? evaluatePersonal(personal, false) : evaluateBusiness(business, false),
    [category, personal, business]
  );

  const updateP = <K extends keyof PersonalApplicant>(k: K, v: PersonalApplicant[K]) =>
    setPersonal((p) => ({ ...p, [k]: v }));
  const updateB = <K extends keyof BusinessApplicant>(k: K, v: BusinessApplicant[K]) =>
    setBusiness((p) => ({ ...p, [k]: v }));

  const handleReset = () => {
    setPersonal(DEFAULT_PERSONAL);
    setBusiness(DEFAULT_BUSINESS);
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
              Fair credit decisioning across personal and business loan segments — INR-based.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={handleReset} className="gap-2 btn-press">
            <RotateCcw size={14} /> Reset
          </Button>
        </div>
      </ScrollReveal>

      <Tabs value={category} onValueChange={(v) => { setCategory(v as LoanCategory); setSubmitted(false); }}>
        <TabsList className="grid w-full sm:w-auto grid-cols-2 sm:inline-grid">
          <TabsTrigger value="personal" className="gap-2"><User size={14} /> Personal Loan</TabsTrigger>
          <TabsTrigger value="business" className="gap-2"><Rocket size={14} /> Business / Startup Loan</TabsTrigger>
        </TabsList>

        <TabsContent value={category} className="mt-5">
          <div className="grid lg:grid-cols-[1fr_1.1fr] gap-5">
            {/* FORM */}
            <ScrollReveal direction="left">
              <div className="glass-card p-6 space-y-4">
                <h5 className="font-bold text-sm flex items-center gap-2 mb-2">
                  <Calculator size={16} className="text-primary" />
                  {category === "personal" ? "Personal Loan Application" : "Business Loan Application"}
                </h5>

                {category === "personal" ? (
                  <div className="grid grid-cols-2 gap-3">
                    <div className="col-span-2 space-y-1.5">
                      <Label className="text-xs">Applicant Name</Label>
                      <Input value={personal.name} onChange={(e) => updateP("name", e.target.value)} placeholder="e.g., Priya Sharma" />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Age</Label>
                      <Input type="number" min={18} max={75} value={personal.age} onChange={(e) => updateP("age", +e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Annual Income (₹)</Label>
                      <Input type="number" min={0} value={personal.income} onChange={(e) => updateP("income", +e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Loan Amount (₹)</Label>
                      <Input type="number" min={10000} value={personal.loanAmount} onChange={(e) => updateP("loanAmount", +e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Term (months)</Label>
                      <Input type="number" min={6} max={360} value={personal.loanTermMonths} onChange={(e) => updateP("loanTermMonths", +e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Credit Score (300-850)</Label>
                      <Input type="number" min={300} max={850} value={personal.creditScore} onChange={(e) => updateP("creditScore", +e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Existing Debt (₹/yr)</Label>
                      <Input type="number" min={0} value={personal.existingDebt} onChange={(e) => updateP("existingDebt", +e.target.value)} />
                    </div>

                    <div className="col-span-2 space-y-2">
                      <Label className="text-xs">Employment Type</Label>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {(Object.keys(PERSONAL_EMPLOYMENT) as PersonalEmployment[]).map((e) => {
                          const cfg = PERSONAL_EMPLOYMENT[e];
                          const Icon = cfg.icon;
                          const selected = personal.employment === e;
                          return (
                            <button
                              key={e}
                              onClick={() => updateP("employment", e)}
                              className={`p-2.5 text-left rounded-lg border transition-all hover:-translate-y-0.5 active:scale-95 ${
                                selected
                                  ? "bg-primary/15 border-primary/50 shadow-sm shadow-primary/20"
                                  : "bg-secondary/30 border-border/50 hover:border-primary/30"
                              }`}
                            >
                              <Icon size={14} className={selected ? "text-primary mb-1" : "text-muted-foreground mb-1"} />
                              <div className={`text-[11px] font-semibold leading-tight ${selected ? "text-primary" : "text-foreground"}`}>
                                {cfg.label}
                              </div>
                              <div className="text-[9px] text-muted-foreground leading-tight mt-0.5">{cfg.desc}</div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <Label className="text-xs">Years Employed</Label>
                      <Input type="number" min={0} max={50} value={personal.yearsEmployed} onChange={(e) => updateP("yearsEmployed", +e.target.value)} />
                    </div>

                    <div className="col-span-2 space-y-2">
                      <Label className="text-xs">Loan Purpose</Label>
                      <div className="grid grid-cols-4 gap-2">
                        {(Object.keys(PERSONAL_PURPOSES) as PersonalPurpose[]).map((p) => {
                          const cfg = PERSONAL_PURPOSES[p];
                          const Icon = cfg.icon;
                          const selected = personal.purpose === p;
                          return (
                            <button
                              key={p}
                              onClick={() => updateP("purpose", p)}
                              className={`p-2 rounded-md border text-center transition-all hover:-translate-y-0.5 active:scale-95 ${
                                selected
                                  ? "bg-accent/15 border-accent/50 text-accent"
                                  : "bg-secondary/30 border-border/50 text-muted-foreground hover:border-accent/30"
                              }`}
                            >
                              <Icon size={14} className="mx-auto mb-0.5" />
                              <div className="text-[10px] font-medium">{cfg.label}</div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-3">
                    <div className="col-span-2 space-y-1.5">
                      <Label className="text-xs">Business Name</Label>
                      <Input value={business.name} onChange={(e) => updateB("name", e.target.value)} placeholder="e.g., Acme Tech Pvt Ltd" />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Years in Business</Label>
                      <Input type="number" min={0} max={100} value={business.yearsInBusiness} onChange={(e) => updateB("yearsInBusiness", +e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Annual Revenue (₹)</Label>
                      <Input type="number" min={0} value={business.annualRevenue} onChange={(e) => updateB("annualRevenue", +e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Loan Amount (₹)</Label>
                      <Input type="number" min={50000} value={business.loanAmount} onChange={(e) => updateB("loanAmount", +e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Term (months)</Label>
                      <Input type="number" min={6} max={360} value={business.loanTermMonths} onChange={(e) => updateB("loanTermMonths", +e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Business Credit Score</Label>
                      <Input type="number" min={300} max={850} value={business.creditScore} onChange={(e) => updateB("creditScore", +e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label className="text-xs">Existing Debt (₹/yr)</Label>
                      <Input type="number" min={0} value={business.existingDebt} onChange={(e) => updateB("existingDebt", +e.target.value)} />
                    </div>
                    <div className="col-span-2 space-y-1.5">
                      <Label className="text-xs">Number of Employees</Label>
                      <Input type="number" min={1} value={business.employees} onChange={(e) => updateB("employees", +e.target.value)} />
                    </div>

                    <div className="col-span-2 space-y-2">
                      <Label className="text-xs">Business Type</Label>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                        {(Object.keys(BUSINESS_TYPES) as BusinessType[]).map((b) => {
                          const cfg = BUSINESS_TYPES[b];
                          const Icon = cfg.icon;
                          const selected = business.businessType === b;
                          return (
                            <button
                              key={b}
                              onClick={() => updateB("businessType", b)}
                              className={`p-2.5 text-left rounded-lg border transition-all hover:-translate-y-0.5 active:scale-95 ${
                                selected
                                  ? "bg-primary/15 border-primary/50 shadow-sm shadow-primary/20"
                                  : "bg-secondary/30 border-border/50 hover:border-primary/30"
                              }`}
                            >
                              <Icon size={14} className={selected ? "text-primary mb-1" : "text-muted-foreground mb-1"} />
                              <div className={`text-[11px] font-semibold leading-tight ${selected ? "text-primary" : "text-foreground"}`}>
                                {cfg.label}
                              </div>
                              <div className="text-[9px] text-muted-foreground leading-tight mt-0.5">{cfg.desc}</div>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="col-span-2 space-y-2">
                      <Label className="text-xs">Loan Purpose</Label>
                      <div className="grid grid-cols-4 gap-2">
                        {(Object.keys(BUSINESS_PURPOSES) as BusinessPurpose[]).map((p) => {
                          const cfg = BUSINESS_PURPOSES[p];
                          const Icon = cfg.icon;
                          const selected = business.purpose === p;
                          return (
                            <button
                              key={p}
                              onClick={() => updateB("purpose", p)}
                              className={`p-2 rounded-md border text-center transition-all hover:-translate-y-0.5 active:scale-95 ${
                                selected
                                  ? "bg-accent/15 border-accent/50 text-accent"
                                  : "bg-secondary/30 border-border/50 text-muted-foreground hover:border-accent/30"
                              }`}
                            >
                              <Icon size={14} className="mx-auto mb-0.5" />
                              <div className="text-[10px] font-medium leading-tight">{cfg.label}</div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                )}

                <div className="flex items-center justify-between pt-3 border-t border-border/50">
                  <button
                    onClick={() => setApplyFairness(!applyFairness)}
                    className={`text-xs px-3 py-1.5 rounded-md font-medium border transition-all btn-press ${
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

            {/* DECISION */}
            <ScrollReveal direction="right">
              <div className={`glass-card p-6 space-y-4 transition-all ${submitted ? "border-primary/30" : "opacity-90"}`}>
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

                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { label: "DTI", value: `${decision.dti}%`, ok: decision.dti < 45 },
                        { label: category === "personal" ? "LTV" : "L/Rev", value: `${decision.ltv}%`, ok: decision.ltv < (category === "personal" ? 80 : 100) },
                        { label: "Rate", value: `${decision.recommendedRate}%`, ok: true },
                      ].map((m) => (
                        <div key={m.label} className="bg-secondary/30 rounded-md p-2.5 text-center border border-border/40">
                          <div className="text-[10px] uppercase text-muted-foreground">{m.label}</div>
                          <div className={`text-sm font-bold ${m.ok ? "text-foreground" : "text-warning"}`}>{m.value}</div>
                        </div>
                      ))}
                    </div>

                    <div className="space-y-1.5">
                      <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">Key Factors</div>
                      {decision.reasons.map((r) => (
                        <div key={r} className="flex items-start gap-2 text-xs text-muted-foreground">
                          <Activity size={11} className="text-primary mt-0.5 shrink-0" /> {r}
                        </div>
                      ))}
                    </div>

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
                          <div className="text-base font-bold text-accent">{INR(decision.recommendedAmount)}</div>
                        </div>
                        <div>
                          <div className="text-[10px] uppercase text-muted-foreground">Interest Rate (APR)</div>
                          <div className="text-base font-bold">{decision.recommendedRate}%</div>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            </ScrollReveal>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
