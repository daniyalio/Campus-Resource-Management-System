const path = require("path");
const crypto = require("crypto");
const express = require("express");
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const multer = require("multer");
const XLSX = require("xlsx");
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 8000;
const MONGODB_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/crms7";
const TOKEN_TTL_DAYS = 7;

app.use(express.json());
app.use(express.static(path.join(__dirname, "dist")));
app.use(express.static(path.join(__dirname, "public")));

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }
});

const { Schema } = mongoose;

const SECTION_PERMISSION_KEYS = ["facilities", "equipment", "people", "library", "studentServices"];
const FACILITY_SUBSECTION_KEYS = ["classroom", "labs", "hall", "sports", "meeting"];
const EMPTY_PERMISSIONS = {
  sections: { facilities: false, equipment: false, people: false, library: false, studentServices: false },
  facilitySubsections: { classroom: false, labs: false, hall: false, sports: false, meeting: false }
};
const DEFAULT_ADMIN_PERMISSIONS = {
  sections: { facilities: true, equipment: true, people: true, library: true, studentServices: true },
  facilitySubsections: { classroom: true, labs: true, hall: true, sports: true, meeting: true }
};
const SUPER_ADMIN_PERMISSIONS = DEFAULT_ADMIN_PERMISSIONS;

function clonePermissions(template) {
  return JSON.parse(JSON.stringify(template));
}

const userSchema = new Schema(
  {
    fullName: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ["super_admin", "admin", "user"], default: "user" },
    department: { type: String, default: "General" },
    permissions: { type: Schema.Types.Mixed, default: () => clonePermissions(EMPTY_PERMISSIONS) }
  },
  { timestamps: true }
);

const sessionSchema = new Schema({
  token: { type: String, required: true, unique: true, index: true },
  userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  expiresAt: { type: Date, required: true }
});

const facilityCategorySchema = new Schema({
  name: { type: String, required: true, unique: true },
  icon: { type: String, default: "fa-building" }
});

const facilitySchema = new Schema(
  {
    name: { type: String, required: true, unique: true },
    categoryId: { type: Schema.Types.ObjectId, ref: "FacilityCategory", required: true },
    capacity: { type: Number, required: true, min: 1 },
    location: { type: String, required: true },
    description: { type: String, default: "" },
    isActive: { type: Boolean, default: true }
  },
  { timestamps: true }
);

const facilityBookingSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    facilityId: { type: Schema.Types.ObjectId, ref: "Facility", required: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    purpose: { type: String, required: true },
    status: { type: String, enum: ["pending", "approved", "rejected"], default: "pending" },
    adminNote: { type: String, default: "" },
    reviewedAt: Date,
    reviewedById: { type: Schema.Types.ObjectId, ref: "User" }
  },
  { timestamps: true }
);

const equipmentSchema = new Schema(
  {
    name: { type: String, required: true, unique: true },
    category: { type: String, required: true },
    totalQuantity: { type: Number, required: true, min: 1 },
    description: { type: String, default: "" },
    isActive: { type: Boolean, default: true }
  },
  { timestamps: true }
);

const equipmentBookingSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    equipmentId: { type: Schema.Types.ObjectId, ref: "Equipment", required: true },
    quantity: { type: Number, required: true, min: 1 },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    purpose: { type: String, required: true },
    status: { type: String, enum: ["pending", "approved", "rejected"], default: "pending" },
    adminNote: { type: String, default: "" },
    reviewedAt: Date,
    reviewedById: { type: Schema.Types.ObjectId, ref: "User" }
  },
  { timestamps: true }
);

const personSchema = new Schema(
  {
    name: { type: String, required: true },
    title: { type: String, required: true },
    department: { type: String, required: true },
    email: { type: String, required: true },
    phone: { type: String, required: true },
    office: { type: String, required: true }
  },
  { timestamps: true }
);

const bookSchema = new Schema(
  {
    title: { type: String, required: true },
    author: { type: String, required: true },
    isbn: { type: String, required: true, unique: true },
    totalQuantity: { type: Number, required: true, min: 1 },
    description: { type: String, default: "" }
  },
  { timestamps: true }
);

const bookBorrowingSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    bookId: { type: Schema.Types.ObjectId, ref: "Book", required: true },
    quantity: { type: Number, required: true, min: 1 },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    status: { type: String, enum: ["pending", "approved", "rejected"], default: "pending" },
    adminNote: { type: String, default: "" },
    reviewedAt: Date,
    reviewedById: { type: Schema.Types.ObjectId, ref: "User" }
  },
  { timestamps: true }
);

const studentServiceItemSchema = new Schema(
  {
    name: { type: String, required: true, unique: true },
    serviceType: { type: String, required: true },
    capacity: { type: Number, required: true, min: 1 },
    description: { type: String, default: "" },
    isActive: { type: Boolean, default: true }
  },
  { timestamps: true }
);

const studentServiceBookingSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    serviceItemId: { type: Schema.Types.ObjectId, ref: "StudentServiceItem", required: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    details: { type: String, required: true },
    status: { type: String, enum: ["pending", "approved", "rejected"], default: "pending" }
  },
  { timestamps: true }
);

const announcementSchema = new Schema(
  {
    title: { type: String, required: true },
    message: { type: String, required: true },
    authorName: { type: String, required: true }
  },
  { timestamps: true }
);

const notificationSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    type: { type: String, enum: ["approval", "announcement", "system"], default: "system" },
    isRead: { type: Boolean, default: false }
  },
  { timestamps: true }
);

const User = mongoose.model("User", userSchema);
const SessionToken = mongoose.model("SessionToken", sessionSchema);
const FacilityCategory = mongoose.model("FacilityCategory", facilityCategorySchema);
const Facility = mongoose.model("Facility", facilitySchema);
const FacilityBooking = mongoose.model("FacilityBooking", facilityBookingSchema);
const Equipment = mongoose.model("Equipment", equipmentSchema);
const EquipmentBooking = mongoose.model("EquipmentBooking", equipmentBookingSchema);
const Person = mongoose.model("Person", personSchema);
const Book = mongoose.model("Book", bookSchema);
const BookBorrowing = mongoose.model("BookBorrowing", bookBorrowingSchema);
const StudentServiceItem = mongoose.model("StudentServiceItem", studentServiceItemSchema);
const StudentServiceBooking = mongoose.model("StudentServiceBooking", studentServiceBookingSchema);
const Announcement = mongoose.model("Announcement", announcementSchema);
const Notification = mongoose.model("Notification", notificationSchema);

function normalizePermissions(input = {}, fallback = EMPTY_PERMISSIONS) {
  const normalized = clonePermissions(fallback || EMPTY_PERMISSIONS);
  const source = input || {};
  SECTION_PERMISSION_KEYS.forEach((key) => {
    if (Object.prototype.hasOwnProperty.call(source.sections || {}, key)) normalized.sections[key] = Boolean(source.sections[key]);
  });
  FACILITY_SUBSECTION_KEYS.forEach((key) => {
    if (Object.prototype.hasOwnProperty.call(source.facilitySubsections || {}, key)) normalized.facilitySubsections[key] = Boolean(source.facilitySubsections[key]);
  });
  return normalized;
}

function isAdminUser(user) {
  return ["admin", "super_admin"].includes(user?.role);
}

function isSuperAdminUser(user) {
  return user?.role === "super_admin";
}

function getEffectivePermissions(user) {
  if (isSuperAdminUser(user)) return clonePermissions(SUPER_ADMIN_PERMISSIONS);
  if (user?.role === "admin") return normalizePermissions(user.permissions, DEFAULT_ADMIN_PERMISSIONS);
  return normalizePermissions(user?.permissions, EMPTY_PERMISSIONS);
}

function canManageSection(user, sectionKey) {
  return isSuperAdminUser(user) || (user?.role === "admin" && Boolean(getEffectivePermissions(user).sections?.[sectionKey]));
}

function canManageFacilitySubsection(user, subsectionKey) {
  return isSuperAdminUser(user) || (user?.role === "admin" && Boolean(getEffectivePermissions(user).facilitySubsections?.[subsectionKey]));
}

function mapFacilityCategoryToSubsection(categoryName = "") {
  const value = String(categoryName).trim().toLowerCase();
  if (!value) return "";
  if (value.includes("class")) return "classroom";
  if (value.includes("lab")) return "labs";
  if (value.includes("sport")) return "sports";
  if (value.includes("meeting") || value.includes("office")) return "meeting";
  if (value.includes("hall") || value.includes("auditor")) return "hall";
  return "";
}

function forbiddenError(message) {
  const error = new Error(message);
  error.status = 403;
  return error;
}

function ensureSectionAccess(user, sectionKey, label) {
  if (!canManageSection(user, sectionKey)) throw forbiddenError(label + " access is not assigned to this admin.");
}

function ensureFacilitySubsectionAccess(user, subsectionKey) {
  if (subsectionKey && !canManageFacilitySubsection(user, subsectionKey)) throw forbiddenError("Facility subsection access for " + subsectionKey + " is not assigned to this admin.");
}

async function ensureFacilityCategoryAccess(user, categoryName) {
  ensureSectionAccess(user, "facilities", "Facilities");
  ensureFacilitySubsectionAccess(user, mapFacilityCategoryToSubsection(categoryName));
}

async function ensureFacilityAccessById(user, facilityId) {
  ensureSectionAccess(user, "facilities", "Facilities");
  const facility = await Facility.findById(facilityId).populate("categoryId");
  if (!facility) {
    const error = new Error("Facility not found.");
    error.status = 404;
    throw error;
  }
  ensureFacilitySubsectionAccess(user, mapFacilityCategoryToSubsection(facility.categoryId?.name));
  return facility;
}

function filterFacilityItemsForAdmin(items, user) {
  if (!isAdminUser(user) || isSuperAdminUser(user)) return items;
  if (!canManageSection(user, "facilities")) return [];
  return items.filter((item) => {
    const subsection = item.subsection || mapFacilityCategoryToSubsection(item.category);
    return !subsection || canManageFacilitySubsection(user, subsection);
  });
}

function serializePermissions(user) {
  return getEffectivePermissions(user);
}

function asyncHandler(fn) {
  return (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
}

function createToken() {
  return crypto.randomBytes(32).toString("hex");
}

function normalizeImportKey(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function readExcelRows(file) {
  if (!file || !file.buffer) {
    const error = new Error("Please upload an Excel file.");
    error.status = 400;
    throw error;
  }

  const workbook = XLSX.read(file.buffer, { type: "buffer" });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) {
    const error = new Error("The uploaded Excel file is empty.");
    error.status = 400;
    throw error;
  }

  const sheet = workbook.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json(sheet, { defval: "" });
  return rows.map((row) => Object.fromEntries(
    Object.entries(row).map(([key, rowValue]) => [normalizeImportKey(key), typeof rowValue === "string" ? rowValue.trim() : rowValue])
  ));
}

function asText(value) {
  return String(value ?? "").trim();
}

function asNumber(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : NaN;
}

function escapeRegExp(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function buildBulkResultMessage(entityLabel, addedCount, skipped) {
  const skippedCount = skipped.length;
  return `${addedCount} ${entityLabel} imported${skippedCount ? `, ${skippedCount} skipped` : ""}.`;
}

function parseDateOnly(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  date.setHours(0, 0, 0, 0);
  return date;
}

function parseDateTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return date;
}

function ensureValidDateTimeRange(startDate, endDate) {
  const start = parseDateTime(startDate);
  const end = parseDateTime(endDate);
  if (!start || !end || end < start) {
    const error = new Error("End time must be on or after start time.");
    error.status = 400;
    throw error;
  }
  return { start, end };
}

function overlaps(startDate, endDate) {
  return { startDate: { $lte: endDate }, endDate: { $gte: startDate } };
}

function serializeUser(user) {
  return {
    id: String(user._id),
    full_name: user.fullName,
    email: user.email,
    role: user.role,
    department: user.department,
    permissions: serializePermissions(user)
  };
}

function serializeRecentItem(type, resource, user, startDate, endDate, status) {
  return {
    type,
    resource,
    user,
    period: `${formatDateTime(startDate)} - ${formatDateTime(endDate)}`,
    status
  };
}

function formatDateOnly(value) {
  return value.toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
}

function formatDateTime(value) {
  return value.toLocaleString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

async function createNotification(userId, title, message, type = "system") {
  await Notification.create({
    userId,
    title,
    message,
    type
  });
}

async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || "";
    if (!header.startsWith("Bearer ")) {
      return res.status(401).json({ detail: "Missing token." });
    }
    const tokenValue = header.slice(7).trim();
    const session = await SessionToken.findOne({ token: tokenValue }).populate("userId");
    if (!session || session.expiresAt < new Date()) {
      return res.status(401).json({ detail: "Session expired." });
    }
    req.user = session.userId;
    req.token = tokenValue;
    next();
  } catch (error) {
    next(error);
  }
}

function requireAdmin(req, res, next) {
  if (!isAdminUser(req.user)) {
    return res.status(403).json({ detail: "Admin access required." });
  }
  next();
}

function requireSuperAdmin(req, res, next) {
  if (!isSuperAdminUser(req.user)) {
    return res.status(403).json({ detail: "Super admin access required." });
  }
  next();
}

async function createSession(userId) {
  const token = createToken();
  await SessionToken.create({
    token,
    userId,
    expiresAt: new Date(Date.now() + TOKEN_TTL_DAYS * 24 * 60 * 60 * 1000)
  });
  return token;
}

async function equipmentAvailableQuantity(equipmentId, startDate, endDate, excludeId = null, statuses = ["pending", "approved"]) {
  const equipment = await Equipment.findById(equipmentId);
  if (!equipment) {
    const error = new Error("Equipment not found.");
    error.status = 404;
    throw error;
  }

  const match = {
    equipmentId,
    status: { $in: statuses },
    ...overlaps(startDate, endDate)
  };
  if (excludeId) {
    match._id = { $ne: excludeId };
  }

  const result = await EquipmentBooking.aggregate([
    { $match: match },
    { $group: { _id: null, total: { $sum: "$quantity" } } }
  ]);
  const booked = result[0]?.total || 0;
  return Math.max(equipment.totalQuantity - booked, 0);
}

async function equipmentOutstandingQuantity(equipmentId, excludeId = null, statuses = ["pending", "approved"]) {
  const equipment = await Equipment.findById(equipmentId);
  if (!equipment) {
    const error = new Error("Equipment not found.");
    error.status = 404;
    throw error;
  }

  const match = {
    equipmentId,
    status: { $in: statuses },
    endDate: { $gte: new Date() }
  };

  if (excludeId) {
    match._id = { $ne: excludeId };
  }

  const result = await EquipmentBooking.aggregate([
    { $match: match },
    { $group: { _id: null, total: { $sum: "$quantity" } } }
  ]);
  const booked = result[0]?.total || 0;
  return Math.max(equipment.totalQuantity - booked, 0);
}

async function bookAvailableQuantity(bookId, startDate, endDate) {
  const book = await Book.findById(bookId);
  if (!book) {
    const error = new Error("Book not found.");
    error.status = 404;
    throw error;
  }

  const result = await BookBorrowing.aggregate([
    { $match: { bookId, status: "approved", ...overlaps(startDate, endDate) } },
    { $group: { _id: null, total: { $sum: "$quantity" } } }
  ]);
  const borrowed = result[0]?.total || 0;
  return Math.max(book.totalQuantity - borrowed, 0);
}

async function serviceAvailableQuantity(serviceItemId, startDate, endDate, excludeId = null) {
  const item = await StudentServiceItem.findById(serviceItemId);
  if (!item) {
    const error = new Error("Service item not found.");
    error.status = 404;
    throw error;
  }

  const match = { serviceItemId, status: "approved", ...overlaps(startDate, endDate) };
  if (excludeId) {
    match._id = { $ne: excludeId };
  }

  const used = await StudentServiceBooking.countDocuments(match);
  return Math.max(item.capacity - used, 0);
}

async function serializeFacility(facility) {
  const category = await FacilityCategory.findById(facility.categoryId);
  const now = new Date();
  const activeBooking = await FacilityBooking.findOne({
    facilityId: facility._id,
    status: "approved",
    ...overlaps(now, now)
  });
  return {
    id: String(facility._id),
    name: facility.name,
    category: category?.name || "General",
    subsection: mapFacilityCategoryToSubsection(category?.name || ""),
    capacity: facility.capacity,
    location: facility.location,
    description: facility.description,
    status: activeBooking ? "Reserved" : "Available"
  };
}

async function serializeEquipment(item) {
  return {
    id: String(item._id),
    name: item.name,
    category: item.category,
    total_quantity: item.totalQuantity,
    available_quantity: await equipmentOutstandingQuantity(item._id),
    description: item.description
  };
}

async function serializeBook(book) {
  return {
    id: String(book._id),
    title: book.title,
    author: book.author,
    isbn: book.isbn,
    total_quantity: book.totalQuantity,
    available_quantity: await bookAvailableQuantity(book._id, new Date(), new Date()),
    description: book.description
  };
}

function bookingRecord(type, resourceName, startDate, endDate, status, extra = {}) {
  return {
    type,
    resource_name: resourceName,
    start_date: startDate.toISOString(),
    end_date: endDate.toISOString(),
    start_label: formatDateTime(startDate),
    end_label: formatDateTime(endDate),
    status,
    ...extra
  };
}

async function seedDatabase() {
  const existingUsers = await User.countDocuments();
  if (existingUsers) {
    const auditoriumCategory = await FacilityCategory.findOne({ name: /^auditorium$/i });
    const auditoriumFacilityIds = auditoriumCategory
      ? (await Facility.find({ categoryId: auditoriumCategory._id }).select("_id")).map((item) => item._id)
      : [];

    if (auditoriumFacilityIds.length) {
      await Promise.all([
        FacilityBooking.deleteMany({ facilityId: { $in: auditoriumFacilityIds } }),
        Facility.deleteMany({ _id: { $in: auditoriumFacilityIds } })
      ]);
    }

    if (auditoriumCategory) {
      await FacilityCategory.findByIdAndDelete(auditoriumCategory._id);
    }

    await User.updateOne(
      { email: "admin@campus.local" },
      { $set: { email: "admin@campus.edu", role: "super_admin", permissions: clonePermissions(SUPER_ADMIN_PERMISSIONS) } }
    );
    await User.updateOne(
      { email: "admin@campus.edu" },
      { $set: { role: "super_admin", permissions: clonePermissions(SUPER_ADMIN_PERMISSIONS) } }
    );
    await User.updateOne({ email: "student@campus.local" }, { $set: { email: "student@campus.edu" } });

    const privilegedUsers = await User.find({ role: { $in: ["admin", "super_admin"] } });
    for (const user of privilegedUsers) {
      user.permissions = isSuperAdminUser(user)
        ? clonePermissions(SUPER_ADMIN_PERMISSIONS)
        : normalizePermissions(user.permissions, DEFAULT_ADMIN_PERMISSIONS);
      await user.save();
    }
    if ((await Announcement.countDocuments()) === 0) {
      await Announcement.create([
        {
          title: "Campus Maintenance Notice",
          message: "Library will be closed for maintenance on Sunday. Please plan your borrowings in advance.",
          authorName: "Campus Admin"
        },
        {
          title: "New Equipment Available",
          message: "Additional projectors and microphones have been added to the shared inventory pool.",
          authorName: "Campus Admin"
        }
      ]);
    }
    return;
  }

  const adminPasswordHash = await bcrypt.hash("admin123", 10);
  const userPasswordHash = await bcrypt.hash("user123", 10);

  await User.create([
    {
      fullName: "Campus Admin",
      email: "admin@campus.edu",
      passwordHash: adminPasswordHash,
      role: "super_admin",
      department: "Administration",
      permissions: clonePermissions(SUPER_ADMIN_PERMISSIONS)
    },
    { fullName: "Student User", email: "student@campus.edu", passwordHash: userPasswordHash, role: "user", department: "Computer Science" }
  ]);

  const categories = await FacilityCategory.create([
    { name: "Classroom", icon: "fa-chalkboard" },
    { name: "Labs", icon: "fa-flask" },
    { name: "Sports", icon: "fa-basketball" },
    { name: "Meeting", icon: "fa-users" }
  ]);

  const categoryMap = Object.fromEntries(categories.map((item) => [item.name, item._id]));

  await Facility.create([
    { name: "Class 1", categoryId: categoryMap.Classroom, capacity: 40, location: "Academic Block A", description: "Smart classroom with projector." },
    { name: "Class 2", categoryId: categoryMap.Classroom, capacity: 35, location: "Academic Block A", description: "Lecture room for seminars." },
    { name: "Lab 1", categoryId: categoryMap.Labs, capacity: 25, location: "Science Wing", description: "Computer lab with 30 systems." },
    { name: "Lab 2", categoryId: categoryMap.Labs, capacity: 20, location: "Science Wing", description: "Physics and electronics lab." },
    { name: "Basketball Court", categoryId: categoryMap.Sports, capacity: 30, location: "Sports Block", description: "Indoor basketball practice." },
    { name: "Sports Complex", categoryId: categoryMap.Sports, capacity: 120, location: "Sports Block", description: "Multi-use sports space." },
    { name: "Xavier Main Ground", categoryId: categoryMap.Sports, capacity: 400, location: "Outdoor Grounds", description: "Outdoor sports and gatherings." },
    { name: "Principals Office", categoryId: categoryMap.Meeting, capacity: 12, location: "Admin Block", description: "Formal office meetings." },
    { name: "Father Dr. Sherry Office", categoryId: categoryMap.Meeting, capacity: 8, location: "Admin Block", description: "Department coordination meetings." },
    { name: "Father Martin Poras Office", categoryId: categoryMap.Meeting, capacity: 8, location: "Admin Block", description: "Private consultation meetings." }
  ]);

  await Equipment.create([
    { name: "Projector", category: "Presentation", totalQuantity: 5, description: "HD projectors for classrooms and halls." },
    { name: "Microphone", category: "Audio", totalQuantity: 10, description: "Wireless microphones." },
    { name: "Laptop", category: "Computing", totalQuantity: 8, description: "Loaner laptops for events." }
  ]);

  await Person.create([
    { name: "Dr. Anita Joseph", title: "Professor", department: "Physics", email: "anita.joseph@campus.edu", phone: "+91-9876543201", office: "Science Wing 204" },
    { name: "Mr. Daniel Arul", title: "Lab Assistant", department: "Computer Science", email: "daniel.arul@campus.edu", phone: "+91-9876543202", office: "Lab 1" },
    { name: "Ms. Gracy Thomas", title: "Librarian", department: "Library", email: "gracy.thomas@campus.edu", phone: "+91-9876543203", office: "Central Library" }
  ]);

  await Book.create([
    { title: "Database Systems", author: "Raghu Ramakrishnan", isbn: "9780072465631", totalQuantity: 4, description: "Core DBMS reference." },
    { title: "Operating System Concepts", author: "Silberschatz", isbn: "9781119800369", totalQuantity: 3, description: "Operating systems textbook." },
    { title: "Clean Code", author: "Robert C. Martin", isbn: "9780132350884", totalQuantity: 2, description: "Software craftsmanship book." }
  ]);

  await StudentServiceItem.create([
    { name: "Campus Guest House", serviceType: "Hotel", capacity: 6, description: "Short-stay booking for guests and visiting families." },
    { name: "North Hostel Room", serviceType: "Hostel", capacity: 20, description: "Student hostel allocation support." },
    { name: "Airport Shuttle", serviceType: "Transport", capacity: 3, description: "Shared campus shuttle booking." }
  ]);

  await Announcement.create([
    {
      title: "Campus Maintenance Notice",
      message: "Library will be closed for maintenance on Sunday. Please plan your borrowings in advance.",
      authorName: "Campus Admin"
    },
    {
      title: "New Equipment Available",
      message: "Additional projectors and microphones have been added to the shared inventory pool.",
      authorName: "Campus Admin"
    }
  ]);
}

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "dist", "index.html"));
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

app.use((err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }
  console.error(err);
  res.status(err.status || 500).json({ detail: err.message || "Internal server error." });
});

async function start() {
  await mongoose.connect(MONGODB_URI);
  await seedDatabase();
  app.listen(PORT, () => {
    console.log(`CRMS running on http://127.0.0.1:${PORT}`);
  });
}

start().catch((error) => {
  console.error("Failed to start server:", error);
  process.exit(1);
});



