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

type RestaurantsMapProps = {
  lat: number;
  lng: number;
  name: string;
};

export function RestaurantsMap({ lat, lng, name }: RestaurantsMapProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markerRef = useRef<Marker | null>(null);
  const coordsRef = useRef({ lat, lng });
  coordsRef.current = { lat, lng };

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

      const { lat: startLat, lng: startLng } = coordsRef.current;
      const map = new Map({
        container: root,
        style: STYLE_URL,
        center: [startLng, startLat],
        zoom: MAP_ZOOM,
        minZoom: 12,
        maxZoom: 18,
        dragRotate: false,
        pitchWithRotate: false,
        attributionControl: { compact: true },
      });
      map.touchZoomRotate.disableRotation();
      map.addControl(new NavigationControl({ showCompass: false, visualizePitch: false }), "top-right");

      const pin = document.createElement("div");
      pin.className = "restaurants-map-pin";
      pin.setAttribute("aria-hidden", "true");
      const marker = new Marker({ element: pin, anchor: "center" })
        .setLngLat([startLng, startLat])
        .addTo(map);

      function sync() {
        map.resize();
        map.setPadding(mapPadding());
        const next = coordsRef.current;
        map.setCenter([next.lng, next.lat]);
        marker.setLngLat([next.lng, next.lat]);
      }

      map.on("load", () => {
        applyAmazonMapStyle(map);
        sync();
      });
      map.on("error", (event) => {
        console.error(event.error ?? event);
      });
      requestAnimationFrame(sync);
      resizeObserver = new ResizeObserver(() => {
        map.resize();
        map.setPadding(mapPadding());
      });
      resizeObserver.observe(root);
      mapRef.current = map;
      markerRef.current = marker;
    }

    start().catch((error) => {
      console.error(error);
    });
    return () => {
      cancelled = true;
      resizeObserver?.disconnect();
      markerRef.current?.remove();
      markerRef.current = null;
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.easeTo({ center: [lng, lat], zoom: MAP_ZOOM, duration: 700, padding: mapPadding() });
    markerRef.current?.setLngLat([lng, lat]);
  }, [lat, lng, name]);

  return <div ref={rootRef} className="restaurants-map-canvas" />;
}
