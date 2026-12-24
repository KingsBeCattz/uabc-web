"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Button, Drawer, Input, Label, ListBox, Select, Toast, Typography, toast, useOverlayState } from "@heroui/react";
import type { Map as MapLibreMap, Marker } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { applyAmazonMapStyle } from "@/lib/amazon-map-style";
import { campusCityForPrecinct, campusOutlineFeature, campusPrecincts, nearestPrecinct, type CampusCity, type CampusPrecinct } from "@/data/faculty-sites";
import { campusRestaurants, type CampusRestaurant } from "@/data/campus-restaurants";
import { play } from "cuelume";

const STYLE_URL = "https://tiles.openfreemap.org/styles/positron";
const WORKER_URL = "/maplibre-gl-worker.mjs";
const cities: CampusCity[] = ["Tijuana", "Mexicali", "Ensenada"];

function pinEl(kind: "admin" | "catalog" | "draft", label: string) {
  const pin = document.createElement("button");
  pin.type = "button";
  pin.className = "admin-map-pin";
  pin.dataset.kind = kind;
  pin.setAttribute("aria-label", label);
  return pin;
}

export function AdminMap() {
  const rootRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MapLibreMap | null>(null);
  const markersRef = useRef(new Map<string, Marker>());
  const draftRef = useRef<Marker | null>(null);
  const [precinct, setPrecinct] = useState<CampusPrecinct>(() => campusPrecincts.find((item) => item.id === "mxl") ?? campusPrecincts[0]);
  const [places, setPlaces] = useState<CampusRestaurant[]>([]);
  const [draft, setDraft] = useState<{ lat: number; lng: number } | null>(null);
  const [name, setName] = useState("");
  const [campus, setCampus] = useState<CampusCity>("Mexicali");
  const [area, setArea] = useState("");
  const [hours, setHours] = useState("");
  const [cuisine, setCuisine] = useState("");
  const [photo, setPhoto] = useState("");
  const [logo, setLogo] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const form = useOverlayState();
  const formRef = useRef(form);
  formRef.current = form;
  const catalog = useMemo(() => campusRestaurants.filter((place) => place.campus === campus), [campus]);

  useEffect(() => {
    void fetch("/api/admin/restaurants", { cache: "no-store" })
      .then((response) => response.json())
      .then((payload) => setPlaces(payload.places ?? []));
  }, []);

  useEffect(() => {
    const node = rootRef.current;
    if (!node) return;
    const root: HTMLDivElement = node;
    let cancelled = false;
    async function start() {
      const { Map, Marker, NavigationControl, setWorkerUrl } = await import("maplibre-gl");
      const workerCode = await fetch(new URL(WORKER_URL, window.location.origin)).then((response) => response.text());
      setWorkerUrl(URL.createObjectURL(new Blob([workerCode], { type: "text/javascript" })));
      if (cancelled || !root.isConnected) return;
      const map = new Map({
        container: root,
        style: STYLE_URL,
        center: [precinct.lng, precinct.lat],
        zoom: 15.4,
        minZoom: 11,
        maxZoom: 18,
        dragRotate: false,
        pitchWithRotate: false,
        attributionControl: { compact: true },
      });
      map.touchZoomRotate.disableRotation();
      map.addControl(new NavigationControl({ showCompass: false, visualizePitch: false }), "top-right");
      map.on("load", () => {
        applyAmazonMapStyle(map);
        const outline = campusOutlineFeature(precinct);
        map.addSource("admin-campus", { type: "geojson", data: outline });
        map.addLayer({ id: "admin-campus-fill", type: "fill", source: "admin-campus", paint: { "fill-color": "#00723f", "fill-opacity": 0.1 } });
        map.addLayer({ id: "admin-campus-line", type: "line", source: "admin-campus", paint: { "line-color": "#00723f", "line-width": 2, "line-dasharray": [2, 1.4] } });
      });
      map.on("click", (event) => {
        const next = { lat: event.lngLat.lat, lng: event.lngLat.lng };
        const near = nearestPrecinct(next.lat, next.lng);
        setDraft(next);
        setPrecinct(near);
        setCampus(campusCityForPrecinct(near));
        formRef.current.open();
        play("select", { theme: "bubble", emphasis: "subtle" });
      });
      mapRef.current = map;
    }
    start().catch((cause) => console.error(cause));
    return () => {
      cancelled = true;
      draftRef.current?.remove();
      for (const marker of markersRef.current.values()) marker.remove();
      markersRef.current.clear();
      mapRef.current?.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;
    const source = map.getSource("admin-campus") as { setData: (data: unknown) => void } | undefined;
    source?.setData(campusOutlineFeature(precinct));
    map.easeTo({ center: [precinct.lng, precinct.lat], zoom: 15.4, duration: 700 });
  }, [precinct]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    void import("maplibre-gl").then(({ Marker }) => {
      const current = mapRef.current;
      if (!current) return;
      const keep = new Set([...catalog.map((place) => place.id), ...places.map((place) => place.id)]);
      for (const [id, marker] of markersRef.current) {
        if (keep.has(id)) continue;
        marker.remove();
        markersRef.current.delete(id);
      }
      for (const place of catalog) {
        if (markersRef.current.has(place.id)) continue;
        const marker = new Marker({ element: pinEl("catalog", place.name), anchor: "center" }).setLngLat([place.lng, place.lat]).addTo(current);
        markersRef.current.set(place.id, marker);
      }
      for (const place of places) {
        let marker = markersRef.current.get(place.id);
        if (!marker) {
          marker = new Marker({ element: pinEl("admin", place.name), anchor: "center" }).setLngLat([place.lng, place.lat]).addTo(current);
          markersRef.current.set(place.id, marker);
        } else {
          marker.setLngLat([place.lng, place.lat]);
          marker.getElement().dataset.kind = "admin";
        }
      }
    });
  }, [catalog, places]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    void import("maplibre-gl").then(({ Marker }) => {
      const current = mapRef.current;
      if (!current) return;
      draftRef.current?.remove();
      draftRef.current = null;
      if (!draft) return;
      draftRef.current = new Marker({ element: pinEl("draft", "Nuevo lugar"), anchor: "center" }).setLngLat([draft.lng, draft.lat]).addTo(current);
    });
  }, [draft]);

  function chooseCampus(value: CampusCity) {
    setCampus(value);
    const next = campusPrecincts.find((item) => item.id === (value === "Ensenada" ? "sauzal" : value === "Tijuana" ? "otay" : "mxl"));
    if (next) setPrecinct(next);
  }

  async function save() {
    if (!draft || name.trim().length < 2) {
      setError("Toca el mapa y escribe el nombre.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/admin/restaurants", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...draft, name, campus, area, hours, cuisine, photo, logo }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "No se pudo guardar.");
      setPlaces((current) => [payload.place, ...current.filter((place) => place.id !== payload.place.id)]);
      setDraft(null);
      setName("");
      setArea("");
      setHours("");
      setCuisine("");
      setPhoto("");
      setLogo("");
      form.close();
      toast("Lugar guardado", { variant: "success" });
      play("success", { theme: "bubble", emphasis: "subtle" });
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo guardar.");
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    const response = await fetch(`/api/admin/restaurants?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (!response.ok) return;
    setPlaces((current) => current.filter((place) => place.id !== id));
    toast("Lugar quitado", { variant: "success" });
  }

  return <div className="admin-map-page">
    <Toast.Provider />
    <header className="admin-header">
      <div>
        <Typography type="h1">Restaurantes</Typography>
        <p>Toca el mapa para dejar un pin y completar su ficha. Los puntos grises ya están en la app.</p>
      </div>
      <ChipCount count={places.length} />
    </header>
    <div className="admin-map-stage">
      <div className="admin-map-toolbar">
        <Select value={campus} onChange={(value) => chooseCampus(String(value) as CampusCity)}>
          <Select.Trigger><Select.Value /><Select.Indicator /></Select.Trigger>
          <Select.Popover><ListBox>{cities.map((item) => <ListBox.Item id={item} key={item} textValue={item}>{item}</ListBox.Item>)}</ListBox></Select.Popover>
        </Select>
      </div>
      <div ref={rootRef} className="admin-map-canvas" />
      <p className="admin-map-hint">Haz clic en el mapa para agregar un lugar</p>
    </div>
    <Drawer state={form}>
      <Drawer.Backdrop>
        <Drawer.Content placement="right">
          <Drawer.Dialog>
            <Drawer.CloseTrigger />
            <Drawer.Header>
              <Drawer.Heading>Nuevo lugar</Drawer.Heading>
              <Typography type="body-sm" color="muted">{draft ? `${draft.lat.toFixed(5)}, ${draft.lng.toFixed(5)}` : "Toca el mapa para el pin."}</Typography>
            </Drawer.Header>
            <Drawer.Body>
              <form className="admin-map-form" onSubmit={(event) => { event.preventDefault(); void save(); }}>
                <div className="admin-field"><Label>Nombre</Label><Input value={name} onChange={(event) => setName(event.target.value)} placeholder="Restaurant Sara's" required /></div>
                <Select value={campus} onChange={(value) => setCampus(String(value) as CampusCity)}>
                  <Label>Campus</Label>
                  <Select.Trigger><Select.Value /><Select.Indicator /></Select.Trigger>
                  <Select.Popover><ListBox>{cities.map((item) => <ListBox.Item id={item} key={item} textValue={item}>{item}</ListBox.Item>)}</ListBox></Select.Popover>
                </Select>
                <div className="admin-field"><Label>Zona o calle</Label><Input value={area} onChange={(event) => setArea(event.target.value)} placeholder="Blvd. Juárez, frente a FIM" /></div>
                <div className="admin-field"><Label>Horario</Label><Input value={hours} onChange={(event) => setHours(event.target.value)} placeholder="8:00 – 19:30" /></div>
                <div className="admin-field"><Label>Tipo de comida</Label><Input value={cuisine} onChange={(event) => setCuisine(event.target.value)} placeholder="Mexicana" /></div>
                <div className="admin-field"><Label>Banner (URL)</Label><Input value={photo} onChange={(event) => setPhoto(event.target.value)} placeholder="https://" /></div>
                <div className="admin-field"><Label>Logo (URL)</Label><Input value={logo} onChange={(event) => setLogo(event.target.value)} placeholder="https://" /></div>
                {error ? <p className="admin-error" role="alert">{error}</p> : null}
              </form>
              {places.length ? <div className="admin-bars" style={{ marginTop: 16 }}>
                {places.slice(0, 8).map((place) => <div className="admin-bar" key={place.id}>
                  <span>{place.name}</span>
                  <span />
                  <Button size="sm" variant="ghost" onPress={() => void remove(place.id)}>Quitar</Button>
                </div>)}
              </div> : null}
            </Drawer.Body>
            <Drawer.Footer>
              <Button variant="outline" onPress={() => form.close()}>Cancelar</Button>
              <Button variant="primary" isDisabled={busy || !draft} onPress={() => void save()}>{busy ? "Guardando" : "Guardar lugar"}</Button>
            </Drawer.Footer>
          </Drawer.Dialog>
        </Drawer.Content>
      </Drawer.Backdrop>
    </Drawer>
  </div>;
}

function ChipCount({ count }: { count: number }) {
  return <Typography type="body-sm" color="muted">{count} {count === 1 ? "lugar tuyo" : "lugares tuyos"}</Typography>;
}
