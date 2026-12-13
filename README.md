# BizZolution - Dynamic Multi-Service Business Platform (MERN)

A production-ready, fully dynamic, enterprise-grade multi-service business platform built with the MERN stack (MongoDB, Express.js, React 18 with Vite, and Node.js) and styled with Tailwind CSS using a professional **White + Blue + Yellow** design theme.

---

## 🌟 Key Platform Features

- **100% Dynamic & Database-Driven**: Hero banners, service categories, pricing packages, customer dynamic form fields, testimonials, FAQs, and site settings are managed via MongoDB without modifying source code.
- **Configurable Dynamic Service Form Engine**: Different services can demand different required form specifications (e.g. vehicle number and bank for FASTag; passenger count, departure date, and pickup for travel tours; company names and director count for company incorporation).
- **Strict Server-Side Price & Tax Validation**: Never relies on client-submitted prices. Calculates base amounts, add-ons, coupon discounts, and taxes with immutable order snapshots.
- **End-to-End Booking & Payment Lifecycle**:
  - `Pending` ➔ `Confirmed` ➔ `In Progress` ➔ `Completed` (with `Cancelled` and `Rejected` workflows).
  - Razorpay & verified sandbox payments with server-side signature validation.
  - Automatic GST tax invoice generation (`INV-YYYY-XXXXX`).
- **Powerful Admin Dashboard (`/admin`)**:
  - Real-time MongoDB aggregation analytics (Revenue, Orders, Enquiries, Customers).
  - Visual charts powered by Recharts (6-month revenue trends, category distribution).
  - Service CRUD with dynamic customer field builder.
  - Category, package, banner, coupon, FAQ, testimonial, and enquiry management.
  - Customer account management and account activation/deactivation.
  - CSV export for bookings and revenue records.
- **Customer Account Portal (`/customer`)**:
  - Live milestone tracking of active bookings with real-time status history.
  - Printable official tax invoices.
  - Order cancellation and refund tracking.
  - Profile and password management.
- **Ticket Booking (`/ticket-booking`)**:
  - Separate bus, train, and flight request forms with itinerary, passenger, class, and seat preferences.
  - Booking requests are reviewed and confirmed by an administrator; fares shown before review are estimates, and no payment is collected until a request is confirmed.
  - Confirmed fares can be paid through Razorpay Checkout (UPI, cards, net banking, or wallets); payment signatures and captured amount are verified server-side.
  - Customers can request cancellation at least 48 hours before departure. Paid cancellations are recorded for an administrator to refund through Razorpay.
  - Admin ticket management is available at `/admin/ticket-bookings`.

Ticket booking currently manages booking requests and fulfillment in this application; live carrier inventory, timetable search, and automatic ticket issuance require a bus/train/airline supplier integration. Configure the existing backend `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` with live or test credentials to enable ticket checkout and refunds. Ticket request fares are server-side estimates by transport class and can be adjusted by an administrator before confirmation.

---

## 🎨 Color Palette & Design Theme

- **Primary Blue**: `#2563EB` (Primary CTA buttons, active state highlights, brand elements)
- **Dark Blue / Navy**: `#1E3A8A` (Admin sidebar, navigation bars, section headers)
- **Light Blue**: `#EFF6FF` (Badge fills, highlight cards, active tab backgrounds)
- **Yellow Accent**: `#FACC15` (Book Now actions, discount badges, star ratings)
- **White**: `#FFFFFF` (Card panels, crisp content areas)
- **Dark Text**: `#111827`
- **Secondary Text**: `#64748B`
- **Page Background**: `#F8FAFC`

---

## 🛠️ Technology Stack

### Frontend
- **React.js 18** with **Vite**
- **Tailwind CSS** with custom enterprise palette
- **React Router DOM v6** (Nested public, customer, and admin protected routes)
- **Axios** with request/response interceptors (JWT header attachment & auto-logout on token expiration)
- **Context API** (`AuthContext`, `SiteContext`)
- **Recharts** (Area charts, Pie distribution)
- **Lucide React** (Consistent icons)
- **SweetAlert2** (Interactive confirmation dialogues and alert toasts)

### Backend
- **Node.js** & **Express.js** RESTful APIs (`/api/v1`)
- **MongoDB** & **Mongoose ODM** with indexes, validation, and relationships
- **JWT Authentication** & **Bcrypt.js** password hashing
- **Role-Based Access Control (RBAC)** (`customer`, `admin`, `staff`)
- **Security**: Helmet, CORS, Express-Rate-Limit
- **File Upload Service**: Multer with Cloudinary CDN support and safe local disk fallback
- **Payment Verification**: Razorpay Sandbox + Safe Verified Sandbox Provider
- **Email Delivery**: Nodemailer with SMTP credentials and dev-mode console simulator

---

## 📂 Project Structure

```
biz-zolution/
├── backend/
│   ├── src/
│   │   ├── config/          # Database, Cloudinary, Constants
│   │   ├── controllers/     # Controllers for all 16 modules
│   │   ├── middleware/      # Auth, RBAC, Upload, Central Error Handler
│   │   ├── models/          # 16 Mongoose Schemas (User, Service, Booking, Invoice, etc.)
│   │   ├── routes/          # REST route handlers under /api/v1
│   │   ├── seed/            # Deterministic database seeder
│   │   ├── services/        # Pricing, Notification, Email, Invoice services
│   │   ├── app.js           # Express application setup
│   │   └── server.js        # Server listener
│   ├── test/                # Unit & integration automated tests
│   ├── .env.example
│   └── package.json
│
├── frontend/
│   ├── public/              # Static icons
│   ├── src/
│   │   ├── components/      # Common UI, DynamicFormRenderer, Layout, Cards
│   │   ├── context/         # AuthContext, SiteContext
│   │   ├── layouts/         # PublicLayout, CustomerLayout, AdminLayout
│   │   ├── pages/           # Public, Auth, Customer, and Admin pages
│   │   ├── routes/          # Protected and public route definitions
│   │   ├── services/        # Axios API client functions
│   │   ├── utils/           # Formatters, SweetAlert helpers
│   │   ├── App.jsx
│   │   └── index.css        # Tailwind theme imports
│   ├── tailwind.config.js
│   ├── vite.config.js
│   ├── .env.example
│   └── package.json
│
└── README.md
```

---

## 🚀 Quick Start Guide

### 1. Prerequisites
- **Node.js**: v18.0.0 or higher (v20+ recommended)
- **MongoDB**: Local MongoDB or MongoDB Atlas cluster URI. The backend automatically auto-starts your local MongoDB engine if port 27017 is stopped!

### 2. One-Click Quick Start (Windows)
- Double-click **`run-fullstack.bat`** to start both Backend (port 5000) and Frontend (port 5173).
- Or double-click **`run-backend.bat`** to launch the Backend API in dev mode with live reload.

### 3. Backend Setup
1. Open a terminal and navigate to the backend directory:
   ```bash
   cd backend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Create your `.env` file from `.env.example` (already configured):
   ```bash
   cp .env.example .env
   ```
   *(Ensure `MONGODB_URI` points to your MongoDB instance, e.g., `mongodb://127.0.0.1:27017/biz_zolution`)*
4. Seed the database with demo products, bearings, belts, pulleys, banners, coupons, and test accounts:
   ```bash
   npm run seed
   ```
5. Start the backend development server:
   ```bash
   npm run dev
   ```
   *The backend REST API will be running at `http://localhost:5000/api/v1`.*
   *Note: If MongoDB is stopped, BizZolution automatically launches local MongoDB using `backend/data/db`.*

### 4. Frontend Setup
1. Open a new terminal and navigate to the frontend directory:
   ```bash
   cd frontend
   ```
2. Install dependencies:
   ```bash
   npm install
   ```
3. Start the Vite development server:
   ```bash
   npm run dev
   ```
4. Open your browser and navigate to:
   ```
   http://localhost:5173
   ```

---

## 🔑 Default Test Accounts

After running `npm run seed` in the backend, the following accounts are available for testing:

| Role | Email | Password | Access Capabilities |
| :--- | :--- | :--- | :--- |
| **Administrator** | `admin@bizzolution.com` | `Admin@123456` | Full access to `/admin` dashboard, analytics, service/package/banner CRUD, workflow transitions, refunds, and CSV exports. |
| **Customer** | `customer@example.com` | `Customer@123456` | Access to `/customer` portal, service booking, dynamic form submission, order tracking, and invoice downloads. |

*Quick-Login buttons for both accounts are provided on the Login page for convenience.*

---

## 🧪 Running Automated Tests

To run the automated unit and integration tests (validating server-side pricing, tax calculation, coupon validation, and API endpoints):
```bash
cd backend
npm test
```

---

## 🌐 Production Deployment Guide

### Frontend Deployment (Vercel / Netlify)
1. Build the frontend production bundle:
   ```bash
   cd frontend
   npm run build
   ```
2. Deploy the `frontend/dist` directory to Vercel or Netlify.
3. Configure the environment variable:
   - `VITE_API_BASE_URL`: `https://your-backend-domain.com/api/v1`

### Backend Deployment (Render / Railway)
1. Set the root directory to `backend`.
2. Set the build command to `npm install` and the start command to `npm start`.
3. Configure environment variables on Render/Railway:
   - `NODE_ENV`: `production`
   - `PORT`: `5000`
   - `MONGODB_URI`: `mongodb+srv://<username>:<password>@cluster.mongodb.net/biz_zolution?retryWrites=true&w=majority`
   - `JWT_SECRET`: `<your_secure_random_key>`
   - `FRONTEND_URL`: `https://your-frontend-domain.vercel.app`
   - `RAZORPAY_KEY_ID`: *(Optional for live Razorpay)*
   - `RAZORPAY_KEY_SECRET`: *(Optional for live Razorpay)*
   - `CLOUDINARY_CLOUD_NAME`: *(Optional for persistent cloud uploads)*
   - `CLOUDINARY_API_KEY`: *(Optional for persistent cloud uploads)*
   - `CLOUDINARY_API_SECRET`: *(Optional for persistent cloud uploads)*
4. Run the seed script once on production:
   ```bash
   npm run seed
   ```
