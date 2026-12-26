"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Button, Drawer, Input, Label, ListBox, Select, Toast, Typography, toast, useOverlayState } from "@heroui/react";
import { ImagePlus } from "lucide-react";
import type { Map as MapLibreMap, Marker } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { applyAmazonMapStyle } from "@/lib/amazon-map-style";
import { campusCityForPrecinct, campusOutlineFeature, campusPrecincts, nearestPrecinct, type CampusCity, type CampusPrecinct } from "@/data/faculty-sites";
import { campusRestaurants, type CampusRestaurant } from "@/data/campus-restaurants";
import { play } from "cuelume";

const STYLE_URL = "https://tiles.openfreemap.org/styles/positron";
const WORKER_URL = "/maplibre-gl-worker.mjs";
const cities: CampusCity[] = ["Tijuana", "Mexicali", "Ensenada"];

function precinctLabel(precinct: CampusPrecinct) {
  if (precinct.id === "mxl") return "Mexicali central";
  return precinct.label.replace(/^UABC /, "");
}

function groupedPrecincts() {
  return cities.map((city) => ({
    city,
    items: campusPrecincts.filter((item) => campusCityForPrecinct(item) === city),
  }));
}

function pinEl(kind: "admin" | "catalog" | "draft" | "selected", label: string) {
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
  const [hidden, setHidden] = useState<string[]>([]);
  const [draft, setDraft] = useState<{ lat: number; lng: number } | null>(null);
  const [selected, setSelected] = useState<CampusRestaurant | null>(null);
  const [name, setName] = useState("");
  const [area, setArea] = useState("");
  const [hours, setHours] = useState("");
  const [cuisine, setCuisine] = useState("");
  const [photo, setPhoto] = useState("");
  const [logo, setLogo] = useState("");
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const form = useOverlayState();
  const formRef = useRef(form);
  formRef.current = form;
  const hiddenSet = useMemo(() => new Set(hidden), [hidden]);
  const catalog = useMemo(() => campusRestaurants.filter((place) => !hiddenSet.has(place.id) && nearestPrecinct(place.lat, place.lng).id === precinct.id), [precinct, hiddenSet]);
  const visiblePlaces = useMemo(() => places.filter((place) => !hiddenSet.has(place.id) && nearestPrecinct(place.lat, place.lng).id === precinct.id), [places, hiddenSet, precinct]);
  const photoPreview = photoFile ? URL.createObjectURL(photoFile) : "";
  const logoPreview = logoFile ? URL.createObjectURL(logoFile) : "";

  useEffect(() => () => {
    if (photoPreview) URL.revokeObjectURL(photoPreview);
    if (logoPreview) URL.revokeObjectURL(logoPreview);
  }, [photoPreview, logoPreview]);

  useEffect(() => {
    void fetch("/api/admin/restaurants", { cache: "no-store" })
      .then((response) => response.json())
      .then((payload) => {
        setPlaces(payload.places ?? []);
        setHidden(payload.hidden ?? []);
      });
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
        const target = event.originalEvent.target as HTMLElement | null;
        if (target?.closest(".admin-map-pin")) return;
        const next = { lat: event.lngLat.lat, lng: event.lngLat.lng };
        const near = nearestPrecinct(next.lat, next.lng);
        setSelected(null);
        setDraft(next);
        setPrecinct(near);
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
      const keep = new Set([...catalog.map((place) => place.id), ...visiblePlaces.map((place) => place.id)]);
      for (const [id, marker] of markersRef.current) {
        if (keep.has(id)) continue;
        marker.remove();
        markersRef.current.delete(id);
      }
      const add = (place: CampusRestaurant, kind: "admin" | "catalog") => {
        let marker = markersRef.current.get(place.id);
        const selectedKind = selected?.id === place.id ? "selected" : kind;
        if (!marker) {
          marker = new Marker({ element: pinEl(selectedKind, place.name), anchor: "center" }).setLngLat([place.lng, place.lat]).addTo(current);
          marker.getElement().addEventListener("click", (event) => {
            event.stopPropagation();
            setDraft(null);
            setSelected(place);
            formRef.current.open();
            play("select", { theme: "bubble", emphasis: "subtle" });
          });
          markersRef.current.set(place.id, marker);
        } else {
          marker.setLngLat([place.lng, place.lat]);
          marker.getElement().dataset.kind = selectedKind;
        }
      };
      for (const place of catalog) add(place, "catalog");
      for (const place of visiblePlaces) add(place, "admin");
    });
  }, [catalog, visiblePlaces, selected]);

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

  function choosePrecinct(id: string) {
    const next = campusPrecincts.find((item) => item.id === id);
    if (!next) return;
    setPrecinct(next);
    setSelected(null);
    setDraft(null);
  }

  function resetForm() {
    setName("");
    setArea("");
    setHours("");
    setCuisine("");
    setPhoto("");
    setLogo("");
    setPhotoFile(null);
    setLogoFile(null);
    setError("");
  }

  async function save() {
    if (!draft) {
      setError("Toca el mapa para dejar el pin.");
      return;
    }
    if (name.trim().length < 2) {
      setError("El nombre necesita al menos 2 letras.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      const body = new FormData();
      body.set("name", name);
      body.set("campus", campusCityForPrecinct(precinct));
      body.set("area", area);
      body.set("hours", hours);
      body.set("cuisine", cuisine);
      body.set("lat", String(draft.lat));
      body.set("lng", String(draft.lng));
      body.set("photo", photo);
      body.set("logo", logo);
      if (photoFile) body.set("photoFile", photoFile);
      if (logoFile) body.set("logoFile", logoFile);
      const response = await fetch("/api/admin/restaurants", { method: "POST", body });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error ?? "No se pudo guardar.");
      setPlaces((current) => [payload.place, ...current.filter((place) => place.id !== payload.place.id)]);
      setDraft(null);
      resetForm();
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
    if (id.startsWith("admin-")) setPlaces((current) => current.filter((place) => place.id !== id));
    else setHidden((current) => current.includes(id) ? current : [...current, id]);
    if (selected?.id === id) setSelected(null);
    toast("Lugar quitado", { variant: "success" });
    form.close();
  }

  return <div className="admin-map-page">
    <Toast.Provider />
    <header className="admin-header">
      <div>
        <Typography type="h1">Restaurantes</Typography>
        <p>Elige un campus, toca el mapa para un pin nuevo o un punto para quitarlo. Puedes subir foto y logo.</p>
      </div>
      <ChipCount count={places.length} />
    </header>
    <div className="admin-map-stage">
      <div className="admin-map-toolbar">
        <Select value={precinct.id} onChange={(value) => choosePrecinct(String(value))}>
          <Select.Trigger><Select.Value /><Select.Indicator /></Select.Trigger>
          <Select.Popover>
            <ListBox>
              {groupedPrecincts().flatMap((group) => group.items.map((item) => (
                <ListBox.Item id={item.id} key={item.id} textValue={`${group.city} ${precinctLabel(item)}`}>{group.city} · {precinctLabel(item)}</ListBox.Item>
              )))}
            </ListBox>
          </Select.Popover>
        </Select>
      </div>
      <div ref={rootRef} className="admin-map-canvas" />
      <p className="admin-map-hint">Haz clic en el mapa para agregar, o en un punto para quitarlo</p>
    </div>
    <Drawer state={form}>
      <Drawer.Backdrop>
        <Drawer.Content placement="right">
          <Drawer.Dialog>
            <Drawer.CloseTrigger />
            <Drawer.Header>
              <Drawer.Heading>{selected ? selected.name : "Nuevo lugar"}</Drawer.Heading>
              <Typography type="body-sm" color="muted">
                {selected ? `${selected.area || precinctLabel(precinct)} · ${selected.campus}` : draft ? `${draft.lat.toFixed(5)}, ${draft.lng.toFixed(5)}` : "Toca el mapa para el pin."}
              </Typography>
            </Drawer.Header>
            <Drawer.Body>
              {selected ? <div className="admin-map-form">
                <Typography type="body-sm">{selected.hours}</Typography>
                <Typography type="body-sm" color="muted">{selected.cuisine}</Typography>
                {selected.photo ? <img className="admin-map-preview" src={selected.photo} alt="" /> : null}
              </div> : <form className="admin-map-form" onSubmit={(event) => { event.preventDefault(); void save(); }}>
                <div className="admin-field"><Label>Nombre</Label><Input value={name} onChange={(event) => setName(event.target.value)} placeholder="Nombre del restaurante" required minLength={2} /></div>
                <div className="admin-field"><Label>Campus</Label><Input value={`${campusCityForPrecinct(precinct)} · ${precinctLabel(precinct)}`} disabled /></div>
                <div className="admin-field"><Label>Zona o calle</Label><Input value={area} onChange={(event) => setArea(event.target.value)} placeholder="Blvd. Juárez, frente a FIM" /></div>
                <div className="admin-field"><Label>Horario</Label><Input value={hours} onChange={(event) => setHours(event.target.value)} placeholder="8:00 – 19:30" /></div>
                <div className="admin-field"><Label>Tipo de comida</Label><Input value={cuisine} onChange={(event) => setCuisine(event.target.value)} placeholder="Mexicana" /></div>
                <label className="admin-upload">
                  <span>Banner</span>
                  <span className="admin-upload-preview">{photoPreview ? <img src={photoPreview} alt="" /> : <ImagePlus size={20} aria-hidden="true" />}</span>
                  <span>Subir imagen</span>
                  <input aria-label="Subir banner" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => { setPhotoFile(event.target.files?.[0] ?? null); event.target.value = ""; }} />
                </label>
                <div className="admin-field"><Label>o URL del banner</Label><Input value={photo} onChange={(event) => setPhoto(event.target.value)} placeholder="https://" /></div>
                <label className="admin-upload">
                  <span>Logo</span>
                  <span className="admin-upload-preview">{logoPreview ? <img src={logoPreview} alt="" /> : <ImagePlus size={20} aria-hidden="true" />}</span>
                  <span>Subir imagen</span>
                  <input aria-label="Subir logo" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => { setLogoFile(event.target.files?.[0] ?? null); event.target.value = ""; }} />
                </label>
                <div className="admin-field"><Label>o URL del logo</Label><Input value={logo} onChange={(event) => setLogo(event.target.value)} placeholder="https://" /></div>
                {error ? <p className="admin-error" role="alert">{error}</p> : null}
              </form>}
            </Drawer.Body>
            <Drawer.Footer>
              <Button variant="outline" onPress={() => form.close()}>Cancelar</Button>
              {selected ? <Button variant="ghost" onPress={() => void remove(selected.id)}>Quitar pin</Button>
                : <Button variant="primary" isDisabled={busy || !draft} onPress={() => void save()}>{busy ? "Guardando" : "Guardar lugar"}</Button>}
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
