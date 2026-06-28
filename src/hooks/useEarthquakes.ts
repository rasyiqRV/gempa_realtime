"use client";

import { useState, useEffect, useCallback } from "react";
import type { Earthquake, BMKGResponse, EarthquakeRaw } from "@/types/earthquake";

function parseEarthquake(raw: EarthquakeRaw, index: number): Earthquake {
  const [lat, lng] = raw.Coordinates.split(",").map(Number);
  return {
    id: `eq-${index}-${raw.DateTime}`,
    date: raw.Tanggal,
    time: raw.Jam,
    dateTime: raw.DateTime,
    lat,
    lng,
    magnitude: parseFloat(raw.Magnitude),
    depth: raw.Kedalaman,
    location: raw.Wilayah,
    tsunami: raw.Potensi,
    coordinates: raw.Coordinates,
  };
}

const REFRESH_INTERVAL = 3 * 60 * 1000; // 3 minutes

export function useEarthquakes() {
  const [earthquakes, setEarthquakes] = useState<Earthquake[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const fetchData = useCallback(async () => {
    try {
      setError(null);
      const res = await fetch("/api/earthquakes");
      if (!res.ok) throw new Error("Failed to fetch");
      const data: BMKGResponse = await res.json();
      const parsed = data.Infogempa.gempa.map(parseEarthquake);
      setEarthquakes(parsed);
      setLastUpdated(new Date());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, REFRESH_INTERVAL);
    return () => clearInterval(interval);
  }, [fetchData]);

  return { earthquakes, loading, error, lastUpdated, refetch: fetchData };
}
