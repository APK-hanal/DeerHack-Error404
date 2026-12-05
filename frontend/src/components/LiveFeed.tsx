"use client";

import {
  AlertCircle,
  ArrowUpRight,
  CheckCircle2,
  Clock3,
  Crosshair,
  MapPin,
  PackageCheck,
  SlidersHorizontal,
  Sparkles,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api";
import { parseApiDate } from "@/lib/dates";
import type { Listing, ListingCategory, User } from "@/lib/types";
import ClaimModal from "@/components/ClaimModal";
import KathmanduMap from "@/components/KathmanduMap";

const categories: { value: ListingCategory | ""; label: string }[] = [
  { value: "", label: "All categories" },
  { value: "prepared_meal", label: "Prepared meals" },
  { value: "fresh_produce", label: "Fresh produce" },
  { value: "bakery", label: "Bakery" },
  { value: "dairy", label: "Dairy" },
  { value: "packaged", label: "Packaged" },
];

const categoryLabels: Record<ListingCategory, string> = {
  prepared_meal: "Prepared meal",
  fresh_produce: "Fresh produce",
  bakery: "Bakery",
  dairy: "Dairy",
  packaged: "Packaged",
};

function remainingLabel(minutes: number): string {
  if (minutes < 60) return `${minutes} min left`;
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return mins ? `${hours}h ${mins}m left` : `${hours}h left`;
}

interface LiveFeedProps {
  user: User | null;
  refreshToken: number;
  onNeedLogin: () => void;
  onChanged: () => void;
}

export default function LiveFeed({ user, refreshToken, onNeedLogin, onChanged }: LiveFeedProps) {
  const [listings, setListings] = useState<Listing[]>([]);
  const [category, setCategory] = useState<ListingCategory | "">("");
  const [radius, setRadius] = useState(15);
  const [includeExpired, setIncludeExpired] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState<Listing | null>(null);
  const [highlightedId, setHighlightedId] = useState("");
  const [reloadToken, setReloadToken] = useState(0);
  const [clock, setClock] = useState(() => Date.now());
  const originLat = user?.lat ?? 27.7172;
  const originLng = user?.lng ?? 85.324;

  const fetchListings = useCallback(() => {
    return api.listListings({
        lat: originLat,
        lng: originLng,
        category,
        radius_km: radius,
        include_expired: includeExpired,
      });
  }, [category, includeExpired, originLat, originLng, radius]);

  useEffect(() => {
    let active = true;
    void fetchListings()
      .then((items) => {
        if (active) {
          setListings(items);
          setError("");
        }
      })
      .catch((caught: unknown) => {
        if (active) setError(caught instanceof Error ? caught.message : "Listings could not be loaded.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [fetchListings, refreshToken, reloadToken]);

  useEffect(() => {
    const timer = window.setInterval(() => setClock(Date.now()), 30_000);
    return () => window.clearInterval(timer);
  }, []);

  const rankedListings = listings
    .map((listing) => {
      const cutoff = Math.min(parseApiDate(listing.best_before).getTime(), parseApiDate(listing.pickup_end).getTime());
      const secondsRemaining = Math.max(0, (cutoff - clock) / 1000);
      const effectiveStatus =
        (listing.status === "available" || listing.status === "claimed") && secondsRemaining === 0
          ? "expired"
          : listing.effective_status;
      return {
        ...listing,
        effective_status: effectiveStatus,
        is_urgent: effectiveStatus === "available" && secondsRemaining <= 3600,
        minutes_remaining: Math.ceil(secondsRemaining / 60),
      };
    })
    .sort((left, right) =>
      Number(left.effective_status !== "available") - Number(right.effective_status !== "available") ||
      Number(!left.is_urgent) - Number(!right.is_urgent) ||
      right.match_score - left.match_score,
    );
  const availableCount = rankedListings.filter((listing) => listing.effective_status === "available").length;
  const urgentCount = rankedListings.filter((listing) => listing.is_urgent).length;

  return (
    <section className="page-section">
      <div className="page-heading">
        <div>
          <p className="eyebrow"><span className="live-dot" /> KATHMANDU · LIVE RESCUE BOARD</p>
          <h1>Good food, <em>going somewhere.</em></h1>
          <p className="page-lede">Find fresh surplus nearby and get it to a community table before it goes to waste.</p>
        </div>
        <div className="feed-stat-strip">
          <div><strong>{availableCount}</strong><span>available now</span></div>
          <div className="stat-divider" />
          <div><strong className="urgent-stat">{urgentCount}</strong><span>need pickup soon</span></div>
        </div>
      </div>

      <div className="feed-toolbar">
        <div className="toolbar-label"><SlidersHorizontal size={16} /><span>Refine your search</span></div>
        <label className="toolbar-control category-filter">
          <span className="sr-only">Food category</span>
          <select value={category} onChange={(event) => { setLoading(true); setCategory(event.target.value as ListingCategory | ""); }}>
            {categories.map((option) => <option key={option.value || "all"} value={option.value}>{option.label}</option>)}
          </select>
        </label>
        <label className="radius-control">
          <span><Crosshair size={15} /> Radius <strong>{radius} km</strong></span>
          <input type="range" min="1" max="25" value={radius} onChange={(event) => { setLoading(true); setRadius(Number(event.target.value)); }} />
        </label>
        <label className="toggle-control">
          <input type="checkbox" checked={includeExpired} onChange={(event) => { setLoading(true); setIncludeExpired(event.target.checked); }} />
          <span className="toggle-track" />
          <span>Show expired demo</span>
        </label>
      </div>

      {error && <div className="notice notice-error"><AlertCircle size={18} />{error}</div>}

      <div className="feed-layout">
        <section className="map-panel" aria-label="Food rescue map">
          <div className="panel-heading">
            <div><MapPin size={16} /><strong>Rescue map</strong><span className="muted">{rankedListings.length} listings</span></div>
            <span className="map-region">Kathmandu Valley</span>
          </div>
          <div className="map-frame">
            <KathmanduMap listings={rankedListings} onSelect={(listing) => setHighlightedId(listing.id)} />
            <div className="map-legend">
              <span><i className="legend-dot urgent" />Urgent</span>
              <span><i className="legend-dot available" />Available</span>
              <span><i className="legend-dot claimed" />Claimed</span>
            </div>
          </div>
          <div className="map-footer"><span>Map tiles © OpenStreetMap contributors</span><span>Center: 27.7172° N, 85.3240° E</span></div>
        </section>

        <section className="listing-column" aria-label="Ranked food listings">
          <div className="listing-column-heading">
            <div><Sparkles size={17} /><h2>Best matches</h2></div>
            <span className="ranked-label">RANKED FOR YOU</span>
          </div>
          {loading && <div className="loading-state"><span className="loader" /> Finding nearby food…</div>}
          {!loading && !error && rankedListings.length === 0 && (
            <div className="empty-state"><PackageCheck size={26} /><strong>No listings in this radius</strong><span>Try a wider radius or another food category.</span></div>
          )}
          <div className="listing-stack">
            {rankedListings.map((listing, index) => {
              const safetyChecked = listing.safety_checklist !== null &&
                !Array.isArray(listing.safety_checklist) &&
                listing.safety_checklist.temperature_held &&
                listing.safety_checklist.sealed_packaging &&
                listing.safety_checklist.allergens_labeled;
              return (
                <article key={listing.id} className={`listing-card ${highlightedId === listing.id ? "listing-card-highlighted" : ""}`}>
                  <div className="listing-card-top">
                    <span className={`category-pill category-${listing.category}`}>{categoryLabels[listing.category]}</span>
                    <span className="match-pill"><Sparkles size={12} />{Math.round(listing.match_score)} match</span>
                  </div>
                  <div className="listing-title-line">
                    <div><span className="listing-rank">0{index + 1}</span><h3>{listing.title}</h3></div>
                    {listing.is_urgent && <span className="urgent-badge"><span /> URGENT</span>}
                  </div>
                  <p className="listing-location"><MapPin size={13} />{listing.address}</p>
                  <div className="listing-metrics">
                    <span><strong>{listing.quantity}</strong> {listing.unit}</span>
                    <span className="metric-dot" />
                    <span><strong>{listing.estimated_kg.toFixed(1)}</strong> kg est.</span>
                    <span className="metric-dot" />
                    <span className={listing.is_urgent ? "time-urgent" : ""}><Clock3 size={13} />{remainingLabel(listing.minutes_remaining)}</span>
                  </div>
                  <div className="listing-meta">
                    <span>{listing.distance_km === null ? "Distance unavailable" : `${listing.distance_km.toFixed(1)} km away`}</span>
                    {safetyChecked && <span className="safety-verified"><CheckCircle2 size={13} /> Safety checked</span>}
                  </div>
                  <details className="match-details">
                    <summary>How this match was scored <ArrowUpRight size={13} /></summary>
                    <div className="factor-list">
                      {Object.entries(listing.match_breakdown).map(([factor, score]) => (
                        <div key={factor}><span>{factor.replaceAll("_", " ")}</span><span>{Math.round(score.score)}% <small>· {Math.round(score.weight * 100)}% weight</small></span></div>
                      ))}
                      {Object.keys(listing.match_breakdown).length === 0 && <span className="muted">Share your location and receiver profile for a personalized score.</span>}
                    </div>
                  </details>
                  {listing.effective_status === "expired" && <div className="expired-message">This demo listing has expired.</div>}
                  <button
                    className={`button ${listing.effective_status === "available" ? "button-primary" : "button-disabled"} button-wide listing-claim-button`}
                    disabled={listing.effective_status !== "available"}
                    onClick={() => setSelected(listing)}
                  >
                    {listing.effective_status === "available" ? "Claim this food" : listing.effective_status === "claimed" ? "Already claimed" : "Listing expired"}
                    {listing.effective_status === "available" && <ArrowUpRight size={16} />}
                  </button>
                </article>
              );
            })}
          </div>
        </section>
      </div>
      {selected && (
        <ClaimModal
          listing={selected}
          user={user}
          onClose={() => setSelected(null)}
          onLogin={onNeedLogin}
          onClaimed={() => { onChanged(); setReloadToken((current) => current + 1); }}
        />
      )}
    </section>
  );
}
