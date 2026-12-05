"use client";

import { Bell, Check, Clock3, HandHeart, LoaderCircle, MessageSquareText, PackageCheck, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { parseApiDate } from "@/lib/dates";
import type { Claim, Listing, Notification, User } from "@/lib/types";

interface MyClaimsProps {
  user: User | null;
  refreshToken: number;
  onNeedLogin: () => void;
  onNotificationsChanged: () => void;
}

export default function MyClaims({ user, refreshToken, onNeedLogin, onNotificationsChanged }: MyClaimsProps) {
  const [claims, setClaims] = useState<Claim[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [markingId, setMarkingId] = useState("");
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    if (!user) return;
    let active = true;
    const listingRequest = user.role === "donor" || user.role === "admin"
      ? api.listListings({ mine: true, include_expired: true })
      : Promise.resolve([] as Listing[]);
    void Promise.all([api.myClaims(), api.notifications(), listingRequest])
      .then(([claimRows, notificationRows, listingRows]) => {
        if (!active) return;
        setClaims(claimRows);
        setNotifications(notificationRows);
        setListings(listingRows);
        setError("");
      })
      .catch((caught: unknown) => {
        if (active) setError(caught instanceof Error ? caught.message : "Could not load your activity.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [user, refreshToken, reloadToken]);

  async function markRead(notification: Notification) {
    setMarkingId(notification.id);
    try {
      const updated = await api.markNotificationRead(notification.id);
      setNotifications((current) => current.map((item) => item.id === updated.id ? updated : item));
      onNotificationsChanged();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not update notification.");
    } finally {
      setMarkingId("");
    }
  }

  if (!user) {
    return <section className="page-section access-section"><div className="access-card"><div className="section-icon icon-coral"><HandHeart size={20} /></div><h1>Your rescue activity</h1><p>Sign in to see claims, pickup codes, and notifications.</p><button className="button button-primary" onClick={onNeedLogin}>Sign in</button></div></section>;
  }

  const activeClaims = claims.filter((claim) => claim.status !== "picked_up" && claim.status !== "cancelled");
  const completedClaims = claims.filter((claim) => claim.status === "picked_up");

  return (
    <section className="page-section">
      <div className="page-heading compact-heading">
        <div><p className="eyebrow">YOUR RESCUE ACTIVITY</p><h1>Pickup plans & <em>updates.</em></h1><p className="page-lede">Keep your pickup code handy and stay in the loop with your rescue partners.</p></div>
        <button className="button button-outline" onClick={() => setReloadToken((current) => current + 1)}><RefreshCw size={15} /> Refresh activity</button>
      </div>
      {error && <div className="notice notice-error">{error}</div>}
      {loading ? <div className="loading-state"><span className="loader" /> Loading your activity…</div> : (
        <div className="activity-layout">
          <section className="surface-card claims-card">
            <div className="section-title-row"><div className="section-icon icon-peach"><HandHeart size={18} /></div><div><h2>My claims</h2><p>Active pickups and your completed rescues.</p></div><span className="count-chip">{claims.length}</span></div>
            {claims.length === 0 ? <div className="empty-state"><PackageCheck size={26} /><strong>No claims yet</strong><span>When you reserve a listing, its pickup code will live here.</span></div> : (
              <>
                <h3 className="subsection-title">Active pickups <span>{activeClaims.length}</span></h3>
                {activeClaims.length === 0 && <p className="muted empty-inline">Nothing waiting for pickup right now.</p>}
                <div className="claim-card-list">
                  {activeClaims.map((claim) => {
                    const listing = listings.find((item) => item.id === claim.listing_id);
                    return <ClaimCard key={claim.id} claim={claim} listing={listing} />;
                  })}
                </div>
                {completedClaims.length > 0 && <>
                  <h3 className="subsection-title completed-title">Completed rescues <span>{completedClaims.length}</span></h3>
                  <div className="claim-card-list">{completedClaims.map((claim) => <ClaimCard key={claim.id} claim={claim} listing={listings.find((item) => item.id === claim.listing_id)} />)}</div>
                </>}
              </>
            )}
          </section>

          <section className="surface-card notification-card">
            <div className="section-title-row"><div className="section-icon icon-lavender"><Bell size={18} /></div><div><h2>Notifications</h2><p>In-app updates and SMS mock messages.</p></div><span className="count-chip">{notifications.filter((item) => !item.read).length} new</span></div>
            {notifications.length === 0 ? <div className="small-empty">You’re all caught up. New pickup updates will appear here.</div> : (
              <div className="notification-list">
                {notifications.map((notification) => <article className={`notification-item ${notification.read ? "is-read" : ""}`} key={notification.id}>
                  <span className={`notification-channel channel-${notification.channel}`}><MessageSquareText size={14} />{notification.channel === "sms_mock" ? "SMS mock" : "In-app"}</span>
                  <p>{notification.message}</p>
                  <div className="notification-item-footer">                  <time>{parseApiDate(notification.created_at).toLocaleString()}</time>{!notification.read && <button className="text-button" disabled={markingId === notification.id} onClick={() => void markRead(notification)}>{markingId === notification.id ? <LoaderCircle className="spin" size={13} /> : <Check size={13} />} Mark as read</button>}</div>
                </article>)}
              </div>
            )}
          </section>
        </div>
      )}
    </section>
  );
}

function ClaimCard({ claim, listing }: { claim: Claim; listing?: Listing }) {
  const complete = claim.status === "picked_up";
  return (
    <article className={`claim-ticket ${complete ? "claim-ticket-complete" : ""}`}>
      <div className="claim-ticket-head"><div><span className="mini-label">{complete ? "RESCUE COMPLETED" : "PICKUP RESERVED"}</span><h3>{listing?.title ?? "Community food rescue"}</h3></div><span className={`status-pill status-${claim.status}`}>{claim.status.replace("_", " ")}</span></div>
      <div className="claim-ticket-details"><span><PackageCheck size={14} />{claim.quantity_claimed} {listing?.unit ?? "units"}{claim.confirmed_kg ? ` · ${claim.confirmed_kg} kg confirmed` : ""}</span><span><Clock3 size={14} />{parseApiDate(claim.created_at).toLocaleDateString()}</span></div>
      <div className="pickup-code-row"><div><small>{complete ? "PICKUP CODE USED" : "SHOW THIS CODE AT PICKUP"}</small><strong>{claim.pickup_code}</strong></div>{complete ? <span className="completed-mark"><Check size={17} /> Rescued</span> : <span className="code-dash">One-time code</span>}</div>
      {claim.needs_volunteer && <div className="volunteer-note"><HandHeart size={14} /> Volunteer pickup requested</div>}
    </article>
  );
}
