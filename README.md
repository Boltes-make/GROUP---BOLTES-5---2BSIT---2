# GROUP---BOLTES-5---2BSIT---2 (HOPE System)

Repository para sa **GROUP BOLTES 5 (2BSIT-2)** at sa **HOPE** project. Nakapaloob dito ang backend application, database migrations at seed scripts, UI screens at review notes, test suites, at sprint planning/tracking deliverables para sa 8-week development cycle.

---

## Table of Contents

1. [Project Overview](#project-overview)
2. [Core Modules & Features](#core-modules--features)
3. [Sprint Roadmap (Sprints 1–4)](#sprint-roadmap-sprints-14)
4. [Team Roles & Responsibilities](#team-roles--responsibilities)
5. [Repository Structure](#repository-structure)
6. [Local Setup & Database Guide (No Docker)](#local-setup--database-guide-no-docker)
7. [Security, Permissions & Audit Trail](#security-permissions--audit-trail)
8. [Testing, Usability & Release Workflow](#testing-usability--release-workflow)
9. [Git & Pull Request Conventions](#git--pull-request-conventions)

---

## Project Overview

Ang **HOPE** application ay binuo ng **GROUP BOLTES 5 (2BSIT-2)** upang magbigay ng structured workflows para sa user access control, master data management, human resources, at operational tracking. Dinisenyo ang proyekto upang maging malinaw ang paghahati ng gawain sa bawat sprint, may malinaw na access rules at audit trail, at madaling i-set up nang lokal nang hindi kailangan ng Docker.

---

## Core Modules & Features

- **Authentication & Account Lifecycle**
  - User registration, login/logout, session handling, password hashing, at first-login password setup.
  - Forgot/reset password flow gamit ang hashed tokens na may expiration at one-time use validation.
  - Account status checks (hal. pending/waiting approval, active, o blocked users na hindi nakakapag-sign in).
- **Role-Based Access Control (RBAC) & User Management**
  - Role hierarchy (Superadmin, Admin, at standard users) at per-action rights bawat module.
  - User Management screen para sa pag-add, edit, block/unblock, approval ng pending users, at pag-designate ng admins, kabilang ang last-superadmin guard at pagtatago ng superadmin accounts mula sa regular admin kung naaangkop.
  - Rights assignment dialog at dynamic navigation/module tiles at server-side permission enforcement.
- **Customer, Product & Price History**
  - Customer at Product lists na may search, filter, create/edit forms, soft delete/restore, active views, at child-record delete checks.
  - Price history management (add, edit, delete price na may effective date), current price lookup as of a given date, at validation constraints.
- **Human Resources (Department, Job & Employee)**
  - CRUD operations para sa Departments at Jobs, pati Employee management na may search, filter, create/edit workflows, at permission checks.
- **Sprint 4 & Final Integration**
  - Pagkumpleto ng natitirang module/feature workflows, cross-module permission checks, end-to-end verification, regression testing, at demo readiness.

---

## Sprint Roadmap (Sprints 1–4)

Ang proyekto ay naka-plano sa loob ng **8 linggo** (4 na sprints, tig-2 linggo bawat sprint):

| Sprint | Weeks | Main Focus | Key Deliverables |
| :--- | :--- | :--- | :--- |
| **Sprint 1** | Weeks 1–2 | Foundation, Auth & RBAC | Project scaffold, DB setup/migrations (`HopeDB_audit.sql`, auth/RBAC/token tables), seed data, `audit_user()`, login/register/reset, User Management, Rights dialog, main page, smoke/permission tests, wireframes/mockups, SM docs |
| **Sprint 2** | Weeks 3–4 | Customer, Product & Price History | Search/filter lists, create/edit forms, soft delete/restore, price history with effective date, active views & indexes, price-as-of-date query, validation constraints, child-record checks, demo data, UI states & usability review |
| **Sprint 3** | Weeks 5–6 | HR Module (Dept, Job, Employee) | Department & Job CRUD, Employee list/search/filter & create/edit form, supporting DB/test/UI tasks, sprint tracking & review |
| **Sprint 4** | Weeks 7–8 | Final Features, Polish, QA & Handover | Remaining Sprint 4 features/integrations, full regression & permission testing, UI/usability fixes, release checklist & demo script, peer evaluations, final review, retrospective & project report |

---

## Team Roles & Responsibilities

Bawat task sa sprint plan ay naka-grupo ayon sa role at task code (`DEV`, `DBA`, `TST`, `UIX`, `SM`):

- **Developer (`DEV`)**: Nagpapatupad ng application code, API endpoints, UI forms/lists, session/permission enforcement, `audit_log` integration, at bug fixes.
- **DB Admin (`DBA`)**: Nangangasiwa sa database setup, migration scripts, tables, views, indexes, constraints, seed/demo data, at audit functions/triggers.
- **Tester (`TST`)**: Gumagawa ng test plans at acceptance test cases, nagsasagawa ng permission matrix, edge-case, at regression tests, at nagbe-verify ng bug fixes.
- **UI/UX Designer (`UIX`)**: Nagdidisenyo ng design system, wireframes, hi-fi mockups, empty/loading/error/confirmation states, developer handoff notes, at usability reviews.
- **Scrum Master (`SM`)**: Nag-oorganisa ng sprint planning at boards, nagmo-monitor ng progress/impediments, velocity, burndown, release/demo readiness, peer evaluations, at sprint reviews/retrospectives.

---

## Repository Structure

Narito ang pangkalahatang ayos ng mga folder at mahahalagang file sa repository (maaaring madagdagan habang umuusad ang bawat PR):

```text
GROUP---BOLTES-5---2BSIT---2/
├── Backend/              # Server/API routes, auth/RBAC middleware, controllers, at business logic
├── database/             # SQL scripts, schema migrations, seed data, views, at audit logic
├── scripts/              # Helper at migration runner scripts
├── .env.example          # Template ng required environment variables (walang actual secrets)
├── README.md             # Project documentation at setup guide
└── USABILITY_REVIEW.md   # Usability review findings at action/fix notes
