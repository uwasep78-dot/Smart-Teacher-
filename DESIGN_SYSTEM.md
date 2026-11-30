# Design System

**Smart Teacher Attendance Management System**

> A single source of truth for visual and interaction design. Applies to the React/Tailwind frontend and informs backend API response shapes where UI-relevant.

---

## Table of Contents

- [Design Principles](#design-principles)
- [Design Tokens](#design-tokens)
  - [Color Palette](#color-palette)
  - [Typography](#typography)
  - [Spacing](#spacing)
  - [Border Radius](#border-radius)
  - [Shadows](#shadows)
  - [Breakpoints](#breakpoints)
  - [Z-Index Scale](#z-index-scale)
- [Component Specification](#component-specification)
  - [Buttons](#buttons)
  - [Inputs](#inputs)
  - [Cards](#cards)
  - [Badges](#badges)
  - [Tables](#tables)
  - [Navigation](#navigation)
  - [Toasts](#toasts)
  - [Modals / Dialogs](#modals--dialogs)
- [Layout Patterns](#layout-patterns)
  - [Page Shell](#page-shell)
  - [Empty State](#empty-state)
  - [Loading State](#loading-state)
  - [Error State](#error-state)
- [Iconography](#iconography)
- [Motion](#motion)
- [Accessibility](#accessibility)
- [Implementation](#implementation)

---

<a id="design-principles"></a>

## Design Principles

| Principle | What it means |
|-----------|---------------|
| **School-grade clarity** | Dense data (tables, dashboards, QR panels) remains scannable at a glance. |
| **Role-aware** | Administrator, Head Teacher, and Teacher surfaces share tokens but differ in navigation density and primary actions. |
| **Mobile-first** | Sidebar collapses to a drawer below `1024px`; touch targets ≥ 44px. |
| **Offline-tolerant** | Offline banner, queued scans, and cached page states are first-class UI concerns. |
| **Accessible** | WCAG 2.1 AA contrast, keyboard navigation, visible focus states, reduced-motion support. |

---

<a id="design-tokens"></a>

## Design Tokens

All tokens are defined in `frontend/tailwind.config.js` and consumed via Tailwind utility classes. Component-level defaults live in `frontend/src/index.css` under `@layer components`.

### Color Palette

Premium brand palette — deep navy primary, royal blue secondary:

| Token | Usage | Example |
|-------|-------|---------|
| `primary` | Brand, primary actions, active states | `primary-700` (button), `primary-900` (sidebar/header) |
| `secondary` | Royal blue — present, approved, positive actions | `secondary-600` |
| `accent` | AI assistant, highlights, highlights | `accent-500` |
| `red` | Danger, absent, reject, delete | `red-600` |
| `amber` | Late, caution, review needed | `amber-600` |
| `blue` | Leave, info | `blue-600` |
| `gray` | Surfaces, borders, muted text | `gray-50` … `gray-900` |

**Status semantics** (badges, chips, stat cards):

| Status | Color token | Meaning |
|--------|-------------|---------|
| `present` | `secondary` | On time / approved |
| `late` | `amber` | After grace period / caution |
| `absent` | `red` | No check-in / rejected |
| `leave` | `blue` | Approved leave / info |
| `pending` | `gray` | Awaiting review |
| `approved` | `secondary` | Confirmed |
| `rejected` | `red` | Denied |

> **Rule:** Do not invent one-off hex colors in components. Use the token scale.

### Typography

- **Font family:** `Inter`, system-ui, sans-serif (`font-sans`)
- **Weights:** `font-medium` (500) default UI text · `font-semibold` (600) headings · `font-bold` (700) page titles & stat values
- **Line height:** `leading-tight` headings · `leading-normal` body

| Class | Size | Use case |
|-------|------|----------|
| `text-xs` | 0.75rem / 12px | Captions, timestamps |
| `text-sm` | 0.875rem / 14px | Body, table text, labels |
| `text-base` | 1rem / 16px | Default body |
| `text-lg` | 1.125rem / 18px | Section headings |
| `text-xl` | 1.25rem / 20px | Card titles |
| `text-2xl` | 1.5rem / 24px | Page titles |
| `text-3xl` | 1.875rem / 30px | Stat values |

### Spacing

Tailwind spacing scale in multiples of 4 (0.25rem grid):

- `px-4 py-2` — default button padding
- `px-6 py-4` — card header / body default
- `gap-3`, `gap-4`, `gap-6` — stack & grid gaps
- `mb-6` — section bottom margin
- `p-4 sm:p-6 lg:p-8` — responsive main content padding

### Border Radius

- `rounded-lg` (0.5rem) — cards, modals, inputs, buttons (default)
- `rounded-xl` (0.75rem) — prominent cards, stat cards, avatar containers
- `rounded-full` (9999px) — badges, avatars, pills

### Shadows

- `shadow-sm` — cards, dropdowns, subtle elevation
- `shadow-lg` — modals, sidebars, elevated panels
- Avoid `shadow-md` / `shadow-xl`; prefer `shadow-sm` + `border` for most surfaces.

### Breakpoints

Tailwind defaults: `sm` 640px · `md` 768px · `lg` 1024px · `xl` 1280px.  
The app is sidebar-first at `lg` and above.

### Z-Index Scale

| Layer | Value | Usage |
|-------|-------|-------|
| `z-10` | Dropdowns, tooltips | Temporary overlays |
| `z-30` | Sticky header | App chrome |
| `z-40` | Mobile menu backdrop | Full-screen overlays |
| `z-50` | Sidebar | Persistent navigation |

---

<a id="component-specification"></a>

## Component Specification

Components are presentational where possible; behavior is injected via props or context hooks. Variants are Tailwind class strings — never inline styles.

### Buttons

**Base:** `inline-flex items-center justify-center px-4 py-2 rounded-lg font-medium transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed`

| Variant | Classes |
|---------|---------|
| `btn-primary` | `bg-primary-700 text-white hover:bg-primary-800 focus:ring-primary-500` |
| `btn-secondary` | `bg-gray-100 text-gray-700 hover:bg-gray-200 focus:ring-gray-500` |
| `btn-success` | `bg-secondary-600 text-white hover:bg-secondary-700 focus:ring-secondary-500` |
| `btn-danger` | `bg-red-600 text-white hover:bg-red-700 focus:ring-red-500` |
| `btn-outline` | `border-2 border-primary-700 text-primary-700 hover:bg-primary-50 focus:ring-primary-500` |
| `btn-sm` | `px-3 py-1.5 text-sm` |

Icons inside buttons: `mr-2` (leading) or `ml-2` (trailing), `w-4 h-4`.

### Inputs

**Base:** `w-full px-4 py-2.5 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition-all duration-200`

- **Label:** `.label` → `block text-sm font-medium text-gray-700 mb-1.5`
- **Error state:** `.input-error` → `border-red-500 focus:ring-red-500`
- **Helper text:** `text-xs text-gray-500 mt-1` · error helper `text-xs text-red-600 mt-1`

### Cards

- `.card`: `bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden`
- `.card-header`: `px-6 py-4 border-b border-gray-100`
- `.card-body`: `p-6`
- `.card-footer`: `px-6 py-4 border-t border-gray-100 bg-gray-50`

**Stat card variant:** `.stat-card` = `card p-6`  
- Value `.stat-value`: `text-3xl font-bold text-gray-900`
- Label `.stat-label`: `text-sm text-gray-500 mt-1`
- Icon `.stat-icon`: `w-12 h-12 rounded-xl flex items-center justify-center`

### Badges

**Base:** `.badge` → `inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium`

| Variant | Classes |
|---------|---------|
| `.badge-present` | `bg-secondary-100 text-secondary-800` |
| `.badge-late` | `bg-amber-100 text-amber-800` |
| `.badge-absent` | `bg-red-100 text-red-800` |
| `.badge-leave` | `bg-blue-100 text-blue-800` |
| `.badge-pending` | `bg-gray-100 text-gray-800` |
| `.badge-approved` | `bg-secondary-100 text-secondary-800` |
| `.badge-rejected` | `bg-red-100 text-red-800` |

### Tables

- `.table-container`: `overflow-x-auto`
- `.table`: `w-full text-sm text-left`
- `.table th`: `px-4 py-3 text-xs font-semibold text-gray-500 uppercase tracking-wider bg-gray-50 border-b border-gray-100`
- `.table td`: `px-4 py-3 border-b border-gray-100 text-gray-900`
- `.table tbody tr`: `hover:bg-gray-50 transition-colors duration-150`

### Navigation

- **Sidebar:** fixed `inset-y-0 left-0 z-50 w-64 bg-primary-900 text-primary-50`, `lg:translate-x-0`, mobile `-translate-x-full` with backdrop `z-40 bg-black/50`
- **Header:** sticky `top-0 z-30 bg-white border-b border-gray-200 h-16`
- **Sidebar links:** `flex items-center px-3 py-2.5 rounded-lg text-sm font-medium transition-colors`
  - Active: `bg-white/10 text-white shadow-sm ring-1 ring-inset ring-white/10`
  - Inactive: `text-primary-100 hover:bg-white/10 hover:text-white`
- **Icons:** `w-5 h-5 mr-3 flex-shrink-0` (sidebar) · `w-4 h-4` (dropdowns)

### Toasts

Powered by `react-hot-toast`. Default styling: `rounded-lg`, `font-medium`, `text-sm`.  
- Success → secondary tint · Error → red tint · Warning → amber tint

### Modals / Dialogs

- **Backdrop:** `fixed inset-0 bg-black/50 z-40`
- **Panel:** `fixed left-[50%] top-[50%] -translate-x-1/2 -translate-y-1/2 w-full max-w-2xl bg-white rounded-xl shadow-lg border border-gray-100 p-6 z-50`
- Close via `Esc` and backdrop click

---

<a id="layout-patterns"></a>

## Layout Patterns

### Page Shell

```
<Layout>
  <header sticky>
    <page-header>
      <h1 page-title />
      <p page-subtitle />
      <actions />
    </page-header>
    <alerts / error / offline banner />
    <main p-4 sm:p-6 lg:p-8>
      {children}
    </main>
  </header>
</Layout>
```

- Page title: `.page-title` → `text-2xl font-bold text-gray-900`
- Page subtitle: `.page-subtitle` → `text-gray-500 mt-1`
- Page header wrapper: `.page-header` → `mb-6`, flex column on mobile, `sm:flex-row sm:items-end sm:justify-between gap-4` on `sm+`

### Empty State

- Icon (`w-12 h-12`, muted)
- Heading: `text-lg font-semibold text-gray-900`
- Body: `text-sm text-gray-500`
- Primary action button below
- Vertically centered: `py-10 text-center` inside card body

### Loading State

- **Full-page:** centered `animate-spin rounded-full h-12 w-12 border-4 border-primary-600 border-t-transparent` inside `min-h-screen flex items-center justify-center bg-gray-50`
- **Inline:** same spinner at `h-8 w-8 border-4` inside skeleton container

### Error State

- **Inline banner:** `p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700`
- **Field error:** `.input-error` + helper text `text-xs text-red-600`

---

## Iconography

- **Library:** `lucide-react`
- **Sizes:** `w-5 h-5` navigation · `w-4 h-4` tables/dropdowns · `w-6 h-6` stat cards · `w-12 h-12` empty/featured states
- **Accessibility:** `aria-hidden="true"` for decorative icons; `aria-label` on interactive icon buttons

---

## Motion

- Entrance/exit: `transition-all duration-200` (buttons, inputs) · `duration-150` (table rows) · `duration-300` (sidebar drawer)
- Spinner: `animate-spin`
- Reduced motion: prefer `transition-opacity` over transforms when `prefers-reduced-motion: reduce`

---

## Accessibility

| Area | Requirement |
|------|-------------|
| Contrast | Text on `bg-white` ≥ 4.5:1; white on `primary-700` ≥ 4.5:1 |
| Focus | Visible `focus:ring-2 focus:ring-offset-2` on all interactive elements |
| Keyboard | All actions reachable via Tab; modals trap focus and close on `Esc` |
| Labels | Every input has a visible `.label`; icon buttons have `aria-label` |
| Screen readers | Status badges include text value (e.g. "Present"), not just color |
| Touch targets | ≥ 44px — use `px-4 py-2` minimum on buttons |

---

## Implementation

| File | Purpose |
|------|---------|
| `frontend/tailwind.config.js` | Token definitions (colors, font family) |
| `frontend/src/index.css` | `@layer base`, `@layer components`, `@layer utilities`, print styles |
| `frontend/src/components/` | Shared UI components |
| Page-local `components/` | Page-specific components |

> **Rule:** Do not duplicate component CSS in page files. Extend `@layer components` in `index.css` or use Tailwind utilities inline.

---
