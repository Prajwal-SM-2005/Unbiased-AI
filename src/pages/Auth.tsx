import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { Shield, Mail, Lock, User, ArrowRight, Home, Sparkles, CheckCircle2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/useAuth";
import LanguageSwitcher from "@/components/LanguageSwitcher";
import Logo from "@/components/Logo";
import ThemeToggle from "@/components/ThemeToggle";

export default function Auth() {
  const { t } = useTranslation();
  const { user } = useAuth();
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [loading, setLoading] = useState(false);
  const [showReset, setShowReset] = useState(false);
  const navigate = useNavigate();
  const { toast } = useToast();

  // If already logged in, send to homepage
  useEffect(() => {
    if (user) navigate("/", { replace: true });
  }, [user, navigate]);

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    if (isLogin) {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) {
        toast({ title: "Login failed", description: error.message, variant: "destructive" });
      } else {
        navigate("/", { replace: true });
      }
    } else {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { display_name: displayName },
          emailRedirectTo: `${window.location.origin}/`,
        },
      });
      if (error) {
        toast({ title: "Signup failed", description: error.message, variant: "destructive" });
      } else {
        toast({ title: "Account created", description: "Check your email to verify your account." });
      }
    }
    setLoading(false);
  };

  const handleGoogleSignIn = async () => {
    setLoading(true);
    const result = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: `${window.location.origin}/`,
    });
    if (result.error) {
      toast({ title: "Google sign-in failed", description: String(result.error), variant: "destructive" });
      setLoading(false);
      return;
    }
    if (result.redirected) return;
    navigate("/", { replace: true });
    setLoading(false);
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      toast({ title: "Email sent", description: "Check your inbox for reset instructions." });
    }
    setLoading(false);
  };

  const GoogleIcon = () => (
    <svg viewBox="0 0 24 24" width="18" height="18">
      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 01-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z" fill="#4285F4"/>
      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" fill="#FBBC05"/>
      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
    </svg>
  );

  // Top bar with Logo + Back to Home (always rendered, fixed at top of viewport)
  const TopBar = () => (
    <header className="fixed top-0 left-0 right-0 z-50 border-b border-border/40 bg-background/70 backdrop-blur-xl">
      <div className="container max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Logo />
          <Link
            to="/"
            className="hidden sm:flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-foreground transition-all px-3 py-1.5 rounded-md hover:bg-secondary border border-transparent hover:border-border btn-press"
          >
            <Home size={14} /> Back to Home
          </Link>
        </div>
        <div className="flex items-center gap-2">
          <LanguageSwitcher />
          <ThemeToggle />
        </div>
      </div>
    </header>
  );

  // Soft branded background — works in both light & dark themes
  const Backdrop = () => (
    <>
      <div
        aria-hidden
        className="absolute inset-0 -z-10"
        style={{
          background:
            "radial-gradient(1000px 600px at 15% 10%, hsl(var(--primary) / 0.18), transparent 60%)," +
            "radial-gradient(900px 500px at 85% 90%, hsl(var(--accent) / 0.18), transparent 60%)," +
            "radial-gradient(700px 400px at 50% 50%, hsl(var(--primary) / 0.08), transparent 70%)",
        }}
      />
      <div
        aria-hidden
        className="absolute inset-0 -z-10 opacity-[0.25] [background-image:linear-gradient(hsl(var(--border))_1px,transparent_1px),linear-gradient(90deg,hsl(var(--border))_1px,transparent_1px)] [background-size:42px_42px] [mask-image:radial-gradient(ellipse_at_center,black,transparent_75%)]"
      />
    </>
  );

  if (showReset) {
    return (
      <div className="relative min-h-screen bg-background flex items-center justify-center p-6 pt-24">
        <Backdrop />
        <TopBar />
        <div className="glass-card p-8 w-full max-w-md animate-fade-in shadow-2xl shadow-primary/10 border-primary/10">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-primary to-accent flex items-center justify-center shadow-lg shadow-primary/30">
              <Shield className="text-primary-foreground" size={22} />
            </div>
            <div>
              <h1 className="text-xl font-bold text-foreground">{t("auth.resetPassword")}</h1>
              <p className="text-xs text-muted-foreground">UAIDS</p>
            </div>
          </div>
          <form onSubmit={handleResetPassword} className="space-y-4">
            <div className="relative">
              <Mail className="absolute left-3 top-3 text-muted-foreground" size={16} />
              <input type="email" placeholder={t("auth.email")} value={email} onChange={(e) => setEmail(e.target.value)} required
                className="w-full pl-10 pr-4 py-2.5 bg-secondary/60 border border-border rounded-lg text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all" />
            </div>
            <button type="submit" disabled={loading}
              className="w-full py-2.5 bg-gradient-to-r from-primary to-accent text-primary-foreground rounded-lg font-medium text-sm hover:shadow-lg hover:shadow-primary/30 transition-all duration-200 hover:-translate-y-0.5 active:scale-95 disabled:opacity-50 flex items-center justify-center gap-2">
              {loading ? t("auth.sending") : t("auth.sendResetLink")} <ArrowRight size={16} />
            </button>
          </form>
          <div className="mt-5 flex items-center justify-between text-sm">
            <button onClick={() => setShowReset(false)} className="text-muted-foreground hover:text-primary transition-colors">
              {t("auth.backToLogin")}
            </button>
            <Link to="/" className="flex items-center gap-1 text-muted-foreground hover:text-primary transition-colors">
              <Home size={13} /> Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen bg-background flex items-center justify-center p-6 pt-24 overflow-hidden">
      <Backdrop />
      <TopBar />

      <div className="grid lg:grid-cols-2 gap-10 w-full max-w-5xl items-center">
        {/* Left: Brand panel */}
        <div className="hidden lg:block animate-fade-in">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 border border-primary/20 text-primary text-xs font-medium mb-5">
            <Sparkles size={13} /> Fairness-first AI
          </div>
          <h2 className="text-4xl font-extrabold tracking-tight mb-4 leading-tight">
            <span className="gradient-text-primary">Detect, measure, and</span>
            <br />
            <span className="text-foreground">mitigate AI bias</span>
          </h2>
          <p className="text-muted-foreground mb-6 leading-relaxed">
            Sign in to access your dashboard, run audits across healthcare, banking and job-screening models, and export compliance-ready fairness reports.
          </p>
          <ul className="space-y-3">
            {[
              "Per-domain bias analysis & history",
              "AI-powered loan approval & resume screening",
              "Audit trail and exportable reports",
            ].map((p) => (
              <li key={p} className="flex items-start gap-2.5 text-sm">
                <CheckCircle2 size={18} className="text-accent mt-0.5 shrink-0" />
                <span>{p}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Right: Auth card */}
        <div className="glass-card p-8 w-full max-w-md mx-auto animate-fade-in shadow-2xl shadow-primary/10 border-primary/10">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-11 h-11 rounded-xl bg-gradient-to-br from-primary to-accent flex items-center justify-center shadow-lg shadow-primary/30">
              <Shield className="text-primary-foreground" size={22} />
            </div>
            <div>
              <h1 className="text-xl font-bold text-foreground">{isLogin ? t("auth.welcomeBack") : t("auth.createAccount")}</h1>
              <p className="text-xs text-muted-foreground">{t("header.subtitle")}</p>
            </div>
          </div>

          {/* Login / Register toggle pill */}
          <div className="flex p-1 bg-secondary/60 rounded-lg mb-5 border border-border/60">
            <button
              type="button"
              onClick={() => setIsLogin(true)}
              className={`flex-1 py-2 text-xs font-semibold rounded-md transition-all ${
                isLogin ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setIsLogin(false)}
              className={`flex-1 py-2 text-xs font-semibold rounded-md transition-all ${
                !isLogin ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Register
            </button>
          </div>

          {/* Google */}
          <button
            onClick={handleGoogleSignIn}
            disabled={loading}
            className="w-full py-2.5 mb-4 bg-secondary/60 border border-border rounded-lg font-medium text-sm hover:bg-secondary transition-all duration-200 hover:-translate-y-0.5 active:scale-95 disabled:opacity-50 flex items-center justify-center gap-3"
          >
            <GoogleIcon />
            Continue with Google
          </button>

          <div className="flex items-center gap-3 mb-4">
            <div className="flex-1 h-px bg-border" />
            <span className="text-xs text-muted-foreground">or</span>
            <div className="flex-1 h-px bg-border" />
          </div>

          <form onSubmit={handleAuth} className="space-y-3.5">
            {!isLogin && (
              <div className="relative">
                <User className="absolute left-3 top-3 text-muted-foreground" size={16} />
                <input type="text" placeholder={t("auth.displayName")} value={displayName} onChange={(e) => setDisplayName(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 bg-secondary/60 border border-border rounded-lg text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all" />
              </div>
            )}
            <div className="relative">
              <Mail className="absolute left-3 top-3 text-muted-foreground" size={16} />
              <input type="email" placeholder={t("auth.email")} value={email} onChange={(e) => setEmail(e.target.value)} required
                className="w-full pl-10 pr-4 py-2.5 bg-secondary/60 border border-border rounded-lg text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all" />
            </div>
            <div className="relative">
              <Lock className="absolute left-3 top-3 text-muted-foreground" size={16} />
              <input type="password" placeholder={t("auth.password")} value={password} onChange={(e) => setPassword(e.target.value)} required minLength={6}
                className="w-full pl-10 pr-4 py-2.5 bg-secondary/60 border border-border rounded-lg text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all" />
            </div>

            <button type="submit" disabled={loading}
              className="w-full py-2.5 bg-gradient-to-r from-primary to-accent text-primary-foreground rounded-lg font-semibold text-sm hover:shadow-lg hover:shadow-primary/30 transition-all duration-200 hover:-translate-y-0.5 active:scale-95 disabled:opacity-50 flex items-center justify-center gap-2">
              {loading ? t("auth.pleaseWait") : isLogin ? t("auth.signIn") : t("auth.createAccount")} <ArrowRight size={16} />
            </button>
          </form>

          <div className="mt-4 flex items-center justify-between text-xs">
            {isLogin ? (
              <button onClick={() => setShowReset(true)} className="text-muted-foreground hover:text-primary transition-colors">
                {t("auth.forgotPassword")}
              </button>
            ) : (
              <span className="text-muted-foreground">By registering, you agree to our terms.</span>
            )}
            <Link to="/" className="flex items-center gap-1 text-muted-foreground hover:text-primary transition-colors font-medium">
              <Home size={13} /> Back to Home
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
