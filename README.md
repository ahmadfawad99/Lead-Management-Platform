# Lead Management Platform — Gold Standard POC

A multi-tenant, SaaS-ready lead validation and classification platform.

## 🚀 Quick Start

1. **Install Dependencies**
   ```bash
   npm install
   ```

2. **Setup Database**
   ```bash
   # Sync schema and regenerate Prisma client
   npx prisma db push
   # Seed with 50,000 master leads, suppression lists, and demo data
   npm run db:seed
   ```

3. **Start Development Server**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000).

## 🔑 Demo Accounts

| Role | Email | Password |
|---|---|---|
| **Executive** | `exec1@leadpro.com` | `exec123` |
| **Supervisor** | `supervisor@leadpro.com` | `super123` |
| **Admin** | `admin@leadpro.com` | `admin123` |

## ✨ Core Features

### 1. Lead Classification Pipeline
- **Data Normalization**: Automatic cleaning of Email (lowercase/trim), Phone (formatting), LinkedIn URL, and Domain extraction.
- **Priority Matching**:
    1. **Unsubscribed** (Global list)
    2. **Existing Customer** (Matched by domain/email)
    3. **Not Interested** (Historical data)
    4. **Duplicate** (Against 5M+ master repository)
    5. **Unique** (New valid leads)

### 2. Dual-Role Portals
- **Executive Portal**: Drag-and-drop file upload (CSV/XLSX), real-time processing status, results table with search/filter, and processed CSV download.
- **Supervisor Dashboard**: Team performance summary, daily/weekly productivity charts (Recharts), lead source quality analytics, and suppression list management.

### 3. Enterprise Architecture
- **Multi-Tenant**: Full data isolation via `tenantId` scoping.
- **SaaS Scalability**: Schema includes audit logs, activity tracking, matching rules, and pre-aggregated daily metrics for instant dashboard rendering.
- **Async Job Pipeline**: Designed for async processing (POC uses `setImmediate` with marked hooks for BullMQ/Redis).

## 🏗 Technology Stack
- **Framework**: Next.js 14 (App Router)
- **Database**: Prisma ORM + SQLite (Production-ready for PostgreSQL)
- **Auth**: NextAuth.js (Credentials + RBAC)
- **Parsing**: PapaParse (CSV) + SheetJS (XLSX)
- **Charts**: Recharts
- **Styling**: Vanilla CSS (Premium Dark Theme)
