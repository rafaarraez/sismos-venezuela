"use client";

import dynamic from "next/dynamic";
import { useState } from "react";
import { MapPin } from "lucide-react";
import { MAGNITUDE_SCALE } from "@/lib/constants";
import type { Quake } from "@/lib/types";

const MapView = dynamic(() => import("./MapView"), {
  ssr: false,
  loading: () => (
    <div className="grid h-full place-items-center text-sm text-muted">
      Cargando mapa…
    </div>
  ),
});

export function QuakeMap({
  quakes,
  allQuakes,
  highlightId,
  selectedId,
}: {
  quakes: Quake[];
  allQuakes: Quake[];
  highlightId: string | null;
  selectedId: string | null;
}) {
  // El histórico fuera del filtro se oculta por defecto para que el mapa
  // muestre lo mismo que la lista; se puede activar como contexto.
  const [showHistory, setShowHistory] = useState(false);
  const historyCount = allQuakes.length - quakes.length;

  return (
    <section className="glass fade-up overflow-hidden p-4 sm:p-5">
      <header className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <MapPin size={17} className="text-accent" />
          <div>
            <h3 className="text-sm font-semibold sm:text-base">
              Mapa sísmico
            </h3>
            <p className="text-xs text-muted">
              Tamaño y color según magnitud
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
          {MAGNITUDE_SCALE.map((s) => (
            <span key={s.label} className="flex items-center gap-1 text-[11px] text-muted">
              <span
                className="inline-block h-2.5 w-2.5 rounded-full"
                style={{ background: s.color }}
              />
              {s.min}+
            </span>
          ))}
          {historyCount > 0 && (
            <button
              type="button"
              onClick={() => setShowHistory((v) => !v)}
              aria-pressed={showHistory}
              title="Muestra en gris los sismos del histórico que no cumplen los filtros"
              className={`flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-medium transition ${
                showHistory
                  ? "bg-accent/20 text-accent"
                  : "text-muted hover:bg-white/5 hover:text-fg"
              }`}
            >
              <span className="inline-block h-2 w-2 rounded-full bg-slate-500" />
              Histórico ({historyCount})
            </button>
          )}
        </div>
      </header>
      <div className="h-[420px] w-full overflow-hidden rounded-xl border border-border sm:h-[520px]">
        <MapView
          quakes={quakes}
          allQuakes={allQuakes}
          showHistory={showHistory}
          highlightId={highlightId}
          selectedId={selectedId}
        />
      </div>
    </section>
  );
}
