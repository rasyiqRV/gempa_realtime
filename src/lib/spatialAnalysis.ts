/**
 * Spatial Analysis Engine for Earthquake Impact Assessment
 * 
 * Uses Turf.js for geospatial operations and implements the Modified Mercalli
 * Intensity (MMI) scale for dynamic buffer zone calculation based on earthquake
 * magnitude and depth.
 * 
 * References:
 * - Worden et al. (2012) — MMI attenuation relationships
 * - USGS ShakeMap documentation for intensity-distance curves
 */

import * as turf from "@turf/turf";
import type { Feature, Polygon, Point, FeatureCollection } from "geojson";

// ─── TYPES ──────────────────────────────────────────────────

export interface MMIZone {
  mmi: number;
  mmi_roman: string;
  mmi_label: string;
  radius_km: number;
  color: string;
  fill_opacity: number;
  description: string;
}

export interface BufferZoneResult {
  mmi: number;
  mmi_roman: string;
  mmi_label: string;
  radius_km: number;
  color: string;
  fill_opacity: number;
  description: string;
  geojson: Feature<Polygon>;
  infrastructure_at_risk: InfrastructurePoint[];
}

export interface InfrastructurePoint {
  id: number;
  name: string;
  type: string;
  type_label: string;
  lat: number;
  lng: number;
  distance_km: number;
  mmi_zone: string;
}

export interface SpatialAnalysisResult {
  epicenter: { lat: number; lng: number };
  magnitude: number;
  depth_km: number;
  peak_mmi: number;
  peak_mmi_roman: string;
  peak_mmi_description: string;
  buffer_zones: BufferZoneResult[];
  total_infrastructure_at_risk: number;
  summary: Record<string, number>;
}

// ─── CONSTANTS ──────────────────────────────────────────────

const ROMAN_NUMERALS: Record<number, string> = {
  1: "I", 2: "II", 3: "III", 4: "IV", 5: "V",
  6: "VI", 7: "VII", 8: "VIII", 9: "IX", 10: "X",
  11: "XI", 12: "XII",
};

/**
 * MMI Zone configuration with approximate felt radii (km).
 * Radii represent the distance from epicenter where that intensity is typically felt.
 * Based on USGS ShakeMap attenuation curves for Indonesia region.
 */
const MMI_ZONE_CONFIG: MMIZone[] = [
  {
    mmi: 10, mmi_roman: "X", mmi_label: "Extreme",
    radius_km: 5, color: "#8B0000", fill_opacity: 0.35,
    description: "Total destruction of infrastructure",
  },
  {
    mmi: 9, mmi_roman: "IX", mmi_label: "Violent",
    radius_km: 15, color: "#FF0000", fill_opacity: 0.30,
    description: "Severe structural damage, partial collapse",
  },
  {
    mmi: 8, mmi_roman: "VIII", mmi_label: "Severe",
    radius_km: 30, color: "#FF4500", fill_opacity: 0.25,
    description: "Heavy damage to buildings, infrastructure failure",
  },
  {
    mmi: 7, mmi_roman: "VII", mmi_label: "Very Strong",
    radius_km: 50, color: "#FF8C00", fill_opacity: 0.20,
    description: "Moderate to heavy damage, walls crack",
  },
  {
    mmi: 6, mmi_roman: "VI", mmi_label: "Strong",
    radius_km: 80, color: "#FFD700", fill_opacity: 0.15,
    description: "Slight damage, objects fall from shelves",
  },
  {
    mmi: 5, mmi_roman: "V", mmi_label: "Moderate",
    radius_km: 120, color: "#ADFF2F", fill_opacity: 0.10,
    description: "Felt by nearly everyone, minor breakage",
  },
  {
    mmi: 4, mmi_roman: "IV", mmi_label: "Light",
    radius_km: 180, color: "#00CED1", fill_opacity: 0.08,
    description: "Felt indoors, rattling sensations",
  },
];

// ─── MMI CALCULATION ────────────────────────────────────────

/**
 * Estimate peak MMI at the epicenter from magnitude and depth.
 * 
 * Uses a simplified empirical model based on the Worden et al. (2012)
 * ground-motion intensity conversion equations (GMICE):
 * 
 *   MMI_epicenter ≈ 1.5 * M - 0.8 * log10(depth_km) - 0.6
 * 
 * Clamped to valid MMI range [1, 12].
 */
export function magnitudeToMMI(magnitude: number, depthKm: number): number {
  // Prevent log(0) - minimum depth of 1 km
  const safeDepth = Math.max(depthKm, 1);
  
  // Empirical conversion: shallower = more intense, higher magnitude = more intense
  const rawMMI = 1.5 * magnitude - 0.8 * Math.log10(safeDepth) - 0.6;
  
  // Clamp to valid MMI range
  return Math.round(Math.min(12, Math.max(1, rawMMI)));
}

/**
 * Get the roman numeral string for an MMI value.
 */
export function mmiToRoman(mmi: number): string {
  return ROMAN_NUMERALS[Math.min(12, Math.max(1, mmi))] ?? `${mmi}`;
}

/**
 * Get a human-readable description for an MMI value.
 */
export function mmiDescription(mmi: number): string {
  const labels: Record<number, string> = {
    1: "Not Felt", 2: "Weak", 3: "Weak",
    4: "Light", 5: "Moderate", 6: "Strong",
    7: "Very Strong", 8: "Severe", 9: "Violent",
    10: "Extreme", 11: "Extreme", 12: "Extreme",
  };
  return labels[Math.min(12, Math.max(1, mmi))] ?? "Unknown";
}

// ─── BUFFER ZONE GENERATION ─────────────────────────────────

/**
 * Generate concentric buffer zones (GeoJSON polygons) around the epicenter,
 * one for each MMI intensity level that the earthquake can produce.
 * 
 * Only generates zones where MMI <= peak_mmi (i.e., earthquake is strong enough).
 * Zones are returned from innermost (highest MMI) to outermost (lowest MMI).
 */
export function generateBufferZones(
  lat: number,
  lng: number,
  magnitude: number,
  depthKm: number
): { peakMMI: number; zones: Array<MMIZone & { geojson: Feature<Polygon> }> } {
  const peakMMI = magnitudeToMMI(magnitude, depthKm);
  const epicenter = turf.point([lng, lat]);

  // Filter zones that are <= peak MMI, then scale radii by magnitude
  const applicableZones = MMI_ZONE_CONFIG
    .filter((zone) => zone.mmi <= peakMMI)
    .map((zone) => {
      // Scale radius based on depth: shallow quakes have wider felt area
      const depthFactor = Math.max(0.5, 1.5 - (depthKm / 100));
      // Scale radius based on magnitude relative to baseline (M6.0)
      const magFactor = Math.pow(10, (magnitude - 6.0) * 0.3);
      
      const scaledRadius = Math.max(1, zone.radius_km * depthFactor * magFactor);

      // Create buffer polygon using Turf.js
      const buffered = turf.buffer(epicenter, scaledRadius, {
        units: "kilometers",
        steps: 64, // Smooth circle approximation
      });

      return {
        ...zone,
        radius_km: Math.round(scaledRadius * 10) / 10,
        geojson: buffered as Feature<Polygon>,
      };
    });

  return { peakMMI, zones: applicableZones };
}

// ─── INFRASTRUCTURE FILTERING ───────────────────────────────

/**
 * Filter infrastructure points that fall within a buffer zone polygon.
 * Uses Turf.js booleanPointInPolygon for precise spatial containment check.
 */
export function findInfrastructureInZone(
  bufferPolygon: Feature<Polygon>,
  infrastructure: InfrastructurePoint[],
  epicenterLat: number,
  epicenterLng: number,
  mmiZoneLabel: string
): InfrastructurePoint[] {
  const epicenter = turf.point([epicenterLng, epicenterLat]);

  return infrastructure
    .filter((infra) => {
      const pt = turf.point([infra.lng, infra.lat]);
      return turf.booleanPointInPolygon(pt, bufferPolygon);
    })
    .map((infra) => {
      const pt = turf.point([infra.lng, infra.lat]);
      const distance = turf.distance(epicenter, pt, { units: "kilometers" });
      return {
        ...infra,
        distance_km: Math.round(distance * 10) / 10,
        mmi_zone: mmiZoneLabel,
      };
    })
    .sort((a, b) => a.distance_km - b.distance_km);
}

/**
 * Compute the bounding box of the outermost buffer zone for Overpass API queries.
 */
export function getBufferBoundingBox(
  zones: Array<{ geojson: Feature<Polygon> }>
): [number, number, number, number] | null {
  if (zones.length === 0) return null;

  // Last zone is the outermost (lowest MMI, largest radius)
  const outermost = zones[zones.length - 1].geojson;
  const bbox = turf.bbox(outermost);
  
  // Returns [minLng, minLat, maxLng, maxLat] — Overpass wants [south, west, north, east]
  return [bbox[1], bbox[0], bbox[3], bbox[2]];
}

// ─── TYPE LABEL MAPPING ─────────────────────────────────────

const INFRASTRUCTURE_TYPE_LABELS: Record<string, string> = {
  hospital: "Hospital",
  school: "School",
  police: "Police Station",
  fire_station: "Fire Station",
  clinic: "Clinic/Health Center",
  university: "University",
};

export function getInfrastructureTypeLabel(type: string): string {
  return INFRASTRUCTURE_TYPE_LABELS[type] ?? type;
}
