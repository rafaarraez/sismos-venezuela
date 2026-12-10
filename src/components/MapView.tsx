"use client";

import "leaflet/dist/leaflet.css";
import "maplibre-gl/dist/maplibre-gl.css";
import { useEffect, useRef } from "react";
import { MapContainer, CircleMarker, Popup, useMap } from "react-leaflet";
import { DomEvent } from "leaflet";
import type {
  CircleMarker as LeafletCircleMarker,
  LatLngTuple,
} from "leaflet";
import { maplibreGL } from "@maplibre/maplibre-gl-leaflet";
import { House, Minus, Plus } from "lucide-react";
import { magnitudeColor, magnitudeInfo } from "@/lib/constants";
import { formatDateTime } from "@/lib/format";
import type { Quake } from "@/lib/types";

/** Vista inicial: Venezuela completa. */
const INITIAL_CENTER: LatLngTuple = [8.0, -66.0];
const INITIAL_ZOOM = 6;

/**
 * Mapa base vectorial de OpenFreeMap (datos de OpenStreetMap): libre,
 * sin API key, sin límites ni marcas de agua.
 */
const BASEMAP_STYLE = "https://tiles.openfreemap.org/styles/dark";

type ColorProperty =
  | "background-color"
  | "fill-color"
  | "line-color"
  | "text-color";

/** Ajustes al estilo gris de OpenFreeMap para que combine con el tema azul noche. */
const BASEMAP_TINT: [layer: string, property: ColorProperty, value: string][] = [
  ["background", "background-color", "#0a0e1a"],
  ["water", "fill-color", "#101a2f"],
  ["boundary_country_z0-4", "line-color", "#3b4a66"],
  ["boundary_country_z5-", "line-color", "#3b4a66"],
  ["boundary_state", "line-color", "#253149"],
  ["highway_motorway_casing", "line-color", "#1e2940"],
  ["highway_motorway_inner", "line-color", "#2b3a57"],
  ["highway_major_casing", "line-color", "#1a2336"],
  ["highway_major_inner", "line-color", "#202b42"],
  ["highway_major_subtle", "line-color", "#1a2336"],
  ["highway_motorway_subtle", "line-color", "#1a2336"],
  ["highway_minor", "line-color", "#151d2e"],
  ["place_country_major", "text-color", "#94a3b8"],
  ["place_country_minor", "text-color", "#94a3b8"],
  ["place_country_other", "text-color", "#94a3b8"],
  ["place_state", "text-color", "#64748b"],
  ["place_city_large", "text-color", "#8b97ad"],
  ["place_city", "text-color", "#8b97ad"],
  ["place_town", "text-color", "#6b778d"],
  ["water_name", "text-color", "#3e5a85"],
];

/** Monta el estilo vectorial como capa base dentro del mapa de Leaflet. */
function Basemap() {
  const map = useMap();

  useEffect(() => {
    const layer = maplibreGL({ style: BASEMAP_STYLE }).addTo(map);
    const gl = layer.getMaplibreMap();
    gl.once("style.load", () => {
      for (const [id, prop, value] of BASEMAP_TINT) {
        if (gl.getLayer(id)) gl.setPaintProperty(id, prop, value);
      }
    });
    return () => {
      layer.remove();
    };
  }, [map]);

  return null;
}

/**
 * Zoom con la rueda del mouse sin "atrapar" el scroll de la página: se activa
 * cuando el cursor se mueve dentro del mapa y se desactiva al salir. Si la
 * página se desplaza por debajo de un cursor quieto, la rueda sigue
 * desplazando la página en vez de hacer zoom.
 */
function WheelZoomOnHover() {
  const map = useMap();

  useEffect(() => {
    const el = map.getContainer();
    const onMove = (e: PointerEvent) => {
      // Los movimientos sintéticos que emite el navegador tras un scroll
      // llegan sin desplazamiento; solo cuenta un movimiento real.
      if (e.pointerType === "mouse" && (e.movementX || e.movementY)) {
        map.scrollWheelZoom.enable();
      }
    };
    const onLeave = () => map.scrollWheelZoom.disable();
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);
    return () => {
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
    };
  }, [map]);

  return null;
}

/** Botones de zoom y "volver a la vista general", con el estilo del dashboard. */
function MapControls() {
  const map = useMap();
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    // Que los clics y la rueda sobre los botones no lleguen al mapa.
    if (!ref.current) return;
    DomEvent.disableClickPropagation(ref.current);
    DomEvent.disableScrollPropagation(ref.current);
  }, []);

  const buttons = [
    { label: "Acercar", Icon: Plus, onClick: () => map.zoomIn() },
    { label: "Alejar", Icon: Minus, onClick: () => map.zoomOut() },
    {
      label: "Ver todo Venezuela",
      Icon: House,
      onClick: () =>
        map.flyTo(INITIAL_CENTER, INITIAL_ZOOM, { duration: 0.8 }),
    },
  ];

  return (
    <div
      ref={ref}
      className="absolute left-3 top-3 z-[1000] flex flex-col overflow-hidden rounded-xl border border-border-strong bg-[#121829]/85 shadow-lg shadow-black/40 backdrop-blur"
    >
      {buttons.map(({ label, Icon, onClick }, i) => (
        <button
          key={label}
          type="button"
          onClick={onClick}
          title={label}
          aria-label={label}
          className={`grid h-9 w-9 place-items-center text-muted transition hover:bg-white/10 hover:text-fg ${
            i > 0 ? "border-t border-border" : ""
          }`}
        >
          <Icon size={16} />
        </button>
      ))}
    </div>
  );
}

/** Radio del marcador en px según la magnitud. */
function radius(mag: number | null): number {
  if (mag == null) return 5;
  return Math.max(4, mag * mag * 0.9);
}

type MarkerRefs = Map<string, LeafletCircleMarker>;

/** Vuela al sismo seleccionado en la lista y abre su popup. */
function FlyToSelected({
  quake,
  markers,
}: {
  quake: Quake | undefined;
  markers: React.RefObject<MarkerRefs>;
}) {
  const map = useMap();
  const id = quake?.id;
  const lat = quake?.lat;
  const lon = quake?.lon;

  useEffect(() => {
    if (id == null || lat == null || lon == null) return;
    map.flyTo([lat, lon], Math.max(map.getZoom(), 8), { duration: 0.8 });
    markers.current?.get(id)?.openPopup();
  }, [id, lat, lon, map, markers]);

  return null;
}

export default function MapView({
  quakes,
  allQuakes,
  showHistory,
  highlightId,
  selectedId,
}: {
  quakes: Quake[];
  /** Dataset completo: lo filtrado fuera se pinta como fantasma de contexto. */
  allQuakes: Quake[];
  /** Si se pintan los sismos del histórico que no pasan el filtro. */
  showHistory: boolean;
  highlightId: string | null;
  selectedId: string | null;
}) {
  const markersRef = useRef<MarkerRefs>(new Map());
  const highlighted = highlightId
    ? quakes.find((q) => q.id === highlightId)
    : undefined;

  const visible = new Set(quakes.map((q) => q.id));
  const ghosts = showHistory
    ? allQuakes.filter((q) => !visible.has(q.id))
    : [];

  return (
    <MapContainer
      center={INITIAL_CENTER}
      zoom={INITIAL_ZOOM}
      minZoom={4}
      maxZoom={14}
      zoomSnap={0.25}
      wheelPxPerZoomLevel={100}
      scrollWheelZoom={false}
      zoomControl={false}
      style={{ height: "100%", width: "100%" }}
      className="z-0"
    >
      <Basemap />
      <WheelZoomOnHover />
      <MapControls />

      {/* Histórico fuera del filtro: contexto tenue, no interactivo. */}
      {ghosts.map((q) => (
        <CircleMarker
          key={`ghost-${q.id}`}
          center={[q.lat, q.lon]}
          radius={2.5}
          interactive={false}
          pathOptions={{
            color: "#64748b",
            fillColor: "#64748b",
            fillOpacity: 0.2,
            opacity: 0.25,
            weight: 1,
          }}
        />
      ))}

      {quakes.map((q) => {
        const color = magnitudeColor(q.mag);
        const active = q.id === highlightId;
        return (
          <CircleMarker
            key={q.id}
            ref={(m) => {
              if (m) markersRef.current.set(q.id, m);
              else markersRef.current.delete(q.id);
            }}
            center={[q.lat, q.lon]}
            radius={radius(q.mag)}
            pathOptions={{
              color,
              fillColor: color,
              fillOpacity: active ? 0.85 : 0.45,
              weight: active ? 3 : 1.5,
            }}
          >
            <Popup>
              <div className="space-y-1 text-xs">
                <p className="text-sm font-semibold">{q.place}</p>
                <p>
                  Magnitud:{" "}
                  <b style={{ color }}>
                    {q.mag != null ? q.mag.toFixed(1) : "N/D"}
                  </b>{" "}
                  ({magnitudeInfo(q.mag).label})
                </p>
                <p>Profundidad: {q.depth.toFixed(0)} km</p>
                <p>{formatDateTime(q.time)}</p>
                <p className="opacity-70">Fuente: {q.source}</p>
                {q.url && (
                  <a href={q.url} target="_blank" rel="noopener noreferrer">
                    Ver detalle →
                  </a>
                )}
              </div>
            </Popup>
          </CircleMarker>
        );
      })}

      {/* Anillo indicador sobre el sismo resaltado desde la lista. */}
      {highlighted && (
        <CircleMarker
          center={[highlighted.lat, highlighted.lon]}
          radius={radius(highlighted.mag) + 6}
          interactive={false}
          pathOptions={{
            color: "#ffffff",
            weight: 2,
            fill: false,
            dashArray: "4 4",
          }}
        />
      )}

      <FlyToSelected
        quake={quakes.find((q) => q.id === selectedId)}
        markers={markersRef}
      />
    </MapContainer>
  );
}
