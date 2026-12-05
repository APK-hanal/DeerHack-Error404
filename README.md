# ⚡ Surplus Matcher — Kathmandu Valley Food Rescue Network

**Zero surplus wasted. Every meal routed.**

Surplus Matcher is a real-time food rescue web application built for **DeerHack School Edition 2026** by **Team Error404 (Uniglobe School and +2)**. It connects hotels, bakeries, restaurants, and banquet kitchens across Kathmandu and Lalitpur with verified orphanages, community kitchens, and relief shelters—routing fresh surplus food before it expires.

---

## 🎯 The Problem & Our Solution

Every day across the Kathmandu Valley, commercial kitchens and event venues discard safe, edible food while nearby children's shelters and community dining halls face daily food shortages. Traditional coordination relies on slow phone calls and manual spreadsheets, causing safe pickup windows to expire.

**Surplus Matcher** solves this with a live, role-verified dispatch workspace:
* **For Food Donors:** Drop an exact pickup pin on the Kathmandu Valley map, tag dietary/storage requirements, set a safe expiry countdown, and verify physical handovers with a 4-digit code.
* **For Food Receivers (Shelters & NGOs):** View active lots sorted by closest GPS road distance and estimated valley courier time, claim full or split portions, navigate via Google Maps, and download verified Food Rescue Certificates.

---

## ✨ Key Features

* **Live Kathmandu Valley Map & Public Transparency Radar:** Interactive Leaflet + OpenStreetMap map with a public read-only preview on `index.html` and live role-authenticated operations inside `app.html`.
* **Real-Time Multi-Screen Sync:** Powered by Supabase Realtime (`postgres_changes`), broadcasting new surplus posts, split claims, and pickup confirmations instantaneously across all connected devices without refreshing.
* **Kathmandu GPS Distance & ETA Sorting:** Calculates Haversine distance adjusted for Kathmandu road winding (`1.3×`) and average valley courier speed (`22 km/h`), automatically ranking active lots closest-first.
* **Live 1-Second Expiry Countdowns:** Ticking urgency badges (`EXPIRES IN ...`) turn red under 45 minutes and automatically lock/hide expired lots so unsafe food is never claimed.
* **Partial / Split-Lot Claims:** Smaller shelters can claim only the portions they need (e.g., `15` out of `30` portions), keeping the remaining quantity live on the map for other shelters.
* **Dietary, Allergen & Packaging Tags:** Supports `Vegetarian`, `Halal`, `Requires Refrigeration`, `Allergen: Nuts/Dairy`, and `Bring Own Containers`.
* **Anti-Spam & No-Show Protection:** Enforces 1 active claim per lot per receiver, a maximum of 3 active pending claims per shelter, automatic 45-minute stale claim expiry, and one-click claim release back to the live map.
* **4-Digit Handover Verification & Printable Certificates:** Physical pickups are confirmed via a 4-digit code exchange, updating live impact metrics (**Meals Rescued**, **Kilograms Saved**, **CO₂ Prevented**) and generating a printable **Food Rescue Certificate**.

---

## 🛠️ Tech Stack

| Layer | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend** | HTML5, Vanilla JavaScript (ES2022+), Tailwind CSS (CDN) | Zero-build static architecture (`index.html`, `login.html`, `app.html`, `config.js`) |
| **Typography** | Fontshare (`Cabinet Grotesk` & `Satoshi`) | High-contrast Neo-Brutalist headings and clean body typography |
| **Maps & Routing** | Leaflet.js (`v1.9.4`), OpenStreetMap, Browser Geolocation API, Google Maps Directions URL | Interactive Kathmandu map, live GPS pins, distance/ETA math, and turn-by-turn navigation |
| **Backend & Database** | Supabase (PostgreSQL, Auth, Row Level Security, Realtime) | Email-verified role authentication, relational tables, RLS security, and live WebSocket sync |
| **Demo Automation** | Python, Playwright, Edge-TTS, MoviePy (`make_demo_video.py`) | Automated 1080p browser walkthrough recording with synthesized narration |

---

## 📂 Project Structure

```text
├── index.html            # Public landing page, live transparency radar & role selection
├── login.html            # Email/password authentication & email confirmation gate
├── app.html              # Authenticated Donor & Receiver live rescue workspace
├── config.js             # Supabase project URL and public anon key configuration
├── logo.jpg              # Brand logo & browser tab favicon
├── make_demo_video.py    # Automated demo video & voiceover generator
└── README.md             # Project documentation & acknowledgments
