# Design System Master File — TapReview Suite

**Brand Positioning:** Modular Agency Operating Suite (QR & NFC Review Standees · 3-Page UPI PDF Invoices · Client Jobs & Revenue · Extensible Studio Modules)
**Visual Reference (`image_a14541.jpg`):** Soft alabaster workspace framed on mist gray, crisp white cards, elevated stone timeline sheet, matte charcoal spotlight panels with champagne rings, paired Warm Sand & Powder Blue semantic tiles, and a light white vertical icon rail.

---

## 1. Three-Layer Token System (`Primitive → Semantic → Component`)

| Role | CSS Variable | Value | Usage |
| :--- | :--- | :--- | :--- |
| Mist Backdrop | `--color-backdrop` | `#E4E6E5` | Outer stage surround |
| Alabaster Workspace | `--color-background` | `#F4F5F4` | Main rounded app frame |
| Pure Sheet Surface | `--color-surface` | `#FFFFFF` | Cards, forms, tables, icon rail, modals |
| Elevated Stone Sheet | `--color-surface-sheet` | `#EAECEB` | Right timeline/summary drawers & print stages |
| Recessed Control | `--color-surface-muted` | `#F4F5F4` | Form inputs, filter wells |
| Hairline Rule | `--color-border` | `#E6E8E7` | Crisp `1px` borders (`#D0D3D1` hover) |
| Ink Primary | `--color-foreground` | `#151617` | High-contrast headings, figures, labels |
| Ink Graphite | `--color-muted-foreground` | `#6A6D6B` | Secondary captions, metadata |
| Matte Charcoal CTA | `--color-charcoal` | `#212224` | Primary action pills, spotlight dark panels |
| Warm Sand Fill | `--color-sand` | `#F5E0C0` | Active rail indicator, advance/collected tiles |
| Warm Champagne Ring | `--color-champagne` | `#D9C096` | Progress rings & subtle badge accent on dark |
| Powder Blue Fill | `--color-powder` | `#D6E2FA` | Balance due / preview status / category accents |
| Settled Mineral Teal | `--color-settled` | `#0F766E` | Paid & active routing indicators |

---

## 2. Typography & Motion Spec

- **Headings:** `Plus Jakarta Sans` (`500`, `600`, `700`, `800`, `-0.03em` tracking)
- **Body UI:** `Plus Jakarta Sans` (`400`, `500`, `600`, `1.5` line-height)
- **Tabular Data:** `JetBrains Mono` (`400`, `500`, `600`) for invoice codes, INR currency, and `/slug` links
- **Motion Stack:**
  - Single RAF loop: `gsap.ticker` driving `Lenis` (`lerp: 0.14`, `smoothWheel: true`) synced via `lenis.on("scroll", ScrollTrigger.update)` and `gsap.ticker.lagSmoothing(0)`.
  - React scoping: `useGSAP` (`@gsap/react`) + `gsap.matchMedia()` separating desktop (`>=1024px`) vs mobile (`<1024px`) and respecting `(prefers-reduced-motion: reduce)`.
  - GPU-only `transform` & `opacity` transitions, automatic `clearProps: "transform,opacity"`, `ScrollTrigger.refresh()` after route/tab/layout updates, and zero hidden `opacity: 0` states at rest.
