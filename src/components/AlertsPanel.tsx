import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { Bell, AlertTriangle, Info, XCircle, Check } from "lucide-react";

interface Alert {
  id: string;
  type: string;
  severity: string;
  title: string;
  message: string;
  is_read: boolean;
  created_at: string;
}

export default function AlertsPanel() {
  const { user } = useAuth();
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    const fetch = async () => {
      const { data } = await supabase
        .from("alerts")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(20);
      if (data) setAlerts(data as Alert[]);
      setLoading(false);
    };
    fetch();

    const channel = supabase
      .channel("alerts")
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "alerts" }, (payload) => {
        setAlerts((prev) => [payload.new as Alert, ...prev].slice(0, 20));
      })
      .subscribe();

    return () => { supabase.removeChannel(channel); };
  }, [user]);

  const markRead = async (id: string) => {
    await supabase.from("alerts").update({ is_read: true }).eq("id", id);
    setAlerts((prev) => prev.map((a) => a.id === id ? { ...a, is_read: true } : a));
  };

  const severityIcon = {
    info: <Info className="text-primary" size={16} />,
    warning: <AlertTriangle className="text-warning" size={16} />,
    critical: <XCircle className="text-destructive" size={16} />,
  };

  const unreadCount = alerts.filter((a) => !a.is_read).length;

  return (
    <div className="glass-card p-6 animate-slide-up">
      <div className="flex items-center gap-2 mb-4">
        <Bell className="text-primary" size={18} />
        <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">Alerts</h3>
        {unreadCount > 0 && (
          <span className="px-2 py-0.5 text-xs bg-destructive/20 text-destructive rounded-full font-medium">{unreadCount}</span>
        )}
      </div>

      {loading ? (
        <div className="flex justify-center py-6">
          <div className="w-6 h-6 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      ) : alerts.length === 0 ? (
        <p className="text-sm text-muted-foreground text-center py-6">No alerts. System is running smoothly.</p>
      ) : (
        <div className="space-y-2 max-h-64 overflow-y-auto pr-2">
          {alerts.map((alert) => (
            <div key={alert.id} className={`flex items-start gap-3 p-3 rounded-lg border transition-colors ${
              alert.is_read ? "bg-secondary/30 border-border/20" : "bg-secondary/60 border-border/50"
            }`}>
              <div className="mt-0.5">{severityIcon[alert.severity as keyof typeof severityIcon] || severityIcon.info}</div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-foreground">{alert.title}</p>
                <p className="text-xs text-muted-foreground mt-0.5">{alert.message}</p>
                <p className="text-xs text-muted-foreground mt-1">{new Date(alert.created_at).toLocaleString()}</p>
              </div>
              {!alert.is_read && (
                <button onClick={() => markRead(alert.id)} className="text-muted-foreground hover:text-accent transition-colors">
                  <Check size={14} />
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
