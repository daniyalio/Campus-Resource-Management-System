import React, { useState } from "react";
import { api } from "../api";

export default function Auth({ onSession }) {
  const [view, setView] = useState("user-login");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (event) => {
    event.preventDefault(); setBusy(true); setMessage("");
    const form = Object.fromEntries(new FormData(event.currentTarget));
    try {
      const data = view === "register" ? await api("/api/auth/register", { method: "POST", body: JSON.stringify(form) }) : await api("/api/auth/login", { method: "POST", body: JSON.stringify({ ...form, role: view === "admin-login" ? "admin" : "user" }) });
      onSession(data);
    } catch (error) { setMessage(error.message); } finally { setBusy(false); }
  };
  return <section className="auth-shell"><div className="auth-card"><div className="auth-copy"><span className="eyebrow">Campus Resource Management</span><h1>Manage campus facilities, equipment, books, contacts, and accommodation in one place.</h1><p>Request resources from one portal and let administrators approve them from a secure workspace.</p></div><div className="auth-panel"><div className="auth-tabs">{[["user-login", "User Login"], ["admin-login", "Admin Login"], ["register", "Create Account"]].map(([key, label]) => <button key={key} className={`auth-tab ${view === key ? "active" : ""}`} onClick={() => { setView(key); setMessage(""); }}>{label}</button>)}</div><form className="auth-form active" onSubmit={submit}><h2>{view === "register" ? "Create Account" : view === "admin-login" ? "Admin Login" : "User Login"}</h2>{view === "register" && <><input name="full_name" placeholder="Full name" required /><input name="department" placeholder="Department" required /></>}<input name="email" type="email" placeholder={view === "admin-login" ? "Admin email" : "Email"} required /><input name="password" type="password" placeholder="Password" required />{view === "register" ? <button className="btn-primary auth-submit" disabled={busy}>Create User Account</button> : <button className="btn-primary auth-submit" disabled={busy}>Login as {view === "admin-login" ? "Admin" : "User"}</button>}<p className={`auth-message ${message ? "error" : ""}`}>{message}</p></form></div></div></section>;
}
