const { app, upload, PORT, MONGODB_URI, SECTION_PERMISSION_KEYS, FACILITY_SUBSECTION_KEYS, EMPTY_PERMISSIONS, DEFAULT_ADMIN_PERMISSIONS, SUPER_ADMIN_PERMISSIONS, User, SessionToken, FacilityCategory, Facility, FacilityBooking, Equipment, EquipmentBooking, Person, Book, BookBorrowing, StudentServiceItem, StudentServiceBooking, Announcement, Notification, ProfileChangeRequest, normalizePermissions, isAdminUser, isSuperAdminUser, getEffectivePermissions, canManageSection, canManageFacilitySubsection, mapFacilityCategoryToSubsection, forbiddenError, ensureSectionAccess, ensureFacilitySubsectionAccess, ensureFacilityCategoryAccess, ensureFacilityAccessById, filterFacilityItemsForAdmin, serializePermissions, asyncHandler, createToken, normalizeImportKey, readExcelRows, asText, asNumber, escapeRegExp, buildBulkResultMessage, parseDateOnly, parseDateTime, ensureValidDateTimeRange, overlaps, serializeUser, serializeRecentItem, formatDateOnly, formatDateTime, createNotification, requireAuth, requireAdmin, requireSuperAdmin, createSession, equipmentAvailableQuantity, equipmentOutstandingQuantity, bookAvailableQuantity, serviceAvailableQuantity, serializeFacility, serializeEquipment, serializeBook, bookingRecord, seedDatabase, bcrypt, XLSX } = require("../core");

module.exports = function registerRoutes() {
app.get("/api/dashboard", requireAuth, asyncHandler(async (req, res) => {
  const [totalFacilities, activeBookings, totalUsers, equipmentItems, announcements, facilities] = await Promise.all([
    Facility.countDocuments({ isActive: true }),
    FacilityBooking.countDocuments({ status: "approved" }),
    User.countDocuments(),
    Equipment.aggregate([{ $group: { _id: null, total: { $sum: "$totalQuantity" } } }]),
    Announcement.find().sort({ createdAt: -1 }).limit(8),
    Facility.find().populate("categoryId")
  ]);

  const [facilityRows, equipmentRows, lowStockEquipment, facilityPopularity, recentAnnouncements] = await Promise.all([
    FacilityBooking.find().sort({ createdAt: -1 }).limit(5).populate("facilityId").populate("userId"),
    EquipmentBooking.find().sort({ createdAt: -1 }).limit(5).populate("equipmentId").populate("userId"),
    Equipment.find().sort({ name: 1 }),
    FacilityBooking.aggregate([
      { $match: { status: "approved" } },
      { $group: { _id: "$facilityId", total: { $sum: 1 } } },
      { $sort: { total: -1 } },
      { $limit: 5 }
    ]),
    Announcement.find().sort({ createdAt: -1 }).limit(3)
  ]);

  const recentBookings = [
    ...facilityRows.map((row) => serializeRecentItem("Facility", row.facilityId?.name || "Facility", row.userId?.fullName || "User", row.startDate, row.endDate, row.status)),
    ...equipmentRows.map((row) => serializeRecentItem("Equipment", row.equipmentId?.name || "Equipment", row.userId?.fullName || "User", row.startDate, row.endDate, row.status))
  ].slice(0, 6);

  let pendingRequests = 0;
  if (isAdminUser(req.user)) {
    const [pendingFacilities, pendingEquipment, pendingLibrary, pendingServices] = await Promise.all([
      FacilityBooking.countDocuments({ status: "pending" }),
      EquipmentBooking.countDocuments({ status: "pending" }),
      BookBorrowing.countDocuments({ status: "pending" }),
      StudentServiceBooking.countDocuments({ status: "pending" })
    ]);
    pendingRequests = pendingFacilities + pendingEquipment + pendingLibrary + pendingServices;
  }

  const distributionMap = facilities.reduce((acc, facility) => {
    const name = facility.categoryId?.name || "Other";
    acc[name] = (acc[name] || 0) + 1;
    return acc;
  }, {});

  const lowStockEquipmentRows = await Promise.all(lowStockEquipment.map(async (item) => {
    const available = await equipmentOutstandingQuantity(item._id);
    return {
      id: String(item._id),
      name: item.name,
      available,
      total: item.totalQuantity
    };
  }));

  const filteredLowStock = lowStockEquipmentRows
    .filter((item) => item.available <= Math.max(1, Math.ceil(item.total * 0.3)))
    .sort((a, b) => a.available - b.available)
    .slice(0, 4);

  const facilityIds = facilityPopularity.map((item) => item._id).filter(Boolean);
  const popularFacilities = facilityIds.length
    ? await Facility.find({ _id: { $in: facilityIds } })
    : [];
  const popularFacilityMap = new Map(popularFacilities.map((item) => [String(item._id), item.name]));

  const popularResources = facilityPopularity.map((item) => ({
    name: popularFacilityMap.get(String(item._id)) || "Facility",
    bookings: item.total
  }));

  res.json({
    stats: {
      totalFacilities,
      activeBookings,
      totalUsers,
      equipmentItems: equipmentItems[0]?.total || 0,
      pendingRequests
    },
    recentBookings,
    announcements: announcements.map((item) => ({
      id: String(item._id),
      title: item.title,
      body: item.message,
      authorName: item.authorName,
      createdAt: item.createdAt
    })),
    distribution: Object.entries(distributionMap).map(([label, value]) => ({ label, value })),
    insights: {
      lowStockEquipment: filteredLowStock,
      popularResources,
      recentAnnouncements: recentAnnouncements.map((item) => ({
        id: String(item._id),
        title: item.title,
        created_at: item.createdAt
      }))
    }
  });
}));

app.get("/api/facilities", requireAuth, asyncHandler(async (req, res) => {
  const [categories, facilities] = await Promise.all([
    FacilityCategory.find().sort({ name: 1 }),
    Facility.find().sort({ name: 1 })
  ]);

  let items = await Promise.all(facilities.map((facility) => serializeFacility(facility)));
  items = filterFacilityItemsForAdmin(items, req.user);
  const visibleCategories = [...new Set(items.map((item) => item.category))];
  res.json({ categories: categories.map((item) => item.name).filter((name) => visibleCategories.includes(name)), items });
}));

app.get("/api/facilities/:id/calendar", requireAuth, asyncHandler(async (req, res) => {
  const facility = await Facility.findById(req.params.id);
  if (!facility) {
    return res.status(404).json({ detail: "Facility not found." });
  }

  const start = parseDateOnly(req.query.start) || new Date();
  const end = parseDateOnly(req.query.end) || new Date(new Date().setDate(new Date().getDate() + 41));

  const bookings = await FacilityBooking.find({
    facilityId: facility._id,
    ...overlaps(start, end)
  }).sort({ startDate: 1 }).populate("userId");

  res.json({
    facility: {
      id: String(facility._id),
      name: facility.name,
      location: facility.location
    },
    start: start.toISOString().slice(0, 10),
    end: end.toISOString().slice(0, 10),
    bookings: bookings.map((booking) => ({
      id: String(booking._id),
      start_date: booking.startDate.toISOString().slice(0, 10),
      end_date: booking.endDate.toISOString().slice(0, 10),
      start_label: formatDateTime(booking.startDate),
      end_label: formatDateTime(booking.endDate),
      status: booking.status,
      user_name: booking.userId?.fullName || "User",
      purpose: booking.purpose
    }))
  });
}));

app.post("/api/facilities/bookings", requireAuth, asyncHandler(async (req, res) => {
  const { facility_id, start_date, end_date, purpose } = req.body;
  const { start, end } = ensureValidDateTimeRange(start_date, end_date);
  const facility = await Facility.findById(facility_id);
  if (!facility) {
    return res.status(404).json({ detail: "Facility not found." });
  }

  await FacilityBooking.create({
    userId: req.user._id,
    facilityId: facility_id,
    startDate: start,
    endDate: end,
    purpose
  });

  res.json({ message: "Facility booking request submitted for admin approval." });
}));

app.post("/api/admin/facilities", requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  const { name, category, capacity, location, description } = req.body;
  await ensureFacilityCategoryAccess(req.user, category);
  let categoryDoc = await FacilityCategory.findOne({ name: new RegExp(`^${String(category).trim()}$`, "i") });
  if (!categoryDoc) {
    categoryDoc = await FacilityCategory.create({ name: category.trim(), icon: "fa-building" });
  }

  await Facility.create({ name, categoryId: categoryDoc._id, capacity, location, description: description || "" });
  res.json({ message: "Facility added successfully." });
}));

app.put("/api/admin/facilities/:id", requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  const { name, category, capacity, location, description } = req.body;
  await ensureFacilityAccessById(req.user, req.params.id);
  await ensureFacilityCategoryAccess(req.user, category);
  let categoryDoc = await FacilityCategory.findOne({ name: new RegExp(`^${String(category).trim()}$`, "i") });
  if (!categoryDoc) {
    categoryDoc = await FacilityCategory.create({ name: category.trim(), icon: "fa-building" });
  }

  await Facility.findByIdAndUpdate(req.params.id, {
    name,
    categoryId: categoryDoc._id,
    capacity: Number(capacity),
    location,
    description: description || ""
  });
  res.json({ message: "Facility updated successfully." });
}));

app.get("/api/equipment", requireAuth, asyncHandler(async (req, res) => {
  const items = await Equipment.find().sort({ name: 1 });
  res.json({ items: await Promise.all(items.map((item) => serializeEquipment(item))) });
}));

app.post("/api/equipment/bookings", requireAuth, asyncHandler(async (req, res) => {
  const { equipment_id, quantity, start_date, end_date, purpose } = req.body;
  const { start, end } = ensureValidDateTimeRange(start_date, end_date);
  const equipment = await Equipment.findById(equipment_id);
  if (!equipment) {
    return res.status(404).json({ detail: "Equipment not found." });
  }

  if (Number(quantity) > equipment.totalQuantity) {
    return res.status(400).json({ detail: `Only ${equipment.totalQuantity} ${equipment.name.toLowerCase()} units exist in inventory.` });
  }

  const available = await equipmentAvailableQuantity(equipment_id, start, end);
  if (available < Number(quantity)) {
    return res.status(400).json({ detail: `No ${equipment.name.toLowerCase()} are available for that period.` });
  }

  await EquipmentBooking.create({
    userId: req.user._id,
    equipmentId: equipment_id,
    quantity,
    startDate: start,
    endDate: end,
    purpose
  });

  res.json({ message: "Equipment booking request submitted for admin approval." });
}));

app.post("/api/admin/equipment", requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  ensureSectionAccess(req.user, "equipment", "Equipment");
  const { name, category, total_quantity, description } = req.body;
  await Equipment.create({ name, category, totalQuantity: Number(total_quantity), description: description || "" });
  res.json({ message: "Equipment added successfully." });
}));

app.put("/api/admin/equipment/:id", requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  ensureSectionAccess(req.user, "equipment", "Equipment");
  const { name, category, total_quantity, description } = req.body;
  await Equipment.findByIdAndUpdate(req.params.id, {
    name,
    category,
    totalQuantity: Number(total_quantity),
    description: description || ""
  });
  res.json({ message: "Equipment updated successfully." });
}));

app.get("/api/people", requireAuth, asyncHandler(async (req, res) => {
  const items = await Person.find().sort({ department: 1, name: 1 });
  res.json({
    items: items.map((item) => ({
      id: String(item._id),
      name: item.name,
      title: item.title,
      department: item.department,
      email: item.email,
      phone: item.phone,
      office: item.office
    }))
  });
}));

app.post("/api/admin/people", requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  ensureSectionAccess(req.user, "people", "People");
  const { name, title, department, email, phone, office } = req.body;
  await Person.create({ name, title, department, email, phone, office });
  res.json({ message: "Staff contact added successfully." });
}));

app.put("/api/admin/people/:id", requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  ensureSectionAccess(req.user, "people", "People");
  const { name, title, department, email, phone, office } = req.body;
  await Person.findByIdAndUpdate(req.params.id, { name, title, department, email, phone, office });
  res.json({ message: "Staff contact updated successfully." });
}));

app.get("/api/library", requireAuth, asyncHandler(async (req, res) => {
  const items = await Book.find().sort({ title: 1 });
  res.json({ items: await Promise.all(items.map((item) => serializeBook(item))) });
}));

app.post("/api/library/borrowings", requireAuth, asyncHandler(async (req, res) => {
  const { book_id, quantity, start_date, end_date } = req.body;
  const { start, end } = ensureValidDateTimeRange(start_date, end_date);
  const book = await Book.findById(book_id);
  if (!book) {
    return res.status(404).json({ detail: "Book not found." });
  }

  const available = await bookAvailableQuantity(book_id, start, end);
  if (available < Number(quantity)) {
    return res.status(400).json({ detail: `No copies of ${book.title} are available for that period.` });
  }

  await BookBorrowing.create({
    userId: req.user._id,
    bookId: book_id,
    quantity,
    startDate: start,
    endDate: end,
    status: "pending"
  });

  res.json({ message: "Library request submitted for admin approval." });
}));

app.post("/api/admin/books", requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  ensureSectionAccess(req.user, "library", "Library");
  const { title, author, isbn, total_quantity, description } = req.body;
  await Book.create({ title, author, isbn, totalQuantity: Number(total_quantity), description: description || "" });
  res.json({ message: "Book added successfully." });
}));

app.put("/api/admin/books/:id", requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  ensureSectionAccess(req.user, "library", "Library");
  const { title, author, isbn, total_quantity, description } = req.body;
  await Book.findByIdAndUpdate(req.params.id, {
    title,
    author,
    isbn,
    totalQuantity: Number(total_quantity),
    description: description || ""
  });
  res.json({ message: "Book updated successfully." });
}));

app.get("/api/student-services", requireAuth, asyncHandler(async (req, res) => {
  const items = await StudentServiceItem.find().sort({ serviceType: 1, name: 1 });
  res.json({
    items: await Promise.all(items.map(async (item) => ({
      id: String(item._id),
      name: item.name,
      service_type: item.serviceType,
      capacity: item.capacity,
      description: item.description,
      available_quantity: await serviceAvailableQuantity(item._id, new Date(), new Date())
    })))
  });
}));

app.post("/api/student-services/bookings", requireAuth, asyncHandler(async (req, res) => {
  const { service_item_id, start_date, end_date, details } = req.body;
  const { start, end } = ensureValidDateTimeRange(start_date, end_date);
  const item = await StudentServiceItem.findById(service_item_id);
  if (!item) {
    return res.status(404).json({ detail: "Service item not found." });
  }

  const available = await serviceAvailableQuantity(service_item_id, start, end);
  if (available < 1) {
    return res.status(400).json({ detail: `No ${item.name.toLowerCase()} slots are available for that period.` });
  }

  await StudentServiceBooking.create({
    userId: req.user._id,
    serviceItemId: service_item_id,
    startDate: start,
    endDate: end,
    details
  });

  res.json({ message: "Student service booking request submitted for admin approval." });
}));

app.post("/api/admin/student-services", requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  ensureSectionAccess(req.user, "studentServices", "Student services");
  const { name, service_type, capacity, description } = req.body;
  await StudentServiceItem.create({ name, serviceType: service_type, capacity: Number(capacity), description: description || "" });
  res.json({ message: "Student service item added successfully." });
}));

app.put("/api/admin/student-services/:id", requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  ensureSectionAccess(req.user, "studentServices", "Student services");
  const { name, service_type, capacity, description } = req.body;
  await StudentServiceItem.findByIdAndUpdate(req.params.id, {
    name,
    serviceType: service_type,
    capacity: Number(capacity),
    description: description || ""
  });
  res.json({ message: "Student service updated successfully." });
}));

app.post("/api/admin/announcements", requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  const { title, message } = req.body;
  await Announcement.create({
    title,
    message,
    authorName: req.user.fullName
  });
  res.json({ message: "Announcement published successfully." });
}));

app.delete("/api/admin/announcements/:id", requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  await Announcement.findByIdAndDelete(req.params.id);
  res.json({ message: "Announcement deleted successfully." });
}));


};


