/**
 * Historical Tsunami Data API
 *
 * GET /api/tsunami-history?lat=&lng=&radius=5
 *
 * Fetches real historical tsunami events from the NOAA/NCEI HaZEL database
 * for a geographic region around the given coordinates. Returns events sorted
 * by year (most recent first), with magnitude, deaths, and wave height data.
 *
 * Data source: https://www.ngdc.noaa.gov/hazel/hazard-service/api/v1/tsunamis/events
 */

import { NextRequest, NextResponse } from "next/server";

const NOAA_TSUNAMI_API =
  "https://www.ngdc.noaa.gov/hazel/hazard-service/api/v1/tsunamis/events";

interface TsunamiEvent {
  id: number;
  year: number;
  month?: number;
  day?: number;
  country?: string;
  locationName?: string;
  latitude?: number;
  longitude?: number;
  eqMagnitude?: number;
  eqDepth?: number;
  maxWaterHeight?: number;
  deaths?: number;
  deathsTotal?: number;
  damageMillionsDollars?: number;
  damageMillionsDollarsTotal?: number;
  housesDestroyed?: number;
  housesDestroyedTotal?: number;
  causeCode?: number;
  eventValidity?: number;
  oceanicTsunami?: boolean;
}

// Human-readable cause codes from NOAA
function getCauseLabel(code?: number): string {
  switch (code) {
    case 0: return "Unknown";
    case 1: return "Earthquake";
    case 2: return "Questionable Earthquake";
    case 3: return "Earthquake & Landslide";
    case 4: return "Volcano & Earthquake";
    case 5: return "Volcano, Earthquake & Landslide";
    case 6: return "Volcano";
    case 7: return "Volcano & Landslide";
    case 8: return "Landslide";
    case 9: return "Meteorological";
    case 10: return "Explosion";
    case 11: return "Astronomical Tide";
    default: return "Unknown";
  }
}

// Validity descriptions from NOAA
function getValidityLabel(code?: number): string {
  switch (code) {
    case -1: return "Erroneous entry";
    case 0: return "Event that only caused a seiche or disturbance";
    case 1: return "Questionable tsunami";
    case 2: return "Probable tsunami";
    case 3: return "Definite tsunami";
    case 4: return "Definite tsunami";
    default: return "Unknown";
  }
}

export async function GET(req: NextRequest) {
  const params = req.nextUrl.searchParams;
  const lat = parseFloat(params.get("lat") || "0");
  const lng = parseFloat(params.get("lng") || "0");
  const radius = parseFloat(params.get("radius") || "5"); // degrees

  if (isNaN(lat) || isNaN(lng)) {
    return NextResponse.json(
      { error: "Missing or invalid lat/lng parameters" },
      { status: 400 }
    );
  }

  // Build bounding box around the epicenter
  const minLat = Math.max(-90, lat - radius);
  const maxLat = Math.min(90, lat + radius);
  const minLng = Math.max(-180, lng - radius);
  const maxLng = Math.min(180, lng + radius);

  const apiUrl = `${NOAA_TSUNAMI_API}?minLatitude=${minLat}&maxLatitude=${maxLat}&minLongitude=${minLng}&maxLongitude=${maxLng}&minYear=1900&maxYear=${new Date().getFullYear()}`;

  console.log(`[TsunamiHistory] Fetching from NOAA for (${lat}, ${lng}) ±${radius}°`);

  try {
    const response = await fetch(apiUrl, {
      headers: { Accept: "application/json" },
      next: { revalidate: 3600 }, // Cache for 1 hour
    });

    if (!response.ok) {
      throw new Error(`NOAA API responded with status: ${response.status}`);
    }

    const data = await response.json();
    const rawEvents: TsunamiEvent[] = data.items || [];

    // Process and sort events — most recent & most significant first
    const events = rawEvents
      .filter((e) => (e.eventValidity ?? 0) >= 2) // Only probable/definite tsunamis
      .map((e) => ({
        id: e.id,
        year: e.year,
        month: e.month,
        day: e.day,
        date: [
          e.year,
          e.month ? String(e.month).padStart(2, "0") : null,
          e.day ? String(e.day).padStart(2, "0") : null,
        ]
          .filter(Boolean)
          .join("-"),
        country: e.country || "Unknown",
        location: e.locationName || "Unknown",
        latitude: e.latitude,
        longitude: e.longitude,
        magnitude: e.eqMagnitude || null,
        depth_km: e.eqDepth || null,
        max_wave_height_m: e.maxWaterHeight || null,
        deaths: e.deathsTotal ?? e.deaths ?? null,
        damage_million_usd: e.damageMillionsDollarsTotal ?? e.damageMillionsDollars ?? null,
        houses_destroyed: e.housesDestroyedTotal ?? e.housesDestroyed ?? null,
        cause: getCauseLabel(e.causeCode),
        validity: getValidityLabel(e.eventValidity),
        is_oceanic: e.oceanicTsunami ?? false,
      }))
      .sort((a, b) => {
        // Sort by year descending, then by deaths (deadliest first)
        if (b.year !== a.year) return b.year - a.year;
        return (b.deaths || 0) - (a.deaths || 0);
      });

    // Summary statistics
    const totalEvents = events.length;
    const deadliestEvent = events.reduce(
      (max, e) => ((e.deaths || 0) > (max.deaths || 0) ? e : max),
      events[0] || null
    );
    const totalDeaths = events.reduce((sum, e) => sum + (e.deaths || 0), 0);
    const highestWave = events.reduce(
      (max, e) => Math.max(max, e.max_wave_height_m || 0),
      0
    );

    console.log(
      `[TsunamiHistory] Found ${totalEvents} historical tsunami events near (${lat}, ${lng})`
    );

    return NextResponse.json({
      total_events: totalEvents,
      total_deaths: totalDeaths,
      highest_wave_m: highestWave,
      deadliest_event: deadliestEvent,
      // Return top 10 most significant events for UI display
      events: events.slice(0, 10),
      // Return all events count by decade for trend analysis
      by_decade: getDecadeCounts(events),
      source: "NOAA/NCEI Historical Tsunami Database",
      query: { lat, lng, radius_deg: radius },
    });
  } catch (error) {
    console.error("[TsunamiHistory] Error:", error);
    return NextResponse.json(
      {
        error: "Failed to fetch historical tsunami data",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}

function getDecadeCounts(events: { year: number }[]): Record<string, number> {
  const decades: Record<string, number> = {};
  for (const e of events) {
    const decade = `${Math.floor(e.year / 10) * 10}s`;
    decades[decade] = (decades[decade] || 0) + 1;
  }
  return decades;
}
