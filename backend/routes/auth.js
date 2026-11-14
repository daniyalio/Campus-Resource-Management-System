const path = require("path");
const { app, upload, PORT, MONGODB_URI, SECTION_PERMISSION_KEYS, FACILITY_SUBSECTION_KEYS, EMPTY_PERMISSIONS, DEFAULT_ADMIN_PERMISSIONS, SUPER_ADMIN_PERMISSIONS, User, SessionToken, FacilityCategory, Facility, FacilityBooking, Equipment, EquipmentBooking, Person, Book, BookBorrowing, StudentServiceItem, StudentServiceBooking, Announcement, Notification, ProfileChangeRequest, normalizePermissions, isAdminUser, isSuperAdminUser, getEffectivePermissions, canManageSection, canManageFacilitySubsection, mapFacilityCategoryToSubsection, forbiddenError, ensureSectionAccess, ensureFacilitySubsectionAccess, ensureFacilityCategoryAccess, ensureFacilityAccessById, filterFacilityItemsForAdmin, serializePermissions, asyncHandler, createToken, normalizeImportKey, readExcelRows, asText, asNumber, escapeRegExp, buildBulkResultMessage, parseDateOnly, parseDateTime, ensureValidDateTimeRange, overlaps, serializeUser, serializeRecentItem, formatDateOnly, formatDateTime, createNotification, requireAuth, requireAdmin, requireSuperAdmin, createSession, equipmentAvailableQuantity, equipmentOutstandingQuantity, bookAvailableQuantity, serviceAvailableQuantity, serializeFacility, serializeEquipment, serializeBook, bookingRecord, seedDatabase, bcrypt, XLSX } = require("../core");

module.exports = function registerRoutes() {
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "..", "..", "dist", "index.html"));
});

app.post("/api/auth/register", asyncHandler(async (req, res) => {
  const { full_name, email, password, department } = req.body;
  if (!full_name || !email || !password || password.length < 6) {
    return res.status(400).json({ detail: "Full name, valid email, and a 6+ character password are required." });
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    return res.status(400).json({ detail: "Account already exists for this email." });
  }

  const user = await User.create({
    fullName: full_name,
    email: normalizedEmail,
    passwordHash: await bcrypt.hash(password, 10),
    role: "user",
    department: department || "General"
  });

  const token = await createSession(user._id);
  res.json({ token, user: serializeUser(user) });
}));

app.post("/api/auth/login", asyncHandler(async (req, res) => {
  const { email, password, role } = req.body;
  const normalizedEmail = String(email || "").trim().toLowerCase();
  const user = await User.findOne({ email: normalizedEmail });
  const invalid = () => res.status(401).json({ detail: "Invalid email, password, or role." });

  if (!user) {
    return invalid();
  }
  if (role === "admin" && !isAdminUser(user)) {
    return invalid();
  }
  if (role === "user" && user.role !== "user") {
    return invalid();
  }

  const matches = await bcrypt.compare(password || "", user.passwordHash);
  if (!matches) {
    return invalid();
  }

  const token = await createSession(user._id);
  res.json({ token, user: serializeUser(user) });
}));

app.get("/api/me", requireAuth, asyncHandler(async (req, res) => {
  res.json({ user: serializeUser(req.user) });
}));

app.put("/api/me", requireAuth, asyncHandler(async (req, res) => {
  res.status(410).json({ detail: "Profile changes require super admin approval. Submit a profile change request instead." });
}));

app.post("/api/me/profile-change-requests", requireAuth, asyncHandler(async (req, res) => {
  const allowed = ["full_name", "email", "role", "department"];
  const changes = {};
  allowed.forEach((key) => {
    if (req.body[key] !== undefined && String(req.body[key]).trim() !== "") changes[key] = String(req.body[key]).trim();
  });
  if (changes.email) changes.email = changes.email.toLowerCase();
  if (changes.role && !["user", "admin", "super_admin"].includes(changes.role)) {
    return res.status(400).json({ detail: "Invalid account role." });
  }
  const unchanged = Object.entries(changes).every(([key, value]) => value === (key === "full_name" ? req.user.fullName : req.user[key]));
  if (!Object.keys(changes).length || unchanged) {
    return res.status(400).json({ detail: "Make a change before submitting a request." });
  }
  if (changes.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(changes.email)) {
    return res.status(400).json({ detail: "Enter a valid email address." });
  }
  const existing = await ProfileChangeRequest.findOne({ userId: req.user._id, status: "pending" });
  if (existing) return res.status(400).json({ detail: "You already have a profile change request awaiting review." });
  const request = await ProfileChangeRequest.create({ userId: req.user._id, changes });
  const superAdmins = await User.find({ role: "super_admin" }).select("_id");
  await Promise.all(superAdmins.map((admin) => createNotification(admin._id, "Profile change request", `${req.user.fullName} requested a profile change.`, "system")));
  res.json({ message: "Profile change request sent to the super admin.", requestId: String(request._id) });
}));

app.put("/api/me/password", requireAuth, asyncHandler(async (req, res) => {
  const currentPassword = String(req.body.current_password || "");
  const newPassword = String(req.body.new_password || "");
  if (!currentPassword || newPassword.length < 6) return res.status(400).json({ detail: "Enter your current password and a new password with at least 6 characters." });
  if (!(await bcrypt.compare(currentPassword, req.user.passwordHash))) return res.status(400).json({ detail: "Current password is incorrect." });
  req.user.passwordHash = await bcrypt.hash(newPassword, 10);
  await req.user.save();
  res.json({ message: "Password updated successfully." });
}));

app.get("/api/notifications", requireAuth, asyncHandler(async (req, res) => {
  const notifications = await Notification.find({ userId: req.user._id }).sort({ createdAt: -1 }).limit(20);
  const unreadCount = await Notification.countDocuments({ userId: req.user._id, isRead: false });
  res.json({
    unreadCount,
    items: notifications.map((item) => ({
      id: String(item._id),
      title: item.title,
      message: item.message,
      type: item.type,
      is_read: item.isRead,
      created_at: item.createdAt
    }))
  });
}));

app.post("/api/notifications/read-all", requireAuth, asyncHandler(async (req, res) => {
  await Notification.updateMany({ userId: req.user._id, isRead: false }, { $set: { isRead: true } });
  res.json({ message: "Notifications marked as read." });
}));

app.get("/api/my-activity", requireAuth, asyncHandler(async (req, res) => {
  const [facilityBookings, equipmentBookings, bookBorrowings, serviceBookings] = await Promise.all([
    FacilityBooking.find({ userId: req.user._id }).sort({ createdAt: -1 }).populate("facilityId"),
    EquipmentBooking.find({ userId: req.user._id }).sort({ createdAt: -1 }).populate("equipmentId"),
    BookBorrowing.find({ userId: req.user._id }).sort({ createdAt: -1 }).populate("bookId"),
    StudentServiceBooking.find({ userId: req.user._id }).sort({ createdAt: -1 }).populate("serviceItemId")
  ]);

  res.json({
    facilityBookings: facilityBookings.map((row) =>
      bookingRecord("Facility", row.facilityId?.name || "Facility", row.startDate, row.endDate, row.status, {
        id: String(row._id),
        purpose: row.purpose,
        admin_note: row.adminNote || ""
      })
    ),
    equipmentBookings: equipmentBookings.map((row) =>
      bookingRecord("Equipment", row.equipmentId?.name || "Equipment", row.startDate, row.endDate, row.status, {
        id: String(row._id),
        quantity: row.quantity,
        purpose: row.purpose,
        admin_note: row.adminNote || ""
      })
    ),
    bookBorrowings: bookBorrowings.map((row) =>
      bookingRecord("Library", row.bookId?.title || "Book", row.startDate, row.endDate, row.status, {
        id: String(row._id),
        quantity: row.quantity,
        admin_note: row.adminNote || ""
      })
    ),
    serviceBookings: serviceBookings.map((row) =>
      bookingRecord("Student Service", row.serviceItemId?.name || "Service", row.startDate, row.endDate, row.status, {
        id: String(row._id),
        details: row.details
      })
    )
  });
}));


};


