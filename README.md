# Campus Resource Management System

Campus Resource Management System is a full-stack campus booking application. Users can browse facilities, equipment, staff contacts, library books, and student services. Administrators can manage resources, approve bookings, publish announcements, import Excel data, and review profile-change requests.

## Technology

- React and Vite for the frontend
- Node.js and Express for the backend
- MongoDB and Mongoose for data storage
- Multer and XLSX for Excel imports
- CSS and Font Awesome for the interface

## Requirements

- Node.js 20 or newer
- npm
- MongoDB running locally, or a MongoDB Atlas connection string
- Git

## Clone the project

```powershell
git clone <repository-url>
cd "Campus Resource Management System"
```

Replace `<repository-url>` with the URL of this repository.

## Configure MongoDB

Create a `.env` file beside `package.json` in the project root:

```env
MONGODB_URI=mongodb://127.0.0.1:27017/crms7
PORT=8000
```

For MongoDB Atlas, replace `MONGODB_URI` with your Atlas connection string. Do not commit `.env` to Git.

## Install dependencies

Run this from the project root:

```powershell
npm install
```

## Build and run

Express serves the compiled React application from `dist/`. Build the frontend before starting the server:

```powershell
npm run client:build
npm start
```

Open `http://127.0.0.1:8000` in your browser. On the first run, the backend creates the database seed data and demo accounts.

## Deploy for a resume link

The included `render.yaml` is ready for Render. Push this repository to GitHub, create a free MongoDB Atlas database, then create a new Render Blueprint from the repository. Set the `MONGODB_URI` environment variable to the Atlas connection string and deploy. Render will run the frontend build and Node server, and the generated `onrender.com` URL can be used on a resume.

For MongoDB Atlas, add Render's outbound IP access as allowed in Atlas (or use `0.0.0.0/0` temporarily for a demo database), and use a strong database password. Do not commit `.env` or production secrets.

## Demo accounts

| Account | Email | Password | Access |
| --- | --- | --- | --- |
| Super Admin | `admin@campus.edu` | `admin123` | All resource management, approvals, announcements, admin management, and profile approvals |
| User | `student@campus.edu` | `user123` | Browse resources, submit bookings, view requests, and manage personal settings |

Use the **Admin Login** tab for the super admin and the **User Login** tab for the user account. These credentials are also shown on the sign-in screen.

## Development commands

```powershell
npm run client:build
npm start
```

`npm run dev` currently starts the same Express server. After frontend changes, run `npm run client:build` before refreshing the application.

## Project structure

```text
.
├── backend/
│   ├── core.js                 Shared Express setup, models, permissions, utilities, and seed data
│   └── routes/
│       ├── auth.js             Authentication, profile, password, and notifications
│       ├── resources.js        Dashboard, resources, bookings, and announcements
│       ├── imports.js          Excel imports and resource deletion
│       └── admin.js            Approval queues and super-admin workflows
├── frontend/
│   ├── index.html              Vite HTML entry point
│   └── src/
│       ├── api/client.js        API and upload helpers
│       ├── components/          Authentication and shared layout components
│       ├── config/resources.js  Resource and admin-form configuration
│       ├── App.jsx              React application shell and feature views
│       └── main.jsx             React entry point
├── public/styles.css            Shared application styling
├── dist/                        Generated production frontend
├── server.js                    Backend entry point
├── .env                         Local configuration; create this file yourself
├── package.json                 Dependencies and scripts
└── dummy data.xlsx              Example Excel data
```

## Main features

### Users

- Register and log in
- Browse facilities, equipment, people, library books, and student services
- Submit booking and borrowing requests
- Track request status
- Receive notifications
- Request profile changes for super-admin approval
- Change password from Settings

### Admins

- Approve or reject bookings
- Add resources through forms
- Import multiple resources from Excel files
- Delete resources
- Publish announcements
- View the approval queue

### Super admins

- Everything available to admins
- Create additional sub-admins
- Assign section permissions when creating each sub-admin
- Assign facility subsection permissions for Classroom, Labs, Hall, Sports, and Meeting
- Review and change which sections each sub-admin can manage
- Approve or reject user profile changes

## Admin permissions

Super admins create sub-admin accounts from **Admin Management**. Each new sub-admin can be assigned access to one or more sections:

- Facilities
- Equipment
- People
- Library
- Student Services

Facilities also has subsection permissions for Classroom, Labs, Hall, Sports, and Meeting. Section permissions control the management actions available to an admin, including adding resources, deleting resources, and importing Excel files. The backend checks these permissions on every protected request.

An admin with Equipment access, for example, can add equipment and import an equipment spreadsheet. The same admin cannot manage Facilities unless Facilities access was assigned.

## Excel imports

Use `.xlsx` or `.xls` files from the relevant resource section. Expected columns:

- Facilities: `name`, `category`, `capacity`, `location`, `description`
- Equipment: `name`, `category`, `total_quantity` or `quantity`, `description`
- People: `name`, `title`, `department`, `email`, `phone`, `office`
- Library: `title`, `author`, `isbn`, `total_quantity` or `quantity`, `description`
- Student services: `name`, `service_type` or `type`, `capacity`, `description`

## Troubleshooting

### MongoDB connection error

Start MongoDB, then run the server again. If you use Atlas, verify `MONGODB_URI` in `.env`.

### Port 8000 is already in use

```powershell
netstat -ano | findstr :8000
taskkill /PID <PID> /F
```

Or set another port in `.env`:

```env
PORT=8001
```

Then open `http://127.0.0.1:8001`.

### The browser shows an old frontend

```powershell
npm run client:build
```

Then press `Ctrl + F5` in the browser.

### Dependencies are missing

```powershell
npm install
```
