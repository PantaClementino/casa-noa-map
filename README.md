# Casa Noa Jávea — Interactive 3D & Aerial Villa Map

Interactive browser-based **3D architectural estate map (Three.js / WebGL)** and **HD Aerial Photo Map** for **Casa Noa Jávea** ([www.casanoajavea.com](https://www.casanoajavea.com)), built for guests in **English (`EN`)**, **Español (`ES`)**, **Deutsch (`DE`)**, and **Nederlands (`NL`)**.

## Features
- **Interactive 3D Villa Model** with 360° orbit/zoom controls, animated saltwater pool, draped terrace curtains, arched palm fronds, citrus groves, and **Daylight / Golden Hour** sunset lighting toggle.
- **HD Aerial Estate Map** with all 13 calibrated interactive markers matching the real estate layout.
- **Multilingual (`EN` / `ES` / `DE` / `NL`)** with URL parameter support (`?lang=en|es|de|nl`).
- **Guided Estate Tour** (13 stops with smooth camera transitions) and **Whole Villa (Villa Deluxe · 14 guests)** overview modal.
- **100% Static** — deploy directly to Cloudflare Pages, Vercel, Netlify, or any static web server (no build step required).

## Local Preview
```bash
python3 -m http.server 8000
# Open http://localhost:8000 (or ?lang=es, ?lang=de, ?lang=nl)
```
