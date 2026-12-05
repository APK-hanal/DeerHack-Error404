"use client";

import dynamic from "next/dynamic";
import type { Listing } from "@/lib/types";

interface KathmanduMapProps {
  listings: Listing[];
  onSelect?: (listing: Listing) => void;
}

const MapCanvas = dynamic(() => import("@/components/MapCanvas"), {
  ssr: false,
  loading: () => <div className="map-loading">Loading Kathmandu map…</div>,
});

export default function KathmanduMap({ listings, onSelect }: KathmanduMapProps) {
  return <MapCanvas listings={listings} onSelect={onSelect} />;
}
