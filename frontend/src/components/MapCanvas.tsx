"use client";

import L from "leaflet";
import { useEffect, useRef } from "react";
import type { Listing } from "@/lib/types";

interface MapCanvasProps {
  listings: Listing[];
  onSelect?: (listing: Listing) => void;
}

function markerColor(listing: Listing): string {
  if (listing.effective_status === "claimed") return "#dc8b35";
  if (listing.effective_status !== "available") return "#8a9890";
  return listing.is_urgent ? "#e7654a" : "#26845c";
}

export default function MapCanvas({ listings, onSelect }: MapCanvasProps) {
  const elementRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markersRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (!elementRef.current || mapRef.current) return;
    const map = L.map(elementRef.current, { zoomControl: false }).setView([27.7172, 85.324], 13);
    L.control.zoom({ position: "bottomright" }).addTo(map);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
    }).addTo(map);
    markersRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      markersRef.current = null;
    };
  }, []);

  useEffect(() => {
    const layer = markersRef.current;
    if (!layer) return;
    layer.clearLayers();
    for (const listing of listings) {
      const color = markerColor(listing);
      const marker = L.marker([listing.lat, listing.lng], {
        icon: L.divIcon({
          className: "food-marker-wrap",
          html: `<span class="food-marker ${listing.is_urgent ? "food-marker-urgent" : ""}" style="--marker-color:${color}"><span></span></span>`,
          iconSize: [31, 39],
          iconAnchor: [15, 36],
          popupAnchor: [0, -31],
        }),
      });
      marker.bindPopup(
        `<strong>${listing.title.replace(/[&<>"']/g, "")}</strong><br>${listing.estimated_kg.toFixed(1)} kg · ${listing.address.replace(/[&<>"']/g, "")}`,
      );
      if (onSelect) marker.on("click", () => onSelect(listing));
      marker.addTo(layer);
    }
  }, [listings, onSelect]);

  return <div ref={elementRef} className="kathmandu-map" aria-label="Map of surplus food listings in Kathmandu" />;
}
