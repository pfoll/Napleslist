# Naples List — v1 Build Summary

**Project path:** `/home/user/workspace/napleslist`
**Deployed:** Yes (static HTML/CSS/JS bundle, no build step)
**Deploy args (for parent to re-run so it surfaces as a component):**
`deploy_website(project_path="/home/user/workspace/napleslist", site_name="Naples List", entry_point="index.html")`

> Note: This subagent deployed the site to verify it works. The **parent agent must call `deploy_website` itself with the same arguments** for the site to appear as a component in the main chat.

---

## What was built

A curated local directory and guide for Naples, Florida — "The locals' guide to Naples, Florida." Multi-page static site, mobile-first (375 → 2560px), light mode only for v1.

### Pages (10 HTML files)
| Page | File | Notes |
|------|------|-------|
| Home | `index.html` | Editorial serif hero (Naples Pier/Gulf sunset), 7-card magazine category grid (Eat/Play/Stay/Shop/Live/Services/Events, one feature card spans 2 cols), Editor's Picks row (3), Why Naples List (3 value props), The Weekly List newsletter signup, footer |
| Services | `pages/services.html` | **Real data, 28 vendors.** Hero strip + intro, sticky horizontal-scroll filter chips, vanilla-JS filtering, vendor cards (serif name, coral tag chips, italic quote notes, tel:/mailto:/website contact rows), submit-a-vendor mailto CTA |
| Eat | `pages/eat.html` | ~6 listing cards |
| Play | `pages/play.html` | ~6 listing cards |
| Stay | `pages/stay.html` | 5 cards (resorts/boutique hotels) |
| Shop | `pages/shop.html` | 5 cards (Fifth Ave South, Third Street South, Waterside, Mercato, Venetian Bay) |
| Live | `pages/live.html` | 5 cards (realtor, home watch — links to real vendor, concierge, designer, property mgmt) |
| Featured | `pages/featured.html` | Intro $99/mo (founding rate, first 10 vendors, coral flag) + Standard $199/mo pricing, value props, mailto apply CTAs |
| About | `pages/about.html` | Editorial about copy + The Weekly List newsletter signup + contact CTA |

### Services data — categorization
28 vendors from `napleslist_vendors.json`, processed via `build_vendors.py` → `js/vendors-data.js` (`window.NAPLES_VENDORS`). Raw services consolidated into **13 filter categories**:
All, HVAC & AC, Plumbing, Pool, Lawn & Tree, Cleaning, Roofing, Painting, Handyman, Power Washing, Solar, Screen & Gutter, Home Watch.

Counts: HVAC & AC 8, Handyman 5, Lawn & Tree 4, Cleaning/Plumbing/Pool 3 each, Power Washing/Painting/Screen & Gutter 2 each, Roofing/Solar/Home Watch 1 each. Vendors sorted featured-first then alphabetical (none featured yet; gold ribbon styling is ready).

---

## Design system

- **Palette:** Background warm cream `#F7F2EA`; surface lighter cream; text deep ink `#1F2A2E`; primary deep ocean teal `#0E5664` (links/CTAs); accent coral `#FF6B6B` (tags/highlights/hover); borders soft warm gray `#E5DFD3`. Text-inverse cream `#FBF8F1`.
- **Typography:** Headlines = **Fraunces** (refined serif, optical-size + italic axes); body/UI = **Inter**. Both via Google Fonts CDN. Italic serif used for tagline/accents.
- **Logo:** Original JPEG (`assets/logo.webp`, optimized) plus a clean inline **SVG palm-mark** (teal rounded rect + coral palm fronds) used in header, footer (coral), and favicon (data-URI SVG).
- **Vibe:** Coastal premium / The Scout Guide × boutique hotel — elevated, editorial, restrained.

### Tech
- Static HTML/CSS/JS, no build step. `css/style.css` (design tokens + components), `js/main.js` (nav toggle, scroll reveal, newsletter no-op), `js/services.js` (vendor render + filtering), `js/vendors-data.js` (data).
- All external links `target="_blank" rel="noopener noreferrer"`.
- Sticky header (logo + nav), mobile hamburger nav (breakpoint 1100px).
- Newsletter forms: no backend — JS shows "Subscribed ✓" then resets. Mailto CTAs to `hello@napleslist.com`.
- **13 generated coastal-premium images** (gpt_image_2 → WebP, ~2.1MB total): hero-pier, hero-beach, cat-eat/play/stay/shop/live/services/events, pick-boat, pick-restaurant, card-inn, card-garden. No placeholders or stock URLs.

---

## QA performed (Playwright, desktop 1280 + mobile 390)

- All 10 pages screenshotted and visually reviewed at desktop and mobile.
- Mobile hamburger nav: opens (data-open=true) and closes (false) correctly; full-width CTA legible.
- Services filtering verified on mobile: HVAC & AC chip → 8 vendors, count label updates, active chip highlighted.
- Newsletter no-op handler verified ("Subscribed ✓").
- No horizontal page overflow (body scrollWidth == clientWidth at 390); filter chip strip scrolls horizontally as designed.

### Bugs found & fixed during QA
1. **Hero ghost button illegible** — "Apply to be Featured" on `pages/featured.html` had teal text/border on the dark hero. Added `.page-hero .btn--ghost` light variant (white text, translucent fill).
2. **Header CTA low contrast (sitewide)** — "Get Featured" button rendered deep-ink text on teal because `.nav a` (class+element) overrode `.btn--primary`. Added `.nav .btn--primary { color: var(--color-text-inverse) }`. Now crisp cream-on-teal on every page.

---

## Source data
Vendor data: `/home/user/workspace/napleslist_vendors.json` (28 vendors). No paid placements — locals' favorites only.

## Git
Repo initialized; committed after QA fixes ("QA fixes: hero ghost button + header CTA contrast"). Working tree clean.

