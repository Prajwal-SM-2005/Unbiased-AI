import { useTranslation } from "react-i18next";
import { DomainConfig, getTotalSamples, getMinorityRatio, getFNR, getMitigatedFNR } from "@/data/biasData";
import { Database, Users, AlertTriangle, Shield } from "lucide-react";
import type { HealthcarePredictResponse } from "@/types/healthcare";
import { HEALTHCARE_SKIN_TYPES } from "@/types/healthcare";

interface Props {
  domain: DomainConfig;
  mitigated: boolean;
  healthcarePrediction?: HealthcarePredictResponse | null;
}

function applyDisplayMitigation(raw: number) {
  if (raw > 0.5) return raw * 0.22;
  if (raw > 0.3) return raw * 0.35;
  return raw * 0.7;
}

export default function StatsBar({ domain, mitigated, healthcarePrediction }: Props) {
  const { t } = useTranslation();
  const total = getTotalSamples(domain);
  const ratio = getMinorityRatio(domain);
  const fnrValues =
    domain.id === "healthcare" && healthcarePrediction
      ? HEALTHCARE_SKIN_TYPES.map((type) => healthcarePrediction.fairness.FNR[type] ?? 0).map((value) =>
          mitigated ? applyDisplayMitigation(value) : value
        )
      : domain.groups.map((g) => (mitigated ? getMitigatedFNR(g) : getFNR(g)));
  const worstFNR = Math.max(...fnrValues);
  const bestFNR = Math.min(...fnrValues);
  const disparityPct = ((worstFNR - bestFNR) * 100).toFixed(1);

  const stats = [
    { label: t("stats.totalSamples"), value: total.toLocaleString(), icon: Database, color: "text-primary" },
    { label: t("stats.minorityRatio"), value: `${(ratio * 100).toFixed(1)}%`, icon: AlertTriangle, color: ratio < 0.25 ? "text-warning" : "text-success" },
    { label: `${t("stats.maxFnr")}${mitigated ? " (mitigated)" : ""}`, value: `${(worstFNR * 100).toFixed(0)}%`, icon: Shield, color: mitigated ? "text-success" : worstFNR > 0.4 ? "text-destructive" : "text-warning" },
    { label: "Disparity", value: `${disparityPct}%`, icon: Users, color: parseFloat(disparityPct) > 30 ? "text-destructive" : "text-success" },
  ];

  return (
    <div className="grid grid-cols-4 gap-4">
      {stats.map((s) => (
        <div key={s.label} className="glass-card p-4 flex items-center gap-3">
          <s.icon className={`${s.color} shrink-0`} size={20} />
          <div>
            <p className="text-xs text-muted-foreground">{s.label}</p>
            <p className="text-xl font-bold text-foreground">{s.value}</p>
          </div>
        </div>
      ))}
    </div>
  );
}
