"use client";

import { AlertCircle, Heart, LoaderCircle } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import AdminPanel from "@/components/AdminPanel";
import AuthModal from "@/components/AuthModal";
import DonorHub from "@/components/DonorHub";
import ImpactDashboard from "@/components/ImpactDashboard";
import LiveFeed from "@/components/LiveFeed";
import MyClaims from "@/components/MyClaims";
import TopNav, { type AppTab } from "@/components/TopNav";
import { api } from "@/lib/api";
import type { User } from "@/lib/types";

export default function SurplusApp() {
  const [user, setUser] = useState<User | null>(null);
  const [activeTab, setActiveTab] = useState<AppTab>("feed");
  const [authOpen, setAuthOpen] = useState(false);
  const [authChecked, setAuthChecked] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);
  const [refreshToken, setRefreshToken] = useState(0);
  const [apiUnavailable, setApiUnavailable] = useState(false);

  useEffect(() => {
    api.me()
      .then((currentUser) => {
        setUser(currentUser);
        setApiUnavailable(false);
      })
      .catch((error: unknown) => {
        if (error instanceof Error && "status" in error && error.status !== 401) {
          setApiUnavailable(true);
        }
        setUser(null);
      })
      .finally(() => setAuthChecked(true));
  }, []);

  useEffect(() => {
    if (!user) return;
    let active = true;
    void api.notifications()
      .then((notifications) => {
        if (active) setUnreadCount(notifications.filter((notification) => !notification.read).length);
      })
      .catch(() => {
        if (active) setUnreadCount(0);
      });
    return () => { active = false; };
  }, [user, refreshToken]);

  const markChanged = useCallback(() => {
    setRefreshToken((current) => current + 1);
  }, []);

  async function signOut() {
    try {
      await api.logout();
    } finally {
      setUser(null);
      setUnreadCount(0);
      setActiveTab("feed");
    }
  }

  return (
    <div className="app-shell">
      <TopNav
        user={user}
        activeTab={activeTab}
        unreadCount={unreadCount}
        onNavigate={setActiveTab}
        onLogin={() => setAuthOpen(true)}
        onLogout={() => void signOut()}
      />
      <main className="app-main">
        {apiUnavailable && (
          <div className="backend-banner"><AlertCircle size={16} /><span>Backend not responding. Start the FastAPI service on port 8000 to load live listings and sign in.</span></div>
        )}
        {!authChecked && <div className="session-loading"><LoaderCircle className="spin" size={16} /> Checking your session…</div>}
        {activeTab === "feed" && <LiveFeed user={user} refreshToken={refreshToken} onNeedLogin={() => setAuthOpen(true)} onChanged={markChanged} />}
        {activeTab === "donor" && <DonorHub user={user} refreshToken={refreshToken} onNeedLogin={() => setAuthOpen(true)} onChanged={markChanged} />}
        {activeTab === "claims" && <MyClaims user={user} refreshToken={refreshToken} onNeedLogin={() => setAuthOpen(true)} onNotificationsChanged={markChanged} />}
        {activeTab === "impact" && <ImpactDashboard user={user} refreshToken={refreshToken} />}
        {activeTab === "admin" && <AdminPanel user={user} refreshToken={refreshToken} onNeedLogin={() => setAuthOpen(true)} />}
      </main>
      <footer className="site-footer">
        <div className="footer-brand"><span className="brand-mark"><Heart size={15} fill="currentColor" /></span><span>Made for Kathmandu, with care.</span></div>
        <span>Surplus Matcher · Community food rescue network</span>
        <span className="footer-local"><i /> Local first, waste less</span>
      </footer>
      {authOpen && <AuthModal onClose={() => setAuthOpen(false)} onAuthenticated={(authenticatedUser) => {
        setUser(authenticatedUser);
        setApiUnavailable(false);
        setAuthOpen(false);
        markChanged();
      }} />}
    </div>
  );
}
