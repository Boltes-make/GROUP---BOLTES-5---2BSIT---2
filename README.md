# GROUP---BOLTES-5---2BSIT---2 (HOPE System)

Repository for **GROUP BOLTES 5 (2BSIT-2)** and the **HOPE** project. It contains the backend application, database migrations and seed scripts, UI screens and review notes, test suites, and sprint planning/tracking deliverables across the 8-week development cycle.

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

The **HOPE** application is developed by **GROUP BOLTES 5 (2BSIT-2)** to support structured workflows for user access control, master data management, human resources, and operational tracking. The project is organized around clear sprint deliverables, strict permission and audit boundaries, and straightforward local setup without requiring Docker.

---

## Core Modules & Features

- **Authentication & Account Lifecycle**
  - User registration, login/logout, session management, password hashing, and first-login password setup.
  - Forgot/reset password flow using hashed tokens with expiration and single-use checks.
  - Account status handling (such as pending approval, active, or blocked users unable to sign in).
- **Role-Based Access Control (RBAC) & User Management**
  - Role hierarchy (Superadmin, Admin, and standard users) with per-action rights by module.
  - User Management screen for adding, editing, blocking/unblocking users, approving pending accounts, and designating admins—including last-superadmin protection and hiding superadmin accounts from regular admins where applicable.
  - Rights assignment dialog, dynamic navigation/module tiles, and server-side permission checks.
- **Customer, Product & Price History**
  - Customer and Product lists with search and filtering, create/edit forms, soft delete/restore, active views, and child-record deletion checks.
  - Price history management (add, edit, and delete prices with effective dates), point-in-time price queries ("as of a given date"), and validation constraints.
- **Human Resources (Department, Job & Employee)**
  - CRUD workflows for Departments and Jobs, plus Employee management with search, filtering, create/edit forms, and permission checks.
- **Sprint 4 & Final Integration**
  - Completion of remaining module workflows, cross-module permission and audit verification, regression testing, usability fixes, and final release/demo readiness.

---

## Sprint Roadmap (Sprints 1–4)

The project spans **8 weeks** across **4 sprints** (2 weeks per sprint):

| Sprint | Weeks | Main Focus | Key Deliverables |
| :--- | :--- | :--- | :--- |
| **Sprint 1** | Weeks 1–2 | Foundation, Auth & RBAC | Project scaffold, DB setup/migrations (`HopeDB_audit.sql`, auth/RBAC/token tables), seed data, `audit_user()`, login/register/reset, User Management, Rights dialog, main page, smoke/permission tests, wireframes/mockups, SM docs |
| **Sprint 2** | Weeks 3–4 | Customer, Product & Price History | Search/filter lists, create/edit forms, soft delete/restore, price history with effective date, active views & indexes, price-as-of-date query, validation constraints, child-record checks, demo data, UI states & usability review |
| **Sprint 3** | Weeks 5–6 | HR Module (Dept, Job, Employee) | Department & Job CRUD, Employee list/search/filter & create/edit form, supporting DB/test/UI tasks, sprint tracking & review |
| **Sprint 4** | Weeks 7–8 | Final Features, Polish, QA & Handover | Remaining Sprint 4 features/integrations, full regression & permission testing, UI/usability fixes, release checklist & demo script, peer evaluations, final review, retrospective & project report |

---

## Team Roles & Responsibilities

Tasks across the sprint plan are organized by role and task ID prefix (`DEV`, `DBA`, `TST`, `UIX`, `SM`):

- **Developer (`DEV`)**: Implements application code, API endpoints, UI forms/lists, session and permission checks, `audit_log` integration, and bug fixes.
- **DB Admin (`DBA`)**: Maintains database setup, migration scripts, tables, views, indexes, constraints, seed/demo data, and audit functions/triggers.
- **Tester (`TST`)**: Prepares test plans and acceptance test cases, executes permission matrix, edge-case, and regression tests, and verifies bug fixes.
- **UI/UX Designer (`UIX`)**: Creates the design system, wireframes, high-fidelity mockups, empty/loading/error/confirmation states, developer handoff notes, and usability reviews.
- **Scrum Master (`SM`)**: Facilitates sprint planning and boards, tracks progress/impediments, velocity, and burndown, coordinates release/demo readiness and peer evaluations, and leads sprint reviews and retrospectives.

---

## Repository Structure

High-level layout of key directories and files in the repository (subject to updates as PRs are merged):

```text
GROUP---BOLTES-5---2BSIT---2/
├── Backend/              # API routes, auth/RBAC middleware, controllers, and business logic
├── database/             # SQL scripts, schema migrations, seed data, views, and audit logic
├── scripts/              # Helper and migration runner scripts
├── .env.example          # Template of required environment variables (no real secrets)
├── README.md             # Project documentation and setup guide
└── USABILITY_REVIEW.md   # Usability review findings and fix notes
