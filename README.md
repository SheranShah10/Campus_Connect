# CampusConnect — University Student Community Platform

CampusConnect is a full-stack university community platform designed to help students recover lost belongings, request academic resources (assignments, past papers, lecture notes, lab manuals), share study materials in a searchable library, and collaborate safely in either **Identified** or **Anonymous** mode.

---

## Core Modules

1. **Authentication, Verification & Privacy**
   - University email domain validation (`.edu`, `.ac.*`, plus admin-managed whitelist)
   - Secure `HttpOnly` JWT cookies & `bcryptjs` password hashing
   - Student profiles (name, university, department, degree program, semester, optional avatar)
   - Genuine **Anonymous Mode** across posts, requests, responses, and private messaging

2. **Lost & Found Module**
   - Report Lost or Found items with category, location, date, image upload, and private verification questions
   - Automatic Lost ↔ Found keyword/category match alerts
   - Ownership claim submission & verification workflow (`Lost`, `Found`, `Claimed`, `Returned`)
   - Automatic public redaction of serial numbers, IDs, and private contact details

3. **Academic Help & Searchable Resource Library**
   - Request assignments, past papers, lecture notes, presentations, study guides, and lab manuals
   - Upload verified PDF, DOCX, PPTX, and image responses directly into the Resource Library
   - Star ratings, helpful upvotes, download tracking, and status lifecycle (`Open`, `In Progress`, `Fulfilled`, `Closed`)

4. **Community Feed, Real-time Messaging & Notifications**
   - 7 community categories with likes, nested comments & replies, and abuse reporting
   - Real-time **Socket.IO** messaging & live notifications (including anonymous-safe threads)
   - Global `Ctrl+K` cross-module search with department, course code, semester, category, date, and status filters

5. **Administrator Dashboard**
   - Platform analytics (students, lost/recovered items, academic requests/fulfilled, resources shared, most active categories)
   - Account management (verify, suspend, ban, reinstate)
   - University email domain whitelist management
   - Moderation queue with content removal and **audited identity disclosure** logged to immutable `AuditLog` records

---

## Tech Stack

- **Frontend:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS, Lucide Icons, Socket.IO Client
- **Backend:** Node.js, Express, TypeScript, Mongoose, Zod, Multer, Socket.IO, Helmet, Express Rate Limit
- **Database:** MongoDB
- **Storage:** Secure local disk storage out of the box (with optional Cloudinary adapter via `.env`)

---

## Quick Start (Local Development)

### Prerequisites
- **Node.js** `>= 20`
- **MongoDB** running locally on `mongodb://127.0.0.1:27017` (or MongoDB Atlas URI)

### 1. Install Dependencies
```bash
npm run install:all
```

### 2. Configure Environment Variables
Copy `.env.example` values into `backend/.env` and `frontend/.env.local` (already pre-configured for local development).

### 3. Seed Realistic Demo Data
```bash
npm run seed:reset
```

### 4. Start Both Backend API & Frontend Web App
```bash
npm run dev
```
- **Web App:** `http://localhost:3000`
- **REST API:** `http://localhost:5000/api`
- **OpenAPI Spec:** `http://localhost:5000/api/docs`

### Starter Accounts (Production-Clean Setup)
| Role | Name | Email | University | Password |
|---|---|---|---|---|
| Administrator | CampusConnect Admin | `admin@campusconnect.edu` | All Universities | `AdminPass123!` |
| Student | Sheran Shah | `sheran.shah@bahria.edu.pk` | Bahria University | `Sheran123!` |

> Note: All mock posts/items have been removed. Students must enter a phone number when registering, select their university portal pool, and newly submitted Lost & Found items require Administrator approval in `/admin` before going live.

---

## Verification & Testing

```bash
npm run typecheck   # TypeScript verification across backend & frontend
npm test            # Backend API & security integration tests (Vitest + Supertest)
npm run build       # Production build for both backend & frontend
```

---

## Deployment Guide

1. Provision MongoDB (e.g., MongoDB Atlas) and set `MONGODB_URI`, strong `JWT_SECRET`, `COOKIE_SECURE=true`, and `FRONTEND_URL` in `backend/.env`.
2. Optionally configure `CLOUDINARY_*` and `SMTP_*` credentials for cloud file storage and production email delivery.
3. Build and run:
   ```bash
   npm run build
   npm run start
   ```
4. Deploy `backend` on a Node/Socket.IO-capable host (Render, Railway, Fly.io, AWS ECS) and `frontend` on Vercel or the same Node host behind Nginx/Cloudflare TLS.
