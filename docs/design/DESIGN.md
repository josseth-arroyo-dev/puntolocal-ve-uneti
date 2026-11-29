---
name: Modern Dual-Currency POS System
colors:
  surface: '#f8f9ff'
  surface-dim: '#cbdbf5'
  surface-bright: '#f8f9ff'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#eff4ff'
  surface-container: '#e5eeff'
  surface-container-high: '#dce9ff'
  surface-container-highest: '#d3e4fe'
  on-surface: '#0b1c30'
  on-surface-variant: '#464555'
  inverse-surface: '#213145'
  inverse-on-surface: '#eaf1ff'
  outline: '#777587'
  outline-variant: '#c7c4d8'
  surface-tint: '#4d44e3'
  primary: '#3525cd'
  on-primary: '#ffffff'
  primary-container: '#4f46e5'
  on-primary-container: '#dad7ff'
  inverse-primary: '#c3c0ff'
  secondary: '#006c49'
  on-secondary: '#ffffff'
  secondary-container: '#6cf8bb'
  on-secondary-container: '#00714d'
  tertiary: '#41485e'
  on-tertiary: '#ffffff'
  tertiary-container: '#586076'
  on-tertiary-container: '#d4dbf5'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#e2dfff'
  primary-fixed-dim: '#c3c0ff'
  on-primary-fixed: '#0f0069'
  on-primary-fixed-variant: '#3323cc'
  secondary-fixed: '#6ffbbe'
  secondary-fixed-dim: '#4edea3'
  on-secondary-fixed: '#002113'
  on-secondary-fixed-variant: '#005236'
  tertiary-fixed: '#dae2fd'
  tertiary-fixed-dim: '#bec6e0'
  on-tertiary-fixed: '#131b2e'
  on-tertiary-fixed-variant: '#3f465c'
  background: '#f8f9ff'
  on-background: '#0b1c30'
  surface-variant: '#d3e4fe'
typography:
  headline-xl:
    fontFamily: Inter
    fontSize: 30px
    fontWeight: '700'
    lineHeight: 38px
  headline-lg:
    fontFamily: Inter
    fontSize: 22px
    fontWeight: '700'
    lineHeight: 28px
  headline-md:
    fontFamily: Inter
    fontSize: 18px
    fontWeight: '600'
    lineHeight: 24px
  body-lg:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '500'
    lineHeight: 24px
  body-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  body-sm:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '400'
    lineHeight: 16px
  price-primary:
    fontFamily: Inter
    fontSize: 18px
    fontWeight: '700'
    lineHeight: 22px
  price-secondary:
    fontFamily: Inter
    fontSize: 13px
    fontWeight: '600'
    lineHeight: 18px
  code-sku:
    fontFamily: JetBrains Mono
    fontSize: 11px
    fontWeight: '500'
    lineHeight: 14px
  label-tag:
    fontFamily: Inter
    fontSize: 11px
    fontWeight: '600'
    lineHeight: 14px
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  gutter: 1rem
  gutter-lg: 1.5rem
  margin: 1.25rem
  margin-mobile: 0.75rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 0.75rem
  space-lg: 1rem
  space-xl: 1.5rem
---

## Brand & Style

This design system establishes a high-performance, ergonomic workspace engineered for fast-paced retail checkouts in dual-currency economies. It pairs the dependable architectural clarity of enterprise SaaS with the tactile, high-speed immediacy of modern point-of-sale terminals.

### Personality & Demeanor
- **Hyper-Legible & Confident:** Designed for cashiers and store managers operating under time pressure. Every financial number, currency unit, and rate badge has unambiguous visual precedence.
- **Modern Fintech Precision:** Balances a deep navy-slate command sidebar with airy, clean canvas surfaces. Contrast is deliberate and calculated to prevent cognitive fatigue during extended shifts.
- **Resilient & Trustworthy:** Built to handle split payments, offline states, and rapid currency conversions with clear status feedback and solid interactive affordances.

### Design Movement & Aesthetic
A synthesis of modern utility-first SaaS and flat terminal ergonomics:
- Flat, clean structural planes with fine 1px tonal borders (`#E2E8F0`).
- Vibrant indigo primary interaction anchors (`#4F46E5`), balanced with emerald transaction cues (`#10B981`) and warning accents (`#F59E0B`).
- Compact, information-dense interactive tiles designed for quick scanning, rapid mouse clicks, or touch taps.

## Colors

The palette is engineered to support fast, error-free financial processing in a dual-currency (VES / USD) workflow:

- **Primary (`#4F46E5`):** Electric indigo used for active navigational states, focus rings, primary action triggers, and primary currency badge rings.
- **Secondary (`#10B981`):** Emerald green used for cash transaction approvals, receipt generation buttons, successful checkout confirmations, and in-stock badges.
- **Tertiary (`#0F172A`):** Deep navy slate providing an anchor for the persistent navigation sidebar and high-emphasis checkout summary panels.
- **Neutral (`#64748B`):** Cool slate spectrum spanning soft background tints (`#F8FAFC`), structural dividers (`#E2E8F0`), secondary item labels (`#64748B`), and high-contrast text (`#0F172A`).

### Functional Accent Colors
- **Rate & Mode Accents:**
  - **BCV Rate Tint:** Light violet tint (`#EEF2FF`) with purple-indigo text (`#4338CA`) for reference rate indicators.
  - **Fijo Bs Tag:** Light cyan-mint tint (`#ECFDF5`) with deep emerald text (`#065F46`).
  - **Low Stock Warning:** Soft amber tint (`#FEF3C7`) with warm dark amber text (`#92400E`).
  - **Offline Indicator:** Light emerald pill (`#ECFDF5`) with subtle border (`#A7F3D0`) for connectivity assurance.

## Typography

The typography leverages **Inter** for user interface elements, combined with **JetBrains Mono** for alphanumeric identifiers such as SKUs, order tokens, and tabular receipt calculations.

- **Tabular Figures:** All numeric displays (pricing, quantities, tax calculations, exchange conversions) must strictly utilize tabular lining figures (`font-variant-numeric: tabular-nums`) to ensure vertical decimal alignment across carts and inventory grids.
- **Price Dual-Display:**
  - **Primary Amount (VES):** Displayed in `price-primary` (18px, bold, `#0F172A`).
  - **Referential Amount (USD):** Displayed directly below in `price-secondary` (13px, semibold, `#4F46E5`).
- **Identifier Hierarchy:** SKUs and reference codes use `code-sku` in uppercase with subtle letter-spacing for rapid visual barcode matching.

## Layout & Spacing

The interface implements a high-efficiency dashboard layout optimized for horizontal widescreen displays commonly found in POS terminals, with fluid responsive fallbacks:

### Layout Shell Structure
- **Persistent Command Sidebar:** Fixed width of `240px` (collapsible to `64px` icon-only mode on compact screens) styled with dark slate background (`#0F172A`).
- **Main Terminal Workspace:** Fluid area comprising:
  - **Top Operational Utility Bar:** Exchange rate banner, connectivity indicator, and user session profile.
  - **Catalog & Search Region:** Flexible grid taking roughly 60–65% of horizontal space, featuring a 2 to 3-column product tile arrangement.
  - **Checkout / Cart Dock:** Sticky right-hand billing container occupying 35–40% width (`min-width: 360px`, `max-width: 440px`), keeping payment methods and running balances persistently visible without scrolling.

### Breakpoints & Adaptations
- **Desktop / POS Station (≥1280px):** Full 3-column catalog grid + sticky checkout drawer + full sidebar.
- **Tablet / Countertop Tablet (768px–1279px):** Icon-only sidebar, 2-column catalog grid, stacked or sliding bottom-sheet cart drawer.
- **Mobile Handheld (<768px):** Single-column item flow with floating bottom bar showing item count, total VES, and quick-checkout tap action.

## Elevation & Depth

This system avoids heavy, distracting shadows, preferring **tonal surface separation** with ultra-subtle ambient definition to maintain crisp screen legibility under overhead retail lighting:

- **Surface Base (Level 0):** `#F8FAFC` — Neutral canvas tone that reduces eye strain compared to pure white.
- **Interactive Cards & Panels (Level 1):** `#FFFFFF` — Crisp pure white container surfaces bounded by a refined 1px border (`#E2E8F0`).
- **Hover & Tap Lift:** Card borders shift to `#CBD5E1` with a delicate ambient shadow (`0 2px 8px -2px rgba(15, 23, 42, 0.06)`).
- **Sticky Billing Panel & Active Focus:** Surrounded by a low-intensity drop shadow (`0 4px 16px -4px rgba(15, 23, 42, 0.08)`) and high-contrast border delineations.
- **Dark Inset Panels:** Checkout totals use `#0F172A` with contrasting white and indigo typography to draw immediate eye focus to total amounts due.

## Shapes

The design uses balanced, modern geometry to feel friendly yet disciplined:

- **Base Radius (0.5rem / 8px):** Applied to product cards, text input fields, dropdown triggers, and standard action buttons.
- **Card Radius (0.75rem / 12px):** Applied to major structural containers (search bar containers, checkout ledger card, billing modules).
- **Pill Radius (Full / 9999px):** Strictly reserved for dynamic status badges (e.g., `Tasa BCV`, `Fijo Bs`, `Disponible`, `Bajo Stock`, and connectivity status pills).

## Components

### 1. Product Grid Cards
- **Container:** Pure white card, 1px border `#E2E8F0`, 8px padding, 12px corner radius.
- **Header Row:** Alphanumeric SKU (`JetBrains Mono`, 11px, `#64748B`) aligned with currency badge (`Fijo Bs` or `BCV`).
- **Body:** Item title in 14px bold (`#0F172A`), category descriptor in 12px neutral (`#64748B`).
- **Footer Row:** Dual pricing left-aligned (Bolívares in bold 16px `#0F172A`, USD in semibold 13px `#4F46E5`). Right-aligned inventory status badge and stock counter.

### 2. Status Chips & Currency Badges
- **Fijo Bs:** Border `#A7F3D0`, background `#ECFDF5`, text `#065F46`, font-size 11px semibold.
- **BCV Tag:** Border `#C7D2FE`, background `#EEF2FF`, text `#4338CA`, font-size 11px semibold.
- **Stock Indicators:**
  - *Disponible:* Subtle mint badge text `#059669`, background `#ECFDF5`.
  - *Bajo Stock:* Subtle amber badge text `#B45309`, background `#FEF3C7`.

### 3. POS Terminal Summary Card (Totals Box)
- **Background:** High-contrast solid navy `#0F172A` with 8px radius and 16px padding.
- **Bolívar Total:** Primary display in 24px bold `#FFFFFF`.
- **Referential USD Total:** Secondary display in 16px semibold `#818CF8`.

### 4. Primary Transaction Button
- **Style:** Emerald gradient/fill (`#10B981`), full-width, 48px height for rapid touch actuation.
- **Text:** 14px bold `#FFFFFF` accompanied by an inline status icon (e.g., check-circle or print-receipt icon).
- **Hover/Active:** Background `#059669`, slight scale-down click feedback.

### 5. Input Fields & Dropdowns
- **Height:** 40px for standard inputs; 48px for barcode/quick-search inputs.
- **Border:** 1px solid `#CBD5E1`, background `#FFFFFF`. Focus ring: 2px solid `#4F46E5` with `#EEF2FF` outer glow.
- **Helper Shortcuts:** Integrated quick-action links (e.g., "Completar saldo" in `#4F46E5`).