export interface EarthquakeRaw {
  Tanggal: string;
  Jam: string;
  DateTime: string;
  Coordinates: string;
  Lintang: string;
  Bujur: string;
  Magnitude: string;
  Kedalaman: string;
  Wilayah: string;
  Potensi: string;
}

export interface Earthquake {
  id: string;
  date: string;
  time: string;
  dateTime: string;
  lat: number;
  lng: number;
  magnitude: number;
  depth: string;
  location: string;
  tsunami: string;
  coordinates: string;
}

export interface BMKGResponse {
  Infogempa: {
    gempa: EarthquakeRaw[];
  };
}
