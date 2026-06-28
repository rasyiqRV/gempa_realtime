import { NextResponse } from "next/server";
import { Earthquake } from "@/types/earthquake";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const startDate = searchParams.get("startDate");
  const endDate = searchParams.get("endDate");

  if (!startDate || !endDate) {
    return NextResponse.json({ error: "Missing date range" }, { status: 400 });
  }

  try {
    const url = `https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&starttime=${startDate}&endtime=${endDate}&minlatitude=-11&maxlatitude=6&minlongitude=95&maxlongitude=141&minmagnitude=4.5`;
    const response = await fetch(url);
    
    if (!response.ok) {
       throw new Error("Failed to fetch historical data from USGS");
    }

    const data = await response.json();
    
    // Map GeoJSON response to our Earthquake type structure
    const earthquakes: Earthquake[] = data.features.map((feature: any) => {
      const { properties, geometry, id } = feature;
      const date = new Date(properties.time);
      
      const dateStr = date.toLocaleDateString("id-ID", { day: '2-digit', month: 'short', year: 'numeric' });
      const timeStr = date.toLocaleTimeString("id-ID", { hour12: false }) + " WIB";
      
      let tsunamiFlag = "UNKNOWN";
      if (properties.tsunami === 1) {
        tsunamiFlag = "1";
      } else if (properties.tsunami === 0) {
        tsunamiFlag = "0";
      }

      return {
        id: id,
        date: dateStr,
        time: timeStr,
        dateTime: date.toISOString(),
        lat: geometry.coordinates[1],
        lng: geometry.coordinates[0],
        magnitude: properties.mag,
        depth: `${geometry.coordinates[2]} km`,
        location: properties.place,
        tsunami: tsunamiFlag,
        coordinates: `${geometry.coordinates[1].toFixed(2)}, ${geometry.coordinates[0].toFixed(2)}`
      };
    });

    return NextResponse.json(earthquakes);
  } catch (error) {
    console.error("USGS API Error:", error);
    return NextResponse.json({ error: "Failed to fetch" }, { status: 500 });
  }
}
