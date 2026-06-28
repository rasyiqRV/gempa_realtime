import { useState } from "react";
import { Search, Calendar, RefreshCcw } from "lucide-react";
import type { Earthquake } from "@/types/earthquake";

interface TacticalTimeFilterProps {
  onFetchStart: () => void;
  onFetchComplete: (data: Earthquake[]) => void;
  onReset: () => void;
  isLoading: boolean;
}

export default function TacticalTimeFilter({
  onFetchStart,
  onFetchComplete,
  onReset,
  isLoading,
}: TacticalTimeFilterProps) {
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const handleScan = async () => {
    if (!startDate || !endDate) return;

    onFetchStart();
    try {
      const res = await fetch(`/api/historical-earthquakes?startDate=${startDate}&endDate=${endDate}`);
      if (!res.ok) throw new Error("Fetch failed");
      const data = await res.json();
      onFetchComplete(data);
    } catch (error) {
      console.error(error);
      onFetchComplete([]);
    }
  };

  return (
    <div className="fixed top-[52px] right-2 sm:top-4 sm:right-4 z-[1000] flex flex-col gap-1.5 sm:gap-2 p-2 sm:p-3 bg-slate-900/90 backdrop-blur-md border border-amber-500/30 rounded shadow-[0_0_15px_rgba(245,158,11,0.15)] font-mono max-w-[calc(100%-16px)] sm:max-w-none">
      <div className="flex items-center gap-2 mb-1">
        <Calendar size={14} className="text-amber-500" />
        <span className="text-xs font-bold text-amber-500 tracking-widest uppercase">
          ARCHIVAL SCAN
        </span>
      </div>
      
      <div className="flex items-center gap-2">
        <input
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          className="bg-black/50 border border-amber-500/40 text-amber-50 text-xs px-2 py-1 outline-none focus:border-amber-400 transition-colors"
          disabled={isLoading}
        />
        <span className="text-amber-500/50 text-xs">-</span>
        <input
          type="date"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
          className="bg-black/50 border border-amber-500/40 text-amber-50 text-xs px-2 py-1 outline-none focus:border-amber-400 transition-colors"
          disabled={isLoading}
        />
      </div>

      <div className="flex gap-2 mt-1">
        <button
          onClick={handleScan}
          disabled={!startDate || !endDate || isLoading}
          className="flex-1 flex items-center justify-center gap-2 bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/50 text-amber-400 text-xs py-1.5 px-3 font-bold tracking-wider uppercase transition-all disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Search size={12} />
          EXECUTE SCAN
        </button>
        <button
          onClick={() => {
            setStartDate("");
            setEndDate("");
            onReset();
          }}
          disabled={isLoading}
          className="flex items-center justify-center bg-red-500/20 hover:bg-red-500/30 border border-red-500/50 text-red-400 p-1.5 transition-all disabled:opacity-50"
          title="Reset to Live Feed"
        >
          <RefreshCcw size={14} />
        </button>
      </div>
    </div>
  );
}
