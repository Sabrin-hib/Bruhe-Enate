"use client";

import { useEffect, useRef, useState } from "react";
import type { Messages } from "@/lib/i18n/dictionaries";
import type { Map as LeafletMap } from "leaflet";
import { Button } from "@/components/ui/button";
import "leaflet/dist/leaflet.css";

export function EthiopiaMap({ labels }: { labels: Pick<Messages, "map" | "loadMap" | "mapError" | "zoomIn" | "zoomOut"> }) {
  const container = useRef<HTMLDivElement>(null);
  const [opened, setOpened] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!opened) return;
    let disposed = false;
    let map: LeafletMap | undefined;
    void import("leaflet").then(L => {
      if (disposed || !container.current) return;
      map = L.map(container.current, { scrollWheelZoom: false, zoomControl: false }).setView([9, 39.5], 6);
      L.control.zoom({ zoomInTitle: labels.zoomIn, zoomOutTitle: labels.zoomOut }).addTo(map);
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      }).on("tileerror", () => setFailed(true)).addTo(map);
    }).catch(() => { if (!disposed) setFailed(true); });
    return () => { disposed = true; map?.remove(); };
  }, [opened, labels.zoomIn, labels.zoomOut]);

  return <>
    {!opened && <Button onClick={() => setOpened(true)}>{labels.loadMap}</Button>}
    {opened && <div ref={container} className="map" role="region" aria-label={labels.map} />}
    {failed && <p role="status">{labels.mapError}</p>}
  </>;
}

