export const resources = {
  facilities: { title: "Facilities & Spaces", subtitle: "Manage and book campus rooms, halls, and labs.", endpoint: "/api/facilities", card: "facility-card", name: "name", icon: "fa-building", book: "/api/facilities/bookings", id: "facility_id", action: "Book Space" },
  equipment: { title: "Equipment Inventory", subtitle: "Browse and borrow campus equipment and devices.", endpoint: "/api/equipment", card: "equipment-card", name: "name", icon: "fa-desktop", book: "/api/equipment/bookings", id: "equipment_id", action: "Borrow" },
  people: { title: "Campus Directory", subtitle: "Find faculty and staff contact information.", endpoint: "/api/people", card: "person-card", name: "name", icon: "fa-user-group" },
  library: { title: "Campus Library", subtitle: "Digital catalog and book borrowing system.", endpoint: "/api/library", card: "book-card", name: "title", icon: "fa-book-open", book: "/api/library/borrowings", id: "book_id", action: "Request Book" },
  students: { title: "Accommodation Services", subtitle: "Book campus hostels and guest hotels.", endpoint: "/api/student-services", card: "student-card", name: "name", icon: "fa-bed", book: "/api/student-services/bookings", id: "service_item_id", action: "Reserve Room" }
};

export const adminResourceConfig = {
  facilities: { createPath: "/api/admin/facilities", importPath: "/api/admin/facilities/import", accept: "name, category, capacity, location, description", fields: [["name", "Facility name", "text"], ["category", "Category", "text"], ["capacity", "Capacity", "number"], ["location", "Location", "text"], ["description", "Description", "text"]] },
  equipment: { createPath: "/api/admin/equipment", importPath: "/api/admin/equipment/import", accept: "name, category, total_quantity or quantity, description", fields: [["name", "Equipment name", "text"], ["category", "Category", "text"], ["total_quantity", "Quantity", "number"], ["description", "Description", "text"]] },
  people: { createPath: "/api/admin/people", importPath: "/api/admin/people/import", accept: "name, title, department, email, phone, office", fields: [["name", "Name", "text"], ["title", "Title", "text"], ["department", "Department", "text"], ["email", "Email", "email"], ["phone", "Phone", "text"], ["office", "Office", "text"]] },
  library: { createPath: "/api/admin/books", importPath: "/api/admin/books/import", accept: "title, author, isbn, total_quantity or quantity, description", fields: [["title", "Book title", "text"], ["author", "Author", "text"], ["isbn", "ISBN", "text"], ["total_quantity", "Quantity", "number"], ["description", "Description", "text"]] },
  students: { createPath: "/api/admin/student-services", importPath: "/api/admin/student-services/import", accept: "name, service_type or type, capacity, description", fields: [["name", "Service name", "text"], ["service_type", "Type", "text"], ["capacity", "Capacity", "number"], ["description", "Description", "text"]] }
};
