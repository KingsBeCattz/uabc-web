"use client";

import { useEffect, useRef } from "react";
import type { GeoJSONSource, Map as MapLibreMap, Marker } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { applyAmazonMapStyle } from "@/lib/amazon-map-style";
import { campusOutlineFeature, type CampusPrecinct } from "@/data/faculty-sites";
import type { CampusRestaurant } from "@/data/campus-restaurants";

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
    : { top: 16, right: 40, bottom: 24, left: 496 };
}

type RestaurantsMapProps = {
  precinct: CampusPrecinct;
  places: CampusRestaurant[];
  selectedId: string;
  onSelect: (id: string) => void;
};

function campusCollection(precinct: CampusPrecinct) {
  const outline = campusOutlineFeature(precinct);
  return {
    type: "FeatureCollection" as const,
    features: [
      { type: "Feature" as const, properties: outline.properties, geometry: outline.geometry },
      {
        type: "Feature" as const,
        properties: { label: precinct.label },
        geometry: { type: "Point" as const, coordinates: [outline.center.lng, outline.center.lat] },
      },
    ],
  };
}

function pinImage(place: CampusRestaurant) {
  return place.logo || place.photo;
}

function makePlacePin(place: CampusRestaurant, selected: boolean, onSelect: (id: string) => void) {
  const pin = document.createElement("button");
  pin.type = "button";
  pin.className = "restaurants-map-pin is-place";
  pin.dataset.selected = selected ? "true" : "";
  pin.setAttribute("aria-label", place.name);
  const img = document.createElement("img");
  img.alt = "";
  img.src = pinImage(place);
  img.addEventListener("error", () => {
    if (img.src !== place.photo) img.src = place.photo;
  });
  pin.append(img);
  pin.addEventListener("click", (event) => {
    event.stopPropagation();
    onSelect(place.id);
  });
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
      paint: { "fill-color": "#00723f", "fill-opacity": 0.1 },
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

function fitCampus(map: MapLibreMap, precinct: CampusPrecinct, duration: number) {
  const padding = mapPadding();
  const ring = campusOutlineFeature(precinct).geometry.coordinates[0];
  void import("maplibre-gl").then(({ LngLatBounds }) => {
    const bounds = new LngLatBounds();
    for (const [lng, lat] of ring) bounds.extend([lng, lat]);
    map.fitBounds(bounds, { padding, maxZoom: 16.4, duration });
  });
}

export function RestaurantsMap({ precinct, places, selectedId, onSelect }: RestaurantsMapProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markersRef = useRef(new Map<string, Marker>());
  const onSelectRef = useRef(onSelect);
  const stateRef = useRef({ precinct, places, selectedId });
  onSelectRef.current = onSelect;
  stateRef.current = { precinct, places, selectedId };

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

      const startState = stateRef.current;
      const map = new Map({
        container: root,
        style: STYLE_URL,
        center: [startState.precinct.lng, startState.precinct.lat],
        zoom: MAP_ZOOM,
        minZoom: 12,
        maxZoom: 18,
        dragRotate: false,
        pitchWithRotate: false,
        attributionControl: { compact: true },
      });
      map.touchZoomRotate.disableRotation();
      map.addControl(new NavigationControl({ showCompass: false, visualizePitch: false }), "top-right");

      let painted = false;

      function syncMarkers() {
        const next = stateRef.current;
        const keep = new Set(next.places.map((place) => place.id));
        for (const [id, marker] of markersRef.current) {
          if (keep.has(id)) continue;
          marker.remove();
          markersRef.current.delete(id);
        }
        for (const place of next.places) {
          const selected = place.id === next.selectedId;
          let marker = markersRef.current.get(place.id);
          if (!marker) {
            marker = new Marker({ element: makePlacePin(place, selected, (id) => onSelectRef.current(id)), anchor: "center" })
              .setLngLat([place.lng, place.lat])
              .addTo(map);
            markersRef.current.set(place.id, marker);
          } else {
            marker.setLngLat([place.lng, place.lat]);
          }
          const pin = marker.getElement();
          pin.dataset.selected = selected ? "true" : "";
          pin.style.zIndex = selected ? "4" : "1";
          const img = pin.querySelector("img");
          if (img && img.src !== pinImage(place)) img.src = pinImage(place);
        }
      }

      function frame(duration = 0) {
        map.resize();
        if (!map.isStyleLoaded()) return;
        addCampusLayers(map, stateRef.current.precinct);
        syncMarkers();
        fitCampus(map, stateRef.current.precinct, duration);
      }

      function onReady() {
        if (cancelled) return;
        if (!painted) {
          applyAmazonMapStyle(map);
          painted = true;
        }
        frame(0);
      }

      if (map.loaded() || map.isStyleLoaded()) onReady();
      map.on("load", onReady);
      map.on("idle", () => {
        const missingCampus = !map.getLayer(CAMPUS_FILL);
        const missingPins = stateRef.current.places.length > 0 && markersRef.current.size === 0;
        if (missingCampus || missingPins) frame(0);
      });
      map.on("error", (event) => {
        console.error(event.error ?? event);
      });
      requestAnimationFrame(() => frame(0));
      resizeObserver = new ResizeObserver(() => {
        frame(0);
      });
      resizeObserver.observe(root);
      mapRef.current = map;
    }

    start().catch((error) => {
      console.error(error);
    });
    return () => {
      cancelled = true;
      resizeObserver?.disconnect();
      for (const marker of markersRef.current.values()) marker.remove();
      markersRef.current.clear();
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (map.isStyleLoaded()) addCampusLayers(map, precinct);
    const keep = new Set(places.map((place) => place.id));
    for (const [id, marker] of markersRef.current) {
      if (keep.has(id)) continue;
      marker.remove();
      markersRef.current.delete(id);
    }
    void import("maplibre-gl").then(({ Marker }) => {
      const current = mapRef.current;
      if (!current) return;
      for (const place of places) {
        const selected = place.id === selectedId;
        let marker = markersRef.current.get(place.id);
        if (!marker) {
          marker = new Marker({ element: makePlacePin(place, selected, (id) => onSelectRef.current(id)), anchor: "center" })
            .setLngLat([place.lng, place.lat])
            .addTo(current);
          markersRef.current.set(place.id, marker);
        } else {
          marker.setLngLat([place.lng, place.lat]);
        }
        const pin = marker.getElement();
        pin.dataset.selected = selected ? "true" : "";
        pin.style.zIndex = selected ? "4" : "1";
        const img = pin.querySelector("img");
        if (img) img.src = pinImage(place);
      }
    });
    if (map.isStyleLoaded()) fitCampus(map, precinct, 700);
  }, [precinct, places, selectedId]);

  return <div ref={rootRef} className="restaurants-map-canvas" />;
}
