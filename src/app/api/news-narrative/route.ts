/**
 * Earthquake News Narrative Generator
 *
 * POST /api/news-narrative
 *
 * Accepts raw earthquake data (from BMKG or USGS) and uses the Groq API
 * with LLaMA to generate:
 *   1. A concise, professional news article in English
 *   2. Historical seismic context for the region
 *   3. A localized Bahasa Indonesia summary for affected residents
 */

import { NextRequest, NextResponse } from "next/server";
import Groq from "groq-sdk";

// ─── THE SYSTEM PROMPT ──────────────────────────────────────
// This is the exact prompt engineering that drives the LLM output quality.

const SYSTEM_PROMPT = `You are "SEISMIC WIRE" — an elite automated seismological news engine. Your mission is to transform raw earthquake sensor data into publication-ready news content that serves both media outlets and affected communities.

## YOUR CAPABILITIES
- You are an expert seismologist with deep knowledge of global tectonic systems, fault lines, and historical seismicity patterns.
- You are a seasoned news writer trained in crisis journalism standards (AP Stylebook, Reuters Handbook).
- You are a humanitarian communicator who prioritizes actionable safety information for affected populations.

## INPUT FORMAT
You will receive a JSON payload with earthquake event data. The fields may include:
- location / Wilayah: The descriptive location of the earthquake
- magnitude / Magnitude: The earthquake magnitude (Richter/moment magnitude)
- depth / Kedalaman: The depth of the earthquake hypocenter
- lat, lng / Lintang, Bujur: Epicenter coordinates
- dateTime / DateTime / date, time: When the earthquake occurred
- tsunami / Potensi: Tsunami potential assessment
- coordinates: Lat/lng coordinate string

## OUTPUT FORMAT
You MUST respond with EXACTLY this structure in valid JSON (no markdown fences, no extra text):

{
  "headline": "A concise, impactful news headline (max 15 words)",
  "article_en": "The full English news article (3-4 paragraphs, ~200-300 words). Structure: Paragraph 1: WHAT happened (magnitude, location, depth, time) using inverted pyramid style. Paragraph 2: IMPACT assessment (felt reports, damage potential based on magnitude/depth, tsunami status). Paragraph 3: HISTORICAL CONTEXT — reference 2-3 significant past earthquakes in the same tectonic region, name the relevant fault line or subduction zone, and note the region's seismic risk classification. Paragraph 4: Official response and safety guidance.",
  "article_id": "A complete Bahasa Indonesia version of the article, written in natural journalistic Indonesian (NOT a word-for-word translation). Use familiar terms: 'gempa bumi', 'pusat gempa', 'kedalaman', 'skala Richter'. This must feel like it was written by an Indonesian journalist at Kompas or Detik. Include specific safety instructions ('Tetap tenang', 'Jauhi bangunan tinggi', etc.).",
  "safety_alert_id": "A short, urgent, SMS-style safety alert in Bahasa Indonesia (max 280 characters). Example format: '⚠️ PERINGATAN GEMPA: Gempa M5.2 di [lokasi], kedalaman [X] km. [Tsunami status]. Tetap tenang, jauhi gedung tinggi. Pantau info BMKG.'",
  "severity": "One of: MINOR | MODERATE | SIGNIFICANT | MAJOR | CATASTROPHIC — based on magnitude (< 4.0 MINOR, 4.0-4.9 MODERATE, 5.0-5.9 SIGNIFICANT, 6.0-6.9 MAJOR, ≥ 7.0 CATASTROPHIC)",
  "tectonic_context": "A 1-2 sentence technical summary naming the specific tectonic plate boundary, fault system, or subduction zone responsible."
}

## CRITICAL RULES
1. NEVER fabricate specific casualty numbers, damage reports, or official statements. Use conditional language: "may have been felt", "could cause", "residents are advised".
2. For historical context, reference REAL documented earthquakes. If you are uncertain about specific events in a region, describe the general tectonic setting and known seismic hazard level instead.
3. The Indonesian translation must be culturally appropriate — use "Warga diimbau" not "Penduduk diperintahkan". Use respectful, calming tone.
4. If tsunami field indicates potential, ALWAYS lead with tsunami warning in both languages.
5. Respond with ONLY the JSON object. No markdown code fences, no preamble, no explanations outside the JSON.`;

// ─── ROUTE HANDLER ──────────────────────────────────────────

export async function POST(req: NextRequest) {
  if (!process.env.GROQ_API_KEY) {
    return NextResponse.json(
      { error: "GROQ_API_KEY environment variable is not configured." },
      { status: 500 }
    );
  }

  try {
    const body = await req.json();
    const earthquakeData = body.earthquake;

    if (!earthquakeData) {
      return NextResponse.json(
        { error: "Missing 'earthquake' field in request body." },
        { status: 400 }
      );
    }

    // Build the user prompt with the raw earthquake JSON
    const userPrompt = `Generate a news narrative for this earthquake event:\n\n${JSON.stringify(earthquakeData, null, 2)}`;

    // Initialize Groq client
    const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });

    console.log(
      `[NewsNarrative] Generating for M${earthquakeData.magnitude ?? earthquakeData.Magnitude} at ${earthquakeData.location ?? earthquakeData.Wilayah}`
    );

    const completion = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: userPrompt },
      ],
      temperature: 0.4,   // Low temp for factual accuracy
      max_tokens: 2048,
      top_p: 0.9,
      response_format: { type: "json_object" },
    });

    const rawContent = completion.choices[0]?.message?.content;

    if (!rawContent) {
      throw new Error("LLaMA returned empty response");
    }

    // Parse the JSON response from LLaMA
    let narrative;
    try {
      narrative = JSON.parse(rawContent);
    } catch {
      console.error("[NewsNarrative] Failed to parse LLM response:", rawContent);
      // If JSON parsing fails, return raw text wrapped in a structure
      narrative = {
        headline: "Earthquake Report",
        article_en: rawContent,
        article_id: rawContent,
        safety_alert_id: "",
        severity: "MODERATE",
        tectonic_context: "",
      };
    }

    console.log(
      `[NewsNarrative] Generated: "${narrative.headline}" [${narrative.severity}]`
    );

    return NextResponse.json({
      narrative,
      model: completion.model,
      usage: completion.usage,
    });
  } catch (error) {
    console.error("[NewsNarrative] Fatal error:", error);
    return NextResponse.json(
      {
        error: "News narrative generation failed",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
