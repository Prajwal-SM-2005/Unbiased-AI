import { useTranslation } from "react-i18next";
import { useState, useCallback } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { logAuditEvent } from "@/hooks/useAuditLog";
import { Upload, FileText, CheckCircle, X } from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import type { Domain } from "@/data/biasData";

interface Props {
  domain: Domain;
  onUploadComplete?: (datasetId: string) => void;
}

export default function CsvUploader({ domain, onUploadComplete }: Props) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { toast } = useToast();
  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadedFile, setUploadedFile] = useState<{ name: string; id: string } | null>(null);

  // Domain-specific required column hints (case-insensitive substring match)
  const DOMAIN_KEYWORDS: Record<Domain, { required: string[]; label: string }> = {
    healthcare: { required: ["skin", "diagnos", "patient", "fitzpatrick", "lesion", "melanoma"], label: "Healthcare (skin type, diagnosis)" },
    banking: { required: ["loan", "credit", "income", "employment", "approval", "default"], label: "Banking (loan, credit, income)" },
    job: { required: ["resume", "candidate", "education", "experience", "hire", "shortlist", "skill"], label: "Job Screening (candidate, education, skills)" },
  };

  const validateDomain = (header: string): { ok: boolean; reason?: string } => {
    const lower = header.toLowerCase();
    const keywords = DOMAIN_KEYWORDS[domain].required;
    const matches = keywords.filter((k) => lower.includes(k));
    if (matches.length === 0) {
      // Check if it matches a different domain
      const otherDomains = (Object.keys(DOMAIN_KEYWORDS) as Domain[]).filter((d) => d !== domain);
      const wrongDomain = otherDomains.find((d) => DOMAIN_KEYWORDS[d].required.some((k) => lower.includes(k)));
      return {
        ok: false,
        reason: wrongDomain
          ? `This CSV looks like a ${DOMAIN_KEYWORDS[wrongDomain].label} dataset. Please switch to the ${wrongDomain} domain or upload a ${DOMAIN_KEYWORDS[domain].label} CSV.`
          : `CSV does not contain expected columns for ${DOMAIN_KEYWORDS[domain].label}. Expected one of: ${keywords.join(", ")}.`,
      };
    }
    return { ok: true };
  };

  const handleFile = useCallback(async (file: File) => {
    if (!user) return;
    if (!file.name.endsWith(".csv")) {
      toast({ title: t("upload.invalidFile"), variant: "destructive" });
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast({ title: t("upload.tooLarge"), variant: "destructive" });
      return;
    }

    // Read & validate header BEFORE upload
    const text = await file.text();
    const lines = text.trim().split("\n");
    const header = lines[0] || "";
    const validation = validateDomain(header);
    if (!validation.ok) {
      toast({ title: "Wrong domain CSV", description: validation.reason, variant: "destructive" });
      return;
    }

    setUploading(true);
    const filePath = `${user.id}/${domain}/${Date.now()}_${file.name}`;

    const { error: uploadError } = await supabase.storage.from("datasets").upload(filePath, file);
    if (uploadError) {
      toast({ title: "Upload failed", description: uploadError.message, variant: "destructive" });
      setUploading(false);
      return;
    }

    const columns = header.split(",").length;

    const { data, error } = await supabase.from("datasets").insert({
      user_id: user.id, name: file.name, domain, file_path: filePath,
      file_size: file.size, row_count: lines.length - 1, column_count: columns, status: "uploaded",
    }).select().single();

    if (error) {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    } else {
      setUploadedFile({ name: file.name, id: data.id });
      await logAuditEvent("dataset_uploaded", "dataset", data.id, { domain, fileName: file.name, rows: lines.length - 1 });
      toast({ title: t("upload.uploaded") });
      onUploadComplete?.(data.id);
    }
    setUploading(false);
  }, [user, domain, toast, onUploadComplete, t]);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  }, [handleFile]);

  return (
    <div className="glass-card p-6 animate-slide-up">
      <div className="flex items-center gap-2 mb-4">
        <Upload className="text-primary" size={18} />
        <h3 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">{t("upload.title")}</h3>
      </div>

      {uploadedFile ? (
        <div className="flex items-center justify-between p-4 bg-accent/10 border border-accent/30 rounded-lg">
          <div className="flex items-center gap-3">
            <CheckCircle className="text-accent" size={20} />
            <div>
              <p className="text-sm font-medium text-foreground">{uploadedFile.name}</p>
              <p className="text-xs text-muted-foreground">{t("upload.uploaded")}</p>
            </div>
          </div>
          <button onClick={() => setUploadedFile(null)} className="text-muted-foreground hover:text-foreground"><X size={16} /></button>
        </div>
      ) : (
        <div
          onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
          onDragLeave={() => setDragOver(false)}
          onDrop={handleDrop}
          className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors cursor-pointer ${dragOver ? "border-primary bg-primary/5" : "border-border hover:border-primary/50"}`}
          onClick={() => {
            const input = document.createElement("input");
            input.type = "file"; input.accept = ".csv";
            input.onchange = (e) => { const file = (e.target as HTMLInputElement).files?.[0]; if (file) handleFile(file); };
            input.click();
          }}
        >
          {uploading ? (
            <div className="flex flex-col items-center gap-2">
              <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
              <p className="text-sm text-muted-foreground">{t("upload.uploading")}</p>
            </div>
          ) : (
            <div className="flex flex-col items-center gap-2">
              <FileText className="text-muted-foreground" size={32} />
              <p className="text-sm text-muted-foreground">
                {t("upload.dragDrop")} <span className="text-primary">{t("upload.clickBrowse")}</span>
              </p>
              <p className="text-xs text-muted-foreground">{t("upload.maxSize")}</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
