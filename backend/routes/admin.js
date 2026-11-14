const { app, upload, PORT, MONGODB_URI, SECTION_PERMISSION_KEYS, FACILITY_SUBSECTION_KEYS, EMPTY_PERMISSIONS, DEFAULT_ADMIN_PERMISSIONS, SUPER_ADMIN_PERMISSIONS, User, SessionToken, FacilityCategory, Facility, FacilityBooking, Equipment, EquipmentBooking, Person, Book, BookBorrowing, StudentServiceItem, StudentServiceBooking, Announcement, Notification, ProfileChangeRequest, normalizePermissions, isAdminUser, isSuperAdminUser, getEffectivePermissions, canManageSection, canManageFacilitySubsection, mapFacilityCategoryToSubsection, forbiddenError, ensureSectionAccess, ensureFacilitySubsectionAccess, ensureFacilityCategoryAccess, ensureFacilityAccessById, filterFacilityItemsForAdmin, serializePermissions, asyncHandler, createToken, normalizeImportKey, readExcelRows, asText, asNumber, escapeRegExp, buildBulkResultMessage, parseDateOnly, parseDateTime, ensureValidDateTimeRange, overlaps, serializeUser, serializeRecentItem, formatDateOnly, formatDateTime, createNotification, requireAuth, requireAdmin, requireSuperAdmin, createSession, equipmentAvailableQuantity, equipmentOutstandingQuantity, bookAvailableQuantity, serviceAvailableQuantity, serializeFacility, serializeEquipment, serializeBook, bookingRecord, seedDatabase, bcrypt, XLSX } = require("../core");

module.exports = function registerRoutes() {
app.get("/api/admin/requests", requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  const [facilityRequests, equipmentRequests, libraryRequests, serviceRequests] = await Promise.all([
    FacilityBooking.find().sort({ createdAt: -1 }).populate({ path: "facilityId", populate: { path: "categoryId" } }).populate("userId"),
    EquipmentBooking.find().sort({ createdAt: -1 }).populate("equipmentId").populate("userId"),
    BookBorrowing.find().sort({ createdAt: -1 }).populate("bookId").populate("userId"),
    StudentServiceBooking.find().sort({ createdAt: -1 }).populate("serviceItemId").populate("userId")
  ]);

  const visibleFacilityRequests = facilityRequests.filter((row) => {
    if (isSuperAdminUser(req.user)) return true;
    if (!canManageSection(req.user, "facilities")) return false;
    const subsection = mapFacilityCategoryToSubsection(row.facilityId?.categoryId?.name || "");
    return !subsection || canManageFacilitySubsection(req.user, subsection);
  });
  const visibleEquipmentRequests = isSuperAdminUser(req.user) || canManageSection(req.user, "equipment") ? equipmentRequests : [];
  const visibleLibraryRequests = isSuperAdminUser(req.user) || canManageSection(req.user, "library") ? libraryRequests : [];
  const visibleServiceRequests = isSuperAdminUser(req.user) || canManageSection(req.user, "studentServices") ? serviceRequests : [];

  res.json({
    facilityRequests: visibleFacilityRequests.map((row) => ({
      id: String(row._id),
      resource_name: row.facilityId?.name || "Facility",
      user_name: row.userId?.fullName || "User",
      start_date: row.startDate.toISOString(),
      end_date: row.endDate.toISOString(),
      start_label: formatDateTime(row.startDate),
      end_label: formatDateTime(row.endDate),
      purpose: row.purpose,
      status: row.status,
      admin_note: row.adminNote
    })),
    equipmentRequests: visibleEquipmentRequests.map((row) => ({
      id: String(row._id),
      resource_name: row.equipmentId?.name || "Equipment",
      user_name: row.userId?.fullName || "User",
      start_date: row.startDate.toISOString(),
      end_date: row.endDate.toISOString(),
      start_label: formatDateTime(row.startDate),
      end_label: formatDateTime(row.endDate),
      quantity: row.quantity,
      purpose: row.purpose,
      status: row.status,
      admin_note: row.adminNote
    })),
    libraryRequests: visibleLibraryRequests.map((row) => ({
      id: String(row._id),
      resource_name: row.bookId?.title || "Book",
      user_name: row.userId?.fullName || "User",
      start_date: row.startDate.toISOString(),
      end_date: row.endDate.toISOString(),
      start_label: formatDateTime(row.startDate),
      end_label: formatDateTime(row.endDate),
      quantity: row.quantity,
      status: row.status,
      admin_note: row.adminNote
    })),
    serviceRequests: visibleServiceRequests.map((row) => ({
      id: String(row._id),
      resource_name: row.serviceItemId?.name || "Service",
      user_name: row.userId?.fullName || "User",
      start_date: row.startDate.toISOString(),
      end_date: row.endDate.toISOString(),
      start_label: formatDateTime(row.startDate),
      end_label: formatDateTime(row.endDate),
      details: row.details,
      status: row.status
    }))
  });
}));

app.post("/api/admin/library-borrowings/:id", requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  ensureSectionAccess(req.user, "library", "Library");
  const { status, admin_note } = req.body;
  const borrowing = await BookBorrowing.findById(req.params.id);
  if (!borrowing) {
    return res.status(404).json({ detail: "Library request not found." });
  }

  if (!["approved", "rejected"].includes(status)) {
    return res.status(400).json({ detail: "Invalid status." });
  }

  if (status === "approved") {
    const available = await bookAvailableQuantity(borrowing.bookId, borrowing.startDate, borrowing.endDate);
    if (available < borrowing.quantity) {
      return res.status(400).json({ detail: "Not enough book copies are available for approval." });
    }
  }

  borrowing.status = status;
  borrowing.adminNote = admin_note || "";
  borrowing.reviewedAt = new Date();
  borrowing.reviewedById = req.user._id;
  await borrowing.save();
  await createNotification(
    borrowing.userId,
    `Library request ${status}`,
    `Your request for ${status === "approved" ? "borrowing" : "the"} book has been ${status}.`,
    "approval"
  );
  res.json({ message: `Library request ${status}.` });
}));

app.post("/api/admin/facility-bookings/:id", requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  const { status, admin_note } = req.body;
  const booking = await FacilityBooking.findById(req.params.id);
  if (booking) {
    await ensureFacilityAccessById(req.user, booking.facilityId);
  }
  if (!booking) {
    return res.status(404).json({ detail: "Booking not found." });
  }

  if (!["approved", "rejected"].includes(status)) {
    return res.status(400).json({ detail: "Invalid status." });
  }

  if (status === "approved") {
    const conflict = await FacilityBooking.findOne({
      _id: { $ne: booking._id },
      facilityId: booking.facilityId,
      status: "approved",
      ...overlaps(booking.startDate, booking.endDate)
    });
    if (conflict) {
      return res.status(400).json({ detail: "That facility is already approved for this date range." });
    }
  }

  booking.status = status;
  booking.adminNote = admin_note || "";
  booking.reviewedAt = new Date();
  booking.reviewedById = req.user._id;
  await booking.save();
  const facility = await Facility.findById(booking.facilityId);
  await createNotification(
    booking.userId,
    `Facility request ${status}`,
    `Your request for ${facility?.name || "the facility"} has been ${status}.`,
    "approval"
  );
  res.json({ message: `Facility booking ${status}.` });
}));

app.post("/api/admin/equipment-bookings/:id", requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  ensureSectionAccess(req.user, "equipment", "Equipment");
  const { status, admin_note } = req.body;
  const booking = await EquipmentBooking.findById(req.params.id);
  if (!booking) {
    return res.status(404).json({ detail: "Booking not found." });
  }

  if (!["approved", "rejected"].includes(status)) {
    return res.status(400).json({ detail: "Invalid status." });
  }

  if (status === "approved") {
    const available = await equipmentAvailableQuantity(booking.equipmentId, booking.startDate, booking.endDate, booking._id);
    if (available < booking.quantity) {
      return res.status(400).json({ detail: "Not enough equipment is available for approval." });
    }
  }

  booking.status = status;
  booking.adminNote = admin_note || "";
  booking.reviewedAt = new Date();
  booking.reviewedById = req.user._id;
  await booking.save();
  const equipment = await Equipment.findById(booking.equipmentId);
  await createNotification(
    booking.userId,
    `Equipment request ${status}`,
    `Your request for ${equipment?.name || "the equipment"} has been ${status}.`,
    "approval"
  );
  res.json({ message: `Equipment booking ${status}.` });
}));

app.post("/api/admin/service-bookings/:id", requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  ensureSectionAccess(req.user, "studentServices", "Student services");
  const { status } = req.body;
  const booking = await StudentServiceBooking.findById(req.params.id);
  if (!booking) {
    return res.status(404).json({ detail: "Booking not found." });
  }

  if (!["approved", "rejected"].includes(status)) {
    return res.status(400).json({ detail: "Invalid status." });
  }

  if (status === "approved") {
    const available = await serviceAvailableQuantity(booking.serviceItemId, booking.startDate, booking.endDate, booking._id);
    if (available < 1) {
      return res.status(400).json({ detail: "No slots are available for approval." });
    }
  }

  booking.status = status;
  await booking.save();
  const service = await StudentServiceItem.findById(booking.serviceItemId);
  await createNotification(
    booking.userId,
    `Service request ${status}`,
    `Your request for ${service?.name || "the service"} has been ${status}.`,
    "approval"
  );
  res.json({ message: `Student service booking ${status}.` });
}));

app.get("/api/super-admin/admins", requireAuth, requireAdmin, requireSuperAdmin, asyncHandler(async (req, res) => {
  const admins = await User.find({ role: "admin" }).sort({ createdAt: -1 });
  res.json({
    items: admins.map((user) => ({
      ...serializeUser(user),
      created_at: user.createdAt
    }))
  });
}));

app.get("/api/super-admin/profile-change-requests", requireAuth, requireAdmin, requireSuperAdmin, asyncHandler(async (req, res) => {
  const requests = await ProfileChangeRequest.find().sort({ createdAt: -1 }).populate("userId");
  res.json({ items: requests.map((request) => ({
    id: String(request._id),
    status: request.status,
    changes: request.changes,
    created_at: request.createdAt,
    user: request.userId ? { id: String(request.userId._id), full_name: request.userId.fullName, email: request.userId.email, department: request.userId.department } : null
  })) });
}));

app.post("/api/super-admin/profile-change-requests/:id", requireAuth, requireAdmin, requireSuperAdmin, asyncHandler(async (req, res) => {
  const request = await ProfileChangeRequest.findById(req.params.id).populate("userId");
  if (!request) return res.status(404).json({ detail: "Profile change request not found." });
  if (request.status !== "pending") return res.status(400).json({ detail: "This request has already been reviewed." });
  const status = String(req.body.status || "");
  if (!["approved", "rejected"].includes(status)) return res.status(400).json({ detail: "Invalid status." });
  if (status === "approved") {
    const changes = request.changes || {};
    if (changes.email) {
      const owner = await User.findOne({ email: String(changes.email).toLowerCase(), _id: { $ne: request.userId._id } });
      if (owner) return res.status(400).json({ detail: "Another account already uses the requested email." });
      request.userId.email = String(changes.email).toLowerCase();
    }
    if (changes.full_name) request.userId.fullName = changes.full_name;
    if (changes.department) request.userId.department = changes.department;
    if (changes.role) request.userId.role = changes.role;
    await request.userId.save();
  }
  request.status = status;
  request.reviewedById = req.user._id;
  request.reviewedAt = new Date();
  request.reviewNote = String(req.body.review_note || "");
  await request.save();
  await createNotification(request.userId._id, `Profile change ${status}`, status === "approved" ? "Your profile change request was approved." : "Your profile change request was rejected.", "approval");
  res.json({ message: `Profile change request ${status}.`, user: serializeUser(request.userId) });
}));

app.post("/api/super-admin/admins", requireAuth, requireAdmin, requireSuperAdmin, asyncHandler(async (req, res) => {
  const { full_name, email, password, department, permissions } = req.body;
  if (!full_name || !email || !password || String(password).length < 6) {
    return res.status(400).json({ detail: "Full name, valid email, and a 6+ character password are required." });
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const existing = await User.findOne({ email: normalizedEmail });
  if (existing) {
    return res.status(400).json({ detail: "An account already exists for this email." });
  }

  const admin = await User.create({
    fullName: full_name,
    email: normalizedEmail,
    passwordHash: await bcrypt.hash(password, 10),
    role: "admin",
    department: department || "General",
    permissions: normalizePermissions(permissions, DEFAULT_ADMIN_PERMISSIONS)
  });

  res.json({
    message: "Admin account created successfully.",
    admin: serializeUser(admin)
  });
}));

app.put("/api/super-admin/admins/:id", requireAuth, requireAdmin, requireSuperAdmin, asyncHandler(async (req, res) => {
  const admin = await User.findById(req.params.id);
  if (!admin || admin.role !== "admin") {
    return res.status(404).json({ detail: "Admin account not found." });
  }

  const { full_name, email, department, permissions, password } = req.body;
  const normalizedEmail = String(email || admin.email).trim().toLowerCase();
  const emailOwner = await User.findOne({ email: normalizedEmail, _id: { $ne: admin._id } });
  if (emailOwner) {
    return res.status(400).json({ detail: "Another account already uses this email." });
  }

  admin.fullName = full_name || admin.fullName;
  admin.email = normalizedEmail;
  admin.department = department || admin.department;
  admin.permissions = normalizePermissions(permissions, DEFAULT_ADMIN_PERMISSIONS);

  if (password && String(password).trim()) {
    if (String(password).trim().length < 6) {
      return res.status(400).json({ detail: "Password must contain at least 6 characters." });
    }
    admin.passwordHash = await bcrypt.hash(String(password).trim(), 10);
  }

  await admin.save();
  res.json({
    message: "Admin access updated successfully.",
    admin: serializeUser(admin)
  });
}));


};


