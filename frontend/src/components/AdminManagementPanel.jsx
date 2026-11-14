import React, { useCallback, useEffect, useState } from "react";
import { api } from "../api/client";

const sections = [["facilities", "Facilities"], ["equipment", "Equipment"], ["people", "People"], ["library", "Library"], ["studentServices", "Student Services"]];
const subsections = [["classroom", "Classroom"], ["labs", "Labs"], ["hall", "Hall"], ["sports", "Sports"], ["meeting", "Meeting"]];

function PermissionGroup({ title, prefix, options }) {
  return <div className="permission-block"><strong>{title}</strong><div className="permission-grid">{options.map(([key, label]) => <label className="permission-check" key={key}><input type="checkbox" name={`${prefix}_${key}`} defaultChecked />{label}</label>)}</div></div>;
}

export default function AdminManagementPanel({ token }) {
  const [admins, setAdmins] = useState([]); const [message, setMessage] = useState(""); const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  const load = useCallback(() => api("/api/super-admin/admins", {}, token).then((data) => setAdmins(data.items || [])), [token]);
  useEffect(() => { load().catch((loadError) => setError(loadError.message)); }, [load]);
  const create = async (event) => {
    event.preventDefault(); setBusy(true); setMessage(""); setError("");
    const values = Object.fromEntries(new FormData(event.currentTarget));
    const permissions = { sections: {}, facilitySubsections: {} };
    sections.forEach(([key]) => { permissions.sections[key] = values[`section_${key}`] === "on"; });
    subsections.forEach(([key]) => { permissions.facilitySubsections[key] = values[`subsection_${key}`] === "on"; });
    const payload = { full_name: values.full_name, email: values.email, department: values.department, password: values.password, permissions };
    try { const data = await api("/api/super-admin/admins", { method: "POST", body: JSON.stringify(payload) }, token); setMessage(data.message); event.currentTarget.reset(); load(); } catch (createError) { setError(createError.message); } finally { setBusy(false); }
  };
  const permissionSummary = (permissions) => {
    const assigned = sections.filter(([key]) => permissions?.sections?.[key]).map(([, label]) => label);
    return assigned.length ? assigned.join(", ") : "No sections assigned";
  };
  return <section className="module active"><div className="section-heading"><div><h1><i className="fa-solid fa-user-shield" /> Admin Management</h1><p>Create sub-admins and assign the sections they can manage.</p></div></div><div className="queue-grid admin-management-grid"><article className="panel"><div className="panel-header"><h3>Create Sub-admin</h3></div><form id="adminCreateForm" className="admin-form" onSubmit={create}><input name="full_name" placeholder="Admin full name" required /><input name="email" type="email" placeholder="Admin email" required /><input name="department" placeholder="Department" required /><input name="password" type="password" placeholder="Temporary password" minLength="6" required /><PermissionGroup title="Section Access" prefix="section" options={sections} /><PermissionGroup title="Facility Subsection Access" prefix="subsection" options={subsections} /><button className="btn-primary" disabled={busy}>{busy ? "Creating..." : "Create Sub-admin"}</button><p className={`auth-message ${error ? "error" : "success"}`}>{error || message}</p></form></article><article className="panel"><div className="panel-header"><h3>Managed Admins</h3></div>{admins.map((admin) => <article className="queue-item" key={admin.id}><strong>{admin.full_name}</strong><span className="queue-meta">{admin.email}</span><span className="queue-meta">{admin.department || "General"}</span><span className="permission-summary"><strong>Sections:</strong> {permissionSummary(admin.permissions)}</span><span className="status-chip approved">ADMIN</span></article>)}{!admins.length && <p className="empty-state">No managed admins yet.</p>}</article></div></section>;
}
