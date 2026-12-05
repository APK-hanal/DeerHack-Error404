"use client";

import { AlertCircle, Check, Clock3, HandHeart, LoaderCircle, X } from "lucide-react";
import { FormEvent, useState } from "react";
import { api } from "@/lib/api";
import { parseApiDate } from "@/lib/dates";
import type { Listing, User } from "@/lib/types";

interface ClaimModalProps {
  listing: Listing;
  user: User | null;
  onClose: () => void;
  onLogin: () => void;
  onClaimed: () => void;
}

export default function ClaimModal({ listing, user, onClose, onLogin, onClaimed }: ClaimModalProps) {
  const [accepted, setAccepted] = useState(false);
  const [needsVolunteer, setNeedsVolunteer] = useState(false);
  const [quantity, setQuantity] = useState(listing.quantity);
  const [pickupCode, setPickupCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const claim = await api.claimListing(listing.id, {
        quantity_claimed: quantity,
        disclaimer_accepted: accepted,
        needs_volunteer: needsVolunteer,
      });
      setPickupCode(claim.pickup_code);
      onClaimed();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to claim this listing.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="dialog-card claim-dialog" role="dialog" aria-modal="true" aria-labelledby="claim-title">
        <button className="icon-button modal-close" aria-label="Close dialog" onClick={onClose}><X size={19} /></button>
        {pickupCode ? (
          <div className="claim-success">
            <div className="success-icon"><Check size={25} /></div>
            <p className="eyebrow">Pickup reserved</p>
            <h2 id="claim-title">Your rescue is confirmed</h2>
            <p>Share this one-time pickup code with the donor when you arrive.</p>
            <div className="pickup-code">{pickupCode}</div>
            <div className="notice notice-info"><Clock3 size={17} /> Pickup at <strong>{listing.address}</strong> before {parseApiDate(listing.pickup_end).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}.</div>
            <button className="button button-primary button-wide" onClick={onClose}>Done</button>
          </div>
        ) : (
          <>
            <p className="eyebrow">Claim surplus</p>
            <h2 id="claim-title">{listing.title}</h2>
            <p className="claim-subtitle">{listing.quantity} {listing.unit} · about {listing.estimated_kg.toFixed(1)} kg · {listing.address}</p>
            {!user ? (
              <div className="notice notice-warning"><AlertCircle size={18} /><div><strong>Sign in to continue</strong><p>You need a receiver account to claim food.</p><button className="text-button" onClick={onLogin}>Sign in or register <span>→</span></button></div></div>
            ) : user.role !== "receiver" ? (
              <div className="notice notice-warning"><AlertCircle size={18} /><div><strong>Receiver account required</strong><p>Food claims are reserved for registered receiver organizations.</p></div></div>
            ) : !user.verified ? (
              <div className="notice notice-warning"><AlertCircle size={18} /><div><strong>Verification pending</strong><p>An administrator must verify your organization before you can claim listings.</p></div></div>
            ) : (
              <form className="form-stack claim-form" onSubmit={submit}>
                <label className="field">
                  <span>Quantity to claim</span>
                  <div className="quantity-input">
                    <input type="number" min="0.1" max={listing.quantity} step="0.1" value={quantity} onChange={(event) => setQuantity(Number(event.target.value))} required />
                    <span>{listing.unit}</span>
                  </div>
                </label>
                <label className="check-row disclaimer-row">
                  <input type="checkbox" checked={accepted} onChange={(event) => setAccepted(event.target.checked)} required />
                  <span>I accept responsibility for safe transport and handling. Food will be inspected on pickup and consumed before its best-before time. I understand the listing’s allergen information.</span>
                </label>
                <label className="check-row">
                  <input type="checkbox" checked={needsVolunteer} onChange={(event) => setNeedsVolunteer(event.target.checked)} />
                  <span><HandHeart size={16} /> Request volunteer pickup coordination</span>
                </label>
                {error && <p className="form-error" role="alert">{error}</p>}
                <button className="button button-primary button-wide" disabled={!accepted || busy}>
                  {busy ? <LoaderCircle className="spin" size={17} /> : "Confirm food claim"}
                </button>
              </form>
            )}
          </>
        )}
      </section>
    </div>
  );
}
