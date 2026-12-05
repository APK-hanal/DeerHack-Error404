"use client";

import {
  AlertCircle,
  CheckCircle2,
  Clock3,
  LoaderCircle,
  MapPin,
  PackagePlus,
  Plus,
  RefreshCw,
  ShieldCheck,
  Upload,
} from "lucide-react";
import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { parseApiDate } from "@/lib/dates";
import type { Claim, CreateListingPayload, Listing, ListingCategory, ListingUnit, SafetyChecklist, User } from "@/lib/types";

const units: ListingUnit[] = ["kg", "portions", "trays", "loaves", "liters"];
const categories: { value: ListingCategory; label: string }[] = [
  { value: "prepared_meal", label: "Prepared meal" },
  { value: "fresh_produce", label: "Fresh produce" },
  { value: "bakery", label: "Bakery" },
  { value: "dairy", label: "Dairy" },
  { value: "packaged", label: "Packaged" },
];
const conversion: Record<ListingUnit, number> = {
  kg: 1,
  portions: 0.4,
  trays: 3,
  loaves: 0.5,
  liters: 1,
};
const presets = [
  { name: "Durbar Marg", address: "Durbar Marg, Kathmandu", lat: 27.712, lng: 85.318 },
  { name: "Jhamsikhel", address: "Jhamsikhel, Lalitpur", lat: 27.676, lng: 85.315 },
  { name: "Boudha", address: "Boudha, Kathmandu", lat: 27.721, lng: 85.362 },
  { name: "Patan", address: "Patan, Lalitpur", lat: 27.676, lng: 85.325 },
  { name: "Lazimpat", address: "Lazimpat, Kathmandu", lat: 27.723, lng: 85.323 },
  { name: "Thamel", address: "Thamel, Kathmandu", lat: 27.715, lng: 85.312 },
];

function localDateTime(date: Date): string {
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

function initialChecklist(): SafetyChecklist {
  return { temperature_held: false, sealed_packaging: false, allergens_labeled: false };
}

interface DonorHubProps {
  user: User | null;
  refreshToken: number;
  onNeedLogin: () => void;
  onChanged: () => void;
}

export default function DonorHub({ user, refreshToken, onNeedLogin, onChanged }: DonorHubProps) {
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState<ListingCategory>("prepared_meal");
  const [quantity, setQuantity] = useState(10);
  const [unit, setUnit] = useState<ListingUnit>("portions");
  const [preset, setPreset] = useState(presets[0]);
  const [bestBefore, setBestBefore] = useState(() => localDateTime(new Date(Date.now() + 3_600_000)));
  const [pickupEnd, setPickupEnd] = useState(() => localDateTime(new Date(Date.now() + 2 * 3_600_000)));
  const [checklist, setChecklist] = useState<SafetyChecklist>(initialChecklist);
  const [listings, setListings] = useState<Listing[]>([]);
  const [claims, setClaims] = useState<Claim[]>([]);
  const [pickupCodes, setPickupCodes] = useState<Record<string, string>>({});
  const [confirmedKg, setConfirmedKg] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [confirmingId, setConfirmingId] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  const estimatedKg = useMemo(() => quantity * conversion[unit], [quantity, unit]);
  const fetchDonorData = useCallback(async () => {
    if (!user || (user.role !== "donor" && user.role !== "admin")) return null;
    const [mine, incoming] = await Promise.all([
      api.listListings({ mine: true, include_expired: true }),
      api.myClaims(),
    ]);
    return { listings: mine, claims: incoming };
  }, [user]);

  const refreshDonorData = useCallback(async () => {
    const data = await fetchDonorData();
    if (data) {
      setListings(data.listings);
      setClaims(data.claims);
      setError("");
    }
  }, [fetchDonorData]);

  useEffect(() => {
    if (!user || (user.role !== "donor" && user.role !== "admin")) return;
    let active = true;
    void fetchDonorData()
      .then((data) => {
        if (active && data) {
          setListings(data.listings);
          setClaims(data.claims);
          setError("");
        }
      })
      .catch((caught: unknown) => {
        if (active) setError(caught instanceof Error ? caught.message : "Could not load donor activity.");
      });
    return () => { active = false; };
  }, [fetchDonorData, refreshToken, user]);

  async function submitListing(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    setError("");
    const now = new Date();
    const payload: CreateListingPayload = {
      title,
      category,
      quantity,
      unit,
      prepared_at: now.toISOString(),
      best_before: new Date(bestBefore).toISOString(),
      pickup_start: now.toISOString(),
      pickup_end: new Date(pickupEnd).toISOString(),
      lat: preset.lat,
      lng: preset.lng,
      address: preset.address,
      safety_checklist: checklist,
    };
    try {
      await api.createListing(payload);
      setMessage("Your surplus listing is live on the Kathmandu rescue board.");
      setTitle("");
      setChecklist(initialChecklist());
      await refreshDonorData();
      onChanged();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not post this listing.");
    } finally {
      setBusy(false);
    }
  }

  async function confirmPickup(event: FormEvent<HTMLFormElement>, claim: Claim) {
    event.preventDefault();
    setConfirmingId(claim.id);
    setError("");
    setMessage("");
    try {
      await api.confirmPickup(claim.id, pickupCodes[claim.id] ?? "", Number(confirmedKg[claim.id]));
      setMessage("Pickup confirmed. The rescue has been added to the impact dashboard.");
      await refreshDonorData();
      onChanged();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Pickup could not be confirmed.");
    } finally {
      setConfirmingId("");
    }
  }

  if (!user) {
    return <AccessPrompt title="Your donor workspace" description="Sign in as a donor to post surplus, manage listings, and confirm pickups." onLogin={onNeedLogin} />;
  }
  if (user.role !== "donor" && user.role !== "admin") {
    return <AccessPrompt title="Donor Hub" description="This workspace is available to food donors and administrators." />;
  }

  return (
    <section className="page-section">
      <div className="page-heading compact-heading">
        <div><p className="eyebrow">DONOR WORKSPACE</p><h1>Make good food <em>count.</em></h1><p className="page-lede">Post what you have. Nearby kitchens will take it from here.</p></div>
        <div className="donor-heading-note"><span className="avatar avatar-green"><PackagePlus size={18} /></span><span><strong>{user.org_name || user.name}</strong><small>{listings.length} listings shared</small></span></div>
      </div>

      {message && <div className="notice notice-success"><CheckCircle2 size={18} />{message}</div>}
      {error && <div className="notice notice-error"><AlertCircle size={18} />{error}</div>}

      <div className="donor-layout">
        <section className="surface-card create-listing-card">
          <div className="section-title-row"><div className="section-icon icon-mint"><Plus size={18} /></div><div><h2>Post surplus food</h2><p>Share a few details so a nearby organization can plan pickup.</p></div></div>
          <form onSubmit={submitListing} className="form-stack">
            <label className="field">
              <span>Listing title</span>
              <input required maxLength={200} value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Fresh vegetable curry trays" />
            </label>
            <div className="form-grid-two">
              <label className="field"><span>Food category</span><select value={category} onChange={(event) => setCategory(event.target.value as ListingCategory)}>{categories.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></label>
              <label className="field"><span>Pickup location</span><select value={preset.name} onChange={(event) => setPreset(presets.find((item) => item.name === event.target.value) ?? presets[0])}>{presets.map((item) => <option key={item.name} value={item.name}>{item.name}</option>)}</select></label>
            </div>
            <div className="form-grid-two quantity-grid">
              <label className="field"><span>Quantity</span><input type="number" min="0.1" step="0.1" required value={quantity} onChange={(event) => setQuantity(Number(event.target.value))} /></label>
              <label className="field"><span>Unit</span><select value={unit} onChange={(event) => setUnit(event.target.value as ListingUnit)}>{units.map((item) => <option key={item} value={item}>{item}</option>)}</select></label>
            </div>
            <div className="kg-estimate"><span><PackagePlus size={16} /> Estimated food weight</span><strong>{estimatedKg.toFixed(1)} <small>kg</small></strong></div>
            <div className="form-grid-two">
              <label className="field"><span>Best before</span><input type="datetime-local" value={bestBefore} onChange={(event) => setBestBefore(event.target.value)} required /></label>
              <label className="field"><span>Pickup by</span><input type="datetime-local" value={pickupEnd} onChange={(event) => setPickupEnd(event.target.value)} required /></label>
            </div>
            <div className="location-preview"><MapPin size={15} /><span>{preset.address}</span><small>{preset.lat.toFixed(3)}, {preset.lng.toFixed(3)}</small></div>
            <div className="safety-box">
              <div className="safety-heading"><ShieldCheck size={17} /><div><strong>Food safety checklist</strong><small>Every item must be confirmed before posting.</small></div></div>
              <label className="check-row"><input type="checkbox" checked={checklist.temperature_held} onChange={(event) => setChecklist({ ...checklist, temperature_held: event.target.checked })} required /><span>Food was held at a safe temperature</span></label>
              <label className="check-row"><input type="checkbox" checked={checklist.sealed_packaging} onChange={(event) => setChecklist({ ...checklist, sealed_packaging: event.target.checked })} required /><span>Food is sealed or safely packaged</span></label>
              <label className="check-row"><input type="checkbox" checked={checklist.allergens_labeled} onChange={(event) => setChecklist({ ...checklist, allergens_labeled: event.target.checked })} required /><span>Known allergens are labeled</span></label>
            </div>
            <button className="button button-primary button-wide" disabled={busy}>{busy ? <LoaderCircle className="spin" size={17} /> : <Upload size={16} />} Publish surplus listing</button>
          </form>
        </section>

        <div className="donor-activity-column">
          <section className="surface-card activity-card">
            <div className="section-title-row compact"><div><h2>Your listings</h2><p>Track what is available for pickup.</p></div><button className="icon-button" aria-label="Refresh listings" onClick={() => void refreshDonorData()}><RefreshCw size={16} /></button></div>
            {listings.length === 0 ? <div className="small-empty">Your live listings will appear here.</div> : (
              <div className="compact-list">
                {listings.map((listing) => <div className="compact-list-item" key={listing.id}>
                  <div className="compact-item-main"><strong>{listing.title}</strong><small><MapPin size={12} />{listing.address}</small></div>
                  <div className="compact-item-side"><span className={`status-pill status-${listing.effective_status}`}>{listing.effective_status.replace("_", " ")}</span><small>{listing.estimated_kg.toFixed(1)} kg</small></div>
                </div>)}
              </div>
            )}
          </section>

          <section className="surface-card activity-card">
            <div className="section-title-row compact"><div><h2>Incoming claims</h2><p>Confirm pickup after the receiver arrives.</p></div><span className="count-chip">{claims.filter((claim) => claim.status === "pending").length} open</span></div>
            {claims.length === 0 ? <div className="small-empty">New receiver claims will show up here.</div> : (
              <div className="claim-inbox">
                {claims.map((claim) => {
                  const listing = listings.find((item) => item.id === claim.listing_id);
                  return <article className="incoming-claim" key={claim.id}>
                    <div className="incoming-claim-head"><div><span className="mini-label">FOOD CLAIM</span><h3>{listing?.title ?? "Surplus listing"}</h3></div><span className={`status-pill status-${claim.status}`}>{claim.status.replace("_", " ")}</span></div>
                    <p className="incoming-meta"><Clock3 size={13} />{claim.quantity_claimed} {listing?.unit ?? "units"} requested · {parseApiDate(claim.created_at).toLocaleString()}</p>
                    {claim.status === "pending" && (
                      <form className="confirm-pickup-form" onSubmit={(event) => void confirmPickup(event, claim)}>
                        <label className="field"><span>4-digit pickup code</span><input required inputMode="numeric" pattern="[0-9]{4}" maxLength={4} placeholder="0000" value={pickupCodes[claim.id] ?? ""} onChange={(event) => setPickupCodes({ ...pickupCodes, [claim.id]: event.target.value.replace(/\D/g, "").slice(0, 4) })} /></label>
                        <label className="field"><span>Confirmed kg</span><input required type="number" min="0.1" step="0.1" placeholder={listing?.estimated_kg.toFixed(1) ?? "0.0"} value={confirmedKg[claim.id] ?? ""} onChange={(event) => setConfirmedKg({ ...confirmedKg, [claim.id]: event.target.value })} /></label>
                        <button className="button button-dark button-wide" disabled={confirmingId === claim.id}>{confirmingId === claim.id ? <LoaderCircle className="spin" size={16} /> : "Confirm pickup"}</button>
                      </form>
                    )}
                  </article>;
                })}
              </div>
            )}
          </section>
          <div className="donor-impact-note"><CheckCircle2 size={17} /><span>Every confirmed pickup updates your community impact automatically.</span></div>
        </div>
      </div>
    </section>
  );
}

function AccessPrompt({ title, description, onLogin }: { title: string; description: string; onLogin?: () => void }) {
  return <section className="page-section access-section"><div className="access-card"><div className="section-icon icon-mint"><PackagePlus size={20} /></div><h1>{title}</h1><p>{description}</p>{onLogin && <button className="button button-primary" onClick={onLogin}>Sign in to continue</button>}</div></section>;
}
