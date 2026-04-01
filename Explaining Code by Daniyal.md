# Explaining Code

This file is a guided walkthrough of the Campus Resource Management System project.

Instead of trying to understand every line in random order, the best approach is:

1. Understand what the app does from the user side.
2. Understand the HTML structure.
3. Understand the CSS layout and component styling.
4. Understand the frontend JavaScript behavior.
5. Understand the backend server and API routes.
6. Understand the MongoDB models and how data flows between frontend and backend.

That order is the easiest because the project is built like this:

- `public/index.html` gives the structure
- `public/styles.css` gives the look
- `public/app.js` gives browser behavior
- `server.js` gives data, authentication, booking rules, and database logic

## Best Order To Study The Code

If someone is reading this project for the first time, this is the best order:

1. [README.md](C:/Users/daniy/OneDrive/Desktop/Campus%20Resource%20Management%20System/README.md)
2. [package.json](C:/Users/daniy/OneDrive/Desktop/Campus%20Resource%20Management%20System/package.json)
3. [public/index.html](C:/Users/daniy/OneDrive/Desktop/Campus%20Resource%20Management%20System/public/index.html)
4. [public/styles.css](C:/Users/daniy/OneDrive/Desktop/Campus%20Resource%20Management%20System/public/styles.css)
5. [public/app.js](C:/Users/daniy/OneDrive/Desktop/Campus%20Resource%20Management%20System/public/app.js)
6. [server.js](C:/Users/daniy/OneDrive/Desktop/Campus%20Resource%20Management%20System/server.js)
7. [.env](C:/Users/daniy/OneDrive/Desktop/Campus%20Resource%20Management%20System/.env)
8. [Future Prospects.md](C:/Users/daniy/OneDrive/Desktop/Campus%20Resource%20Management%20System/Future%20Prospects.md)

## Why This Order Is Better

- `README.md` tells you what the project is.
- `package.json` tells you how the app runs and what libraries are used.
- `index.html` shows all screens and UI containers.
- `styles.css` explains how the UI is visually built.
- `app.js` explains what happens when the user clicks, logs in, books, edits, or searches.
- `server.js` explains where the real data comes from and how rules are enforced.

If you start from `server.js` first, it will feel harder because you will not yet know which screen or button is using which API.

## Project Structure

### 1. `package.json`

Purpose:

- Defines the Node.js project
- Stores dependencies
- Defines run commands

Important parts:

- `express`: backend web server
- `mongoose`: MongoDB connection and schema handling
- `bcryptjs`: password hashing
- `dotenv`: reading `.env` variables

Scripts:

- `npm run dev`
- `npm start`

Both currently run:

```json
"node server.js"
```

This means `server.js` is the main entry point of the application.

## Frontend Code

## 2. `public/index.html`

This is the main structure of the whole frontend.

Think of it as the skeleton of the app.

### Main sections in `index.html`

#### A. Auth Section

This is the login and registration UI:

- User login form
- Admin login form
- Register form

Important IDs:

- `userLoginForm`
- `adminLoginForm`
- `registerForm`
- `authMessage`

These are used later in `app.js` to attach submit handlers.

#### B. App Shell

This is the main dashboard interface shown after login.

Main parts:

- Sidebar
- Topbar
- Page body
- Modal
- Toast

#### C. Sidebar Navigation

Important sidebar items:

- `dashboard`
- `myRequests`
- `adminRequestsModule`
- `facilities`
- `equipment`
- `people`
- `library`
- `students`
- `settings`

Each item has `data-module="..."`.

That is important because `app.js` uses this to show or hide the correct section.

#### D. Dashboard Section

Contains:

- stats cards
- resource utilization chart
- announcements
- recent bookings

Important IDs:

- `statFacilities`
- `statBookings`
- `statUsers`
- `statEquipment`
- `utilizationChart`
- `announcements`
- `recentBookings`
- `pendingApprovals`

These IDs are filled dynamically by JavaScript after data comes from the backend.

#### E. My Requests Section

This is where users track their activity.

Contains:

- `myFacilityRequests`
- `myEquipmentRequests`
- `myLibraryRequests`
- `myServiceRequests`

This section is powered by `/api/my-activity`.

#### F. Facilities Section

Contains:

- category filter chips
- add facility form for admin
- facility grid

Important IDs:

- `facilityFilterChips`
- `facilityCreateForm`
- `facilityGrid`

#### G. Equipment Section

Important IDs:

- `equipmentCreateForm`
- `equipmentGrid`

#### H. People Section

Important IDs:

- `personCreateForm`
- `peopleList`

#### I. Library Section

Important IDs:

- `bookCreateForm`
- `libraryGrid`

#### J. Student Services Section

Important IDs:

- `serviceCreateForm`
- `studentServiceGrid`

#### K. Settings Section

Used mostly for profile display and UI tabs.

Important parts:

- profile info
- notifications
- security

#### L. Approval Queue Section

Admin only.

Contains:

- facility requests
- equipment requests
- service requests

Important IDs:

- `facilityRequests`
- `equipmentRequests`
- `serviceRequests`

#### M. Modal and Toast

These are reusable UI tools:

- modal for booking/edit forms
- toast for success/error messages

Important IDs:

- `actionModal`
- `modalTitle`
- `modalForm`
- `toast`

## 3. `public/styles.css`

This file controls how everything looks.

Think of it as the visual system of the app.

### What to focus on while reading

Do not try to read CSS line by line first. Read it in this order:

1. root variables
2. layout classes
3. reusable button/panel/card styles
4. section-specific styles
5. responsive breakpoints

### Main CSS ideas used in this project

#### A. Theme Variables

At the top of the file you will find colors, shadows, spacing, and transition values.

These are used repeatedly so the design stays consistent.

#### B. Layout Styling

Important layout classes:

- `.app-shell`
- `.sidebar`
- `.main-content`
- `.topbar`
- `.page-body`

These control the overall page structure.

#### C. Reusable Components

Important reusable style groups:

- buttons
- panels
- cards
- chips
- form inputs
- modals
- toast

These give the project a consistent UI language.

#### D. Section-Specific Components

There are custom styles for:

- metric cards
- facility cards
- equipment cards
- people cards
- book cards
- student service cards
- queue items
- history lists
- calendar view

This is why each section feels different but still belongs to the same system.

#### E. Responsive Design

At the bottom there are media queries.

They make the UI work better on smaller screens.

## 4. `public/app.js`

This file is the brain of the frontend.

It controls:

- login
- registration
- logout
- loading data from server
- showing different modules
- rendering lists and cards
- opening modals
- sending booking requests
- showing toasts
- admin edit and delete actions

### Best order to understand `app.js`

Read it in this order:

1. `state`
2. DOM element references
3. event listeners
4. `api()` helper
5. auth functions
6. app boot functions
7. render functions
8. booking/edit modal functions
9. helper functions
10. `window.` exports at the end

### Important parts of `app.js`

#### A. `state`

`state` stores the current frontend data.

Examples:

- current token
- logged-in user
- current section
- facilities list
- equipment list
- announcements
- recent bookings
- user activity

This is how the app remembers what to display.

#### B. DOM references

Examples:

- `authShell`
- `appShell`
- `toast`
- `actionModal`

These are used so JavaScript can update visible HTML.

#### C. Event listeners

Examples:

- auth tab clicks
- sidebar navigation clicks
- form submits
- search input
- modal close

This is where UI actions begin.

#### D. `api(path, options)`

This is one of the most important functions.

It:

- sends fetch requests
- adds `Content-Type`
- adds auth token if available
- reads JSON response
- throws a clean error if request fails

Almost all server communication goes through this one helper.

#### E. Authentication functions

Important functions:

- `handleLogin()`
- `handleRegister()`
- `storeSession()`
- `logout()`

These manage login/register flow and store the token in local storage.

#### F. `bootApp()`

This is the app startup function after login.

It:

- verifies the user session
- shows the main app shell
- loads dashboard data
- loads facilities
- loads equipment
- loads people
- loads library
- loads student services
- loads user activity
- loads admin queue if user is admin

This is one of the most central functions in the project.

#### G. Module switching

Important functions:

- `showModule()`
- `renderCurrentModule()`
- `showSettingsTab()`

These control which screen is visible.

#### H. Data loading functions

Important functions:

- `loadDashboard()`
- `loadMyActivity()`
- `loadFacilities()`
- `loadEquipment()`
- `loadPeople()`
- `loadLibrary()`
- `loadStudentServices()`
- `loadAdminRequests()`

Each one calls a backend API and stores results into `state`.

#### I. Rendering functions

Important functions:

- `renderUtilizationChart()`
- `renderRecentBookings()`
- `renderAnnouncements()`
- `renderMyRequests()`
- `renderFacilities()`
- `renderEquipment()`
- `renderPeople()`
- `renderLibrary()`
- `renderStudentServices()`
- `renderApprovalQueue()`

These functions take data from `state` and turn it into HTML.

This is a very important idea:

- backend sends raw data
- frontend stores it in `state`
- render functions convert it into visible cards/lists/buttons

#### J. Booking modal functions

Important functions:

- `openFacilityBooking()`
- `openEquipmentBooking()`
- `openBookBorrow()`
- `openServiceBooking()`

These open the shared modal and create forms dynamically.

#### K. New feature functions

Important new functions:

- `openFacilityCalendar()`
- `openEditFacility()`
- `openEditEquipment()`
- `openEditPerson()`
- `openEditBook()`
- `openEditService()`
- `updateResource()`

These were added to support:

- facility availability calendar
- admin update functionality
- improved resource management

#### L. Helper functions

Important helpers:

- `applySearch()`
- `getInitials()`
- `getServicePrice()`
- `deleteResource()`
- `formatRelativeDate()`
- `escapeText()`
- `setFacilityCategory()`

These keep the rest of the code cleaner.

#### M. `window.` exports

At the bottom, some functions are attached to `window`.

Example:

- `window.openFacilityBooking = openFacilityBooking`

This is necessary because some buttons are built dynamically with inline `onclick`.

Without this, those buttons would not work.

## Backend Code

## 5. `server.js`

This is the entire backend application.

It contains:

- Express setup
- MongoDB connection
- Mongoose schemas and models
- authentication logic
- booking logic
- approval logic
- inventory availability rules
- API routes
- seed data

This is the most important file on the backend side.

### Best order to understand `server.js`

Read it in this order:

1. imports and app setup
2. schemas
3. models
4. helper functions
5. middleware
6. serialization functions
7. seed function
8. auth routes
9. dashboard and listing routes
10. booking routes
11. admin add/update/delete routes
12. admin approval routes
13. error handler
14. `start()`

### Main sections of `server.js`

#### A. Imports and setup

Libraries used:

- `path`
- `crypto`
- `express`
- `mongoose`
- `bcryptjs`
- `dotenv`

Important app setup:

- `express.json()`
- `express.static(...)`

This means:

- JSON request bodies are supported
- files in `public` are served directly to the browser

#### B. Schemas

The app uses Mongoose schemas for all main entities.

Main schemas:

- `userSchema`
- `sessionSchema`
- `facilityCategorySchema`
- `facilitySchema`
- `facilityBookingSchema`
- `equipmentSchema`
- `equipmentBookingSchema`
- `personSchema`
- `bookSchema`
- `bookBorrowingSchema`
- `studentServiceItemSchema`
- `studentServiceBookingSchema`
- `announcementSchema`

These schemas define what data is stored in MongoDB.

#### C. Models

After schemas, models are created:

- `User`
- `SessionToken`
- `FacilityCategory`
- `Facility`
- `FacilityBooking`
- `Equipment`
- `EquipmentBooking`
- `Person`
- `Book`
- `BookBorrowing`
- `StudentServiceItem`
- `StudentServiceBooking`
- `Announcement`

These models are what the routes actually use to read and write database data.

#### D. Utility functions

Important utilities:

- `asyncHandler()`
- `createToken()`
- `parseDate()`
- `ensureValidDateRange()`
- `overlaps()`

Why they matter:

- avoid repeating try/catch
- generate session tokens
- validate dates
- check whether booking ranges conflict

#### E. Authentication middleware

Important middleware:

- `requireAuth`
- `requireAdmin`

`requireAuth`:

- reads Bearer token
- finds session in MongoDB
- checks expiry
- loads logged-in user

`requireAdmin`:

- blocks non-admin users from admin routes

#### F. Serialization helpers

Important helpers:

- `serializeUser()`
- `serializeRecentItem()`
- `serializeFacility()`
- `serializeEquipment()`
- `serializeBook()`
- `bookingRecord()`

These convert MongoDB documents into clean JSON for the frontend.

This matters because the frontend expects:

- `full_name`
- `total_quantity`
- `available_quantity`

not raw Mongoose field names like:

- `fullName`
- `totalQuantity`

#### G. Availability logic

Important logic:

- `equipmentAvailableQuantity()`
- `bookAvailableQuantity()`
- `serviceAvailableQuantity()`

These functions enforce booking rules.

Examples:

- if 5 projectors exist and 5 are already approved, new requests cannot be approved
- if all hostel capacity is used, no new booking can be approved
- if books are already borrowed, available copies reduce

#### H. Seed data

`seedDatabase()` creates initial data if database is empty.

It creates:

- demo admin user
- demo normal user
- facility categories
- facilities
- equipment
- people
- books
- student services
- announcements

This is why the app works immediately after startup.

#### I. Auth routes

Important routes:

- `POST /api/auth/register`
- `POST /api/auth/login`
- `GET /api/me`

These support account creation and login.

#### J. User activity route

Important route:

- `GET /api/my-activity`

This powers the `My Requests` page.

It collects:

- facility bookings for current user
- equipment bookings for current user
- book borrowings for current user
- accommodation bookings for current user

#### K. Dashboard route

Important route:

- `GET /api/dashboard`

This sends:

- total facilities
- active bookings
- total users
- equipment totals
- pending approvals
- announcements
- recent bookings

This route powers most of the dashboard.

#### L. Facilities routes

Important routes:

- `GET /api/facilities`
- `GET /api/facilities/:id/calendar`
- `POST /api/facilities/bookings`
- `POST /api/admin/facilities`
- `PUT /api/admin/facilities/:id`
- `DELETE /api/admin/facilities/:id`

This section supports:

- listing facilities
- viewing facility booking calendar
- submitting facility booking requests
- admin add/edit/delete

#### M. Equipment routes

Important routes:

- `GET /api/equipment`
- `POST /api/equipment/bookings`
- `POST /api/admin/equipment`
- `PUT /api/admin/equipment/:id`
- `DELETE /api/admin/equipment/:id`

This section enforces quantity-based inventory logic.

#### N. People routes

Important routes:

- `GET /api/people`
- `POST /api/admin/people`
- `PUT /api/admin/people/:id`
- `DELETE /api/admin/people/:id`

This powers the campus directory.

#### O. Library routes

Important routes:

- `GET /api/library`
- `POST /api/library/borrowings`
- `POST /api/admin/books`
- `PUT /api/admin/books/:id`
- `DELETE /api/admin/books/:id`

Library borrowing is simpler because borrowings are currently auto-approved.

#### P. Student services routes

Important routes:

- `GET /api/student-services`
- `POST /api/student-services/bookings`
- `POST /api/admin/student-services`
- `PUT /api/admin/student-services/:id`
- `DELETE /api/admin/student-services/:id`

This powers the accommodation booking system.

#### Q. Announcement routes

Important routes:

- `POST /api/admin/announcements`
- `DELETE /api/admin/announcements/:id`

Admins can publish and remove dashboard announcements.

#### R. Approval routes

Important routes:

- `GET /api/admin/requests`
- `POST /api/admin/facility-bookings/:id`
- `POST /api/admin/equipment-bookings/:id`
- `POST /api/admin/service-bookings/:id`

This is where pending requests become approved or rejected.

This is also where booking rules are enforced again before final approval.

That is very important because:

- a user request can be created first
- but approval must still verify availability

#### S. Error handling and startup

At the bottom:

- global error handler
- `start()` function

`start()` does:

1. connect to MongoDB
2. seed data
3. start Express server

## Configuration Files

## 6. `.env`

This stores environment configuration.

Main values:

- `MONGODB_URI`
- `PORT`

This allows the app to run in different environments without changing code.

## 7. `README.md`

This file explains:

- what the project is
- how to install dependencies
- how to run the app
- basic project structure

This is for users and developers.

## 8. `Future Prospects.md`

This file is for planning future improvements.

It is not required for the app to run, but it is useful for project evolution and documentation.

## How The Full Flow Works

This is the most important big-picture understanding.

### Flow 1: Login

1. User opens `index.html`
2. User submits login form
3. `app.js` calls `/api/auth/login`
4. `server.js` verifies email and password
5. Token is returned
6. Frontend stores token in local storage
7. `bootApp()` loads all app data

### Flow 2: Facility booking

1. User opens Facilities
2. User clicks `Book Space`
3. `openFacilityBooking()` opens modal
4. Form is submitted through `app.js`
5. `POST /api/facilities/bookings` is called
6. Backend stores a pending booking
7. Admin later sees it in Approval Queue
8. Admin approves or rejects it

### Flow 3: Equipment booking

1. User requests quantity
2. Backend checks quantity rules
3. Pending request is created
4. Admin approves
5. Approval route re-checks inventory availability

### Flow 4: My Requests

1. `bootApp()` calls `/api/my-activity`
2. Backend gathers current user’s bookings
3. Frontend stores them in `state.activity`
4. `renderMyRequests()` shows them in four panels

### Flow 5: Admin edit

1. Admin clicks an `Edit` button
2. `app.js` opens modal with existing item values
3. Form submits to `PUT /api/admin/...`
4. Backend updates MongoDB
5. Frontend reloads latest data

### Flow 6: Facility calendar

1. User clicks `View Calendar`
2. Frontend calls `/api/facilities/:id/calendar`
3. Backend returns booking ranges
4. Frontend renders a date grid in a modal

## Best Way To Learn This Project

If you want to understand this code deeply, do this:

### Pass 1: UI understanding

Read:

1. `index.html`
2. `styles.css`

Goal:

- understand what screens exist
- understand how the UI is structured

### Pass 2: Behavior understanding

Read:

1. `app.js`

Goal:

- understand how frontend events work
- understand how the browser talks to backend APIs

### Pass 3: Backend understanding

Read:

1. `server.js`

Goal:

- understand schemas
- understand routes
- understand booking and approval logic

### Pass 4: Feature tracing

Choose one feature and trace it end-to-end.

Best features to trace:

1. login
2. facility booking
3. equipment request
4. my requests
5. admin approval

This is the fastest way to truly understand the project.

## Better Idea Than Reading Everything Line By Line

Yes. A better idea is:

### Learn by feature, not only by file

Example:

#### To understand facility booking:

Read these parts together:

- facility section in `index.html`
- facility card styles in `styles.css`
- `renderFacilities()` in `app.js`
- `openFacilityBooking()` in `app.js`
- `/api/facilities/bookings` in `server.js`
- `/api/admin/facility-bookings/:id` in `server.js`

#### To understand login:

Read these parts together:

- auth forms in `index.html`
- auth styles in `styles.css`
- `handleLogin()` and `handleRegister()` in `app.js`
- `/api/auth/login` and `/api/auth/register` in `server.js`

#### To understand My Requests:

Read these parts together:

- `myRequests` section in `index.html`
- history styles in `styles.css`
- `loadMyActivity()` and `renderMyRequests()` in `app.js`
- `/api/my-activity` in `server.js`

That method is often better than only reading file by file.

## Final Advice

If you are presenting this project, explain it in this order:

1. Purpose of the system
2. Technologies used
3. Frontend structure
4. Backend structure
5. Database models
6. Main features
7. One complete data flow example
8. Future improvements

If you are maintaining this project, understand these first:

1. `bootApp()` in `app.js`
2. `api()` in `app.js`
3. all schemas in `server.js`
4. booking routes in `server.js`
5. approval routes in `server.js`

These parts control the most important behavior of the system.
