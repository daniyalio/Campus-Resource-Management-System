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
app.use(express.static(path.join(__dirname, "..", "dist")));
app.use(express.static(path.join(__dirname, "..", "public")));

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

const profileChangeRequestSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    changes: { type: Schema.Types.Mixed, required: true },
    status: { type: String, enum: ["pending", "approved", "rejected"], default: "pending" },
    reviewedById: { type: Schema.Types.ObjectId, ref: "User" },
    reviewedAt: Date,
    reviewNote: { type: String, default: "" }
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
const ProfileChangeRequest = mongoose.model("ProfileChangeRequest", profileChangeRequestSchema);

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
  const match = String(value ?? "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const date = match
    ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
    : new Date(value);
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


module.exports = {
  app, upload, PORT, MONGODB_URI,
  SECTION_PERMISSION_KEYS, FACILITY_SUBSECTION_KEYS, EMPTY_PERMISSIONS,
  DEFAULT_ADMIN_PERMISSIONS, SUPER_ADMIN_PERMISSIONS,
  User, SessionToken, FacilityCategory, Facility, FacilityBooking, Equipment,
  EquipmentBooking, Person, Book, BookBorrowing, StudentServiceItem,
  StudentServiceBooking, Announcement, Notification, ProfileChangeRequest,
  normalizePermissions, isAdminUser, isSuperAdminUser, getEffectivePermissions,
  canManageSection, canManageFacilitySubsection, mapFacilityCategoryToSubsection,
  forbiddenError, ensureSectionAccess, ensureFacilitySubsectionAccess,
  ensureFacilityCategoryAccess, ensureFacilityAccessById,
  filterFacilityItemsForAdmin, serializePermissions, asyncHandler, createToken,
  normalizeImportKey, readExcelRows, asText, asNumber, escapeRegExp,
  buildBulkResultMessage, parseDateOnly, parseDateTime,
  ensureValidDateTimeRange, overlaps, serializeUser, serializeRecentItem,
  formatDateOnly, formatDateTime, createNotification, requireAuth, requireAdmin,
  requireSuperAdmin, createSession, equipmentAvailableQuantity,
  equipmentOutstandingQuantity, bookAvailableQuantity, serviceAvailableQuantity,
  serializeFacility, serializeEquipment, serializeBook, bookingRecord,
  seedDatabase, bcrypt, XLSX
};
