/**
 * Overpass API Service — Fetches critical infrastructure from OpenStreetMap.
 * 
 * Queries the Overpass API for hospitals, schools, police stations, fire stations,
 * and clinics within a bounding box. No API key required.
 * 
 * Overpass API docs: https://wiki.openstreetmap.org/wiki/Overpass_API
 */

import type { InfrastructurePoint } from "./spatialAnalysis";
import { getInfrastructureTypeLabel } from "./spatialAnalysis";

const OVERPASS_API_URL = "https://overpass-api.de/api/interpreter";

// Fallback endpoints in case the primary is rate-limited
const OVERPASS_FALLBACK_URLS = [
  "https://overpass.kumi.systems/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
];

/**
 * Build an Overpass QL query for critical infrastructure within a bounding box.
 * bbox format: [south, west, north, east]
 */
function buildOverpassQuery(bbox: [number, number, number, number]): string {
  const [south, west, north, east] = bbox;
  const bboxStr = `${south},${west},${north},${east}`;

  return `
[out:json][timeout:25];
(
  nwr["amenity"="hospital"](${bboxStr});
  nwr["amenity"="school"](${bboxStr});
  nwr["amenity"="police"](${bboxStr});
  nwr["amenity"="fire_station"](${bboxStr});
  nwr["amenity"="clinic"](${bboxStr});
  nwr["amenity"="university"](${bboxStr});
);
out center body qt;
  `.trim();
}

/**
 * Parse a single Overpass element into our InfrastructurePoint format.
 * Handles both node elements (lat/lon directly) and way/relation elements
 * (use the 'center' property computed by Overpass).
 */
function parseOverpassElement(element: any): InfrastructurePoint | null {
  const lat = element.lat ?? element.center?.lat;
  const lng = element.lon ?? element.center?.lon;

  if (lat == null || lng == null) return null;

  const amenityType = element.tags?.amenity ?? "unknown";
  const name =
    element.tags?.name ??
    element.tags?.["name:en"] ??
    element.tags?.["name:id"] ??
    `Unnamed ${getInfrastructureTypeLabel(amenityType)}`;

  return {
    id: element.id,
    name,
    type: amenityType,
    type_label: getInfrastructureTypeLabel(amenityType),
    lat,
    lng,
    distance_km: 0, // Will be calculated during spatial analysis
    mmi_zone: "",    // Will be assigned during zone filtering
  };
}

/**
 * Fetch critical infrastructure from the Overpass API.
 * 
 * @param bbox - Bounding box [south, west, north, east]
 * @returns Array of InfrastructurePoint
 */
export async function fetchInfrastructure(
  bbox: [number, number, number, number]
): Promise<InfrastructurePoint[]> {
  const query = buildOverpassQuery(bbox);
  const urls = [OVERPASS_API_URL, ...OVERPASS_FALLBACK_URLS];

  let lastError: Error | null = null;

  for (const url of urls) {
    try {
      const response = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: `data=${encodeURIComponent(query)}`,
        signal: AbortSignal.timeout(30000), // 30s timeout
      });

      if (!response.ok) {
        throw new Error(
          `Overpass API (${url}) responded with status ${response.status}`
        );
      }

      const data = await response.json();

      if (!data.elements || !Array.isArray(data.elements)) {
        console.warn(`Overpass API returned no elements from ${url}`);
        return [];
      }

      const infrastructure: InfrastructurePoint[] = data.elements
        .map(parseOverpassElement)
        .filter((item: InfrastructurePoint | null): item is InfrastructurePoint => item !== null);

      console.log(
        `[Overpass] Fetched ${infrastructure.length} infrastructure points from ${url} ` +
        `(bbox: ${bbox.join(", ")})`
      );

      return infrastructure;
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
      console.warn(`[Overpass] Failed to fetch from ${url}:`, lastError.message);
      continue; // Try next endpoint
    }
  }

  console.error("[Overpass] All endpoints failed:", lastError?.message);
  // Return empty array rather than throwing — graceful degradation
  return [];
}
