import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine } from "recharts";
import { useTranslation } from "react-i18next";
import { DomainConfig, getFairnessData } from "@/data/biasData";
import type { HealthcarePredictResponse } from "@/types/healthcare";
import { HEALTHCARE_SKIN_TYPES } from "@/types/healthcare";

interface Props {
  domain: DomainConfig;
  healthcarePrediction?: HealthcarePredictResponse | null;
}

export default function FairnessPanel({ domain, healthcarePrediction }: Props) {
  const { t } = useTranslation();
  const data =
    domain.id === "healthcare" && healthcarePrediction
      ? HEALTHCARE_SKIN_TYPES.map((type) => ({
          name: type,
          fnr: +((healthcarePrediction.fairness.FNR[type] ?? 0) * 100).toFixed(1),
          mitigatedFnr: +((healthcarePrediction.fairness.FNR[type] ?? 0) * 70).toFixed(1),
        }))
      : getFairnessData(domain);
  const maxFNR = Math.max(...data.map((d) => d.fnr));
  const minFNR = Math.min(...data.map((d) => d.fnr));
  const disparity =
    domain.id === "healthcare" && healthcarePrediction
      ? (healthcarePrediction.fairness.disparity * 100).toFixed(1)
      : (maxFNR - minFNR).toFixed(1);

  return (
    <div className="glass-card p-6 animate-slide-up" style={{ animationDelay: "0.1s" }}>
      <div className="flex items-center gap-2 mb-1">
        <div className="w-2 h-2 rounded-full bg-warning" />
        <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          {t("fairness.step")}
        </h3>
      </div>
      <h2 className="text-lg font-bold text-foreground mb-1">{domain.metricLabel}</h2>
      <p className="text-xs text-muted-foreground mb-4">
        {t("fairness.disparity")}: <span className="text-warning font-semibold">{disparity}%</span> {t("fairness.betweenGroups")}
      </p>

      <ResponsiveContainer width="100%" height={260}>
        <BarChart data={data} barCategoryGap="20%">
          <CartesianGrid strokeDasharray="3 3" stroke="hsl(220, 14%, 18%)" vertical={false} />
          <XAxis dataKey="name" tick={{ fill: "hsl(215, 15%, 55%)", fontSize: 11 }} axisLine={{ stroke: "hsl(220, 14%, 18%)" }} tickLine={false} />
          <YAxis tick={{ fill: "hsl(215, 15%, 55%)", fontSize: 11 }} axisLine={false} tickLine={false} unit="%" domain={[0, 100]} />
          <Tooltip contentStyle={{ backgroundColor: "hsl(220, 18%, 12%)", border: "1px solid hsl(220, 14%, 22%)", borderRadius: "8px", color: "hsl(210, 20%, 95%)", fontSize: "13px" }} formatter={(value: number) => [`${value}%`, "FNR"]} />
          <ReferenceLine y={20} stroke="hsl(160, 84%, 39%)" strokeDasharray="6 3" label={{ value: `${t("fairness.target")}: 20%`, fill: "hsl(160, 84%, 39%)", fontSize: 10, position: "right" }} />
          <Bar dataKey="fnr" fill="hsl(0, 72%, 51%)" radius={[4, 4, 0, 0]} name="FNR" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
