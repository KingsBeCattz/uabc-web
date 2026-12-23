"use client";

import { useEffect, useRef } from "react";
import type { GeoJSONSource, Map as MapLibreMap, Marker } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { applyAmazonMapStyle } from "@/lib/amazon-map-style";
import { campusCircleFeature, type CampusPrecinct } from "@/data/faculty-sites";

const STYLE_URL = "https://tiles.openfreemap.org/styles/positron";
const WORKER_URL = "/maplibre-gl-worker.mjs";
const MAP_ZOOM = 16;
const CAMPUS_SOURCE = "uabc-campus";
const CAMPUS_FILL = "uabc-campus-fill";
const CAMPUS_LINE = "uabc-campus-line";
const CAMPUS_LABEL = "uabc-campus-label";

function mapPadding() {
  return window.matchMedia("(max-width: 800px)").matches
    ? { top: 16, right: 16, bottom: 16, left: 16 }
    : { top: 16, right: 40, bottom: 24, left: 448 };
}

type MapPoint = { lat: number; lng: number; name: string };

type RestaurantsMapProps = {
  precinct: CampusPrecinct;
  place: MapPoint;
};

function campusCollection(precinct: CampusPrecinct) {
  return {
    type: "FeatureCollection" as const,
    features: [
      campusCircleFeature(precinct),
      {
        type: "Feature" as const,
        properties: { label: precinct.label },
        geometry: { type: "Point" as const, coordinates: [precinct.lng, precinct.lat] },
      },
    ],
  };
}

function makePlacePin() {
  const pin = document.createElement("div");
  pin.className = "restaurants-map-pin is-place";
  pin.setAttribute("aria-hidden", "true");
  pin.innerHTML = `<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"/><path d="M7 2v20"/><path d="M21 15V2a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"/></svg>`;
  return pin;
}

function addCampusLayers(map: MapLibreMap, precinct: CampusPrecinct) {
  if (!map.getSource(CAMPUS_SOURCE)) {
    map.addSource(CAMPUS_SOURCE, { type: "geojson", data: campusCollection(precinct) });
    map.addLayer({
      id: CAMPUS_FILL,
      type: "fill",
      source: CAMPUS_SOURCE,
      filter: ["==", ["geometry-type"], "Polygon"],
      paint: { "fill-color": "#00723f", "fill-opacity": 0.08 },
    });
    map.addLayer({
      id: CAMPUS_LINE,
      type: "line",
      source: CAMPUS_SOURCE,
      filter: ["==", ["geometry-type"], "Polygon"],
      paint: {
        "line-color": "#00723f",
        "line-width": 2,
        "line-dasharray": [2, 1.4],
        "line-opacity": 0.95,
      },
    });
    map.addLayer({
      id: CAMPUS_LABEL,
      type: "symbol",
      source: CAMPUS_SOURCE,
      filter: ["==", ["geometry-type"], "Point"],
      layout: {
        "text-field": ["get", "label"],
        "text-size": 12,
        "text-anchor": "center",
        "text-allow-overlap": true,
      },
      paint: {
        "text-color": "#00723f",
        "text-halo-color": "#f5f1ed",
        "text-halo-width": 1.4,
      },
    });
    return;
  }
  const source = map.getSource(CAMPUS_SOURCE) as GeoJSONSource;
  source.setData(campusCollection(precinct));
}

function fitCampus(map: MapLibreMap, precinct: CampusPrecinct, place: MapPoint, duration: number) {
  const padding = mapPadding();
  const circle = campusCircleFeature(precinct).geometry.coordinates[0];
  void import("maplibre-gl").then(({ LngLatBounds }) => {
    const bounds = new LngLatBounds();
    for (const [lng, lat] of circle) bounds.extend([lng, lat]);
    bounds.extend([place.lng, place.lat]);
    map.fitBounds(bounds, { padding, maxZoom: MAP_ZOOM, duration });
  });
}

export function RestaurantsMap({ precinct, place }: RestaurantsMapProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const placeMarkerRef = useRef<Marker | null>(null);
  const stateRef = useRef({ precinct, place });
  stateRef.current = { precinct, place };

  useEffect(() => {
    const node = rootRef.current;
    if (!node) return;
    const root: HTMLDivElement = node;

    let cancelled = false;
    let resizeObserver: ResizeObserver | undefined;

    async function start() {
      const { Map, Marker, NavigationControl, setWorkerUrl } = await import("maplibre-gl");
      const workerCode = await fetch(new URL(WORKER_URL, window.location.origin)).then((response) => {
        if (!response.ok) throw new Error("No se pudo cargar el worker del mapa.");
        return response.text();
      });
      setWorkerUrl(URL.createObjectURL(new Blob([workerCode], { type: "text/javascript" })));
      if (cancelled || !root.isConnected) return;

      const start = stateRef.current;
      const map = new Map({
        container: root,
        style: STYLE_URL,
        center: [start.precinct.lng, start.precinct.lat],
        zoom: MAP_ZOOM,
        minZoom: 12,
        maxZoom: 18,
        dragRotate: false,
        pitchWithRotate: false,
        attributionControl: { compact: true },
      });
      map.touchZoomRotate.disableRotation();
      map.addControl(new NavigationControl({ showCompass: false, visualizePitch: false }), "top-right");

      const placeMarker = new Marker({ element: makePlacePin(), anchor: "center" })
        .setLngLat([start.place.lng, start.place.lat])
        .addTo(map);

      function frame(duration = 0) {
        map.resize();
        if (!map.isStyleLoaded()) return;
        const next = stateRef.current;
        addCampusLayers(map, next.precinct);
        placeMarker.setLngLat([next.place.lng, next.place.lat]);
        fitCampus(map, next.precinct, next.place, duration);
      }

      map.on("load", () => {
        applyAmazonMapStyle(map);
        frame(0);
      });
      map.on("error", (event) => {
        console.error(event.error ?? event);
      });
      requestAnimationFrame(() => frame(0));
      resizeObserver = new ResizeObserver(() => {
        map.resize();
        map.setPadding(mapPadding());
      });
      resizeObserver.observe(root);
      mapRef.current = map;
      placeMarkerRef.current = placeMarker;
    }

    start().catch((error) => {
      console.error(error);
    });
    return () => {
      cancelled = true;
      resizeObserver?.disconnect();
      placeMarkerRef.current?.remove();
      placeMarkerRef.current = null;
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    placeMarkerRef.current?.setLngLat([place.lng, place.lat]);
    if (map.isStyleLoaded()) addCampusLayers(map, precinct);
    fitCampus(map, precinct, place, 700);
  }, [precinct, place.lat, place.lng, place.name]);

  return <div ref={rootRef} className="restaurants-map-canvas" />;
}
