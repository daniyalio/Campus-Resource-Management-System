const { app, upload, PORT, MONGODB_URI, SECTION_PERMISSION_KEYS, FACILITY_SUBSECTION_KEYS, EMPTY_PERMISSIONS, DEFAULT_ADMIN_PERMISSIONS, SUPER_ADMIN_PERMISSIONS, User, SessionToken, FacilityCategory, Facility, FacilityBooking, Equipment, EquipmentBooking, Person, Book, BookBorrowing, StudentServiceItem, StudentServiceBooking, Announcement, Notification, ProfileChangeRequest, normalizePermissions, isAdminUser, isSuperAdminUser, getEffectivePermissions, canManageSection, canManageFacilitySubsection, mapFacilityCategoryToSubsection, forbiddenError, ensureSectionAccess, ensureFacilitySubsectionAccess, ensureFacilityCategoryAccess, ensureFacilityAccessById, filterFacilityItemsForAdmin, serializePermissions, asyncHandler, createToken, normalizeImportKey, readExcelRows, asText, asNumber, escapeRegExp, buildBulkResultMessage, parseDateOnly, parseDateTime, ensureValidDateTimeRange, overlaps, serializeUser, serializeRecentItem, formatDateOnly, formatDateTime, createNotification, requireAuth, requireAdmin, requireSuperAdmin, createSession, equipmentAvailableQuantity, equipmentOutstandingQuantity, bookAvailableQuantity, serviceAvailableQuantity, serializeFacility, serializeEquipment, serializeBook, bookingRecord, seedDatabase, bcrypt, XLSX } = require("../core");

module.exports = function registerRoutes() {
async function importFacilitiesRows(req, res) {
  ensureSectionAccess(req.user, "facilities", "Facilities");
  const rows = readExcelRows(req.file);
  let addedCount = 0;
  const skipped = [];

  for (const [index, row] of rows.entries()) {
    const name = asText(row.name);
    const category = asText(row.category);
    const capacity = asNumber(row.capacity);
    const location = asText(row.location);
    const description = asText(row.description);

    if (!name || !category || !location || !Number.isFinite(capacity) || capacity < 1) {
      skipped.push({ row: index + 2, reason: "Missing required facility fields." });
      continue;
    }

    await ensureFacilityCategoryAccess(req.user, category);
    const exists = await Facility.findOne({ name: new RegExp(`^${escapeRegExp(name)}$`, "i") });
    if (exists) {
      skipped.push({ row: index + 2, reason: `Facility ${name} already exists.` });
      continue;
    }

    let categoryDoc = await FacilityCategory.findOne({ name: new RegExp(`^${escapeRegExp(category)}$`, "i") });
    if (!categoryDoc) {
      categoryDoc = await FacilityCategory.create({ name: category, icon: "fa-building" });
    }

    await Facility.create({ name, categoryId: categoryDoc._id, capacity, location, description });
    addedCount += 1;
  }

  res.json({ message: buildBulkResultMessage("facilities", addedCount, skipped), added_count: addedCount, skipped });
}

async function importEquipmentRows(req, res) {
  ensureSectionAccess(req.user, "equipment", "Equipment");
  const rows = readExcelRows(req.file);
  let addedCount = 0;
  const skipped = [];

  for (const [index, row] of rows.entries()) {
    const name = asText(row.name);
    const category = asText(row.category);
    const totalQuantity = asNumber(row.total_quantity || row.quantity);
    const description = asText(row.description);

    if (!name || !category || !Number.isFinite(totalQuantity) || totalQuantity < 1) {
      skipped.push({ row: index + 2, reason: "Missing required equipment fields." });
      continue;
    }

    const exists = await Equipment.findOne({ name: new RegExp(`^${escapeRegExp(name)}$`, "i") });
    if (exists) {
      skipped.push({ row: index + 2, reason: `Equipment ${name} already exists.` });
      continue;
    }

    await Equipment.create({ name, category, totalQuantity, description });
    addedCount += 1;
  }

  res.json({ message: buildBulkResultMessage("equipment items", addedCount, skipped), added_count: addedCount, skipped });
}

async function importPeopleRows(req, res) {
  ensureSectionAccess(req.user, "people", "People");
  const rows = readExcelRows(req.file);
  let addedCount = 0;
  const skipped = [];

  for (const [index, row] of rows.entries()) {
    const name = asText(row.name);
    const title = asText(row.title);
    const department = asText(row.department);
    const email = asText(row.email);
    const phone = asText(row.phone);
    const office = asText(row.office);

    if (!name || !title || !department || !email || !phone || !office) {
      skipped.push({ row: index + 2, reason: "Missing required people fields." });
      continue;
    }

    const exists = await Person.findOne({ name, email, office });
    if (exists) {
      skipped.push({ row: index + 2, reason: `Contact ${name} already exists.` });
      continue;
    }

    await Person.create({ name, title, department, email, phone, office });
    addedCount += 1;
  }

  res.json({ message: buildBulkResultMessage("people records", addedCount, skipped), added_count: addedCount, skipped });
}

async function importBooksRows(req, res) {
  ensureSectionAccess(req.user, "library", "Library");
  const rows = readExcelRows(req.file);
  let addedCount = 0;
  const skipped = [];

  for (const [index, row] of rows.entries()) {
    const title = asText(row.title);
    const author = asText(row.author);
    const isbn = asText(row.isbn);
    const totalQuantity = asNumber(row.total_quantity || row.quantity);
    const description = asText(row.description);

    if (!title || !author || !isbn || !Number.isFinite(totalQuantity) || totalQuantity < 1) {
      skipped.push({ row: index + 2, reason: "Missing required book fields." });
      continue;
    }

    const exists = await Book.findOne({ isbn });
    if (exists) {
      skipped.push({ row: index + 2, reason: `Book with ISBN ${isbn} already exists.` });
      continue;
    }

    await Book.create({ title, author, isbn, totalQuantity, description });
    addedCount += 1;
  }

  res.json({ message: buildBulkResultMessage("books", addedCount, skipped), added_count: addedCount, skipped });
}

async function importStudentServicesRows(req, res) {
  ensureSectionAccess(req.user, "studentServices", "Student services");
  const rows = readExcelRows(req.file);
  let addedCount = 0;
  const skipped = [];

  for (const [index, row] of rows.entries()) {
    const name = asText(row.name);
    const serviceType = asText(row.service_type || row.type);
    const capacity = asNumber(row.capacity);
    const description = asText(row.description);

    if (!name || !serviceType || !Number.isFinite(capacity) || capacity < 1) {
      skipped.push({ row: index + 2, reason: "Missing required service fields." });
      continue;
    }

    const exists = await StudentServiceItem.findOne({ name: new RegExp(`^${escapeRegExp(name)}$`, "i") });
    if (exists) {
      skipped.push({ row: index + 2, reason: `Service ${name} already exists.` });
      continue;
    }

    await StudentServiceItem.create({ name, serviceType, capacity, description });
    addedCount += 1;
  }

  res.json({ message: buildBulkResultMessage("student services", addedCount, skipped), added_count: addedCount, skipped });
}

app.post("/api/admin/facilities/import", requireAuth, requireAdmin, upload.single("file"), asyncHandler(importFacilitiesRows));
app.post("/api/admin/equipment/import", requireAuth, requireAdmin, upload.single("file"), asyncHandler(importEquipmentRows));
app.post("/api/admin/people/import", requireAuth, requireAdmin, upload.single("file"), asyncHandler(importPeopleRows));
app.post("/api/admin/books/import", requireAuth, requireAdmin, upload.single("file"), asyncHandler(importBooksRows));
app.post("/api/admin/student-services/import", requireAuth, requireAdmin, upload.single("file"), asyncHandler(importStudentServicesRows));

app.delete("/api/admin/facilities/:id", requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  await ensureFacilityAccessById(req.user, req.params.id);
  await Promise.all([
    Facility.findByIdAndDelete(req.params.id),
    FacilityBooking.deleteMany({ facilityId: req.params.id })
  ]);
  res.json({ message: "Facility removed successfully." });
}));

app.delete("/api/admin/equipment/:id", requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  ensureSectionAccess(req.user, "equipment", "Equipment");
  await Promise.all([
    Equipment.findByIdAndDelete(req.params.id),
    EquipmentBooking.deleteMany({ equipmentId: req.params.id })
  ]);
  res.json({ message: "Equipment removed successfully." });
}));

app.delete("/api/admin/people/:id", requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  ensureSectionAccess(req.user, "people", "People");
  await Person.findByIdAndDelete(req.params.id);
  res.json({ message: "Directory entry removed successfully." });
}));

app.delete("/api/admin/books/:id", requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  ensureSectionAccess(req.user, "library", "Library");
  await Promise.all([
    Book.findByIdAndDelete(req.params.id),
    BookBorrowing.deleteMany({ bookId: req.params.id })
  ]);
  res.json({ message: "Book removed successfully." });
}));

app.delete("/api/admin/student-services/:id", requireAuth, requireAdmin, asyncHandler(async (req, res) => {
  ensureSectionAccess(req.user, "studentServices", "Student services");
  await Promise.all([
    StudentServiceItem.findByIdAndDelete(req.params.id),
    StudentServiceBooking.deleteMany({ serviceItemId: req.params.id })
  ]);
  res.json({ message: "Student service removed successfully." });
}));


};


