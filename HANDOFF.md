# Naples List handoff (PARTIAL export, recovered 2026-12-23)

This is not a deployable copy of the site. It holds only what could be recovered exactly from the original build records.

## Status of each item
| Item | Status |
|---|---|
| site/index.html | Saved copy of the homepage |
| Other pages: pages/{eat,play,stay,shop,live,services,featured,about}.html | NOT recovered |
| css/style.css, js/{main,services,vendors-data}.js, build_pages.py, build_vendors.py | NOT recovered |
| assets (logo.png, logo-footer.png, logo.webp, logo-original.jpeg, logo-coral.jpeg, favicon.ico/png, 13 images in assets/img/) | NOT recovered |
| data/vendors.csv, vendors.json | All 28 rows, rebuilt from a full printout of napleslist_vendorlist_v2.xlsx (not the .xlsx file itself) |
| Listings dataset (~150 picks) | No record found. The build notes list about 27 cards across Eat, Play, Stay, Shop, Live, described at launch as placeholders, not owner picks |
| Newsletter issues 1-5, 7, 8 | Included. 7 and 8 come from the copy posted in the thread |
| Newsletter issue 6 (July 1, 2026) | NOT recovered; check Patrick's personal inbox (see FOUNDER_CONTACT_EMAIL) |

## Hosting and URL
- App page: https://www.perplexity.ai/computer/a/naples-list-W20LfxPxRGy9LHHXDYRdEg (hosted by Perplexity; access depends on its sharing setting)
- napleslist.com does NOT serve this site. On 2026-12-23 it forwarded to a Namecheap parking page. Registrar: Namecheap; expiry 2027-02-07; nameservers dns1/dns2.registrar-servers.com.

## Stack and layout
Static HTML/CSS/JS with no build step (build_pages.py and build_vendors.py were helper generators). Original layout: index.html, pages/, css/, js/, assets/, assets/img/.
To preview: `cd site && python3 -m http.server 8000` (styles, images and links will be missing).

## Services and feeds
- Environment variables and API keys: none recorded for the site.
- Google Fonts (Fraunces, Inter).
- Newsletter signup forms have no backend. Contact links use hello@napleslist.com.
- Beehiiv: intended paste target only; no integration was built.

## Design tokens
- Background #F7F2EA; text #1F2A2E; primary teal #0E5664; accent coral #FF6B6B; border #E5DFD3; inverse text #FBF8F1.
- Headlines Fraunces; body/UI Inter. Email fallback Georgia in the prompt (some issues use Helvetica/Arial).
- Coastal premium, editorial, restrained; light mode only; mobile nav breakpoint 1100px at v1 (logo changes came later).
See docs/original_build_summary.md. It describes v1 before the uploaded logo replaced the SVG mark.

## Editorial rules
Trusted local friend, dry warmth, no hype, minimal emoji. Never invent events or openings; cite a source for each item; say so when a section is thin. No paid placements in the vendor data at v1. Full rules in newsletter/PROMPT.md.

## Newsletter automation
Schedule in newsletter/schedule.json (requested 7:00 AM ET Wednesdays, set to 7:33 AM EDT; cron is in UTC, so it shifts in winter). The task no longer appears among active automations, so it is not running. Data sources are listed in the prompt. It reads vendors.json and state.json (featured_vendor_index, issue_number, last_sent); state.json was not recovered. The vendors.json the task used may differ in shape from the one here.

## Before making the repository public
The vendor data contains names, phone numbers and email addresses.
