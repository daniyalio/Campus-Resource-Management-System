const state = {
  token: localStorage.getItem("crmsToken") || "",
  user: JSON.parse(localStorage.getItem("crmsUser") || "null"),
  currentModule: "dashboard",
  search: "",
  facilityCategory: "",
  notifications: [],
  unreadNotifications: 0,
  facilities: [],
  equipment: [],
  people: [],
  books: [],
  services: [],
  announcements: [],
  recentBookings: [],
  adminAccounts: [],
  activity: {
    facilityBookings: [],
    equipmentBookings: [],
    bookBorrowings: [],
    serviceBookings: []
  },
  filters: {
    requestStatus: "",
    facilityAvailability: "",
    equipmentCategory: "",
    equipmentAvailability: "",
    peopleDepartment: "",
    libraryAvailability: "",
    serviceType: "",
    serviceAvailability: ""
  }
};

const SECTION_PERMISSION_KEYS = ["facilities", "equipment", "people", "library", "studentServices"];
const FACILITY_SUBSECTION_KEYS = ["classroom", "labs", "hall", "sports", "meeting"];
const SECTION_LABELS = {
  facilities: "Facilities",
  equipment: "Equipment",
  people: "People",
  library: "Library",
  studentServices: "Student Services"
};
const FACILITY_SUBSECTION_LABELS = {
  classroom: "Classroom",
  labs: "Labs",
  hall: "Hall",
  sports: "Sports",
  meeting: "Meeting"
};

const authShell = document.getElementById("authShell");
const appShell = document.getElementById("appShell");
const toast = document.getElementById("toast");
const actionModal = document.getElementById("actionModal");
const modalTitle = document.getElementById("modalTitle");
const modalForm = document.getElementById("modalForm");
const notificationsModal = document.getElementById("notificationsModal");
const notificationList = document.getElementById("notificationList");

document.querySelectorAll("[data-auth-view]").forEach((button) => {
  button.addEventListener("click", () => switchAuthView(button.dataset.authView));
});

document.querySelectorAll(".nav-item").forEach((item) => {
  item.addEventListener("click", (event) => {
    event.preventDefault();
    showModule(item.dataset.module);
  });
});

document.querySelectorAll(".settings-link").forEach((button) => {
  button.addEventListener("click", () => showSettingsTab(button.dataset.settingsTab));
});

document.getElementById("userLoginForm").addEventListener("submit", (event) => handleLogin(event, "user"));
document.getElementById("adminLoginForm").addEventListener("submit", (event) => handleLogin(event, "admin"));
document.getElementById("registerForm").addEventListener("submit", handleRegister);
document.getElementById("logoutBtn").addEventListener("click", logout);
document.getElementById("refreshAdminRequests").addEventListener("click", loadAdminRequests);
document.getElementById("pendingApprovals").addEventListener("click", async () => {
  await loadAdminRequests();
  showModule("adminRequestsModule");
});
document.getElementById("showAddFacilityForm").addEventListener("click", () => {
  document.getElementById("facilityCreateForm").classList.toggle("hidden");
});
document.getElementById("globalSearch").addEventListener("input", (event) => {
  state.search = event.target.value.trim().toLowerCase();
  renderCurrentModule();
});
document.getElementById("showAnnouncementsBtn").addEventListener("click", openNotificationsModal);
document.getElementById("closeModalBtn").addEventListener("click", closeModal);
document.getElementById("closeNotificationsBtn").addEventListener("click", closeNotificationsModal);
document.getElementById("markNotificationsReadBtn").addEventListener("click", markNotificationsRead);
actionModal.addEventListener("click", (event) => {
  if (event.target === actionModal) {
    closeModal();
  }
});
notificationsModal.addEventListener("click", (event) => {
  if (event.target === notificationsModal) {
    closeNotificationsModal();
  }
});

[
  ["requestStatusFilter", "requestStatus"],
  ["facilityAvailabilityFilter", "facilityAvailability"],
  ["equipmentCategoryFilter", "equipmentCategory"],
  ["equipmentAvailabilityFilter", "equipmentAvailability"],
  ["peopleDepartmentFilter", "peopleDepartment"],
  ["libraryAvailabilityFilter", "libraryAvailability"],
  ["serviceTypeFilter", "serviceType"],
  ["serviceAvailabilityFilter", "serviceAvailability"]
].forEach(([id, key]) => {
  const element = document.getElementById(id);
  if (element) {
    element.addEventListener("change", (event) => {
      state.filters[key] = event.target.value;
      renderCurrentModule();
    });
  }
});

document.getElementById("facilityCreateForm").addEventListener("submit", (event) => submitAdminForm(event, "/api/admin/facilities", async () => {
  await loadFacilities();
  showModule("facilities");
}));
document.getElementById("equipmentCreateForm").addEventListener("submit", (event) => submitAdminForm(event, "/api/admin/equipment", async () => {
  await loadEquipment();
  showModule("equipment");
}));
document.getElementById("personCreateForm").addEventListener("submit", (event) => submitAdminForm(event, "/api/admin/people", async () => {
  await loadPeople();
  showModule("people");
}));
document.getElementById("bookCreateForm").addEventListener("submit", (event) => submitAdminForm(event, "/api/admin/books", async () => {
  await loadLibrary();
  showModule("library");
}));
document.getElementById("serviceCreateForm").addEventListener("submit", (event) => submitAdminForm(event, "/api/admin/student-services", async () => {
  await loadStudentServices();
  showModule("students");
}));
document.getElementById("announcementCreateForm").addEventListener("submit", (event) => submitAdminForm(event, "/api/admin/announcements", async () => {
  await loadDashboard();
  showModule("dashboard");
}));
const adminCreateForm = document.getElementById("adminCreateForm");
if (adminCreateForm) {
  adminCreateForm.addEventListener("submit", handleAdminCreate);
}

document.querySelectorAll("[data-bulk-trigger]").forEach((button) => {
  button.addEventListener("click", () => {
    const kind = button.dataset.bulkTrigger;
    const input = document.querySelector(`[data-bulk-kind="${kind}"]`);
    input?.click();
  });
});

document.querySelectorAll(".bulk-file-input").forEach((input) => {
  input.addEventListener("change", handleBulkImport);
});

async function api(path, options = {}) {
  const headers = { "Content-Type": "application/json", ...(options.headers || {}) };
  if (state.token) {
    headers.Authorization = `Bearer ${state.token}`;
  }

  const response = await fetch(path, { ...options, headers });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.detail || "Request failed.");
  }
  return data;
}

async function uploadFile(path, file) {
  const headers = {};
  if (state.token) {
    headers.Authorization = `Bearer ${state.token}`;
  }

  const formData = new FormData();
  formData.append("file", file);

  const response = await fetch(path, {
    method: "POST",
    headers,
    body: formData
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.detail || "File upload failed.");
  }
  return data;
}

function switchAuthView(view) {
  document.querySelectorAll(".auth-tab").forEach((tab) => tab.classList.toggle("active", tab.dataset.authView === view));
  document.querySelectorAll(".auth-form").forEach((form) => form.classList.toggle("active", form.dataset.authForm === view));
  setAuthMessage("");
}

function setAuthMessage(message, isError = true) {
  const el = document.getElementById("authMessage");
  el.textContent = message;
  el.classList.toggle("error", isError && Boolean(message));
  el.classList.toggle("success", !isError && Boolean(message));
}

function showToast(message, isError = false) {
  toast.textContent = message;
  toast.classList.add("show");
  toast.classList.toggle("error", isError);
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => toast.classList.remove("show"), 2800);
}

async function handleLogin(event, role) {
  event.preventDefault();
  const formData = new FormData(event.currentTarget);
  try {
    const data = await api("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({
        email: formData.get("email"),
        password: formData.get("password"),
        role
      })
    });
    storeSession(data);
    await bootApp();
  } catch (error) {
    setAuthMessage(error.message, true);
  }
}

async function handleRegister(event) {
  event.preventDefault();
  const formData = new FormData(event.currentTarget);
  try {
    const data = await api("/api/auth/register", {
      method: "POST",
      body: JSON.stringify(Object.fromEntries(formData.entries()))
    });
    storeSession(data);
    await bootApp();
  } catch (error) {
    setAuthMessage(error.message, true);
  }
}

function storeSession(data) {
  state.token = data.token;
  state.user = data.user;
  localStorage.setItem("crmsToken", state.token);
  localStorage.setItem("crmsUser", JSON.stringify(state.user));
}

function isAdmin() {
  return ["admin", "super_admin"].includes(state.user?.role);
}

function isSuperAdmin() {
  return state.user?.role === "super_admin";
}

function logout() {
  state.token = "";
  state.user = null;
  state.adminAccounts = [];
  localStorage.removeItem("crmsToken");
  localStorage.removeItem("crmsUser");
  window.clearInterval(bootApp.notificationsTimer);
  closeModal();
  closeNotificationsModal();
  authShell.classList.remove("hidden");
  appShell.classList.add("hidden");
}

async function bootApp() {
  try {
    const me = await api("/api/me");
    state.user = me.user;
    localStorage.setItem("crmsUser", JSON.stringify(state.user));
    authShell.classList.add("hidden");
    appShell.classList.remove("hidden");
    hydrateUser();
    await Promise.all([loadDashboard(), loadNotifications(), loadMyActivity(), loadFacilities(), loadEquipment(), loadPeople(), loadLibrary(), loadStudentServices()]);
    if (isAdmin()) {
      await loadAdminRequests();
    }
    if (isSuperAdmin()) {
      await loadAdminManagement();
    }
    window.clearInterval(bootApp.notificationsTimer);
    bootApp.notificationsTimer = window.setInterval(() => {
      loadNotifications().catch(() => {});
    }, 15000);
    showModule("dashboard");
  } catch (error) {
    logout();
  }
}

function hydrateUser() {
  const initials = getInitials(state.user.full_name);
  document.getElementById("sidebarUserName").textContent = state.user.full_name;
  document.getElementById("sidebarUserRole").textContent = isSuperAdmin() ? "Super Admin" : isAdmin() ? "Administrator" : "Student/Staff";
  document.getElementById("sidebarAvatar").textContent = initials;
  document.getElementById("settingsAvatar").textContent = initials;
  document.getElementById("settingsName").value = state.user.full_name;
  document.getElementById("settingsEmail").value = state.user.email;
  document.getElementById("settingsDepartment").value = state.user.department;
  document.getElementById("settingsRole").value = state.user.role === "super_admin" ? "SUPER ADMIN" : state.user.role.toUpperCase();

  document.querySelectorAll(".admin-only").forEach((node) => {
    node.classList.toggle("hidden", !isAdmin());
  });
  document.querySelectorAll(".super-admin-only").forEach((node) => {
    node.classList.toggle("hidden", !isSuperAdmin());
  });
}

function showModule(moduleId) {
  if (moduleId === "adminRequestsModule" && !isAdmin()) {
    moduleId = "dashboard";
  }
  if (moduleId === "adminManagement" && !isSuperAdmin()) {
    moduleId = "dashboard";
  }
  state.currentModule = moduleId;
  document.querySelectorAll(".nav-item").forEach((item) => item.classList.toggle("active", item.dataset.module === moduleId));
  document.querySelectorAll(".module").forEach((module) => module.classList.toggle("active", module.id === moduleId));
  renderCurrentModule();
}

function showSettingsTab(tab) {
  document.querySelectorAll(".settings-link").forEach((link) => link.classList.toggle("active", link.dataset.settingsTab === tab));
  document.getElementById("settingsProfile").classList.toggle("active", tab === "profile");
  document.getElementById("settingsNotifications").classList.toggle("active", tab === "notifications");
  document.getElementById("settingsSecurity").classList.toggle("active", tab === "security");
}

function renderCurrentModule() {
  if (state.currentModule === "myRequests") renderMyRequests();
  if (state.currentModule === "facilities") renderFacilities();
  if (state.currentModule === "equipment") renderEquipment();
  if (state.currentModule === "people") renderPeople();
  if (state.currentModule === "library") renderLibrary();
  if (state.currentModule === "students") renderStudentServices();
  if (state.currentModule === "adminManagement") renderAdminManagement();
}

async function loadDashboard() {
  const data = await api("/api/dashboard");
  state.announcements = data.announcements || [];
  state.recentBookings = data.recentBookings || [];

  document.getElementById("statFacilities").textContent = data.stats.totalFacilities;
  document.getElementById("statBookings").textContent = data.stats.activeBookings;
  document.getElementById("statUsers").textContent = data.stats.totalUsers;
  document.getElementById("statEquipment").textContent = data.stats.equipmentItems;
  document.getElementById("pendingApprovals").textContent = `${data.stats.pendingRequests} pending`;

  renderUtilizationChart(data.stats);
  renderRecentBookings();
  renderAnnouncements();
  renderInsights(data.insights || {});
}

async function loadNotifications() {
  const data = await api("/api/notifications");
  state.notifications = data.items || [];
  state.unreadNotifications = data.unreadCount || 0;
  renderNotifications();
}

function renderNotifications() {
  const badge = document.getElementById("notificationBadge");
  badge.textContent = String(state.unreadNotifications);
  badge.classList.toggle("hidden", state.unreadNotifications < 1);

  notificationList.innerHTML = state.notifications.length
    ? state.notifications.map((item) => `
      <article class="notification-item ${item.is_read ? "" : "unread"}">
        <strong>${item.title}</strong>
        <p>${item.message}</p>
        <span class="notification-meta">${formatRelativeDate(item.created_at)}</span>
      </article>
    `).join("")
    : `<p class="empty-state">No notifications yet.</p>`;
}

async function markNotificationsRead() {
  try {
    await api("/api/notifications/read-all", { method: "POST" });
    await loadNotifications();
  } catch (error) {
    showToast(error.message, true);
  }
}

function openNotificationsModal() {
  loadNotifications().catch(() => {});
  notificationsModal.classList.remove("hidden");
}

function closeNotificationsModal() {
  notificationsModal.classList.add("hidden");
}

function renderInsights(insights) {
  const lowStockTarget = document.getElementById("lowStockEquipment");
  const popularTarget = document.getElementById("popularResources");
  const announcementTarget = document.getElementById("recentAnnouncementList");
  if (!lowStockTarget || !popularTarget || !announcementTarget) return;

  lowStockTarget.innerHTML = (insights.lowStockEquipment || []).length
    ? insights.lowStockEquipment.map((item) => `
      <div class="insight-item">
        <strong>${item.name}</strong>
        <span>${item.available}/${item.total} left</span>
      </div>
    `).join("")
    : `<p class="empty-state">No low stock items.</p>`;

  popularTarget.innerHTML = (insights.popularResources || []).length
    ? insights.popularResources.map((item) => `
      <div class="insight-item">
        <strong>${item.name}</strong>
        <span>${item.bookings} bookings</span>
      </div>
    `).join("")
    : `<p class="empty-state">No booking trends yet.</p>`;

  announcementTarget.innerHTML = (insights.recentAnnouncements || []).length
    ? insights.recentAnnouncements.map((item) => `
      <div class="insight-item">
        <strong>${item.title}</strong>
        <span>${formatRelativeDate(item.created_at)}</span>
      </div>
    `).join("")
    : `<p class="empty-state">No recent announcements.</p>`;
}

async function loadMyActivity() {
  const data = await api("/api/my-activity");
  state.activity = data;
  if (state.currentModule === "myRequests") {
    renderMyRequests();
  }
}

function renderUtilizationChart(stats) {
  const chart = document.getElementById("utilizationChart");
  const data = [
    { label: "Facilities", primary: Math.min(100, stats.totalFacilities * 6), secondary: Math.min(100, Math.max(stats.activeBookings * 10, 18)) },
    { label: "Equipment", primary: Math.min(100, stats.equipmentItems * 10), secondary: Math.min(100, stats.activeBookings * 8 + 20) },
    { label: "Users", primary: Math.min(100, stats.totalUsers * 35), secondary: Math.min(100, stats.totalFacilities * 8 + 15) },
    { label: "Approvals", primary: Math.min(100, stats.pendingRequests * 24 + 10), secondary: Math.min(100, stats.activeBookings * 9 + 10) }
  ];

  chart.innerHTML = data.map((item) => `
    <div class="chart-group">
      <div class="chart-bars">
        <div class="chart-bar" style="height:${Math.max(item.primary, 18)}%"></div>
        <div class="chart-bar secondary" style="height:${Math.max(item.secondary, 14)}%"></div>
      </div>
      <span class="chart-label">${item.label}</span>
    </div>
  `).join("");
}

function renderRecentBookings() {
  const target = document.getElementById("recentBookings");
  const items = applySearch(state.recentBookings, (item) => `${item.resource} ${item.user} ${item.period}`);
  target.innerHTML = items.length ? items.map((item) => `
    <article class="recent-item">
      <div class="recent-top">
        <span class="recent-title">${item.resource}</span>
        <span class="status-chip ${item.status}">${item.status}</span>
      </div>
      <span class="recent-meta"><i class="fa-regular fa-user"></i> ${item.user}</span>
      <span class="recent-time">${item.period}</span>
    </article>
  `).join("") : `<p class="empty-state">No bookings found.</p>`;
}

function renderAnnouncements() {
  const target = document.getElementById("announcements");
  target.innerHTML = state.announcements.length ? state.announcements.map((item) => `
    <article class="announcement-item">
      ${isAdmin() ? `<button class="delete-btn" type="button" onclick="deleteResource('/api/admin/announcements/${item.id}', loadDashboard, 'announcement')"><i class="fa-solid fa-trash"></i></button>` : ""}
      <strong>${item.title}</strong>
      <p>${item.body}</p>
      <span class="announcement-meta">By ${item.authorName || "Admin"} · ${formatRelativeDate(item.createdAt)}</span>
    </article>
  `).join("") : `<p class="empty-state">No announcements available.</p>`;
}

function renderMyRequests() {
  renderHistoryList("myFacilityRequests", state.activity.facilityBookings, (item) => `
    <strong>${item.resource_name}</strong>
    <span class="history-meta">${formatDateRangeLabel(item)}</span>
    <span class="history-meta">${item.purpose || "-"}</span>
    <span class="status-chip ${item.status}">${item.status}</span>
  `, state.filters.requestStatus);

  renderHistoryList("myEquipmentRequests", state.activity.equipmentBookings, (item) => `
    <strong>${item.resource_name}</strong>
    <span class="history-meta">${formatDateRangeLabel(item)}</span>
    <span class="history-meta">Qty: ${item.quantity} · ${item.purpose || "-"}</span>
    <span class="status-chip ${item.status}">${item.status}</span>
  `, state.filters.requestStatus);

  renderHistoryList("myLibraryRequests", state.activity.bookBorrowings, (item) => `
    <strong>${item.resource_name}</strong>
    <span class="history-meta">${formatDateRangeLabel(item)}</span>
    <span class="history-meta">Copies: ${item.quantity}</span>
    <span class="status-chip ${item.status}">${item.status}</span>
  `, state.filters.requestStatus);

  renderHistoryList("myServiceRequests", state.activity.serviceBookings, (item) => `
    <strong>${item.resource_name}</strong>
    <span class="history-meta">${formatDateRangeLabel(item)}</span>
    <span class="history-meta">${item.details || "-"}</span>
    <span class="status-chip ${item.status}">${item.status}</span>
  `, state.filters.requestStatus);
}

function renderHistoryList(targetId, items, template, statusFilter = "") {
  const target = document.getElementById(targetId);
  if (!target) return;
  let filtered = applySearch(items || [], (item) => `${item.resource_name} ${item.start_date} ${item.end_date} ${item.status} ${item.purpose || item.details || ""}`);
  if (statusFilter) {
    filtered = filtered.filter((item) => item.status === statusFilter);
  }
  target.innerHTML = filtered.length
    ? filtered.map((item) => `<article class="history-item">${template(item)}</article>`).join("")
    : `<p class="empty-state">No records available.</p>`;
}

async function loadFacilities() {
  const data = await api("/api/facilities");
  state.facilities = data.items;
  const categories = ["All Spaces", ...data.categories];
  if (state.facilityCategory && !categories.includes(state.facilityCategory)) {
    state.facilityCategory = "";
  }
  renderFacilityFilters(categories);
  populateSelect("facilityAvailabilityFilter", [
    { value: "", label: "All" },
    { value: "Available", label: "Available" },
    { value: "Reserved", label: "Reserved" }
  ], state.filters.facilityAvailability);
  renderFacilities();
}

function renderFacilityFilters(categories) {
  document.getElementById("facilityFilterChips").innerHTML = categories.map((category) => {
    const active = (category === "All Spaces" && !state.facilityCategory) || category === state.facilityCategory;
    return `<button class="pill-btn ${active ? "active" : ""}" type="button" onclick="setFacilityCategory('${escapeText(category === "All Spaces" ? "" : category)}')">${category}</button>`;
  }).join("");
}

function renderFacilities() {
  let items = applySearch(
    state.facilityCategory ? state.facilities.filter((item) => item.category === state.facilityCategory) : state.facilities,
    (item) => `${item.name} ${item.category} ${item.location} ${item.description}`
  );
  if (state.filters.facilityAvailability) {
    items = items.filter((item) => item.status === state.filters.facilityAvailability);
  }

  document.getElementById("facilityGrid").innerHTML = items.length ? items.map((item) => `
    <article class="facility-card">
      ${isAdmin() ? `<button class="delete-btn" type="button" onclick="deleteResource('/api/admin/facilities/${item.id}', loadFacilities, 'facility')"><i class="fa-solid fa-trash"></i></button>` : ""}
      <div class="facility-head">
        <div class="facility-copy">
          <h3 class="facility-title">${item.name}</h3>
          <p>${item.category}</p>
          <p>${item.description || "No description provided."}</p>
        </div>
        <span class="status-chip ${item.status === "Available" ? "available" : "pending"}">${item.status}</span>
      </div>
      <div class="info-list">
        <div class="info-item"><i class="fa-regular fa-user-group"></i><span>Up to ${item.capacity} people</span></div>
        <div class="info-item"><i class="fa-solid fa-location-dot"></i><span>${item.location}</span></div>
      </div>
      <div class="card-actions">
        <button class="mini-action" type="button" onclick="openFacilityCalendar('${escapeText(item.id)}', '${escapeText(item.name)}')">View Calendar</button>
        <button class="mini-action" type="button" onclick="openFacilityBooking('${escapeText(item.id)}', '${escapeText(item.name)}')">Book Space</button>
      </div>
      ${isAdmin() ? `<button class="btn-outline" type="button" onclick="openEditFacility('${escapeText(item.id)}')">Edit Facility</button>` : ""}
    </article>
  `).join("") : `<p class="empty-state">No facilities matched your search.</p>`;
}

async function loadEquipment() {
  const data = await api("/api/equipment");
  state.equipment = data.items;
  populateSelect("equipmentCategoryFilter", [
    { value: "", label: "All categories" },
    ...Array.from(new Set(state.equipment.map((item) => item.category))).map((item) => ({ value: item, label: item }))
  ], state.filters.equipmentCategory);
  renderEquipment();
}

function renderEquipment() {
  let items = applySearch(state.equipment, (item) => `${item.name} ${item.category} ${item.description}`);
  if (state.filters.equipmentCategory) {
    items = items.filter((item) => item.category === state.filters.equipmentCategory);
  }
  if (state.filters.equipmentAvailability === "available") {
    items = items.filter((item) => Number(item.available_quantity) > 0);
  }
  if (state.filters.equipmentAvailability === "unavailable") {
    items = items.filter((item) => Number(item.available_quantity) < 1);
  }
  document.getElementById("equipmentGrid").innerHTML = items.length ? items.map((item) => `
    <article class="equipment-card">
      ${isAdmin() ? `<button class="delete-btn" type="button" onclick="deleteResource('/api/admin/equipment/${item.id}', loadEquipment, 'equipment')"><i class="fa-solid fa-trash"></i></button>` : ""}
      <div class="equipment-head">
        <div class="equipment-icon"><i class="fa-solid fa-cube"></i></div>
      </div>
      <h3 class="equipment-title">${item.name}</h3>
      <p class="equipment-type">${item.category}</p>
      <p class="equipment-desc">${item.description || "Shared campus equipment available for request."}</p>
      <div class="stock-grid">
        <div class="stock-box"><strong>${item.available_quantity}</strong><span>Available</span></div>
        <div class="stock-box"><strong>${item.total_quantity}</strong><span>Total</span></div>
      </div>
      <button class="btn-primary" type="button" onclick="openEquipmentBooking('${escapeText(item.id)}', '${escapeText(item.name)}')">Borrow</button>
      ${isAdmin() ? `<button class="btn-outline" type="button" onclick="openEditEquipment('${escapeText(item.id)}')">Edit Equipment</button>` : ""}
    </article>
  `).join("") : `<p class="empty-state">No equipment matched your search.</p>`;
}

async function loadPeople() {
  const data = await api("/api/people");
  state.people = data.items;
  populateSelect("peopleDepartmentFilter", [
    { value: "", label: "All departments" },
    ...Array.from(new Set(state.people.map((item) => item.department))).map((item) => ({ value: item, label: item }))
  ], state.filters.peopleDepartment);
  renderPeople();
}

function renderPeople() {
  let items = applySearch(state.people, (item) => `${item.name} ${item.title} ${item.department} ${item.email} ${item.phone}`);
  if (state.filters.peopleDepartment) {
    items = items.filter((item) => item.department === state.filters.peopleDepartment);
  }
  document.getElementById("peopleList").innerHTML = items.length ? items.map((item) => `
    <article class="person-card">
      ${isAdmin() ? `<button class="delete-btn" type="button" onclick="deleteResource('/api/admin/people/${item.id}', loadPeople, 'person')"><i class="fa-solid fa-trash"></i></button>` : ""}
      <div class="person-top">
        <div class="person-avatar">${getInitials(item.name)}</div>
        <div>
          <h3 class="person-name">${item.name}</h3>
          <p class="person-role">${item.title}</p>
          <p class="person-dept">${item.department}</p>
        </div>
      </div>
      <div class="person-contact">
        <div><i class="fa-regular fa-envelope"></i><span>${item.email}</span></div>
        <div><i class="fa-solid fa-phone"></i><span>${item.phone}</span></div>
        <div><i class="fa-solid fa-location-dot"></i><span>${item.office}</span></div>
      </div>
      ${isAdmin() ? `<button class="btn-outline" type="button" onclick="openEditPerson('${escapeText(item.id)}')">Edit Contact</button>` : ""}
    </article>
  `).join("") : `<p class="empty-state">No directory entries matched your search.</p>`;
}

async function loadLibrary() {
  const data = await api("/api/library");
  state.books = data.items;
  renderLibrary();
}

function renderLibrary() {
  let items = applySearch(state.books, (item) => `${item.title} ${item.author} ${item.isbn}`);
  if (state.filters.libraryAvailability === "available") {
    items = items.filter((item) => Number(item.available_quantity) > 0);
  }
  if (state.filters.libraryAvailability === "unavailable") {
    items = items.filter((item) => Number(item.available_quantity) < 1);
  }
  document.getElementById("libraryGrid").innerHTML = items.length ? items.map((item) => `
    <article class="book-card">
      ${isAdmin() ? `<button class="delete-btn" type="button" onclick="deleteResource('/api/admin/books/${item.id}', loadLibrary, 'book')"><i class="fa-solid fa-trash"></i></button>` : ""}
      <span class="library-badge">${item.available_quantity} left</span>
      <div class="book-cover"><i class="fa-solid fa-book-open"></i></div>
      <h3 class="book-title">${item.title}</h3>
      <p class="book-author">${item.author}</p>
      <button class="btn-primary" type="button" onclick="openBookBorrow('${escapeText(item.id)}', '${escapeText(item.title)}')">Request Book</button>
      ${isAdmin() ? `<button class="btn-outline" type="button" onclick="openEditBook('${escapeText(item.id)}')">Edit Book</button>` : ""}
    </article>
  `).join("") : `<p class="empty-state">No books matched your search.</p>`;
}

async function loadStudentServices() {
  const data = await api("/api/student-services");
  state.services = data.items.filter((item) => ["hotel", "hostel"].includes(String(item.service_type).toLowerCase()));
  populateSelect("serviceTypeFilter", [
    { value: "", label: "All types" },
    ...Array.from(new Set(state.services.map((item) => String(item.service_type).toLowerCase()))).map((item) => ({
      value: item,
      label: item.charAt(0).toUpperCase() + item.slice(1)
    }))
  ], state.filters.serviceType);
  renderStudentServices();
}

function renderStudentServices() {
  let items = applySearch(state.services, (item) => `${item.name} ${item.service_type} ${item.description}`);
  if (state.filters.serviceType) {
    items = items.filter((item) => String(item.service_type).toLowerCase() === state.filters.serviceType);
  }
  if (state.filters.serviceAvailability === "available") {
    items = items.filter((item) => Number(item.available_quantity) > 0);
  }
  if (state.filters.serviceAvailability === "unavailable") {
    items = items.filter((item) => Number(item.available_quantity) < 1);
  }
  document.getElementById("studentServiceGrid").innerHTML = items.length ? items.map((item) => `
    <article class="student-card">
      ${isAdmin() ? `<button class="delete-btn" type="button" onclick="deleteResource('/api/admin/student-services/${item.id}', loadStudentServices, 'service')"><i class="fa-solid fa-trash"></i></button>` : ""}
      <div class="student-head">
        <div class="student-icon"><i class="fa-solid fa-bed"></i></div>
      </div>
      <div class="student-copy">
        <h3 class="student-name">${item.name}</h3>
        <p class="student-type">${item.service_type}</p>
        <p>${item.description || "Accommodation booking is available for this service."}</p>
      </div>
      <div class="student-metrics">
        <div class="student-metric"><strong>${item.available_quantity}</strong><span>Available</span></div>
        <div class="student-metric"><strong>${getServicePrice(item)}</strong><span>Price / Night</span></div>
      </div>
      <button class="btn-primary" type="button" onclick="openServiceBooking('${escapeText(item.id)}', '${escapeText(item.name)}')">Reserve Room</button>
      ${isAdmin() ? `<button class="btn-outline" type="button" onclick="openEditService('${escapeText(item.id)}')">Edit Service</button>` : ""}
    </article>
  `).join("") : `<p class="empty-state">No accommodation services matched your search.</p>`;
}

async function loadAdminRequests() {
  if (!isAdmin()) return;
  const data = await api("/api/admin/requests");
  renderApprovalQueue("facilityRequests", data.facilityRequests, "facility-bookings");
  renderApprovalQueue("equipmentRequests", data.equipmentRequests, "equipment-bookings");
  renderApprovalQueue("libraryRequests", data.libraryRequests, "library-borrowings");
  renderApprovalQueue("serviceRequests", data.serviceRequests, "service-bookings");
}

function renderApprovalQueue(targetId, rows, endpoint) {
  document.getElementById(targetId).innerHTML = rows.length ? rows.map((row) => `
    <article class="queue-item">
      <strong>${row.resource_name}${row.quantity ? ` (${row.quantity})` : ""}</strong>
      <span class="queue-meta">${row.user_name}</span>
      <span class="queue-meta">${formatDateRangeLabel(row)}</span>
      <span class="queue-meta">${row.purpose || row.details || row.admin_note || "-"}</span>
      <span class="status-chip ${row.status}">${row.status}</span>
      ${row.status === "pending" ? `
        <div class="queue-actions">
          <button class="action-btn approve" type="button" onclick="reviewRequest('${endpoint}', '${escapeText(row.id)}', 'approved')">Approve</button>
          <button class="action-btn reject" type="button" onclick="reviewRequest('${endpoint}', '${escapeText(row.id)}', 'rejected')">Reject</button>
        </div>
      ` : ""}
    </article>
  `).join("") : `<p class="empty-state">No requests available.</p>`;
}

async function reviewRequest(endpoint, id, statusValue) {
  const note = window.prompt(`Optional note for ${statusValue}:`, "") || "";
  try {
    const data = await api(`/api/admin/${endpoint}/${id}`, {
      method: "POST",
      body: JSON.stringify({ status: statusValue, admin_note: note })
    });
    showToast(data.message);
    await Promise.all([loadDashboard(), loadNotifications(), loadFacilities(), loadEquipment(), loadLibrary(), loadStudentServices(), loadMyActivity(), loadAdminRequests()]);
  } catch (error) {
    showToast(error.message, true);
  }
}

async function submitAdminForm(event, path, onSuccess) {
  event.preventDefault();
  const form = event.currentTarget;
  const payload = Object.fromEntries(new FormData(form).entries());
  try {
    const data = await api(path, { method: "POST", body: JSON.stringify(payload) });
    form.reset();
    showToast(data.message);
    await onSuccess();
    await loadDashboard();
  } catch (error) {
    showToast(error.message, true);
  }
}

async function handleBulkImport(event) {
  const input = event.currentTarget;
  const file = input.files?.[0];
  if (!file) return;

  const config = {
    facilities: {
      path: "/api/admin/facilities/import",
      reload: async () => {
        await loadFacilities();
        showModule("facilities");
      }
    },
    equipment: {
      path: "/api/admin/equipment/import",
      reload: async () => {
        await loadEquipment();
        showModule("equipment");
      }
    },
    people: {
      path: "/api/admin/people/import",
      reload: async () => {
        await loadPeople();
        showModule("people");
      }
    },
    books: {
      path: "/api/admin/books/import",
      reload: async () => {
        await loadLibrary();
        showModule("library");
      }
    },
    "student-services": {
      path: "/api/admin/student-services/import",
      reload: async () => {
        await loadStudentServices();
        showModule("students");
      }
    }
  }[input.dataset.bulkKind];

  if (!config) return;

  try {
    const data = await uploadFile(config.path, file);
    showToast(data.message);
    await config.reload();
    await loadDashboard();

    if (Array.isArray(data.skipped) && data.skipped.length) {
      openModal({
        title: "Import Summary",
        submitLabel: "Close",
        fields: [],
        onSubmit: async () => closeModal()
      });
      modalForm.innerHTML = `
        <div class="import-summary">
          <p><strong>${data.message}</strong></p>
          <div class="import-summary-list">
            ${data.skipped.map((item) => `<div class="history-item"><strong>Row ${item.row}</strong><span class="history-meta">${item.reason}</span></div>`).join("")}
          </div>
          <div class="modal-actions">
            <button class="btn-outline" type="button" id="cancelModalBtn">Close</button>
          </div>
        </div>
      `;
      modalForm.onsubmit = (submitEvent) => submitEvent.preventDefault();
      modalForm.querySelector("#cancelModalBtn").addEventListener("click", closeModal);
    }
  } catch (error) {
    showToast(error.message, true);
  } finally {
    input.value = "";
  }
}

function openModal({ title, fields, submitLabel, onSubmit }) {
  modalTitle.textContent = title;
  modalForm.innerHTML = `
    ${fields.map(renderModalField).join("")}
    <div class="modal-actions">
      <button class="btn-outline" type="button" id="cancelModalBtn">Cancel</button>
      <button class="modal-submit" type="submit">${submitLabel}</button>
    </div>
  `;

  modalForm.onsubmit = async (event) => {
    event.preventDefault();
    const payload = Object.fromEntries(new FormData(modalForm).entries());
    await onSubmit(payload);
  };

  modalForm.querySelector("#cancelModalBtn").addEventListener("click", closeModal);
  actionModal.classList.remove("hidden");
}

function closeModal() {
  actionModal.classList.add("hidden");
  modalForm.innerHTML = "";
  modalForm.onsubmit = null;
}

function renderModalField(field) {
  if (field.type === "textarea") {
    return `<textarea name="${field.name}" placeholder="${field.placeholder}" ${field.required ? "required" : ""}>${field.value || ""}</textarea>`;
  }
  if (field.type === "hidden") {
    return `<input type="hidden" name="${field.name}" value="${field.value || ""}">`;
  }
  return `<div class="${field.group ? "modal-grid-item" : ""}"><input name="${field.name}" type="${field.type || "text"}" placeholder="${field.placeholder}" value="${field.value || ""}" ${field.required ? "required" : ""} ${field.min ? `min="${field.min}"` : ""}></div>`;
}

function openFacilityBooking(id, name) {
  openModal({
    title: `Book ${name}`,
    submitLabel: "Send Request",
    fields: [
      { name: "facility_id", type: "hidden", value: id },
      { name: "start_date", type: "datetime-local", required: true },
      { name: "end_date", type: "datetime-local", required: true },
      { name: "purpose", type: "textarea", placeholder: "Purpose of booking", required: true }
    ],
    onSubmit: async (payload) => {
      try {
        const data = await api("/api/facilities/bookings", { method: "POST", body: JSON.stringify(payload) });
        closeModal();
        showToast(data.message);
        await Promise.all([loadDashboard(), loadAdminRequests().catch(() => {})]);
      } catch (error) {
        showToast(error.message, true);
      }
    }
  });
}

function openEquipmentBooking(id, name) {
  openModal({
    title: `Borrow ${name}`,
    submitLabel: "Request Equipment",
    fields: [
      { name: "equipment_id", type: "hidden", value: id },
      { name: "quantity", type: "number", placeholder: "Quantity", value: "1", min: "1", required: true },
      { name: "start_date", type: "datetime-local", required: true },
      { name: "end_date", type: "datetime-local", required: true },
      { name: "purpose", type: "textarea", placeholder: "Purpose of request", required: true }
    ],
    onSubmit: async (payload) => {
      try {
        const data = await api("/api/equipment/bookings", { method: "POST", body: JSON.stringify(payload) });
        closeModal();
        showToast(data.message);
        await Promise.all([loadDashboard(), loadEquipment(), loadAdminRequests().catch(() => {})]);
      } catch (error) {
        showToast(error.message, true);
      }
    }
  });
}

function openBookBorrow(id, title) {
  openModal({
    title: `Request ${title}`,
    submitLabel: "Send Request",
    fields: [
      { name: "book_id", type: "hidden", value: id },
      { name: "quantity", type: "number", placeholder: "Copies", value: "1", min: "1", required: true },
      { name: "start_date", type: "datetime-local", required: true },
      { name: "end_date", type: "datetime-local", required: true }
    ],
    onSubmit: async (payload) => {
      try {
        const data = await api("/api/library/borrowings", { method: "POST", body: JSON.stringify(payload) });
        closeModal();
        showToast(data.message);
        await Promise.all([loadDashboard(), loadLibrary(), loadMyActivity(), loadAdminRequests().catch(() => {})]);
      } catch (error) {
        showToast(error.message, true);
      }
    }
  });
}

function openServiceBooking(id, name) {
  openModal({
    title: `Reserve ${name}`,
    submitLabel: "Reserve Room",
    fields: [
      { name: "service_item_id", type: "hidden", value: id },
      { name: "start_date", type: "datetime-local", required: true },
      { name: "end_date", type: "datetime-local", required: true },
      { name: "details", type: "textarea", placeholder: "Guest or accommodation details", required: true }
    ],
    onSubmit: async (payload) => {
      try {
        const data = await api("/api/student-services/bookings", { method: "POST", body: JSON.stringify(payload) });
        closeModal();
        showToast(data.message);
        await Promise.all([loadDashboard(), loadStudentServices(), loadAdminRequests().catch(() => {})]);
      } catch (error) {
        showToast(error.message, true);
      }
    }
  });
}

function openFacilityCalendar(id, name) {
  api(`/api/facilities/${id}/calendar`)
    .then((data) => {
      const start = new Date(data.start);
      const bookings = data.bookings || [];
      const cells = [];
      const calendarStart = new Date(start);
      const dayOffset = calendarStart.getDay();
      calendarStart.setDate(calendarStart.getDate() - dayOffset);

      for (let index = 0; index < 42; index += 1) {
        const day = new Date(calendarStart);
        day.setDate(calendarStart.getDate() + index);
        const iso = day.toISOString().slice(0, 10);
        const match = bookings.find((booking) => iso >= booking.start_date && iso <= booking.end_date);
        const isMuted = day.getMonth() !== start.getMonth();
        cells.push(`
          <div class="calendar-cell ${isMuted ? "muted" : ""} ${match ? match.status : ""}">
            <span class="calendar-day">${day.getDate()}</span>
            ${match ? `<span class="calendar-note">${match.status}<br>${match.resource_name || match.user_name}</span>` : ""}
          </div>
        `);
      }

      modalTitle.textContent = `${name} Calendar`;
      modalForm.innerHTML = `
        <div class="calendar-panel">
          <div class="calendar-grid">
            ${["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => `<div class="calendar-head">${day}</div>`).join("")}
            ${cells.join("")}
          </div>
          <div class="modal-actions">
            <button class="btn-outline" type="button" id="calendarCloseBtn">Close</button>
          </div>
        </div>
      `;
      modalForm.onsubmit = (event) => event.preventDefault();
      modalForm.querySelector("#calendarCloseBtn").addEventListener("click", closeModal);
      actionModal.classList.remove("hidden");
    })
    .catch((error) => showToast(error.message, true));
}

function openEditFacility(id) {
  const item = state.facilities.find((entry) => entry.id === id);
  if (!item) return;
  openModal({
    title: `Edit ${item.name}`,
    submitLabel: "Save Changes",
    fields: [
      { name: "name", value: item.name, required: true },
      { name: "category", value: item.category, required: true },
      { name: "capacity", type: "number", value: item.capacity, required: true, min: "1" },
      { name: "location", value: item.location, required: true },
      { name: "description", type: "textarea", value: item.description || "" }
    ],
    onSubmit: async (payload) => updateResource(`/api/admin/facilities/${id}`, payload, loadFacilities, "Facility updated successfully.")
  });
}

function openEditEquipment(id) {
  const item = state.equipment.find((entry) => entry.id === id);
  if (!item) return;
  openModal({
    title: `Edit ${item.name}`,
    submitLabel: "Save Changes",
    fields: [
      { name: "name", value: item.name, required: true },
      { name: "category", value: item.category, required: true },
      { name: "total_quantity", type: "number", value: item.total_quantity, required: true, min: "1" },
      { name: "description", type: "textarea", value: item.description || "" }
    ],
    onSubmit: async (payload) => updateResource(`/api/admin/equipment/${id}`, payload, loadEquipment, "Equipment updated successfully.")
  });
}

function openEditPerson(id) {
  const item = state.people.find((entry) => entry.id === id);
  if (!item) return;
  openModal({
    title: `Edit ${item.name}`,
    submitLabel: "Save Changes",
    fields: [
      { name: "name", value: item.name, required: true },
      { name: "title", value: item.title, required: true },
      { name: "department", value: item.department, required: true },
      { name: "email", type: "email", value: item.email, required: true },
      { name: "phone", value: item.phone, required: true },
      { name: "office", value: item.office, required: true }
    ],
    onSubmit: async (payload) => updateResource(`/api/admin/people/${id}`, payload, loadPeople, "Staff contact updated successfully.")
  });
}

function openEditBook(id) {
  const item = state.books.find((entry) => entry.id === id);
  if (!item) return;
  openModal({
    title: `Edit ${item.title}`,
    submitLabel: "Save Changes",
    fields: [
      { name: "title", value: item.title, required: true },
      { name: "author", value: item.author, required: true },
      { name: "isbn", value: item.isbn, required: true },
      { name: "total_quantity", type: "number", value: item.total_quantity, required: true, min: "1" },
      { name: "description", type: "textarea", value: item.description || "" }
    ],
    onSubmit: async (payload) => updateResource(`/api/admin/books/${id}`, payload, loadLibrary, "Book updated successfully.")
  });
}

function openEditService(id) {
  const item = state.services.find((entry) => entry.id === id);
  if (!item) return;
  openModal({
    title: `Edit ${item.name}`,
    submitLabel: "Save Changes",
    fields: [
      { name: "name", value: item.name, required: true },
      { name: "service_type", value: item.service_type, required: true },
      { name: "capacity", type: "number", value: item.capacity, required: true, min: "1" },
      { name: "description", type: "textarea", value: item.description || "" }
    ],
    onSubmit: async (payload) => updateResource(`/api/admin/student-services/${id}`, payload, loadStudentServices, "Student service updated successfully.")
  });
}

async function updateResource(path, payload, reloadFn) {
  try {
    const data = await api(path, { method: "PUT", body: JSON.stringify(payload) });
    closeModal();
    showToast(data.message);
    await reloadFn();
    await loadDashboard();
  } catch (error) {
    showToast(error.message, true);
  }
}

function populateSelect(id, options, selectedValue = "") {
  const target = document.getElementById(id);
  if (!target) return;
  target.innerHTML = options.map((option) => `
    <option value="${escapeText(option.value)}" ${option.value === selectedValue ? "selected" : ""}>${option.label}</option>
  `).join("");
}

function applySearch(items, mapper) {
  if (!state.search) return items;
  return items.filter((item) => mapper(item).toLowerCase().includes(state.search));
}

function getInitials(value) {
  return String(value)
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");
}

function getServicePrice(item) {
  const type = String(item.service_type).toLowerCase();
  if (type === "hotel") return "$800";
  if (type === "hostel") return "$150";
  return "$300";
}

async function deleteResource(path, reloadFn, label) {
  if (!window.confirm(`Do you want to remove this ${label}?`)) return;
  try {
    const data = await api(path, { method: "DELETE" });
    showToast(data.message);
    await reloadFn();
    await loadDashboard();
  } catch (error) {
    showToast(error.message, true);
  }
}

function formatRelativeDate(value) {
  const created = new Date(value);
  const diffMinutes = Math.max(1, Math.round((Date.now() - created.getTime()) / (1000 * 60)));
  if (diffMinutes < 60) return `${diffMinutes} minute${diffMinutes === 1 ? "" : "s"} ago`;
  const diffHours = Math.max(1, Math.round((Date.now() - created.getTime()) / (1000 * 60 * 60)));
  if (diffHours < 24) return `${diffHours} hour${diffHours === 1 ? "" : "s"} ago`;
  const diffDays = Math.round(diffHours / 24);
  return `${diffDays} day${diffDays === 1 ? "" : "s"} ago`;
}

function formatDateRangeLabel(item) {
  if (item.start_label && item.end_label) {
    return `${item.start_label} to ${item.end_label}`;
  }
  if (item.start_date && item.end_date) {
    return `${new Date(item.start_date).toLocaleString()} to ${new Date(item.end_date).toLocaleString()}`;
  }
  return "-";
}

function collectPermissionPayload(root) {
  return {
    sections: Object.fromEntries(SECTION_PERMISSION_KEYS.map((key) => [key, Boolean(root.querySelector('[name="perm_section_' + key + '"]')?.checked)])),
    facilitySubsections: Object.fromEntries(FACILITY_SUBSECTION_KEYS.map((key) => [key, Boolean(root.querySelector('[name="perm_subsection_' + key + '"]')?.checked)]))
  };
}

function renderPermissionSummary(permissions) {
  const sections = SECTION_PERMISSION_KEYS.filter((key) => permissions?.sections?.[key]).map((key) => SECTION_LABELS[key]).join(', ') || 'No sections assigned';
  const subsections = FACILITY_SUBSECTION_KEYS.filter((key) => permissions?.facilitySubsections?.[key]).map((key) => FACILITY_SUBSECTION_LABELS[key]).join(', ') || 'No facility subsections assigned';
  return '<div class="permission-summary"><span><strong>Sections:</strong> ' + sections + '</span><span><strong>Facility subsections:</strong> ' + subsections + '</span></div>';
}

async function loadAdminManagement() {
  if (!isSuperAdmin()) return;
  const data = await api('/api/super-admin/admins');
  state.adminAccounts = data.items || [];
  if (state.currentModule === 'adminManagement') renderAdminManagement();
}

function renderAdminManagement() {
  const target = document.getElementById('adminAccountList');
  if (!target) return;
  const items = applySearch(state.adminAccounts, (item) => [item.full_name, item.email, item.department].join(' '));
  target.innerHTML = items.length ? items.map((item) => (
    '<article class="queue-item admin-account-card">' +
    '<strong>' + item.full_name + '</strong>' +
    '<span class="queue-meta">' + item.email + '</span>' +
    '<span class="queue-meta">' + (item.department || 'General') + '</span>' +
    '<span class="status-chip approved">ADMIN</span>' +
    renderPermissionSummary(item.permissions) +
    '<div class="queue-actions"><button class="action-btn approve" type="button" onclick="openAdminEditor(\'' + escapeText(item.id) + '\')">Edit Access</button></div>' +
    '</article>'
  )).join('') : '<p class="empty-state">No managed admins yet.</p>';
}

async function handleAdminCreate(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const payload = Object.fromEntries(new FormData(form).entries());
  payload.permissions = collectPermissionPayload(form);
  try {
    const data = await api('/api/super-admin/admins', { method: 'POST', body: JSON.stringify(payload) });
    form.reset();
    form.querySelectorAll('input[type="checkbox"]').forEach((box) => { box.checked = true; });
    showToast(data.message);
    await loadAdminManagement();
  } catch (error) {
    showToast(error.message, true);
  }
}

function openAdminEditor(id) {
  const item = state.adminAccounts.find((entry) => entry.id === id);
  if (!item) return;
  modalTitle.textContent = 'Edit ' + item.full_name;
  modalForm.innerHTML =
    '<input name="full_name" type="text" value="' + item.full_name + '" placeholder="Admin full name" required>' +
    '<input name="email" type="email" value="' + item.email + '" placeholder="Admin email" required>' +
    '<input name="department" type="text" value="' + (item.department || '') + '" placeholder="Department" required>' +
    '<input name="password" type="password" placeholder="Leave blank to keep current password">' +
    '<div class="permission-block"><strong>Section Access</strong><div class="permission-grid">' + SECTION_PERMISSION_KEYS.map((key) => '<label class="permission-check"><input type="checkbox" name="perm_section_' + key + '" ' + (item.permissions?.sections?.[key] ? 'checked' : '') + '> ' + SECTION_LABELS[key] + '</label>').join('') + '</div></div>' +
    '<div class="permission-block"><strong>Facility Subsection Access</strong><div class="permission-grid">' + FACILITY_SUBSECTION_KEYS.map((key) => '<label class="permission-check"><input type="checkbox" name="perm_subsection_' + key + '" ' + (item.permissions?.facilitySubsections?.[key] ? 'checked' : '') + '> ' + FACILITY_SUBSECTION_LABELS[key] + '</label>').join('') + '</div></div>' +
    '<div class="modal-actions"><button class="btn-outline" type="button" id="cancelModalBtn">Cancel</button><button class="modal-submit" type="submit">Save Access</button></div>';
  modalForm.onsubmit = async (event) => {
    event.preventDefault();
    const payload = Object.fromEntries(new FormData(modalForm).entries());
    payload.permissions = collectPermissionPayload(modalForm);
    try {
      const data = await api('/api/super-admin/admins/' + id, { method: 'PUT', body: JSON.stringify(payload) });
      closeModal();
      showToast(data.message);
      await loadAdminManagement();
      await loadAdminRequests().catch(() => {});
    } catch (error) {
      showToast(error.message, true);
    }
  };
  modalForm.querySelector('#cancelModalBtn').addEventListener('click', closeModal);
  actionModal.classList.remove('hidden');
}

function escapeText(value) {
  return String(value).replace(/\\/g, "\\\\").replace(/'/g, "\\'");
}

function setFacilityCategory(category) {
  state.facilityCategory = category || "";
  renderFacilityFilters(["All Spaces", ...new Set(state.facilities.map((item) => item.category))]);
  renderFacilities();
}

window.openFacilityBooking = openFacilityBooking;
window.openEquipmentBooking = openEquipmentBooking;
window.openBookBorrow = openBookBorrow;
window.openServiceBooking = openServiceBooking;
window.openFacilityCalendar = openFacilityCalendar;
window.openEditFacility = openEditFacility;
window.openEditEquipment = openEditEquipment;
window.openEditPerson = openEditPerson;
window.openEditBook = openEditBook;
window.openEditService = openEditService;
window.openAdminEditor = openAdminEditor;
window.reviewRequest = reviewRequest;
window.setFacilityCategory = setFacilityCategory;
window.deleteResource = deleteResource;

if (state.token) {
  bootApp();
}


