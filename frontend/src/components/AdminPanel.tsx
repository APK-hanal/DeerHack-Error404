"use client";

import { AlertCircle, Check, Clock3, LoaderCircle, RefreshCw, ShieldCheck, UserRoundCheck, UserRoundX } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { parseApiDate } from "@/lib/dates";
import type { AuditLog, User } from "@/lib/types";

interface AdminPanelProps {
  user: User | null;
  refreshToken: number;
  onNeedLogin: () => void;
}

export default function AdminPanel({ user, refreshToken, onNeedLogin }: AdminPanelProps) {
  const [organizations, setOrganizations] = useState<User[]>([]);
  const [logs, setLogs] = useState<AuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [updatingId, setUpdatingId] = useState("");
  const [error, setError] = useState("");
  const [reloadToken, setReloadToken] = useState(0);

  useEffect(() => {
    if (user?.role !== "admin") return;
    let active = true;
    void Promise.all([api.pendingOrganizations(true), api.auditLogs(100)])
      .then(([orgs, auditRows]) => {
        if (!active) return;
        setOrganizations(orgs);
        setLogs(auditRows);
        setError("");
      })
      .catch((caught: unknown) => {
        if (active) setError(caught instanceof Error ? caught.message : "Admin data could not be loaded.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [user?.role, refreshToken, reloadToken]);

  async function toggleVerification(organization: User) {
    setUpdatingId(organization.id);
    setError("");
    try {
      await api.setOrganizationVerified(organization.id, !organization.verified);
      setReloadToken((current) => current + 1);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Verification could not be updated.");
    } finally {
      setUpdatingId("");
    }
  }

  if (!user) {
    return <AdminAccess title="Administrator sign in required" action="Sign in to continue" onLogin={onNeedLogin} />;
  }
  if (user.role !== "admin") {
    return <AdminAccess title="This area is for administrators" action="" />;
  }

  const pendingCount = organizations.filter((organization) => !organization.verified).length;

  return (
    <section className="page-section">
      <div className="page-heading compact-heading">
        <div><p className="eyebrow">NETWORK STEWARDSHIP</p><h1>Trust keeps <em>food moving.</em></h1><p className="page-lede">Review community organizations and keep a transparent record of platform activity.</p></div>
        <button className="button button-outline" onClick={() => setReloadToken((current) => current + 1)}><RefreshCw size={15} /> Refresh records</button>
      </div>
      {error && <div className="notice notice-error"><AlertCircle size={17} />{error}</div>}
      {loading ? <div className="loading-state"><LoaderCircle className="spin" size={18} /> Loading admin records…</div> : (
        <div className="admin-content">
          <section className="surface-card admin-orgs-card">
            <div className="section-title-row"><div className="section-icon icon-lavender"><ShieldCheck size={18} /></div><div><h2>Receiver organizations</h2><p>Approve trusted partners or revoke access when needed.</p></div><span className="count-chip">{pendingCount} pending</span></div>
            {organizations.length === 0 ? <div className="empty-state"><UserRoundCheck size={25} /><strong>No organizations yet</strong><span>New receiver registrations will appear here.</span></div> : (
              <div className="table-scroll"><table className="data-table admin-table">
                <thead><tr><th>Organization</th><th>Contact</th><th>Registered</th><th>Verification</th><th>Action</th></tr></thead>
                <tbody>{organizations.map((organization) => <tr key={organization.id}>
                  <td><strong>{organization.org_name || organization.name}</strong><small>{organization.name}</small></td>
                  <td>{organization.email}<small>{organization.address || "Address not provided"}</small></td>
                  <td>{parseApiDate(organization.created_at).toLocaleDateString()}</td>
                  <td><span className={`status-pill ${organization.verified ? "status-verified" : "status-pending"}`}>{organization.verified ? "verified" : "pending"}</span></td>
                  <td><button className={`button button-small ${organization.verified ? "button-revoke" : "button-primary"}`} disabled={updatingId === organization.id} onClick={() => void toggleVerification(organization)}>
                    {updatingId === organization.id ? <LoaderCircle className="spin" size={14} /> : organization.verified ? <UserRoundX size={14} /> : <Check size={14} />}
                    {organization.verified ? "Revoke" : "Approve"}
                  </button></td>
                </tr>)}</tbody>
              </table></div>
            )}
          </section>

          <section className="surface-card audit-card">
            <div className="section-title-row"><div className="section-icon icon-sand"><Clock3 size={18} /></div><div><h2>Audit log</h2><p>Recent administrative and rescue actions.</p></div><span className="count-chip">Latest {logs.length}</span></div>
            {logs.length === 0 ? <div className="small-empty">Audit events will appear as the network grows.</div> : (
              <div className="table-scroll"><table className="data-table audit-table">
                <thead><tr><th>Action</th><th>Entity</th><th>Actor</th><th>Details</th><th>Time</th></tr></thead>
                <tbody>{logs.map((log) => <tr key={log.id}>
                  <td><span className="audit-action">{log.action.replaceAll("_", " ")}</span></td>
                  <td>{log.entity_type}<small className="id-short">{log.entity_id.slice(0, 8)}…</small></td>
                  <td>{log.actor_id?.slice(0, 8) ?? "System"}{log.actor_id && "…"}</td>
                  <td><code>{log.metadata_json ? JSON.stringify(log.metadata_json) : "—"}</code></td>
                  <td>{parseApiDate(log.timestamp).toLocaleString()}</td>
                </tr>)}</tbody>
              </table></div>
            )}
          </section>
        </div>
      )}
    </section>
  );
}

function AdminAccess({ title, action, onLogin }: { title: string; action: string; onLogin?: () => void }) {
  return <section className="page-section access-section"><div className="access-card"><div className="section-icon icon-lavender"><ShieldCheck size={20} /></div><h1>{title}</h1><p>Verification tools and audit records are available to Surplus Matcher administrators.</p>{action && onLogin && <button className="button button-primary" onClick={onLogin}>{action}</button>}</div></section>;
}
