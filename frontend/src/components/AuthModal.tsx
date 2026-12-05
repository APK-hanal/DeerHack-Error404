"use client";

import { ArrowLeft, ArrowRight, LoaderCircle, Sprout, X } from "lucide-react";
import { FormEvent, useState } from "react";
import { api } from "@/lib/api";
import type { RegisterPayload, User } from "@/lib/types";

const demoAccounts = [
  { label: "Admin", email: "admin@surplusmatcher.np", color: "demo-purple" },
  { label: "Donor", email: "donor1@surplusmatcher.np", color: "demo-green" },
  { label: "Verified receiver", email: "receiver1@surplusmatcher.np", color: "demo-blue" },
  { label: "Unverified receiver", email: "receiver3@surplusmatcher.np", color: "demo-amber" },
];

interface AuthModalProps {
  onClose: () => void;
  onAuthenticated: (user: User) => void;
}

export default function AuthModal({ onClose, onAuthenticated }: AuthModalProps) {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("password123");
  const [name, setName] = useState("");
  const [orgName, setOrgName] = useState("");
  const [role, setRole] = useState<"donor" | "receiver">("receiver");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function signIn(nextEmail = email, nextPassword = password) {
    setBusy(true);
    setError("");
    try {
      const { user } = await api.login(nextEmail, nextPassword);
      onAuthenticated(user);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to sign in.");
    } finally {
      setBusy(false);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mode === "login") {
      await signIn();
      return;
    }
    setBusy(true);
    setError("");
    try {
      const payload: RegisterPayload = {
        name,
        email,
        password,
        role,
        org_name: orgName || undefined,
      };
      const user = await api.register(payload);
      onAuthenticated(user);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Unable to create your account.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="auth-card" role="dialog" aria-modal="true" aria-labelledby="auth-title">
        <button className="icon-button modal-close" aria-label="Close dialog" onClick={onClose}><X size={19} /></button>
        <div className="auth-brand"><span className="brand-mark"><Sprout size={22} /></span></div>
        <p className="eyebrow">Good food. Shared locally.</p>
        <h2 id="auth-title">{mode === "login" ? "Welcome back" : "Join the rescue network"}</h2>
        <p className="auth-lede">
          {mode === "login" ? "Sign in to coordinate a pickup or share surplus." : "Create an account to donate or receive food."}
        </p>

        <form className="form-stack" onSubmit={submit}>
          {mode === "register" && (
            <>
              <label className="field">
                <span>Your name</span>
                <input required value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" />
              </label>
              <label className="field">
                <span>Organization</span>
                <input value={orgName} onChange={(event) => setOrgName(event.target.value)} />
              </label>
              <label className="field">
                <span>Account type</span>
                <select value={role} onChange={(event) => setRole(event.target.value as "donor" | "receiver")}>
                  <option value="receiver">Food receiver</option>
                  <option value="donor">Food donor</option>
                </select>
              </label>
            </>
          )}
          <label className="field">
            <span>Email address</span>
            <input type="email" required value={email} onChange={(event) => setEmail(event.target.value)} autoComplete="email" />
          </label>
          <label className="field">
            <span>Password</span>
            <input type="password" minLength={8} required value={password} onChange={(event) => setPassword(event.target.value)} autoComplete={mode === "login" ? "current-password" : "new-password"} />
          </label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="button button-primary button-wide" disabled={busy}>
            {busy ? <LoaderCircle className="spin" size={17} /> : mode === "login" ? "Sign in" : "Create account"}
            {!busy && <ArrowRight size={17} />}
          </button>
        </form>

        <button className="text-button auth-switch" onClick={() => { setMode(mode === "login" ? "register" : "login"); setError(""); }}>
          {mode === "login" ? "New to Surplus Matcher? Create an account" : "Already have an account? Sign in"}
        </button>

        {mode === "login" && (
          <div className="demo-section">
            <div className="divider-label"><span>Try a demo account</span></div>
            <div className="demo-grid">
              {demoAccounts.map((account) => (
                <button key={account.email} className={`demo-button ${account.color}`} disabled={busy} onClick={() => signIn(account.email, "password123")}>
                  <span>{account.label}</span><ArrowRight size={14} />
                </button>
              ))}
            </div>
            <p className="demo-hint">Demo accounts use the shared password <code>password123</code>.</p>
          </div>
        )}
        {mode === "register" && (
          <button className="text-button auth-switch" onClick={() => { setMode("login"); setError(""); }}>
            <ArrowLeft size={14} /> Back to sign in
          </button>
        )}
      </section>
    </div>
  );
}
