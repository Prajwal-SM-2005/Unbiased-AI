import { DomainConfig, getTotalSamples, getMinorityRatio, getFNR, getMitigatedFNR } from "@/data/biasData";
import { Database, Users, AlertTriangle, Shield } from "lucide-react";

interface Props {
  domain: DomainConfig;
  mitigated: boolean;
}

export default function StatsBar({ domain, mitigated }: Props) {
  const total = getTotalSamples(domain);
  const ratio = getMinorityRatio(domain);
  const worstGroup = domain.groups.reduce((a, b) => (getFNR(a) > getFNR(b) ? a : b));
  const worstFNR = mitigated ? getMitigatedFNR(worstGroup) : getFNR(worstGroup);

  const stats = [
    { label: "Total Samples", value: total.toLocaleString(), icon: Database, color: "text-primary" },
    { label: "Groups Analyzed", value: domain.groups.length.toString(), icon: Users, color: "text-chart-4" },
    { label: "Minority Ratio", value: `${(ratio * 100).toFixed(1)}%`, icon: AlertTriangle, color: ratio < 0.25 ? "text-warning" : "text-success" },
    { label: `Worst FNR${mitigated ? " (Fixed)" : ""}`, value: `${(worstFNR * 100).toFixed(0)}%`, icon: Shield, color: mitigated ? "text-success" : "text-destructive" },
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
