import { useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  Shield, ArrowRight, CheckCircle, BarChart3, FileSearch, Lock,
  Users, Building2, Zap, Globe, ChevronDown, Menu, X,
  Brain, Scale, AlertTriangle, TrendingUp, FileText, Cpu
} from "lucide-react";
import LanguageSwitcher from "@/components/LanguageSwitcher";

export default function Homepage() {
  const { t } = useTranslation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
    setMobileOpen(false);
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      {/* Navbar */}
      <nav className="fixed top-0 w-full z-50 border-b border-border/50 bg-background/80 backdrop-blur-xl">
        <div className="container max-w-7xl mx-auto px-4 sm:px-6">
          <div className="flex items-center justify-between h-16">
            <Link to="/" className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-primary/15 flex items-center justify-center">
                <Shield className="text-primary" size={20} />
              </div>
              <span className="text-lg font-bold tracking-tight">UAIDS</span>
            </Link>

            {/* Desktop Nav */}
            <div className="hidden md:flex items-center gap-1">
              {["services", "about", "features", "pricing"].map((s) => (
                <button key={s} onClick={() => scrollTo(s)}
                  className="px-3 py-2 text-sm text-muted-foreground hover:text-foreground transition-colors rounded-md hover:bg-secondary capitalize">
                  {t(`home.nav.${s}`)}
                </button>
              ))}
            </div>

            <div className="hidden md:flex items-center gap-3">
              <LanguageSwitcher />
              <Link to="/auth" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
                {t("home.nav.login")}
              </Link>
              <Link to="/auth?tab=corporate"
                className="px-4 py-2 text-sm font-medium bg-primary text-primary-foreground rounded-lg hover:bg-primary/90 transition-colors flex items-center gap-1.5">
                <Building2 size={15} />
                {t("home.nav.corporate")}
              </Link>
            </div>

            {/* Mobile Toggle */}
            <button className="md:hidden p-2 text-muted-foreground" onClick={() => setMobileOpen(!mobileOpen)}>
              {mobileOpen ? <X size={22} /> : <Menu size={22} />}
            </button>
          </div>

          {/* Mobile Menu */}
          {mobileOpen && (
            <div className="md:hidden border-t border-border/50 py-4 space-y-2 animate-fade-in">
              {["services", "about", "features", "pricing"].map((s) => (
                <button key={s} onClick={() => scrollTo(s)}
                  className="block w-full text-left px-3 py-2 text-sm text-muted-foreground hover:text-foreground transition-colors rounded-md hover:bg-secondary capitalize">
                  {t(`home.nav.${s}`)}
                </button>
              ))}
              <div className="pt-2 border-t border-border/50 space-y-2">
                <LanguageSwitcher />
                <Link to="/auth" className="block px-3 py-2 text-sm text-muted-foreground hover:text-foreground">
                  {t("home.nav.login")}
                </Link>
                <Link to="/auth?tab=corporate"
                  className="block px-3 py-2 text-sm font-medium bg-primary text-primary-foreground rounded-lg text-center">
                  <Building2 size={15} className="inline mr-1.5" />{t("home.nav.corporate")}
                </Link>
              </div>
            </div>
          )}
        </div>
      </nav>

      {/* Hero */}
      <section className="pt-32 pb-20 px-4 sm:px-6">
        <div className="container max-w-7xl mx-auto text-center">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-medium mb-6">
            <Zap size={14} /> {t("home.hero.badge")}
          </div>
          <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight mb-6 leading-tight">
            <span className="gradient-text-primary">{t("home.hero.title1")}</span>
            <br />
            <span className="text-foreground">{t("home.hero.title2")}</span>
          </h1>
          <p className="text-muted-foreground text-base sm:text-lg max-w-2xl mx-auto mb-10">
            {t("home.hero.description")}
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link to="/auth"
              className="w-full sm:w-auto px-6 py-3 bg-primary text-primary-foreground rounded-lg font-medium hover:bg-primary/90 transition-colors flex items-center justify-center gap-2">
              {t("home.hero.getStarted")} <ArrowRight size={18} />
            </Link>
            <button onClick={() => scrollTo("services")}
              className="w-full sm:w-auto px-6 py-3 border border-border text-foreground rounded-lg font-medium hover:bg-secondary transition-colors flex items-center justify-center gap-2">
              {t("home.hero.learnMore")} <ChevronDown size={18} />
            </button>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-16 max-w-3xl mx-auto">
            {[
              { val: "3+", label: t("home.hero.stat1") },
              { val: "99.9%", label: t("home.hero.stat2") },
              { val: "24/7", label: t("home.hero.stat3") },
              { val: "7yr", label: t("home.hero.stat4") },
            ].map((s) => (
              <div key={s.label} className="glass-card p-4 text-center">
                <div className="text-2xl font-bold text-primary">{s.val}</div>
                <div className="text-xs text-muted-foreground mt-1">{s.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Services */}
      <section id="services" className="py-20 px-4 sm:px-6 bg-card/30">
        <div className="container max-w-7xl mx-auto">
          <div className="text-center mb-14">
            <h2 className="text-3xl sm:text-4xl font-extrabold mb-3">{t("home.services.title")}</h2>
            <p className="text-muted-foreground max-w-xl mx-auto">{t("home.services.subtitle")}</p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              { icon: Brain, title: t("home.services.detect.title"), desc: t("home.services.detect.desc"), color: "text-primary" },
              { icon: Scale, title: t("home.services.measure.title"), desc: t("home.services.measure.desc"), color: "text-accent" },
              { icon: AlertTriangle, title: t("home.services.mitigate.title"), desc: t("home.services.mitigate.desc"), color: "text-warning" },
              { icon: TrendingUp, title: t("home.services.monitor.title"), desc: t("home.services.monitor.desc"), color: "text-chart-4" },
              { icon: FileText, title: t("home.services.compliance.title"), desc: t("home.services.compliance.desc"), color: "text-accent" },
              { icon: Cpu, title: t("home.services.api.title"), desc: t("home.services.api.desc"), color: "text-primary" },
            ].map((s) => (
              <div key={s.title} className="glass-card p-6 hover:border-primary/30 transition-all group">
                <s.icon className={`${s.color} mb-4`} size={28} />
                <h3 className="text-lg font-semibold mb-2">{s.title}</h3>
                <p className="text-sm text-muted-foreground leading-relaxed">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* About */}
      <section id="about" className="py-20 px-4 sm:px-6">
        <div className="container max-w-7xl mx-auto">
          <div className="grid lg:grid-cols-2 gap-12 items-center">
            <div>
              <h2 className="text-3xl sm:text-4xl font-extrabold mb-6">{t("home.about.title")}</h2>
              <p className="text-muted-foreground mb-6 leading-relaxed">{t("home.about.desc1")}</p>
              <p className="text-muted-foreground mb-8 leading-relaxed">{t("home.about.desc2")}</p>
              <div className="space-y-3">
                {[t("home.about.point1"), t("home.about.point2"), t("home.about.point3"), t("home.about.point4")].map((p) => (
                  <div key={p} className="flex items-start gap-2.5">
                    <CheckCircle size={18} className="text-accent mt-0.5 shrink-0" />
                    <span className="text-sm">{p}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="glass-card p-8 space-y-6">
              <h3 className="text-xl font-bold mb-2">{t("home.about.pipeline")}</h3>
              {[
                { step: "01", label: t("home.about.step1"), icon: FileSearch },
                { step: "02", label: t("home.about.step2"), icon: BarChart3 },
                { step: "03", label: t("home.about.step3"), icon: Shield },
                { step: "04", label: t("home.about.step4"), icon: Lock },
              ].map((s) => (
                <div key={s.step} className="flex items-center gap-4 group">
                  <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center text-primary font-bold text-sm shrink-0">
                    {s.step}
                  </div>
                  <div className="flex-1 text-sm font-medium">{s.label}</div>
                  <s.icon size={18} className="text-muted-foreground" />
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Features / Two-Phase */}
      <section id="features" className="py-20 px-4 sm:px-6 bg-card/30">
        <div className="container max-w-7xl mx-auto">
          <div className="text-center mb-14">
            <h2 className="text-3xl sm:text-4xl font-extrabold mb-3">{t("home.features.title")}</h2>
            <p className="text-muted-foreground max-w-xl mx-auto">{t("home.features.subtitle")}</p>
          </div>
          <div className="grid md:grid-cols-2 gap-8">
            {/* Solo */}
            <div className="glass-card p-8 border-primary/20">
              <div className="flex items-center gap-3 mb-6">
                <Users size={24} className="text-primary" />
                <div>
                  <h3 className="text-xl font-bold">{t("home.features.solo.title")}</h3>
                  <p className="text-xs text-muted-foreground">{t("home.features.solo.subtitle")}</p>
                </div>
              </div>
              <ul className="space-y-3">
                {[1,2,3,4,5,6].map((i) => (
                  <li key={i} className="flex items-start gap-2 text-sm">
                    <CheckCircle size={16} className="text-primary mt-0.5 shrink-0" />
                    <span>{t(`home.features.solo.f${i}`)}</span>
                  </li>
                ))}
              </ul>
              <Link to="/auth"
                className="mt-6 block w-full text-center py-2.5 border border-primary text-primary rounded-lg font-medium text-sm hover:bg-primary/10 transition-colors">
                {t("home.features.solo.cta")}
              </Link>
            </div>

            {/* Corporate */}
            <div className="glass-card p-8 border-accent/20 relative overflow-hidden">
              <div className="absolute top-3 right-3 px-2 py-0.5 text-[10px] font-bold uppercase bg-accent/15 text-accent rounded-full">
                {t("home.features.corp.badge")}
              </div>
              <div className="flex items-center gap-3 mb-6">
                <Building2 size={24} className="text-accent" />
                <div>
                  <h3 className="text-xl font-bold">{t("home.features.corp.title")}</h3>
                  <p className="text-xs text-muted-foreground">{t("home.features.corp.subtitle")}</p>
                </div>
              </div>
              <ul className="space-y-3">
                {[1,2,3,4,5,6].map((i) => (
                  <li key={i} className="flex items-start gap-2 text-sm">
                    <CheckCircle size={16} className="text-accent mt-0.5 shrink-0" />
                    <span>{t(`home.features.corp.f${i}`)}</span>
                  </li>
                ))}
              </ul>
              <Link to="/auth?tab=corporate"
                className="mt-6 block w-full text-center py-2.5 bg-accent text-accent-foreground rounded-lg font-medium text-sm hover:bg-accent/90 transition-colors">
                {t("home.features.corp.cta")}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Pricing */}
      <section id="pricing" className="py-20 px-4 sm:px-6">
        <div className="container max-w-7xl mx-auto">
          <div className="text-center mb-14">
            <h2 className="text-3xl sm:text-4xl font-extrabold mb-3">{t("home.pricing.title")}</h2>
            <p className="text-muted-foreground max-w-xl mx-auto">{t("home.pricing.subtitle")}</p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6 max-w-5xl mx-auto">
            {/* Free */}
            <div className="glass-card p-6">
              <h3 className="text-lg font-bold">{t("home.pricing.free.name")}</h3>
              <div className="text-3xl font-extrabold my-3 text-primary">$0 <span className="text-sm font-normal text-muted-foreground">/ {t("home.pricing.month")}</span></div>
              <ul className="space-y-2 mb-6">
                {[1,2,3,4,5].map((i) => (
                  <li key={i} className="flex items-center gap-2 text-sm text-muted-foreground">
                    <CheckCircle size={14} className="text-primary shrink-0" />
                    {t(`home.pricing.free.f${i}`)}
                  </li>
                ))}
              </ul>
              <Link to="/auth" className="block w-full text-center py-2.5 border border-border rounded-lg text-sm font-medium hover:bg-secondary transition-colors">
                {t("home.pricing.free.cta")}
              </Link>
            </div>
            {/* Starter */}
            <div className="glass-card p-6 border-primary/30 relative">
              <div className="absolute -top-3 left-1/2 -translate-x-1/2 px-3 py-0.5 bg-primary text-primary-foreground text-[10px] font-bold uppercase rounded-full">
                {t("home.pricing.popular")}
              </div>
              <h3 className="text-lg font-bold">{t("home.pricing.starter.name")}</h3>
              <div className="text-3xl font-extrabold my-3 text-primary">$499 <span className="text-sm font-normal text-muted-foreground">/ {t("home.pricing.month")}</span></div>
              <ul className="space-y-2 mb-6">
                {[1,2,3,4,5].map((i) => (
                  <li key={i} className="flex items-center gap-2 text-sm text-muted-foreground">
                    <CheckCircle size={14} className="text-primary shrink-0" />
                    {t(`home.pricing.starter.f${i}`)}
                  </li>
                ))}
              </ul>
              <Link to="/auth?tab=corporate" className="block w-full text-center py-2.5 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:bg-primary/90 transition-colors">
                {t("home.pricing.starter.cta")}
              </Link>
            </div>
            {/* Enterprise */}
            <div className="glass-card p-6">
              <h3 className="text-lg font-bold">{t("home.pricing.enterprise.name")}</h3>
              <div className="text-3xl font-extrabold my-3 text-accent">{t("home.pricing.enterprise.price")}</div>
              <ul className="space-y-2 mb-6">
                {[1,2,3,4,5].map((i) => (
                  <li key={i} className="flex items-center gap-2 text-sm text-muted-foreground">
                    <CheckCircle size={14} className="text-accent shrink-0" />
                    {t(`home.pricing.enterprise.f${i}`)}
                  </li>
                ))}
              </ul>
              <Link to="/auth?tab=corporate" className="block w-full text-center py-2.5 border border-accent text-accent rounded-lg text-sm font-medium hover:bg-accent/10 transition-colors">
                {t("home.pricing.enterprise.cta")}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="py-20 px-4 sm:px-6 bg-card/30">
        <div className="container max-w-3xl mx-auto text-center">
          <h2 className="text-3xl sm:text-4xl font-extrabold mb-4">{t("home.cta.title")}</h2>
          <p className="text-muted-foreground mb-8">{t("home.cta.desc")}</p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
            <Link to="/auth"
              className="w-full sm:w-auto px-8 py-3 bg-primary text-primary-foreground rounded-lg font-medium hover:bg-primary/90 transition-colors flex items-center justify-center gap-2">
              {t("home.cta.individual")} <ArrowRight size={18} />
            </Link>
            <Link to="/auth?tab=corporate"
              className="w-full sm:w-auto px-8 py-3 bg-accent text-accent-foreground rounded-lg font-medium hover:bg-accent/90 transition-colors flex items-center justify-center gap-2">
              <Building2 size={18} /> {t("home.cta.corporate")}
            </Link>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-border/50 py-12 px-4 sm:px-6">
        <div className="container max-w-7xl mx-auto">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-8 mb-10">
            {/* Brand */}
            <div className="col-span-2 sm:col-span-1">
              <div className="flex items-center gap-2 mb-3">
                <Shield className="text-primary" size={20} />
                <span className="font-bold">UAIDS</span>
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">{t("home.footer.brand")}</p>
            </div>
            {/* Quick Links */}
            <div>
              <h4 className="text-sm font-semibold mb-3">{t("home.footer.quickLinks")}</h4>
              <ul className="space-y-2">
                {["services", "about", "features", "pricing"].map((s) => (
                  <li key={s}>
                    <button onClick={() => scrollTo(s)} className="text-xs text-muted-foreground hover:text-foreground transition-colors capitalize">
                      {t(`home.nav.${s}`)}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
            {/* Services */}
            <div>
              <h4 className="text-sm font-semibold mb-3">{t("home.footer.services")}</h4>
              <ul className="space-y-2 text-xs text-muted-foreground">
                <li>{t("home.services.detect.title")}</li>
                <li>{t("home.services.measure.title")}</li>
                <li>{t("home.services.mitigate.title")}</li>
                <li>{t("home.services.compliance.title")}</li>
              </ul>
            </div>
            {/* Corporate */}
            <div>
              <h4 className="text-sm font-semibold mb-3">{t("home.footer.corporate")}</h4>
              <ul className="space-y-2">
                <li>
                  <Link to="/auth?tab=corporate" className="text-xs text-muted-foreground hover:text-foreground transition-colors">
                    {t("home.nav.corporate")}
                  </Link>
                </li>
                <li>
                  <Link to="/auth" className="text-xs text-muted-foreground hover:text-foreground transition-colors">
                    {t("home.nav.login")}
                  </Link>
                </li>
              </ul>
            </div>
          </div>
          <div className="border-t border-border/50 pt-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-muted-foreground">
            <span>© {new Date().getFullYear()} UAIDS. {t("home.footer.rights")}</span>
            <span>{t("home.footer.tagline")}</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
