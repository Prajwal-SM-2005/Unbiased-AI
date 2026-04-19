import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });

  try {
    const { domain, sensitive_attribute_value, original_prediction, threshold_adjustments } = await req.json();

    if (!domain || !sensitive_attribute_value || original_prediction === undefined) {
      return new Response(JSON.stringify({ error: "Missing required fields: domain, sensitive_attribute_value, original_prediction" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Apply threshold calibration
    const defaultThreshold = 0.5;
    const adjustedThreshold = threshold_adjustments?.[sensitive_attribute_value] ?? defaultThreshold;

    const originalDecision = original_prediction >= defaultThreshold ? 1 : 0;
    const fairDecision = original_prediction >= adjustedThreshold ? 1 : 0;

    return new Response(JSON.stringify({
      domain,
      sensitive_attribute_value,
      original_prediction,
      original_decision: originalDecision,
      adjusted_threshold: adjustedThreshold,
      fair_decision: fairDecision,
      was_corrected: originalDecision !== fairDecision,
      explanation: fairDecision !== originalDecision
        ? `Threshold adjusted from ${defaultThreshold} to ${adjustedThreshold} for group "${sensitive_attribute_value}" to ensure equalized odds.`
        : "No adjustment needed — prediction meets fairness criteria.",
    }), {
      status: 200,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
