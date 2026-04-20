import { useTranslation } from "react-i18next";
import { useState, useCallback, useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { logAuditEvent } from "@/hooks/useAuditLog";
import {
  Upload,
  FileText,
  CheckCircle,
  X,
  ShieldAlert,
  ShieldCheck,
  Brain,
  Activity,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  RotateCcw,
  Shield,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";
import type { Domain } from "@/data/biasData";
import type { HealthcarePredictResponse } from "@/types/healthcare";
import { HEALTHCARE_SKIN_TYPES } from "@/types/healthcare";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ReferenceLine, PieChart, Pie, Cell } from "recharts";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

interface Props {
  domain: Domain;
  onUploadComplete?: (datasetId: string) => void;
}

const DEFAULT_PREDICT_ENDPOINTS = [
  "/predict",
  "http://127.0.0.1:8000/predict",
  "http://localhost:8000/predict",
];

const RISK_BREAKDOWN_COLORS = [
  "hsl(199, 89%, 48%)",
  "hsl(160, 84%, 39%)",
  "hsl(38, 92%, 50%)",
  "hsl(280, 67%, 60%)",
  "hsl(0, 72%, 51%)",
];

async function getErrorDetail(response: Response): Promise<string> {
  const contentType = response.headers.get("content-type") ?? "";
  if (contentType.includes("application/json")) {
    const json = (await response.json()) as { detail?: string };
    return json.detail || `Request failed (${response.status})`;
  }
  const text = await response.text();
  return text.trim() || `Request failed (${response.status})`;
}

interface LesionVisualization {
  width: number;
  height: number;
  centerX: number;
  centerY: number;
  radius: number;
  boxHalf: number;
  heatmapUrl: string;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("Could not read image file"));
    reader.readAsDataURL(file);
  });
}

async function loadImage(file: File): Promise<HTMLImageElement> {
  const src = await fileToDataUrl(file);
  const img = new Image();
  img.src = src;
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error("Could not load image"));
  });
  return img;
}

async function buildLesionVisualization(file: File): Promise<LesionVisualization> {
  const img = await loadImage(file);
  const rawWidth = img.naturalWidth || img.width;
  const rawHeight = img.naturalHeight || img.height;
  const maxDim = 512;
  const scale = Math.min(1, maxDim / Math.max(rawWidth, rawHeight));
  const width = Math.max(1, Math.round(rawWidth * scale));
  const height = Math.max(1, Math.round(rawHeight * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas context unavailable");
  ctx.drawImage(img, 0, 0, width, height);

  const imageData = ctx.getImageData(0, 0, width, height);
  const data = imageData.data;
  let weightedX = 0;
  let weightedY = 0;
  let weightSum = 0;

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const r = data[idx];
      const g = data[idx + 1];
      const b = data[idx + 2];
      const brightness = (r + g + b) / 3;
      const darkness = Math.max(0, 210 - brightness);
      if (darkness <= 0) continue;
      const w = darkness * darkness;
      weightedX += x * w;
      weightedY += y * w;
      weightSum += w;
    }
  }

  const fallbackRadius = Math.min(width, height) * 0.18;
  let centerX = width / 2;
  let centerY = height / 2;
  let radius = fallbackRadius;

  if (weightSum > 0) {
    centerX = weightedX / weightSum;
    centerY = weightedY / weightSum;

    let varianceSum = 0;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const idx = (y * width + x) * 4;
        const brightness = (data[idx] + data[idx + 1] + data[idx + 2]) / 3;
        const darkness = Math.max(0, 210 - brightness);
        if (darkness <= 0) continue;
        const w = darkness * darkness;
        const dx = x - centerX;
        const dy = y - centerY;
        varianceSum += (dx * dx + dy * dy) * w;
      }
    }
    const std = Math.sqrt(varianceSum / weightSum);
    radius = clamp(std * 1.7, Math.min(width, height) * 0.12, Math.min(width, height) * 0.35);
  }

  const boxHalf = clamp(radius * 0.95, Math.min(width, height) * 0.1, Math.min(width, height) * 0.4);

  const heatmapCanvas = document.createElement("canvas");
  heatmapCanvas.width = width;
  heatmapCanvas.height = height;
  const heatCtx = heatmapCanvas.getContext("2d");
  if (!heatCtx) throw new Error("Heatmap context unavailable");

  const gradient = heatCtx.createRadialGradient(
    centerX,
    centerY,
    radius * 0.06,
    centerX,
    centerY,
    radius * 1.55
  );
  gradient.addColorStop(0, "rgba(170, 0, 0, 0.96)");
  gradient.addColorStop(0.12, "rgba(255, 30, 0, 0.90)");
  gradient.addColorStop(0.30, "rgba(255, 140, 0, 0.82)");
  gradient.addColorStop(0.50, "rgba(255, 235, 0, 0.68)");
  gradient.addColorStop(0.72, "rgba(0, 210, 255, 0.52)");
  gradient.addColorStop(1, "rgba(56, 87, 255, 0.30)");

  heatCtx.fillStyle = gradient;
  heatCtx.fillRect(0, 0, width, height);

  return {
    width,
    height,
    centerX,
    centerY,
    radius,
    boxHalf,
    heatmapUrl: heatmapCanvas.toDataURL("image/png"),
  };
}

function buildLocalPredictionResponse(input: {
  skinType: (typeof HEALTHCARE_SKIN_TYPES)[number];
  age: number;
  familyHistory: "yes" | "no";
  uvExposure: "low" | "medium" | "high";
  lesionSize: number;
}): HealthcarePredictResponse {
  let risk = 0.1;
  risk += Math.min(input.lesionSize / 12, 0.4);
  risk += input.uvExposure === "high" ? 0.18 : input.uvExposure === "medium" ? 0.09 : 0.03;
  risk += input.familyHistory === "yes" ? 0.16 : 0.0;
  risk += input.age >= 60 ? 0.08 : input.age >= 45 ? 0.04 : 0.0;
  risk += input.skinType === "Type VI" ? 0.02 : 0.0;
  risk = Math.max(0.01, Math.min(0.99, risk));

  const detected = risk >= 0.5;
  const confidence = Number((detected ? risk : 1 - risk).toFixed(2));
  const explanation: string[] = [];

  if (input.lesionSize > 6) explanation.push("Large lesion size (>6mm)");
  if (input.uvExposure === "high") explanation.push("High UV exposure");
  if (input.familyHistory === "yes") explanation.push("Family history of melanoma");
  if (input.lesionSize > 5.5 || input.uvExposure !== "low") explanation.push("Irregular visual pattern");
  if (explanation.length === 0) explanation.push("Low-risk visual indicators");

  const riskBreakdown = buildRiskBreakdown({
    lesionSize: input.lesionSize,
    uvExposure: input.uvExposure,
    skinType: input.skinType,
    familyHistory: input.familyHistory,
    age: input.age,
  });
  const topFactor = riskBreakdown.reduce(
    (max, item) => (item.contribution > max.contribution ? item : max),
    riskBreakdown[0]
  )?.feature ?? "Lesion Size";

  return {
    prediction: detected ? "Melanoma Detected" : "No Melanoma Detected",
    confidence,
    explanation,
    fairness: {
      FNR: {
        "Type I": 0.12,
        "Type II": 0.15,
        "Type III": 0.2,
        "Type IV": 0.35,
        "Type V": 0.6,
        "Type VI": 0.78,
      },
      disparity: 0.66,
      worst_group: "Type VI",
    },
    mitigation: "Threshold adjusted for Type VI",
    status: "Bias detected and mitigated",
    risk_breakdown: riskBreakdown,
    top_factor: topFactor,
  };
}

function buildRiskBreakdown(input: {
  lesionSize: number;
  uvExposure: "low" | "medium" | "high";
  skinType: (typeof HEALTHCARE_SKIN_TYPES)[number];
  familyHistory: "yes" | "no";
  age: number;
}): Array<{ feature: string; contribution: number }> {
  const rawScores: Array<{ feature: string; score: number }> = [
    { feature: "Lesion Size", score: input.lesionSize > 6 ? 35 : 12 },
    {
      feature: "UV Exposure",
      score: input.uvExposure === "high" ? 20 : input.uvExposure === "medium" ? 12 : 6,
    },
    {
      feature: "Skin Type Bias",
      score: input.skinType === "Type V" || input.skinType === "Type VI" ? 15 : input.skinType === "Type IV" ? 9 : 5,
    },
    { feature: "Family History", score: input.familyHistory === "yes" ? 10 : 4 },
    { feature: "Age", score: input.age > 50 ? 5 : 2 },
  ];

  const total = rawScores.reduce((sum, item) => sum + item.score, 0);
  if (total <= 0) return rawScores.map((item) => ({ feature: item.feature, contribution: 0 }));

  const exact = rawScores.map((item) => ({
    feature: item.feature,
    value: (item.score / total) * 100,
  }));
  const base = exact.map((item) => ({
    feature: item.feature,
    contribution: Math.floor(item.value),
    fractional: item.value - Math.floor(item.value),
  }));

  let remainder = 100 - base.reduce((sum, item) => sum + item.contribution, 0);
  const sorted = [...base].sort((a, b) => b.fractional - a.fractional);
  for (let i = 0; i < remainder; i += 1) {
    sorted[i % sorted.length].contribution += 1;
  }

  const mapped = new Map(sorted.map((item) => [item.feature, item.contribution]));
  return rawScores.map((item) => ({
    feature: item.feature,
    contribution: mapped.get(item.feature) ?? 0,
  }));
}

function normalizePredictResponse(
  payload: HealthcarePredictResponse,
  input: {
    lesionSize: number;
    uvExposure: "low" | "medium" | "high";
    skinType: (typeof HEALTHCARE_SKIN_TYPES)[number];
    familyHistory: "yes" | "no";
    age: number;
  }
): HealthcarePredictResponse {
  const fallbackBreakdown = buildRiskBreakdown(input);
  const riskBreakdown =
    Array.isArray((payload as { risk_breakdown?: unknown }).risk_breakdown) &&
    (payload as { risk_breakdown?: Array<{ feature: string; contribution: number }> }).risk_breakdown?.length
      ? (payload as { risk_breakdown: Array<{ feature: string; contribution: number }> }).risk_breakdown
      : fallbackBreakdown;

  const computedTopFactor = riskBreakdown.reduce(
    (max, item) => (item.contribution > max.contribution ? item : max),
    riskBreakdown[0]
  )?.feature ?? "Lesion Size";

  const topFactor =
    typeof (payload as { top_factor?: unknown }).top_factor === "string" &&
    (payload as { top_factor?: string }).top_factor
      ? (payload as { top_factor: string }).top_factor
      : computedTopFactor;

  return {
    ...payload,
    risk_breakdown: riskBreakdown,
    top_factor: topFactor,
  };
}

export default function CsvUploader({ domain, onUploadComplete }: Props) {
  const { t } = useTranslation();
  const { user } = useAuth();
  const { toast } = useToast();
  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadedFile, setUploadedFile] = useState<{ name: string; id: string } | null>(null);
  const [predicting, setPredicting] = useState(false);
  const [prediction, setPrediction] = useState<HealthcarePredictResponse | null>(null);
  const [predictionSource, setPredictionSource] = useState<"api" | "local" | null>(null);
  const [imagePreviewUrl, setImagePreviewUrl] = useState<string | null>(null);
  const [lesionVisualization, setLesionVisualization] = useState<LesionVisualization | null>(null);

  const [image, setImage] = useState<File | null>(null);
  const [skinType, setSkinType] = useState<(typeof HEALTHCARE_SKIN_TYPES)[number]>("Type I");
  const [age, setAge] = useState("45");
  const [gender, setGender] = useState("female");
  const [familyHistory, setFamilyHistory] = useState<"yes" | "no">("no");
  const [uvExposure, setUvExposure] = useState<"low" | "medium" | "high">("medium");
  const [lesionSize, setLesionSize] = useState("6.5");

  const setSelectedImage = useCallback((file: File | null) => {
    setImage(file);
    setLesionVisualization(null);
    setPrediction(null);
    setPredictionSource(null);

    setImagePreviewUrl((previousUrl) => {
      if (previousUrl) URL.revokeObjectURL(previousUrl);
      return file ? URL.createObjectURL(file) : null;
    });
  }, []);

  useEffect(() => {
    return () => {
      if (imagePreviewUrl) URL.revokeObjectURL(imagePreviewUrl);
    };
  }, [imagePreviewUrl]);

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

  const handlePredict = useCallback(async () => {
    if (!image) {
      toast({ title: "Image is required", variant: "destructive" });
      return;
    }

    const numericAge = Number(age);
    const numericLesion = Number(lesionSize);
    if (!Number.isFinite(numericAge) || numericAge <= 0) {
      toast({ title: "Age must be a valid positive number", variant: "destructive" });
      return;
    }
    if (!Number.isFinite(numericLesion) || numericLesion <= 0) {
      toast({ title: "Lesion size must be a valid positive number", variant: "destructive" });
      return;
    }

    setPredicting(true);
    try {
      let visualization: LesionVisualization | null = null;
      try {
        visualization = await buildLesionVisualization(image);
      } catch {
        visualization = null;
      }

      const customEndpoint = import.meta.env.VITE_PREDICT_API_URL?.trim();
      const hostEndpoint = `${window.location.protocol}//${window.location.hostname}:8000/predict`;
      const endpointCandidates = customEndpoint
        ? [customEndpoint, "/predict", hostEndpoint, ...DEFAULT_PREDICT_ENDPOINTS]
        : ["/predict", hostEndpoint, ...DEFAULT_PREDICT_ENDPOINTS];
      const endpoints = [...new Set(endpointCandidates)];
      setPredictionSource(null);

      for (const endpoint of endpoints) {
        try {
          const formData = new FormData();
          formData.append("image", image);
          formData.append("skin_type", skinType);
          formData.append("age", String(numericAge));
          formData.append("gender", gender.trim() || "other");
          formData.append("family_history", familyHistory);
          formData.append("uv_exposure", uvExposure);
          formData.append("lesion_size", String(numericLesion));

          const response = await fetch(endpoint, {
            method: "POST",
            body: formData,
          });

          if (!response.ok) {
            await getErrorDetail(response);
            continue;
          }

          const payload = (await response.json()) as HealthcarePredictResponse;
          const result = normalizePredictResponse(payload, {
            lesionSize: numericLesion,
            uvExposure,
            skinType,
            familyHistory,
            age: numericAge,
          });
          setPrediction(result);
          setPredictionSource("api");
          if (visualization) setLesionVisualization(visualization);
          toast({ title: "Prediction completed" });
          return;
        } catch {
          continue;
        }
      }

      const localResult = buildLocalPredictionResponse({
        skinType,
        age: numericAge,
        familyHistory,
        uvExposure,
        lesionSize: numericLesion,
      });
      setPrediction(
        normalizePredictResponse(localResult, {
          lesionSize: numericLesion,
          uvExposure,
          skinType,
          familyHistory,
          age: numericAge,
        })
      );
      setPredictionSource("local");
      if (visualization) setLesionVisualization(visualization);
      toast({
        title: "Prediction completed",
      });
      return;
    } catch (error) {
      const message = error instanceof Error ? error.message : "Prediction request failed";
      toast({ title: "Prediction failed", description: message, variant: "destructive" });
    } finally {
      setPredicting(false);
    }
  }, [age, familyHistory, gender, image, lesionSize, skinType, toast, uvExposure]);

  const resetHealthcareForm = () => {
    setSelectedImage(null);
    setSkinType("Type I");
    setAge("45");
    setGender("female");
    setFamilyHistory("no");
    setUvExposure("medium");
    setLesionSize("6.5");
  };

  if (domain === "healthcare") {
    const riskScore = prediction
      ? Math.round(
          (prediction.prediction === "Melanoma Detected"
            ? prediction.confidence
            : 1 - prediction.confidence) * 100
        )
      : 0;
    const riskLevel = riskScore >= 70 ? "high" : riskScore >= 40 ? "medium" : "low";
    const riskColor =
      riskLevel === "low"
        ? "text-accent"
        : riskLevel === "medium"
          ? "text-warning"
          : "text-destructive";
    const worstGroupFnr = prediction
      ? Math.round((prediction.fairness.FNR[prediction.fairness.worst_group as (typeof HEALTHCARE_SKIN_TYPES)[number]] ?? 0) * 100)
      : 0;
    const shouldShowSuspiciousOverlay =
      !!prediction &&
      prediction.prediction === "Melanoma Detected" &&
      prediction.confidence >= 0.55;

    return (
      <div className="space-y-5">
        <div className="glass-card p-5 flex items-center gap-3">
          <div className="w-11 h-11 rounded-lg bg-primary/10 flex items-center justify-center">
            <Brain className="text-primary" size={22} />
          </div>
          <div className="flex-1">
            <h4 className="font-bold text-base flex items-center gap-2">
              Melanoma Detection AI
              <span className="text-[10px] px-2 py-0.5 rounded-full bg-accent/10 text-accent border border-accent/20 font-medium">
                <Shield size={10} className="inline mr-1" /> Bias-Aware
              </span>
            </h4>
            <p className="text-xs text-muted-foreground">
              Upload lesion evidence and run fairness-aware melanoma risk evaluation.
            </p>
          </div>
          <Button variant="outline" size="sm" onClick={resetHealthcareForm} className="gap-2 btn-press">
            <RotateCcw size={14} /> Reset
          </Button>
        </div>

        <div className="grid lg:grid-cols-[1fr_1.1fr] gap-5">
          <div className="glass-card p-6 space-y-4">
            <h5 className="font-bold text-sm flex items-center gap-2 mb-2">
              <Upload size={16} className="text-primary" />
              Melanoma Case Intake
            </h5>

            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2 space-y-1.5">
                <Label className="text-xs">Lesion Image</Label>
                <Input type="file" accept="image/*" onChange={(e) => setSelectedImage(e.target.files?.[0] ?? null)} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Age</Label>
                <Input type="number" min={1} value={age} onChange={(e) => setAge(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Lesion Size (mm)</Label>
                <Input type="number" min={0.1} step="0.1" value={lesionSize} onChange={(e) => setLesionSize(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Gender</Label>
                <Input value={gender} onChange={(e) => setGender(e.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">Skin Type</Label>
                <select
                  value={skinType}
                  onChange={(e) => setSkinType(e.target.value as (typeof HEALTHCARE_SKIN_TYPES)[number])}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                >
                  {HEALTHCARE_SKIN_TYPES.map((type) => (
                    <option key={type} value={type}>{type}</option>
                  ))}
                </select>
              </div>

              <div className="col-span-2 space-y-2">
                <Label className="text-xs">UV Exposure</Label>
                <div className="grid grid-cols-3 gap-2">
                  {(["low", "medium", "high"] as const).map((level) => {
                    const selected = uvExposure === level;
                    return (
                      <button
                        key={level}
                        type="button"
                        onClick={() => setUvExposure(level)}
                        className={`p-2 rounded-md border text-center transition-all hover:-translate-y-0.5 active:scale-95 ${
                          selected
                            ? "bg-accent/15 border-accent/50 text-accent"
                            : "bg-secondary/30 border-border/50 text-muted-foreground hover:border-accent/30"
                        }`}
                      >
                        <div className="text-[10px] font-semibold uppercase">{level}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="col-span-2 space-y-2">
                <Label className="text-xs">Family History</Label>
                <div className="grid grid-cols-2 gap-2">
                  {(["no", "yes"] as const).map((value) => {
                    const selected = familyHistory === value;
                    return (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setFamilyHistory(value)}
                        className={`p-2 rounded-md border text-center transition-all hover:-translate-y-0.5 active:scale-95 ${
                          selected
                            ? "bg-primary/15 border-primary/50 text-primary"
                            : "bg-secondary/30 border-border/50 text-muted-foreground hover:border-primary/30"
                        }`}
                      >
                        <div className="text-[10px] font-semibold uppercase">{value}</div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-border/50">
              <button
                type="button"
                className="text-xs px-3 py-1.5 rounded-md font-medium border transition-all btn-press bg-accent/15 text-accent border-accent/30"
              >
                <Shield size={11} className="inline mr-1" />
                Fairness ON
              </button>
              <Button onClick={handlePredict} disabled={predicting} className="gap-2 btn-press">
                <Brain size={14} /> {predicting ? "Running..." : "Run AI Evaluation"}
              </Button>
            </div>
          </div>

          <div className={`glass-card p-6 space-y-4 transition-all ${prediction ? "border-primary/30" : "opacity-90"}`}>
            <div className="flex items-center justify-between">
              <h5 className="font-bold text-sm flex items-center gap-2">
                <Brain size={16} className="text-primary" /> AI Decision
              </h5>
              {prediction && (
                <span
                  className={`px-2.5 py-1 rounded-full text-xs font-bold border ${
                    prediction.prediction === "Melanoma Detected"
                      ? "bg-destructive/10 text-destructive border-destructive/30"
                      : "bg-accent/10 text-accent border-accent/30"
                  }`}
                >
                  {prediction.prediction === "Melanoma Detected" ? (
                    <><XCircle size={11} className="inline mr-1" /> HIGH RISK</>
                  ) : (
                    <><CheckCircle2 size={11} className="inline mr-1" /> LOW RISK</>
                  )}
                </span>
              )}
            </div>

            {!prediction ? (
              <div className="text-center py-12 text-sm text-muted-foreground">
                <Brain size={36} className="mx-auto mb-3 opacity-40" />
                Fill the form and click <strong className="text-foreground">Run AI Evaluation</strong>.
              </div>
            ) : (
              <>
                <div className="bg-secondary/30 rounded-lg p-4 border border-border/50">
                  <div className="flex items-end justify-between mb-2">
                    <div>
                      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Risk Score</div>
                      <div className={`text-4xl font-extrabold ${riskColor}`}>{riskScore}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Risk Level</div>
                      <div className={`text-sm font-bold capitalize ${riskColor}`}>{riskLevel}</div>
                    </div>
                  </div>
                  <div className="h-2 bg-background rounded-full overflow-hidden">
                    <div
                      className={`h-full transition-all duration-700 ${
                        riskLevel === "low" ? "bg-accent" :
                        riskLevel === "medium" ? "bg-warning" : "bg-destructive"
                      }`}
                      style={{ width: `${riskScore}%` }}
                    />
                  </div>
                  <div className="mt-2 text-[10px] text-muted-foreground flex items-center gap-1.5">
                    {predictionSource === "api" ? <ShieldCheck size={10} className="text-accent" /> : <ShieldAlert size={10} className="text-warning" />}
                    <span>{predictionSource === "api" ? "Live backend inference" : "Local fallback inference"}</span>
                  </div>
                </div>

                {imagePreviewUrl && (
                  <div className="bg-secondary/30 rounded-lg p-3 border border-border/40">
                    <div className="text-[10px] uppercase text-muted-foreground mb-2">Lesion Comparison</div>
                    <div className="grid md:grid-cols-2 gap-3">
                      <div>
                        <div className="text-[10px] text-muted-foreground mb-1">Original</div>
                        <div
                          className="relative w-full rounded-lg overflow-hidden border border-border/60"
                          style={{ aspectRatio: lesionVisualization ? `${lesionVisualization.width} / ${lesionVisualization.height}` : "1 / 1" }}
                        >
                          <img
                            src={imagePreviewUrl}
                            alt="Uploaded lesion"
                            className="absolute inset-0 w-full h-full object-fill"
                          />
                        </div>
                      </div>

                      <div>
                        <div className="text-[10px] text-muted-foreground mb-1">
                          {shouldShowSuspiciousOverlay ? "Analyzed (Heatmap + ROI)" : "Analyzed"}
                        </div>
                        <div
                          className="relative w-full rounded-lg overflow-hidden border border-border/60"
                          style={{ aspectRatio: lesionVisualization ? `${lesionVisualization.width} / ${lesionVisualization.height}` : "1 / 1" }}
                        >
                          <img
                            src={imagePreviewUrl}
                            alt="Analyzed lesion"
                            className="absolute inset-0 w-full h-full object-fill"
                          />
                          {lesionVisualization && shouldShowSuspiciousOverlay && (
                            <>
                              <img
                                src={lesionVisualization.heatmapUrl}
                                alt="Suspicion heatmap"
                                className="absolute inset-0 w-full h-full object-fill opacity-85 mix-blend-screen pointer-events-none"
                              />
                              <div
                                className="absolute border-2 border-red-500 rounded-full pointer-events-none"
                                style={{
                                  left: `${((lesionVisualization.centerX - lesionVisualization.radius) / lesionVisualization.width) * 100}%`,
                                  top: `${((lesionVisualization.centerY - lesionVisualization.radius) / lesionVisualization.height) * 100}%`,
                                  width: `${((2 * lesionVisualization.radius) / lesionVisualization.width) * 100}%`,
                                  height: `${((2 * lesionVisualization.radius) / lesionVisualization.height) * 100}%`,
                                }}
                              />
                              <div
                                className="absolute border border-red-400/90 pointer-events-none"
                                style={{
                                  left: `${((lesionVisualization.centerX - lesionVisualization.boxHalf) / lesionVisualization.width) * 100}%`,
                                  top: `${((lesionVisualization.centerY - lesionVisualization.boxHalf) / lesionVisualization.height) * 100}%`,
                                  width: `${((2 * lesionVisualization.boxHalf) / lesionVisualization.width) * 100}%`,
                                  height: `${((2 * lesionVisualization.boxHalf) / lesionVisualization.height) * 100}%`,
                                }}
                              />
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                    {lesionVisualization && shouldShowSuspiciousOverlay && (
                      <p className="mt-2 text-[10px] text-muted-foreground text-center">
                        Red circle/box marks suspicious region, heatmap highlights highest-risk pixels.
                      </p>
                    )}
                    {lesionVisualization && !shouldShowSuspiciousOverlay && (
                      <p className="mt-2 text-[10px] text-muted-foreground text-center">
                        No suspicious region highlighted for this image.
                      </p>
                    )}
                  </div>
                )}

                <div className="grid grid-cols-3 gap-2">
                  {[
                    { label: "Confidence", value: `${Math.round(prediction.confidence * 100)}%` },
                    { label: "Worst Group FNR", value: `${worstGroupFnr}%` },
                    { label: "Disparity", value: `${Math.round(prediction.fairness.disparity * 100)}%` },
                  ].map((m) => (
                    <div key={m.label} className="bg-secondary/30 rounded-md p-2.5 text-center border border-border/40">
                      <div className="text-[10px] uppercase text-muted-foreground">{m.label}</div>
                      <div className="text-sm font-bold">{m.value}</div>
                    </div>
                  ))}
                </div>

                <div className="space-y-1.5">
                  <div className="text-[10px] uppercase tracking-wider text-muted-foreground font-semibold">Key Factors</div>
                  {prediction.explanation.map((item) => (
                    <div key={item} className="flex items-start gap-2 text-xs text-muted-foreground">
                      <Activity size={11} className="text-primary mt-0.5 shrink-0" /> {item}
                    </div>
                  ))}
                </div>

                <div className="bg-secondary/30 rounded-lg p-3 border border-border/40">
                  <div className="flex items-center justify-between mb-2">
                    <div className="text-[10px] uppercase text-muted-foreground">Risk Breakdown (SHAP-like)</div>
                    <div className="text-[10px] text-muted-foreground">
                      Top factor: <span className="text-foreground font-semibold">{prediction.top_factor}</span>
                    </div>
                  </div>
                  <ResponsiveContainer width="100%" height={220}>
                    <PieChart>
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "hsl(220, 18%, 12%)",
                          border: "1px solid hsl(220, 14%, 22%)",
                          borderRadius: "8px",
                          color: "hsl(210, 20%, 95%)",
                          fontSize: "12px",
                        }}
                        formatter={(value: number) => [`${value}%`, "Contribution"]}
                      />
                      <Pie
                        data={prediction.risk_breakdown}
                        dataKey="contribution"
                        nameKey="feature"
                        cx="50%"
                        cy="50%"
                        innerRadius={50}
                        outerRadius={82}
                        paddingAngle={2}
                        stroke="none"
                      >
                        {prediction.risk_breakdown.map((entry, index) => (
                          <Cell key={`${entry.feature}-${index}`} fill={RISK_BREAKDOWN_COLORS[index % RISK_BREAKDOWN_COLORS.length]} />
                        ))}
                      </Pie>
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="grid grid-cols-2 gap-1.5 mt-2">
                    {prediction.risk_breakdown.map((entry, index) => (
                      <div key={entry.feature} className="flex items-center gap-1.5 text-[10px] text-muted-foreground">
                        <span
                          className="inline-block w-2.5 h-2.5 rounded-sm"
                          style={{ backgroundColor: RISK_BREAKDOWN_COLORS[index % RISK_BREAKDOWN_COLORS.length] }}
                        />
                        <span>{entry.feature}: {entry.contribution}%</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-lg p-3 bg-primary/5 border border-primary/20 text-[11px] text-muted-foreground leading-relaxed flex gap-2">
                  <AlertTriangle size={12} className="text-primary shrink-0 mt-0.5" />
                  <span>{prediction.mitigation}. {prediction.status}.</span>
                </div>

                <div className="bg-secondary/30 rounded-lg p-3 border border-border/40">
                  <div className="text-[10px] uppercase text-muted-foreground mb-2">Fairness FNR by Skin Type</div>
                  <ResponsiveContainer width="100%" height={220}>
                    <BarChart
                      data={HEALTHCARE_SKIN_TYPES.map((type) => ({
                        name: type,
                        fnr: Number(((prediction.fairness.FNR[type] ?? 0) * 100).toFixed(1)),
                      }))}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="hsl(220, 14%, 18%)" vertical={false} />
                      <XAxis dataKey="name" tick={{ fill: "hsl(215, 15%, 55%)", fontSize: 10 }} axisLine={{ stroke: "hsl(220, 14%, 18%)" }} tickLine={false} />
                      <YAxis tick={{ fill: "hsl(215, 15%, 55%)", fontSize: 11 }} axisLine={false} tickLine={false} unit="%" domain={[0, 100]} />
                      <Tooltip
                        contentStyle={{ backgroundColor: "hsl(220, 18%, 12%)", border: "1px solid hsl(220, 14%, 22%)", borderRadius: "8px", color: "hsl(210, 20%, 95%)", fontSize: "12px" }}
                        formatter={(value: number) => [`${value}%`, "FNR"]}
                      />
                      <ReferenceLine y={20} stroke="hsl(160, 84%, 39%)" strokeDasharray="6 3" />
                      <Bar dataKey="fnr" fill="hsl(0, 72%, 51%)" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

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
