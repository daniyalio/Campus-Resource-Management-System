export async function api(path, options = {}, token = "") {
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetch(path, { ...options, headers });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.detail || `Request failed (${response.status}) at ${path}. Restart the server if this endpoint was recently added.`);
  return data;
}

export async function uploadFile(path, file, token = "") {
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  const body = new FormData(); body.append("file", file);
  const response = await fetch(path, { method: "POST", headers, body });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.detail || "File upload failed.");
  return data;
}

export const initials = (value = "") => String(value).split(" ").filter(Boolean).slice(0, 2).map((part) => part[0].toUpperCase()).join("");
export const formatDate = (value) => value ? new Date(value).toLocaleString() : "";
