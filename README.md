# Campus Resource Management System

A Node.js, Express.js, and MongoDB based campus resource management and booking system.

## Features

- Separate admin and user login
- User registration stored in MongoDB
- Facility booking with admin approval
- Equipment booking with quantity tracking
- People directory for staff and professors
- Library book borrowing
- Student services booking
- Dashboard with totals and recent bookings

## Tech Stack

- Node.js
- Express.js
- MongoDB
- Mongoose
- Vanilla HTML, CSS, and JavaScript

## Project Structure

- [server.js](c:/Users/daniy/OneDrive/Desktop/CRMS7/server.js): Express server, MongoDB models, API routes, seed data
- [public/index.html](c:/Users/daniy/OneDrive/Desktop/CRMS7/public/index.html): Main frontend
- [public/styles.css](c:/Users/daniy/OneDrive/Desktop/CRMS7/public/styles.css): Styling
- [public/app.js](c:/Users/daniy/OneDrive/Desktop/CRMS7/public/app.js): Frontend logic
- [package.json](c:/Users/daniy/OneDrive/Desktop/CRMS7/package.json): Node dependencies and scripts

## Requirements

- Node.js 18 or newer
- npm
- MongoDB installed and running locally

## MongoDB Setup

By default, the app connects to:

```text
mongodb://127.0.0.1:27017/crms7
```

If you want to use a different MongoDB connection string, create a `.env` file in the project root and add:

```env
MONGODB_URI=mongodb://127.0.0.1:27017/crms7
PORT=8000
```

## How To Run

1. Open a terminal in the project folder:

```powershell
cd c:\Users\daniy\OneDrive\Desktop\CRMS7
```

2. Install dependencies:

```powershell
npm install
```

3. Make sure MongoDB is running.

4. Start the development server:

```powershell
npm run dev
```

Or start normally:

```powershell
npm start
```

5. Open:

```text
http://127.0.0.1:8000
```

## Demo Accounts

- Admin
  - Email: `admin@campus.edu`
  - Password: `admin123`
- User
  - Email: `student@campus.edu`
  - Password: `user123`

You can also create a new user account from the registration tab.

## Admin Capabilities

- Approve or reject facility bookings
- Approve or reject equipment requests
- Approve or reject student service requests
- Add facilities
- Add equipment
- Add staff and professor contacts
- Add books
- Add student service items

## User Capabilities

- Register and log in
- Request facility bookings
- Request equipment bookings
- Borrow books
- Book student services
- View people directory
- View dashboard and recent bookings

## Booking Rules

### Facilities

- Users submit a request for a date range
- Admin approves or rejects the request
- Approved date ranges block overlapping bookings for the same facility

### Equipment

- Admin defines available quantity
- Users request quantity for a date range
- If approved bookings consume the stock, later requests are blocked

### Library

- Book quantities are tracked
- Users can borrow available copies

### Student Services

- Capacity is tracked per service item
- Requests go to admin approval

## Seed Data

On first run, the app seeds:

- Default admin and user accounts
- Facility categories and sample campus spaces
- Equipment such as projectors and microphones
- Sample staff contacts
- Library books
- Student service items like hotel and hostel support

## Troubleshooting

### MongoDB connection error

Make sure MongoDB is installed and running, then try again.

### Port already in use

Set another port in `.env`:

```env
PORT=8001
```

### Dependencies missing

Run:

```powershell
npm install
```
