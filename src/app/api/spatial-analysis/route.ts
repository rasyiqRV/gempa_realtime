/**
 * Spatial Analysis API Route
 * 
 * GET /api/spatial-analysis?lat=...&lng=...&magnitude=...&depth=...
 * 
 * Pipeline:
 * 1. Validate query params
 * 2. Calculate peak MMI from magnitude + depth
 * 3. Generate concentric buffer zones (GeoJSON polygons)
 * 4. Compute bounding box from outermost zone
 * 5. Fetch critical infrastructure from Overpass API (OpenStreetMap)
 * 6. Cross-reference infrastructure against each buffer zone
 * 7. Return comprehensive impact analysis JSON
 */

import { NextResponse } from "next/server";
import {
  magnitudeToMMI,
  mmiToRoman,
  mmiDescription,
  generateBufferZones,
  findInfrastructureInZone,
  getBufferBoundingBox,
  type BufferZoneResult,
  type SpatialAnalysisResult,
  type InfrastructurePoint,
} from "@/lib/spatialAnalysis";
import { fetchInfrastructure } from "@/lib/overpassService";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);

  // ── Parse & validate params ─────────────────────────────
  const lat = parseFloat(searchParams.get("lat") ?? "");
  const lng = parseFloat(searchParams.get("lng") ?? "");
  const magnitude = parseFloat(searchParams.get("magnitude") ?? "");
  const depth = parseFloat(searchParams.get("depth") ?? "");

  if (isNaN(lat) || isNaN(lng) || isNaN(magnitude)) {
    return NextResponse.json(
      {
        error:
          "Missing or invalid parameters. Required: lat (number), lng (number), magnitude (number). Optional: depth (number, default 10).",
      },
      { status: 400 }
    );
  }

  // Default depth to 10km if not provided
  const depthKm = isNaN(depth) ? 10 : depth;

  // Validate ranges
  if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
    return NextResponse.json(
      { error: "Coordinates out of range. lat: [-90, 90], lng: [-180, 180]" },
      { status: 400 }
    );
  }

  if (magnitude < 1 || magnitude > 10) {
    return NextResponse.json(
      { error: "Magnitude out of range. Expected: [1, 10]" },
      { status: 400 }
    );
  }

  try {
    console.log(
      `[SpatialAnalysis] Processing: M${magnitude} at (${lat}, ${lng}), depth ${depthKm}km`
    );

    // ── Step 1: Calculate peak MMI ──────────────────────────
    const peakMMI = magnitudeToMMI(magnitude, depthKm);
    const peakMMIRoman = mmiToRoman(peakMMI);
    const peakMMIDesc = mmiDescription(peakMMI);

    console.log(
      `[SpatialAnalysis] Peak MMI: ${peakMMIRoman} (${peakMMIDesc})`
    );

    // ── Step 2: Generate buffer zones ───────────────────────
    const { zones } = generateBufferZones(lat, lng, magnitude, depthKm);

    if (zones.length === 0) {
      return NextResponse.json({
        epicenter: { lat, lng },
        magnitude,
        depth_km: depthKm,
        peak_mmi: peakMMI,
        peak_mmi_roman: peakMMIRoman,
        peak_mmi_description: peakMMIDesc,
        buffer_zones: [],
        total_infrastructure_at_risk: 0,
        summary: {},
        message: "Earthquake too weak for significant impact zones (MMI < IV)",
      });
    }

    // ── Step 3: Get bounding box & fetch infrastructure ─────
    const bbox = getBufferBoundingBox(zones);
    let allInfrastructure: InfrastructurePoint[] = [];

    if (bbox) {
      allInfrastructure = await fetchInfrastructure(bbox);
      console.log(
        `[SpatialAnalysis] Found ${allInfrastructure.length} infrastructure points in bounding box`
      );
    }

    // ── Step 4: Cross-reference infrastructure per zone ─────
    // Track which infrastructure IDs have been assigned to prevent duplicates.
    // Each infra point belongs to its HIGHEST (innermost) MMI zone only.
    const assignedIds = new Set<number>();

    const bufferZoneResults: BufferZoneResult[] = zones.map((zone) => {
      // Find all infra in this zone that hasn't been assigned to a higher zone
      const infraInZone = findInfrastructureInZone(
        zone.geojson,
        allInfrastructure.filter((i) => !assignedIds.has(i.id)),
        lat,
        lng,
        zone.mmi_roman
      );

      // Mark as assigned
      infraInZone.forEach((i) => assignedIds.add(i.id));

      return {
        mmi: zone.mmi,
        mmi_roman: zone.mmi_roman,
        mmi_label: zone.mmi_label,
        radius_km: zone.radius_km,
        color: zone.color,
        fill_opacity: zone.fill_opacity,
        description: zone.description,
        geojson: zone.geojson,
        infrastructure_at_risk: infraInZone,
      };
    });

    // ── Step 5: Build summary ───────────────────────────────
    const allAtRisk = bufferZoneResults.flatMap(
      (z) => z.infrastructure_at_risk
    );

    const summary: Record<string, number> = {};
    allAtRisk.forEach((infra) => {
      const key = infra.type;
      summary[key] = (summary[key] ?? 0) + 1;
    });

    const result: SpatialAnalysisResult = {
      epicenter: { lat, lng },
      magnitude,
      depth_km: depthKm,
      peak_mmi: peakMMI,
      peak_mmi_roman: peakMMIRoman,
      peak_mmi_description: peakMMIDesc,
      buffer_zones: bufferZoneResults,
      total_infrastructure_at_risk: allAtRisk.length,
      summary,
    };

    console.log(
      `[SpatialAnalysis] Complete: ${allAtRisk.length} infrastructure at risk across ${bufferZoneResults.length} zones`
    );

    return NextResponse.json(result);
  } catch (error) {
    console.error("[SpatialAnalysis] Fatal error:", error);
    return NextResponse.json(
      {
        error: "Spatial analysis failed",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}
