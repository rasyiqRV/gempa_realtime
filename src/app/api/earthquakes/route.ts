import { NextResponse } from "next/server";

const BMKG_URL =
  "https://data.bmkg.go.id/DataMKG/TEWS/gempaterkini.json";

export async function GET() {
  try {
    const response = await fetch(BMKG_URL, {
      next: { revalidate: 60 },
    });

    if (!response.ok) {
      throw new Error(`BMKG API responded with status: ${response.status}`);
    }

    const data = await response.json();
    return NextResponse.json(data);
  } catch (error) {
    console.error("Failed to fetch earthquake data:", error);
    return NextResponse.json(
      { error: "Failed to fetch earthquake data from BMKG" },
      { status: 502 }
    );
  }
}
