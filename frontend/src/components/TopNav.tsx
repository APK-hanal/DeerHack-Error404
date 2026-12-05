"use client";

import {
  BarChart3,
  Bell,
  HandHeart,
  MapPinned,
  Menu,
  PackagePlus,
  ShieldCheck,
  Sprout,
  UserRound,
  X,
} from "lucide-react";
import { useState } from "react";
import type { User } from "@/lib/types";

export type AppTab = "feed" | "donor" | "claims" | "impact" | "admin";

const tabs: { id: AppTab; label: string; icon: typeof MapPinned }[] = [
  { id: "feed", label: "Live Feed & Map", icon: MapPinned },
  { id: "donor", label: "Donor Hub", icon: PackagePlus },
  { id: "claims", label: "My Claims", icon: HandHeart },
  { id: "impact", label: "Impact Dashboard", icon: BarChart3 },
  { id: "admin", label: "Admin Panel", icon: ShieldCheck },
];

interface TopNavProps {
  user: User | null;
  activeTab: AppTab;
  unreadCount: number;
  onNavigate: (tab: AppTab) => void;
  onLogin: () => void;
  onLogout: () => void;
}

export default function TopNav({
  user,
  activeTab,
  unreadCount,
  onNavigate,
  onLogin,
  onLogout,
}: TopNavProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  function navigate(tab: AppTab) {
    onNavigate(tab);
    setMenuOpen(false);
  }

  return (
    <header className="topbar">
      <a className="brand" href="#" onClick={() => navigate("feed")}>
        <span className="brand-mark"><Sprout size={21} strokeWidth={2.5} /></span>
        <span className="brand-copy">
          <strong>Surplus Matcher</strong>
          <small>Kathmandu food rescue</small>
        </span>
      </a>

      <button
        className="mobile-menu-toggle"
        aria-label={menuOpen ? "Close navigation" : "Open navigation"}
        onClick={() => setMenuOpen((open) => !open)}
      >
        {menuOpen ? <X size={21} /> : <Menu size={21} />}
      </button>

      <nav className={`main-nav ${menuOpen ? "is-open" : ""}`}>
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            className={`nav-tab ${activeTab === id ? "active" : ""}`}
            onClick={() => navigate(id)}
          >
            <Icon size={16} />
            <span>{label}</span>
            {id === "claims" && unreadCount > 0 && (
              <span className="nav-count">{unreadCount}</span>
            )}
          </button>
        ))}
      </nav>

      <div className="account-area">
        {user ? (
          <>
            <button className="notification-indicator" onClick={() => navigate("claims")} aria-label={`${unreadCount} unread notifications`}>
              <Bell size={18} />
              {unreadCount > 0 && <span className="notification-dot">{unreadCount > 9 ? "9+" : unreadCount}</span>}
            </button>
            <div className="user-chip">
              <span className="avatar"><UserRound size={16} /></span>
              <span className="user-chip-copy">
                <strong>{user.org_name || user.name}</strong>
                <small>{user.role}{user.role === "receiver" && !user.verified ? " · pending" : ""}</small>
              </span>
            </div>
            <button className="button button-quiet button-small" onClick={onLogout}>Sign out</button>
          </>
        ) : (
          <button className="button button-primary button-small" onClick={onLogin}>Sign in</button>
        )}
      </div>
    </header>
  );
}
