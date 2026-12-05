"use client";

import { useEffect, useRef, useState } from "react";
import { MapPin, LocateFixed } from "lucide-react";

export function ReportLocationMap({ point, onPoint, consent, onConsent, precision, onPrecision }: {
  point: { lat: number; lng: number } | null; onPoint: (point: { lat: number; lng: number } | null) => void;
  consent: boolean; onConsent: (value: boolean) => void; precision: "approximate" | "exact"; onPrecision: (value: "approximate" | "exact") => void;
}) {
  const node = useRef<HTMLDivElement>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const marker = useRef<import("leaflet").Marker | null>(null);
  const latest = useRef({ point, consent, onPoint });
  latest.current = { point, consent, onPoint };
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState("");

  useEffect(() => {
    if (!open || !node.current || mapRef.current) return;
    let disposed = false;
    void import("leaflet").then(L => {
      if (disposed || !node.current) return;
      const current = latest.current.point;
      const map = L.map(node.current, { scrollWheelZoom: false }).setView(current ? [current.lat, current.lng] : [9, 39.5], current ? 11 : 6);
      mapRef.current = map;
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", { maxZoom: 18, attribution: '&copy; OpenStreetMap contributors' }).addTo(map);
      map.on("click", event => {
        if (!latest.current.consent) { setStatus("Choose location sharing consent before placing a pin."); return; }
        latest.current.onPoint({ lat: Number(event.latlng.lat.toFixed(5)), lng: Number(event.latlng.lng.toFixed(5)) });
      });
      return () => map.remove();
    }).catch(() => setStatus("The map could not be loaded. You can still enter the location by region and city."));
    return () => { disposed = true; mapRef.current?.remove(); mapRef.current = null; marker.current = null; };
  }, [open]);

  useEffect(() => {
    let active = true;
    if (!open || !mapRef.current) return;
    void import("leaflet").then(L => {
      if (!active || !mapRef.current) return;
      if (point) {
        if (!marker.current) marker.current = L.marker([point.lat, point.lng], { draggable: consent }).addTo(mapRef.current);
        marker.current.setLatLng([point.lat, point.lng]);
        marker.current.dragging?.[consent ? "enable" : "disable"]();
        marker.current.off("dragend");
        marker.current.on("dragend", () => { const pos = marker.current?.getLatLng(); if (pos && consent) onPoint({ lat: Number(pos.lat.toFixed(5)), lng: Number(pos.lng.toFixed(5)) }); });
      } else { marker.current?.remove(); marker.current = null; }
    });
    return () => { active = false; };
  }, [open, point, consent, onPoint]);

  function locate() {
    if (!consent) { setStatus("Select location sharing consent first."); return; }
    if (!navigator.geolocation) { setStatus("Location detection is unavailable in this browser."); return; }
    navigator.geolocation.getCurrentPosition(position => {
      const value = { lat: Number(position.coords.latitude.toFixed(5)), lng: Number(position.coords.longitude.toFixed(5)) };
      onPoint(value); mapRef.current?.setView([value.lat, value.lng], 13); setStatus("Location added. Review the pin before saving.");
    }, () => setStatus("Location was not shared. You can choose a pin manually."), { enableHighAccuracy: false, timeout: 10000, maximumAge: 30000 });
  }

  return <div className="report-map-panel">
    <label className="report-check"><input type="checkbox" checked={consent} onChange={e => { onConsent(e.target.checked); if (!e.target.checked) onPoint(null); }} /> I consent to share the location details I choose with authorized recipients for this case.</label>
    <label>Location detail level<select value={precision} onChange={e => onPrecision(e.target.value as "approximate" | "exact")}><option value="approximate">Approximate</option><option value="exact">Exact</option></select></label>
    <div className="report-inline"><button className="button button-outline" type="button" onClick={() => setOpen(v => !v)}><MapPin size={17} aria-hidden />{open ? "Hide map" : "Choose map pin"}</button><button className="button button-outline" type="button" onClick={locate} disabled={!consent}><LocateFixed size={17} aria-hidden />Use my current location</button></div>
    {open && <div ref={node} className="map report-leaflet" role="application" aria-label="OpenStreetMap. Click or drag the pin to choose an incident location." />}
    <p className="report-muted" role="status">{point ? `Selected ${precision} location: ${point.lat.toFixed(3)}, ${point.lng.toFixed(3)}` : "No map coordinates are saved."} {status}</p>
    <p className="report-muted">Map tiles are requested from OpenStreetMap only after you open the map. Do not select an exact point unless you want to share it.</p>
  </div>;
}
