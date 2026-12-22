# İLK ADIM PORTAL — School Management System

<p align="center">
  <img src="apps/web/public/favicon.svg" alt="İLK ADIM PORTAL — School Management System" width="96">
</p>

![Status: live](https://img.shields.io/badge/status-live-2E7D32)
![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript strict](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20RLS-3ECF8E?logo=supabase&logoColor=white)
![License: PolyForm Noncommercial 1.0.0 — source-available, no commercial use](https://img.shields.io/badge/License-PolyForm%20Noncommercial%201.0.0-555555)

School management system for kindergartens: enrolment, lottery, attendance, fees and parent communication in one panel.

> 🇬🇧 English · 🇹🇷 [Türkçe](README.md)

> [!WARNING]
> **This document is out of date.** It describes the web (SaaS) era of the product. The product is being turned into a local Windows application for a single school, used by its management only. The web version was taken offline on 2026-11-11. For the current state, see the "Geçiş durumu" (transition status) note at the top of the Turkish [README.md](README.md). A full English update is planned for delivery (stage Y10).

**Binding technical reference:** [teknik-mimari.md](teknik-mimari.md) (if code and document disagree, either the document is updated or the code is fixed) · **Working rules:** [CLAUDE.md](CLAUDE.md)

## Contents

- [What it is and who it is for](#what-it-is-and-who-it-is-for)
- [Highlights](#highlights)
- [How it works](#how-it-works)
- [Features](#features)
- [Roles and permissions](#roles-and-permissions)
- [Data protection, KVKK and GDPR](#data-protection-kvkk-and-gdpr)
- [Architecture and technology](#architecture-and-technology)
- [Setup and development](#setup-and-development)
- [Repository layout](#repository-layout)
- [Deployment and branches](#deployment-and-branches)
- [Roadmap and status](#roadmap-and-status)
- [Support and security reporting](#support-and-security-reporting)
- [Contributing and working rules](#contributing-and-working-rules)
- [License](#license)
- [History](#history)

## What it is and who it is for

İLK ADIM PORTAL is a web-based school management system for kindergartens. It is multi-tenant: the same software serves many schools, but each school sees only its own data in its own account. The enrolment period, daily operations, finances and parent communication all run in one place.

**Who uses it:** Private kindergartens, nurseries and day-care centers; single-campus and multi-campus schools. Users are school staff (owner, administrator, teacher, accounting) and parents. No technical knowledge is needed: the interface is in Turkish, it runs in the browser and needs no installation.

**Use cases:**

- **Enrolment period:** enrolment lottery, enrolment forms.
- **Daily operations:** attendance, daily report, daily feed bulletin, health and medication tracking.
- **Finances:** tuition fees, payment receipts, income and expenses.
- **Staff and transport:** staff records, shifts, leave, transport routes.
- **Parent communication:** messaging, announcements, calendar, gallery.
- **Management reports:** attendance, student movement, communication and finance summaries.

> [!NOTE]
> **What it is not:** There is no official integration with the Ministry of National Education (MoNE) or with Turkey's official school information system (e-Okul); official procedures are carried out in the relevant official systems. Records in the system are the school's own administrative records. There is no online payment collection; it is on the roadmap.

## Highlights

- **Full data isolation per school:** The database itself answers the question "can this user see this?" for every row (row-level security, RLS for short). An automated test (pgTAP, a testing tool that runs inside the database) verifies for every table that another school's data stays invisible.
- **Public, verifiable enrolment lottery:** Before the draw, the rules and the candidate list are locked and recorded (commitment); the randomness comes from drand, a public random number service. The ceremony page replays the result step by step, and a PDF record is produced.
- **Parent portal:** Parents message in real time on a 12-page portal, send absence notices, upload payment receipts, give consent and open requests under the Turkish Personal Data Protection Law No. 6698 (KVKK).
- **KVKK-focused design:** Versioned legal texts, consent records, retention periods and anonymization, data export and an immutable audit trail are part of the product.
- **Plain Turkish interface:** There is a light / dark theme; it works on phones and tablets and can be used with a keyboard and a screen reader. Every screen shows its loading, empty, error and unauthorized states separately.
- **Help Center:** A built-in topic guide explains step by step how each task is done; frequently asked questions open the related topic.
- **Export and import:** Excel, CSV and PDF on 11 list screens; a school data package and a staff data package; bulk student and staff import from Excel or CSV.
- **Administrator tools:** Command palette (Ctrl / ⌘ + K), a role-based "New" menu, notification bell, analytics reports and multi-campus support.

## How it works

```mermaid
flowchart LR
  A["Application<br/>entry and review by management"] --> B["Lottery<br/>public, verifiable draw"]
  B --> C["Enrolment<br/>student, parent, documents, payment plan"]
  C --> D["Daily follow-up<br/>attendance, report, messages, tuition fees"]
  D --> E["Parent portal<br/>instant updates"]
```

1. **Application:** Applications are recorded and reviewed by the school management.
2. **Lottery:** Placement is made through a public lottery, and the result is verifiable.
3. **Enrolment:** The student record and payment plan are created, and documents are tracked.
4. **Daily follow-up:** Attendance, development and tuition fees are processed and passed on to parents instantly.

A school that does not use the lottery can skip the second step and start directly with enrolment.

## Features

The first five groups follow the order of the administrator menu; next come the parent and teacher screens and the features shared by every screen.

### Student tracking

- **Attendance:** Daily attendance is taken and past attendance records can be viewed. Parents' absence notices and rule-based absence alerts are processed in an approval queue.
- **Daily Report:** A daily report is written for each child; a parent reads only their own child's report.
- **Students:** There are enrolment and detail tabs, an emergency list and export. Bulk import from Excel or CSV works for up to 2000 rows per file.
- **Parents:** A parent list, linking parents to children and invitations are available. The school-wide approval queue for "other contacts" is also here.
- **Classes:** Classes are listed with an academic year selector, and teachers are assigned to them.
- **Health:** Blood type, allergies, chronic conditions, medication, diet and the emergency protocol are recorded. Separate explicit consent is required for this information; without consent, health fields are not printed on documents.
- **Documents:** The school's document catalog and four-status document tracking are provided. EK-1, the Student Information Form and the contract are printed; a log of bulk notifications is kept.

### Communication

- **Messages:** Teachers and parents correspond in real time. The administrator follows school-wide correspondence read-only in the Message Center.
- **Daily Feed bulletins:** Class-based bulletins with photos are published. Read status is visible and missing consent is checked.
- **Announcements:** A template library, audience selection and read analytics are offered.
- **Calendar:** School events are managed. The MoNE 2026–27 working calendar can be imported for the school.
- **Notification bell:** Pending absence notices, leave requests and alerts, overdue invoices, consents that need updating, and unread messages and bulletins appear in one place.

### Accounting

- **Tuition fees:** Tuition fee plans and per-child discounts or extra items are defined. Invoices are generated with a preview and their statuses are tracked.
- **Collections:** Received payments are recorded and a collection receipt is produced as a PDF. Payment receipts uploaded by parents are processed in an approval queue.
- **Income and expenses:** The ledger and analysis charts include a period selector, an item catalog and document files. The ledger is exported to Excel.
- **Reminder:** The reminder text for overdue payments is written by hand; it can be copied or printed.

### Staff and transport

- **Staff:** Staff records and the shift schedule are kept. Staff can be imported in bulk from Excel or CSV.
- **Accounts and invitations:** Administrator, teacher and accounting accounts are opened by invitation.
- **Leave:** Leave requests go through an approval flow. Teachers submit their own requests themselves.
- **Transport:** Transport routes and drivers are kept together with their documents, and students are assigned to routes. Teachers can see the routes.

### Administration

- **Applications:** The application wizard collects family group / sibling information and the class request.
- **Lottery:** Age groups are defined, the rules are locked and committed, and the ceremony is held. The result comes out as a main list, a waiting list and a list of directly placed children.
- **After the lottery:** Approval and conversion to enrolment, calling up from the waiting list and the PDF record are handled here. The public ceremony page closes 12 months after the draw.
- **Class distribution:** The wizard generates a balanced suggestion and allows manual adjustment.
- **Reports:** Analytics reports show attendance, student movement, communication, finance and lottery cards with period and campus filters, compared with the previous period. Reports are exported to Excel; there are also teacher and parent summaries.
- **Settings:** School information, campuses and staff assignment, the academic year rollover wizard, accounts and invitations, the document catalog and additional contract clauses, and daily feed and absence alert settings are found here.
- **KVKK and Consents ("KVKK ve Onaylar"):** Consents, legal texts, the retention policy, parent requests, the school data package and activity and access logs are managed here.
- **My account:** The profile, the app lock password and the diagnostics file are available.

### Parent portal

- **12 pages:** Today · Daily Feed · Messages · Announcements · Absences and Absence Notices · Payments (payment receipt upload) · Development Reports · Health (medication records) · My Documents · Consents (consent records, KVKK requests, downloading their own data) · Transport · Gallery.
- **Also:** The menu also includes the Help Center. A parent with more than one child switches between children with a child selector; on phones, a bottom navigation bar is used.

### Teachers' Room

Teachers see only the classes they are assigned to. The Teachers' Room has 7 tabs: **Attendance** (a card that links to the attendance screen) · **Messages** (correspondence with parents) · **Gallery** (photo and video upload, consent check) · **Daily Feed** (class bulletin) · **Medication Tracking** (medication records) · **Development Report** (report writing and publishing) · **Class Drafts** (class distribution drafts shared by the administrator).

### Shared across every screen

- **Command palette:** Ctrl / ⌘ + K searches pages, students, parents, staff, classes and announcements.
- **Quick access:** There is a role-based "New" quick-action menu, a notification bell and a "Help on this screen" button in the top bar.
- **Appearance:** Light / dark theme, responsive design across 320–1280 px, keyboard and screen reader support (including a "Skip to content" link).
- **Export:** On list screens, a single "Export" menu produces Excel, CSV and PDF.
- **Consistency:** Every screen shows its loading, empty, error and unauthorized states. The interface is in Turkish; texts come from a single dictionary.

## Roles and permissions

The app has a single kind of account: the account that runs the school. It can be an **Owner** or an **Administrator**; both see the same screens in the app. There are no teacher, accounting or parent accounts: the database paths for these accounts were removed in stage Y5. Staff and parents are kept in the school only as records. No new account is created and no invitation is sent from inside the app. There is no sign-in screen: the school is set up with the school setup wizard when the app is first opened, and the app is entered with the app lock password. The tables below describe the web era and do not apply today.

| Role | Name on screen | Who | How they get in | Permissions |
|---|---|---|---|---|
| `owner` | Owner (Kurucu) | School owner or principal | The account is created outside the product → school setup wizard | The whole school: all modules, staff accounts, KVKK management, activity and access logs. Every school has at least one Owner, who cannot be deleted |
| `admin` | Administrator (Yönetici) | Deputy principal, secretary | By invitation only | Same operational permissions as the Owner, except activity and access logs |
| `teacher` | Teacher (Öğretmen) | Class teacher | By invitation only | Only the classes they are assigned to: attendance, daily report, daily feed bulletin, health notes, documents, parent messaging, medication records, development report; Teachers' Room |
| `accounting` | Accounting (Muhasebe) | Accounting staff | By invitation only | Tuition fee plans, invoices, collections, payment receipt approval, income and expenses, payment reminders; sees students only in a narrow list limited to name, class and parent contact details |
| `parent` | Parent (Veli) | The child's parent | By invitation through the child's record | Only their own child: the 12-page parent portal; sending absence notices, uploading payment receipts, giving consent, KVKK requests, messaging the teacher |

**Permission matrix (summary):** ✅ full access · — no access · text: limited scope

| Action | Owner | Administrator | Teacher | Accounting | Parent |
|---|---|---|---|---|---|
| School settings, campuses, academic year rollover | ✅ | ✅ | — | — | — |
| Staff invitations and role assignment | ✅ | ✅ | — | — | — |
| Adding and editing student records, bulk import | ✅ | ✅ | — | — | — |
| Student list and details | ✅ | ✅ | own class | narrow list | own child |
| Creating classes and assigning teachers | ✅ | ✅ | views | — | — |
| Taking attendance | ✅ | ✅ | own class | — | views |
| Daily report and daily feed bulletin | ✅ | ✅ | own class | — | reads |
| Publishing announcements | ✅ | ✅ | own class | — | reads |
| Viewing parent information | ✅ | ✅ | own class | primary parent contact only | self |
| Health and special-condition notes | ✅ | ✅ | own class | — | own child |
| Writing medication records and development reports | views | views | ✅ | — | reads |
| Messaging | school-wide, read-only | school-wide, read-only | with the parents in their own class | — | with the teacher |
| Tuition fee plan, invoice, collection, payment receipt approval | ✅ | ✅ | — | ✅ | own payments, payment receipt upload |
| Income and expense analysis and payment reminders | ✅ | ✅ | — | ✅ | — |
| Lottery, class distribution | ✅ | ✅ | — | — | — |
| Document tracking and enrolment forms | ✅ | ✅ | own class | — | own child's documents, read-only |
| Staff, shift, leave and transport management | ✅ | ✅ | views; own leave request | — | transport information |
| KVKK management: consents, legal texts, retention, parent requests | ✅ | ✅ | — | — | opens their own request |
| Activity and access logs | ✅ | — | — | — | — |

Permissions are enforced in the database by row-level security and in the server-side functions; the app itself has no separate permission layer.

## Data protection, KVKK and GDPR

İLK ADIM PORTAL is designed with the core principles of Turkey's Personal Data Protection Law No. 6698 (KVKK) and the EU General Data Protection Regulation (GDPR) in mind; the table below maps each principle to its concrete counterpart in the product.

| Principle (KVKK Art. 4 · GDPR Art. 5) | Counterpart in the product |
|---|---|
| Lawfulness and transparency | The school privacy notice and explicit consent texts are kept versioned per school; the platform privacy notice and terms of use are published on public pages; acceptance is mandatory when an invitation is accepted and at sign-in, and the acceptance record is stored with version, channel and date |
| Explicit consent (special categories of data) | Separate explicit consent for health information and photos; without consent, photos cannot be uploaded and health fields are not printed on documents; when a text version changes, the old consent counts as "needs updating" and is renewed with one click from the parent portal |
| Purpose limitation and data minimization | Teachers see only their own class, parents only their own child, and accounting only a narrow list made up of name, class and parent contact details; ID numbers are masked in lists and every unmasked view is written to the access log |
| Storage limitation | The data of a child who has left is anonymized or deleted by a scheduled job once the period set by the school ends; lottery applications that did not get a place are anonymized at the end of the term; the public lottery page closes 12 months after the draw; a retention period is defined for access logs |
| Rights of the data subject (KVKK Art. 11 · GDPR Art. 15–20) | Parents open deletion and correction requests from the parent portal, and the school finalizes them and adds a note; parents download their own data; staff receive their own data package; the school exports all of its data as an Excel package; the KVKK application form is in the repository |
| Integrity and confidentiality | Each school's data is separated at the database level by row-level security and verified with negative tests; business rules run on the server; HTTPS only, security headers and a content security policy; secret keys only on the server |
| Accountability | An immutable activity log; personal data views are written to the access log; exports are logged |
| Data breach response (KVKK Art. 12 · GDPR Art. 33) | A written incident plan: end sessions → work out the impact from the activity log → notify the affected schools and, if required, the Turkish Data Protection Authority within 72 hours |
| Data location and transfers abroad | The database and files are hosted within the European Union (Frankfurt) |
| Roles | The school is the data controller; the application runs on the school's computer and there is no third-party data processor (Y3) |

**Children's data:** Separate explicit consent is obtained for health information and photos; without consent, photos cannot be uploaded and health fields are not printed on documents.

> [!IMPORTANT]
> This section is not legal advice. The legal texts are versioned and subject to review by a lawyer; the texts and versions are tracked in [legal/README.md](legal/README.md) and on the KVKK and Consents screen inside the application.

## Architecture and technology

Netlify (a cloud service that publishes websites) serves only static, that is, ready-made files. Data, authentication, file storage and business rules live in Supabase (a cloud service built on a Postgres database). Write operations go through Edge Functions (small functions that run on the server) and are performed in a single database transaction; row-level security is the second barrier.

```mermaid
flowchart TB
  B["Browser — React application (Netlify)"]
  B -->|"session"| AUTH["Supabase Auth"]
  B -->|"reads — row-level security"| REST["PostgREST"]
  B -->|"writes and business rules"| EF["Edge Functions"]
  REST --> PG[("Postgres + RLS")]
  EF --> PG
  EF --> STO[("Storage — photos and documents")]
  EF --> DR["drand — lottery randomness"]
```

Abbreviations in the table: CI (continuous integration) is the automatic running of checks on every change, deploy is putting a release live, and e2e means end-to-end tests that drive the app like a real user.

| Layer | Choice |
|---|---|
| Interface | React 19 · TypeScript (strict) · Vite 8 (Rolldown) · Tailwind CSS 4 (token-based, two themes) · Radix UI · TanStack Query · React Hook Form + zod · React Router 8 · date-fns · lucide-react · sonner · recharts (only in the analytics chunk) |
| Data and server | Supabase: Postgres + row-level security (RLS) · Auth (email and password) · Edge Functions (Deno) · Storage · Realtime (messaging only) · pg_cron scheduled jobs |
| Lottery randomness | drand public randomness beacon + commitment chain (commit–reveal) |
| Documents | pdf-lib (PDF in an Edge Function) · exceljs (Excel import and export) |
| Delivery and operations | Netlify (static only) · GitHub Actions (CI, deploy) · Resend (after the domain name is in place) |
| Testing | Vitest + Testing Library · Playwright · pgTAP |

**Quality assurance:** As of October 2026 there are more than 260 migrations (scripts that record every change to the database schema in order), more than 140 pgTAP test files (including negative tests for tenant isolation), over 500 unit and guard test files (guard tests catch rules being broken) and 36 end-to-end scenario files. On every change, CI runs these gates: lint (a code style check), type checking, tests, build, the initial load budget (a 296 KB limit on the compressed JavaScript downloaded at first load) and security headers. Guard tests protect the design system, the permission matrix parity and the ban on line-numbered references.

## Setup and development

**Requirements:** Node 24, npm, Docker Desktop (for local Supabase) and Git.

```bash
cd apps/web && npm ci                 # dependencies (there is NO package.json at the repository root)
cd ../.. && npx -y supabase@2.122.0 start   # run at the repository ROOT — local Postgres + Edge Runtime (needs Docker; for pgTAP and parity)
cd apps/web && npm run dev            # http://localhost:5173 — only for the /dev/showcase design page
```

**Browser mode is closed (Y7-7):** the interface runs only in the desktop window and reaches data through the app's bridge. The sign-in screen, the `apps/web/.env.example` file and the `VITE_*` environment variables were removed. A page opened on the development server cannot reach data and shows the "Oturum açılamadı" (could not start a session) screen; the `/dev/showcase` design page renders without the bridge.

**Quality gates** (all inside `apps/web`): `npm run lint` · `npm run typecheck` · `npm run test` · `npm run build` (the bundle-budget and security-header checks were removed in Y7-8). End-to-end tests run in the desktop window: `npm run e2e` inside `apps/desktop` (the web e2e tree that ran in a browser was removed in Y7-7). For tenant isolation tests, run `npx -y supabase@2.122.0 test db` at the repository root.

**Warning:** The version of the Supabase command-line tool (CLI) is pinned (pin: 2.122.0); running `npx supabase` without specifying a version can change the behavior of the local stack.

The backup and restore steps are in [docs/runbooks/yedek-ve-geri-yukleme.md](docs/runbooks/yedek-ve-geri-yukleme.md) (in Turkish).

## Repository layout

| Directory | Contents |
|---|---|
| `apps/web` | React 19 + Vite + Tailwind v4 client (the whole product) |
| `packages/shared` | Shared TypeScript modules (consumed through the `@shared/*` alias): schemas, permission matrix, lottery engine |
| `supabase` | Migrations, Edge Functions, pgTAP tests |
| `legal` | KVKK documents (application form, incident plan); the email templates (`emails`) were removed in Y7-7 |
| `docs/superpowers` | Stage specs and implementation plans |
| `docs/audit` | Audit and stage / series closing reports |
| `docs/plans` | Approved implementation plans |
| `docs/gorev-kartlari` | Task cards |
| `docs/runbooks` | Operations runbooks (e.g. `yedek-ve-geri-yukleme.md`) |
| `.github/workflows` | CI + deploy (the web e2e workflow `saas-e2e.yml` was removed in Y7-7) |
| `.claude` | Development environment settings and helper check scripts (not product code) |

A detailed documentation map: [docs/README.md](docs/README.md).

## Deployment and branches

The repository has only two branches: `main` is the default branch and is live, `dev` is the only working branch; feature branches are not opened.

**CI** (continuous integration; `.github/workflows/saas-ci.yml`) runs on every push to `dev` and on every pull request (a proposed change to the code) opened against `dev` or `main`; a Markdown-only change does not trigger CI. Order: lint → type checking → Edge Function type checking (Deno) → vitest → production-like build and initial load budget → build with error tracking (with DSN) and budget → security headers → pgTAP. The step and the workflow (`saas-e2e.yml`) that triggered the browser end-to-end tests were removed in Y7-7; the desktop counterpart joins CI in Y8.

**Release (deploy)** (`.github/workflows/saas-deploy.yml`) runs only when a change is merged into `main`: Supabase connection check → HTTPS check → gates (build, budget, security headers) → `db push --linked` (migrations are applied only from here) → Edge Function deployment → Netlify static publish. Netlify's automatic build is turned off.

## Roadmap and status

**Status:** The move to a local Windows application is under way; the web version was taken offline on 2026-11-11. The single-administrator screens (Y4), single-administrator database (Y5) and desktop core (Y6: Electron window, embedded PostgreSQL and PostgREST, local gateway, first-run setup, app lock, disk encryption check, per-user installer) stages are complete. Stage Y7, completed on 2026-12-16, replaced the remaining cloud services with local counterparts (file storage, server programs, nightly jobs and pending deletion, lottery stage window, diagnostics file, clean stop at Windows sign-out, removal of the login screen and of the web hosting files, screens that keep working while the internet is down) and ended with a thirteen-scenario acceptance run of the installed program in a clean Windows virtual machine; encrypted backup, installer distribution and updates come in Y8. Architecture: [teknik-mimari.md §21](teknik-mimari.md).

**Open steps:** A custom domain name and an email provider, lawyer review of the legal texts, and adding screenshots to this document (a separate task).

**Releases:**

- **v1.2:** Web app notifications (instant notifications through a PWA, that is, a website added to the phone like an app).
- **v1.3:** Online payment (iyzico), automatic renewal and invoicing.
- **v2.0:** Multi-branch chains, report cards, a branded edition (white-label) and role customization.

Rule: each release starts when there is a paying customer who asks for it.

## Support and security reporting

Support channels:

- **Help Center:** It is inside the application; all five roles can use it.
- **Email:** The support address written on the application's legal pages (Privacy Notice and Terms of Use).

- **Bugs and suggestions:** You can open a new issue in the repository's public issue tracker; do not include real school data.

**Reporting a security vulnerability:** Do not report a security vulnerability in a public issue; use the private report ("Report a vulnerability") on the repository's **Security** tab. Details: [SECURITY.md](SECURITY.md).

## Contributing and working rules

Contributions are welcome: bug reports, suggestions and pull requests are open to everyone. How to contribute is in [CONTRIBUTING.md](CONTRIBUTING.md) (Turkish); how to report a security vulnerability is in [SECURITY.md](SECURITY.md) (Turkish).

The rules inside the repository are in `CLAUDE.md` and `teknik-mimari.md`; the single source of truth for the architecture is `teknik-mimari.md`:

- The branches are `dev` and `main`; commit messages follow Conventional Commits (a fixed type prefix such as `feat` or `fix`) and their body is written in Turkish.
- No raw components or colors outside the design system are used in the interface; interface texts come from a single dictionary.
- A new table is not considered finished without row-level security and a negative test showing that access to another school's data is blocked.

**Maintainer:** the repository owner (GitHub `kariazep`).

## License

İLK ADIM is source-available and closed to commercial use: the project is offered under the [PolyForm Noncommercial 1.0.0](LICENSE) license. Anyone may read, use, modify and share the code; schools and anyone not pursuing a commercial purpose use the program free of charge. The program may not be sold or used for a commercial purpose. The full license text is in [LICENSE](LICENSE). Third-party dependencies are subject to their own licenses.

## History

On 2026-07-27 this repository moved from a Firestore-based single-school application to a multi-tenant, cloud-based service (SaaS); the details are in `teknik-mimari.md`. The old application was removed completely on 2026-08-04: its data was a simulation, it held no real personal data, and its source remains in the git history.
