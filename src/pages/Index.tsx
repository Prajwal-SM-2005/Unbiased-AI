import { useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Domain, domains } from "@/data/biasData";
import DomainSelector from "@/components/DomainSelector";
import StatsBar from "@/components/StatsBar";
import RepresentationPanel from "@/components/RepresentationPanel";
import FairnessPanel from "@/components/FairnessPanel";
import MitigationPanel from "@/components/MitigationPanel";
import CsvUploader from "@/components/CsvUploader";
import AuditTrailPanel from "@/components/AuditTrailPanel";
import AlertsPanel from "@/components/AlertsPanel";
import ModelVersionPanel from "@/components/ModelVersionPanel";
import JobScreeningDemo from "@/components/JobScreeningDemo";
import UserMenu from "@/components/UserMenu";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import { logAuditEvent } from "@/hooks/useAuditLog";
import { Shield, Home, FileSearch } from "lucide-react";

export default function Index() {
  const { t } = useTranslation();
  const [selectedDomain, setSelectedDomain] = useState<Domain>("healthcare");
  const [mitigated, setMitigated] = useState(false);

  const domain = domains[selectedDomain];

  const handleDomainChange = (d: Domain) => {
    setSelectedDomain(d);
    setMitigated(false);
  };

  const handleMitigate = async () => {
    setMitigated(true);
    await logAuditEvent("mitigation_applied", "domain", undefined, {
      domain: selectedDomain,
      method: "threshold_calibration",
    });
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border/50 bg-card/50 backdrop-blur-md sticky top-0 z-50">
        <div className="container max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-primary/15 flex items-center justify-center glow-primary">
              <Shield className="text-primary" size={20} />
            </div>
            <div>
              <h1 className="text-lg font-bold text-foreground tracking-tight">{t("header.title")}</h1>
              <p className="text-xs text-muted-foreground">{t("header.subtitle")}</p>
            </div>
          </div>
          <div className="flex items-center gap-4">
            <Link to="/" className="flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground transition-colors">
              <Home size={14} /> Home
            </Link>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <span className="w-2 h-2 rounded-full bg-accent animate-pulse" />
              {t("header.auditActive")}
            </div>
            <LanguageSwitcher />
            <UserMenu />
          </div>
        </div>
      </header>

      <main className="container max-w-7xl mx-auto px-6 py-8 space-y-6">
        <div className="animate-fade-in">
          <h2 className="text-3xl font-extrabold gradient-text-primary mb-2">
            {t("hero.title")}
          </h2>
          <p className="text-sm text-muted-foreground max-w-2xl">
            {t("hero.description")}
          </p>
        </div>

        <DomainSelector selected={selectedDomain} onSelect={handleDomainChange} />

        <div className="glass-card px-5 py-3 text-sm text-muted-foreground border-l-2 border-primary/50">
          {domain.description}
        </div>

        <CsvUploader domain={selectedDomain} />

        <StatsBar domain={domain} mitigated={mitigated} />

        <div className="grid grid-cols-2 gap-6">
          <RepresentationPanel domain={domain} />
          <FairnessPanel domain={domain} />
        </div>

        <MitigationPanel domain={domain} mitigated={mitigated} onMitigate={handleMitigate} />

        <div className="grid grid-cols-2 gap-6">
          <ModelVersionPanel domain={selectedDomain} />
          <AlertsPanel />
        </div>

        <AuditTrailPanel />

        {/* AI Resume Screener */}
        <div className="glass-card p-6">
          <div className="flex items-center gap-2 mb-4">
            <FileSearch size={20} className="text-primary" />
            <h3 className="text-lg font-bold">AI Resume Screener — Bias Detection</h3>
          </div>
          <JobScreeningDemo />
        </div>

        <div className="glass-card p-4 flex items-center justify-between text-xs text-muted-foreground">
          <span>{t("footer.sensitiveAttr")}: <span className="text-foreground font-medium">{domain.sensitiveAttribute}</span></span>
          <span>{t("footer.pipeline")}</span>
          <span>{t("footer.framework")}</span>
        </div>
      </main>
    </div>
  );
}
