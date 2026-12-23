"use client";

import { useEffect, useRef } from "react";
import type { Map as MapLibreMap, Marker } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { applyAmazonMapStyle } from "@/lib/amazon-map-style";

const STYLE_URL = "https://tiles.openfreemap.org/styles/positron";
const WORKER_URL = "/maplibre-gl-worker.mjs";
const MAP_ZOOM = 16;

function mapPadding() {
  return window.matchMedia("(max-width: 800px)").matches
    ? { top: 16, right: 16, bottom: 16, left: 16 }
    : { top: 16, right: 40, bottom: 24, left: 448 };
}

type MapPoint = { lat: number; lng: number; name: string };

type RestaurantsMapProps = {
  faculty: MapPoint;
  place: MapPoint;
};

function makePin(kind: "faculty" | "place") {
  const pin = document.createElement("div");
  pin.className = `restaurants-map-pin is-${kind}`;
  pin.setAttribute("aria-hidden", "true");
  if (kind === "faculty") {
    pin.innerHTML = `<svg viewBox="0 0 24 24" width="14" height="14"><path fill="#fff" d="M12 4.2 4.8 10v10.2h5.2v-6h4v6h5.2V10z"/></svg>`;
  }
  return pin;
}

export function RestaurantsMap({ faculty, place }: RestaurantsMapProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const facultyMarkerRef = useRef<Marker | null>(null);
  const placeMarkerRef = useRef<Marker | null>(null);
  const pointsRef = useRef({ faculty, place });
  pointsRef.current = { faculty, place };

  useEffect(() => {
    const node = rootRef.current;
    if (!node) return;
    const root: HTMLDivElement = node;

    let cancelled = false;
    let resizeObserver: ResizeObserver | undefined;

    async function start() {
      const { Map, Marker, NavigationControl, LngLatBounds, setWorkerUrl } = await import("maplibre-gl");
      const workerCode = await fetch(new URL(WORKER_URL, window.location.origin)).then((response) => {
        if (!response.ok) throw new Error("No se pudo cargar el worker del mapa.");
        return response.text();
      });
      setWorkerUrl(URL.createObjectURL(new Blob([workerCode], { type: "text/javascript" })));
      if (cancelled || !root.isConnected) return;

      const startFaculty = pointsRef.current.faculty;
      const map = new Map({
        container: root,
        style: STYLE_URL,
        center: [startFaculty.lng, startFaculty.lat],
        zoom: MAP_ZOOM,
        minZoom: 12,
        maxZoom: 18,
        dragRotate: false,
        pitchWithRotate: false,
        attributionControl: { compact: true },
      });
      map.touchZoomRotate.disableRotation();
      map.addControl(new NavigationControl({ showCompass: false, visualizePitch: false }), "top-right");

      const facultyMarker = new Marker({ element: makePin("faculty"), anchor: "center" })
        .setLngLat([startFaculty.lng, startFaculty.lat])
        .addTo(map);
      const startPlace = pointsRef.current.place;
      const placeMarker = new Marker({ element: makePin("place"), anchor: "center" })
        .setLngLat([startPlace.lng, startPlace.lat])
        .addTo(map);

      function frame() {
        map.resize();
        const padding = mapPadding();
        const next = pointsRef.current;
        facultyMarker.setLngLat([next.faculty.lng, next.faculty.lat]);
        placeMarker.setLngLat([next.place.lng, next.place.lat]);
        const same = Math.abs(next.faculty.lat - next.place.lat) < 0.00008 && Math.abs(next.faculty.lng - next.place.lng) < 0.00008;
        if (same) {
          map.easeTo({ center: [next.faculty.lng, next.faculty.lat], zoom: MAP_ZOOM, duration: 0, padding });
          return;
        }
        const bounds = new LngLatBounds()
          .extend([next.faculty.lng, next.faculty.lat])
          .extend([next.place.lng, next.place.lat]);
        map.fitBounds(bounds, { padding, maxZoom: MAP_ZOOM, duration: 0 });
      }

      map.on("load", () => {
        applyAmazonMapStyle(map);
        frame();
      });
      map.on("error", (event) => {
        console.error(event.error ?? event);
      });
      requestAnimationFrame(frame);
      resizeObserver = new ResizeObserver(() => {
        map.resize();
        map.setPadding(mapPadding());
      });
      resizeObserver.observe(root);
      mapRef.current = map;
      facultyMarkerRef.current = facultyMarker;
      placeMarkerRef.current = placeMarker;
    }

    start().catch((error) => {
      console.error(error);
    });
    return () => {
      cancelled = true;
      resizeObserver?.disconnect();
      facultyMarkerRef.current?.remove();
      facultyMarkerRef.current = null;
      placeMarkerRef.current?.remove();
      placeMarkerRef.current = null;
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    let cancelled = false;
    void import("maplibre-gl").then(({ LngLatBounds }) => {
      if (cancelled || !mapRef.current) return;
      const padding = mapPadding();
      facultyMarkerRef.current?.setLngLat([faculty.lng, faculty.lat]);
      placeMarkerRef.current?.setLngLat([place.lng, place.lat]);
      const same = Math.abs(faculty.lat - place.lat) < 0.00008 && Math.abs(faculty.lng - place.lng) < 0.00008;
      if (same) {
        map.easeTo({ center: [faculty.lng, faculty.lat], zoom: MAP_ZOOM, duration: 700, padding });
        return;
      }
      const bounds = new LngLatBounds()
        .extend([faculty.lng, faculty.lat])
        .extend([place.lng, place.lat]);
      map.fitBounds(bounds, { padding, maxZoom: MAP_ZOOM, duration: 700 });
    });
    return () => {
      cancelled = true;
    };
  }, [faculty.lat, faculty.lng, faculty.name, place.lat, place.lng, place.name]);

  return <div ref={rootRef} className="restaurants-map-canvas" />;
}
