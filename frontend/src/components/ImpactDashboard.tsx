"use client";

import { ArrowDownRight, ArrowUpRight, BarChart3, Building2, Leaf, LoaderCircle, Recycle, UsersRound } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { parseApiDate } from "@/lib/dates";
import type { ImpactSummary, User } from "@/lib/types";

interface ImpactDashboardProps {
  user: User | null;
  refreshToken: number;
}

export default function ImpactDashboard({ user, refreshToken }: ImpactDashboardProps) {
  const [impact, setImpact] = useState<ImpactSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    void api.impact()
      .then((summary) => {
        if (active) {
          setImpact(summary);
          setError("");
        }
      })
      .catch((caught: unknown) => {
        if (active) setError(caught instanceof Error ? caught.message : "Impact data could not be loaded.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [refreshToken]);

  return (
    <section className="page-section">
      <div className="page-heading compact-heading">
        <div><p className="eyebrow">THE GOOD WE’RE DOING</p><h1>Small rescues. <em>Real impact.</em></h1><p className="page-lede">Every meal shared keeps food in the community and out of the landfill.</p></div>
        <div className="impact-live-tag"><span className="live-dot" /> LIVE PLATFORM TOTALS</div>
      </div>
      {error && <div className="notice notice-error">{error}</div>}
      {loading || !impact ? <div className="loading-state"><LoaderCircle className="spin" size={18} /> Gathering rescue totals…</div> : (
        <>
          <div className="kpi-grid">
            <KpiCard icon={<Recycle size={19} />} label="Food rescued" value={`${impact.total_kg_rescued.toLocaleString(undefined, { maximumFractionDigits: 1 })}`} unit="kg" tone="mint" detail={`${impact.total_rescues} completed rescues`} />
            <KpiCard icon={<UsersRound size={19} />} label="Meals estimated" value={Math.round(impact.total_meals_estimated).toLocaleString()} unit="meals" tone="peach" detail="Enough to bring people together" />
            <KpiCard icon={<Leaf size={19} />} label="CO₂e avoided" value={impact.total_co2e_avoided.toLocaleString(undefined, { maximumFractionDigits: 1 })} unit="kg" tone="sage" detail="Estimated emissions prevented" />
            <KpiCard icon={<Building2 size={19} />} label="Organizations served" value={impact.organizations_served.toLocaleString()} unit="partners" tone="lavender" detail="Community kitchens & shelters" />
          </div>

          <div className="impact-content-grid">
            <section className="surface-card recent-rescues-card">
              <div className="section-title-row"><div className="section-icon icon-mint"><BarChart3 size={18} /></div><div><h2>Recent rescues</h2><p>Food that has made it to a community table.</p></div><span className="count-chip">Latest {impact.recent_rescues.length}</span></div>
              {impact.recent_rescues.length === 0 ? <div className="empty-state"><Recycle size={25} /><strong>Your first rescue is waiting</strong><span>Confirmed pickups show here as they happen.</span></div> : (
                <div className="table-scroll"><table className="data-table">
                  <thead><tr><th>Food rescued</th><th>Community partner</th><th>Weight</th><th>Rescued on</th></tr></thead>
                  <tbody>{impact.recent_rescues.map((rescue) => <tr key={rescue.id}>
                    <td><strong>{rescue.title}</strong><small>{rescue.meals_estimated.toFixed(0)} meals estimated</small></td>
                    <td><span className="partner-cell"><span className="partner-avatar">{rescue.receiver_name.slice(0, 1)}</span>{rescue.receiver_name}</span></td>
                    <td><strong className="weight-cell">{rescue.kg_rescued.toFixed(1)} kg</strong></td>
                    <td>{parseApiDate(rescue.created_at).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}</td>
                  </tr>)}</tbody>
                </table></div>
              )}
            </section>

            <aside className="surface-card assumptions-card">
              <div className="section-title-row"><div className="section-icon icon-sand"><Leaf size={17} /></div><div><h2>How we calculate</h2><p>Clear assumptions, transparent impact.</p></div></div>
              <div className="assumptions-list">
                <div className="assumption-item"><span className="assumption-icon"><Recycle size={15} /></span><div><strong>Food weight</strong><p>Converted by listing unit.</p><div className="conversion-chips">{Object.entries(impact.assumptions.unit_to_kg).map(([unit, kg]) => <span key={unit}>{unit} <b>×{kg}</b></span>)}</div></div></div>
                <div className="assumption-item"><span className="assumption-icon"><UsersRound size={15} /></span><div><strong>Meals estimated</strong><p>1 kg rescued is about {impact.assumptions.meals_per_kg} meals.</p></div></div>
                <div className="assumption-item"><span className="assumption-icon"><Leaf size={15} /></span><div><strong>CO₂e avoided</strong><p>{impact.assumptions.co2e_kg_per_kg_rescued} kg CO₂e per kg of food rescued.</p></div></div>
              </div>
              <div className="assumption-footnote"><ArrowDownRight size={14} /> Estimates are directional and help make local impact visible.</div>
            </aside>
          </div>
          {user && <p className="dashboard-context"><ArrowUpRight size={13} /> Platform-wide totals, updated after each confirmed pickup.</p>}
        </>
      )}
    </section>
  );
}

function KpiCard({ icon, label, value, unit, tone, detail }: { icon: React.ReactNode; label: string; value: string; unit: string; tone: string; detail: string }) {
  return <article className="kpi-card"><div className={`kpi-icon kpi-${tone}`}>{icon}</div><span className="kpi-label">{label}</span><div className="kpi-value">{value}<small>{unit}</small></div><p>{detail}</p></article>;
}
