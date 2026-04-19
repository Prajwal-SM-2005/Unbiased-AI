import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.49.4";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

interface GroupMetrics {
  name: string;
  count: number;
  truePositives: number;
  falseNegatives: number;
  falsePositives: number;
  trueNegatives: number;
  fnr: number;
  fpr: number;
  accuracy: number;
}

function analyzeGroups(rows: string[][], sensitiveCol: number, actualCol: number, predictedCol: number): GroupMetrics[] {
  const groups: Record<string, { tp: number; fn: number; fp: number; tn: number; count: number }> = {};

  for (const row of rows) {
    const group = row[sensitiveCol]?.trim();
    const actual = parseInt(row[actualCol]?.trim());
    const predicted = parseInt(row[predictedCol]?.trim());
    if (!group || isNaN(actual) || isNaN(predicted)) continue;

    if (!groups[group]) groups[group] = { tp: 0, fn: 0, fp: 0, tn: 0, count: 0 };
    groups[group].count++;

    if (actual === 1 && predicted === 1) groups[group].tp++;
    else if (actual === 1 && predicted === 0) groups[group].fn++;
    else if (actual === 0 && predicted === 1) groups[group].fp++;
    else groups[group].tn++;
  }

  return Object.entries(groups).map(([name, g]) => ({
    name,
    count: g.count,
    truePositives: g.tp,
    falseNegatives: g.fn,
    falsePositives: g.fp,
    trueNegatives: g.tn,
    fnr: g.fn + g.tp > 0 ? g.fn / (g.fn + g.tp) : 0,
    fpr: g.fp + g.tn > 0 ? g.fp / (g.fp + g.tn) : 0,
    accuracy: g.count > 0 ? (g.tp + g.tn) / g.count : 0,
  }));
}

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const supabase = createClient(
      Deno.env.get("SUPABASE_URL") ?? "",
      Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      { global: { headers: { Authorization: authHeader } } }
    );

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const body = await req.json();
    const { dataset_id, sensitive_column, actual_column, predicted_column } = body;

    if (!dataset_id || sensitive_column === undefined || actual_column === undefined || predicted_column === undefined) {
      return new Response(JSON.stringify({ error: "Missing required fields" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // Get dataset info
    const { data: dataset, error: dsError } = await supabase
      .from("datasets")
      .select("*")
      .eq("id", dataset_id)
      .single();

    if (dsError || !dataset) {
      return new Response(JSON.stringify({ error: "Dataset not found" }), { status: 404, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // Update status
    await supabase.from("datasets").update({ status: "analyzing" }).eq("id", dataset_id);

    // Download CSV
    const { data: fileData, error: fileError } = await supabase.storage
      .from("datasets")
      .download(dataset.file_path);

    if (fileError || !fileData) {
      await supabase.from("datasets").update({ status: "error" }).eq("id", dataset_id);
      return new Response(JSON.stringify({ error: "Failed to read file" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const text = await fileData.text();
    const lines = text.trim().split("\n");
    const headers = lines[0].split(",").map((h: string) => h.trim());
    const rows = lines.slice(1).map((l: string) => l.split(","));

    // Analyze
    const groupMetrics = analyzeGroups(rows, sensitive_column, actual_column, predicted_column);

    const totalSamples = groupMetrics.reduce((s, g) => s + g.count, 0);
    const fnrValues = groupMetrics.map((g) => g.fnr);
    const maxFNR = Math.max(...fnrValues);
    const minFNR = Math.min(...fnrValues);
    const disparity = maxFNR - minFNR;

    const sorted = [...groupMetrics].sort((a, b) => a.count - b.count);
    const minorityCount = sorted.slice(0, Math.ceil(sorted.length / 2)).reduce((s, g) => s + g.count, 0);
    const minorityRatio = totalSamples > 0 ? minorityCount / totalSamples : 0;

    const reportData = {
      totalSamples,
      minorityRatio,
      disparity,
      groups: groupMetrics,
      headers,
      sensitiveColumn: headers[sensitive_column],
    };

    const fairnessMetrics = {
      maxFNR,
      minFNR,
      disparity,
      demographicParity: disparity < 0.2,
      equalizedOdds: disparity < 0.1,
    };

    // Save report
    const { data: report } = await supabase.from("bias_reports").insert({
      user_id: user.id,
      dataset_id,
      domain: dataset.domain,
      report_data: reportData,
      fairness_metrics: fairnessMetrics,
      status: "completed",
    }).select().single();

    // Update dataset status
    await supabase.from("datasets").update({ status: "analyzed", sensitive_attribute: headers[sensitive_column] }).eq("id", dataset_id);

    // Log audit
    await supabase.from("audit_logs").insert({
      user_id: user.id,
      action: "bias_detected",
      entity_type: "bias_report",
      entity_id: report?.id,
      details: { domain: dataset.domain, disparity, groups: groupMetrics.length },
    });

    // Create alert if high disparity
    if (disparity > 0.3) {
      await supabase.from("alerts").insert({
        user_id: user.id,
        type: "bias_drift",
        severity: disparity > 0.5 ? "critical" : "warning",
        title: `High bias detected in ${dataset.domain}`,
        message: `FNR disparity of ${(disparity * 100).toFixed(1)}% detected across ${groupMetrics.length} groups.`,
        metadata: { dataset_id, report_id: report?.id },
      });
    }

    return new Response(JSON.stringify({
      success: true,
      report_id: report?.id,
      summary: reportData,
      fairness: fairnessMetrics,
    }), { status: 200, headers: { ...corsHeaders, "Content-Type": "application/json" } });

  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return new Response(JSON.stringify({ error: message }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
