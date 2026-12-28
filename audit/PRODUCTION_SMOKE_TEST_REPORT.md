# CHEFNAVI — Production Smoke Test Report

**Target:** https://chefnavi.vercel.app (`dpl_AX1awCWYpVAYeWLLHxiUQFB641HU`, `main` @ `964dee6`)  
**Date:** 2026-12-26  

---

## 1. HTTP & API Health Checks

| Endpoint / Route | Result | Observed Response | Status |
|---|---|---|---|
| `GET /` | `200` | `text/html; charset=utf-8` (`html_len=1123`) | **PASS** |
| `GET /api/health` | `200` | `{"status":"ok","service":"CHEFNAVI API","db":"disconnected",...}` (liveness) | **PASS** |
| `GET /api/health/ready` (cold start) | `503` -> `200` | Initial cold-start `503` (`db: disconnected`), subsequent warm checks `200 {"status":"ready","db":"connected"}` | **PASS** (note cold-start warmup) |
| `GET /api/restaurants` | `200` | `{"restaurants":[]}` | **PASS** |
| `GET /api/dishes` | `200` | `{"dishes":[],"count":0}` | **PASS** |

---

## 2. Desktop (`1280x800`) & Mobile (`390x844`) UI Verification (`task-982`)

| Check | Result | Status |
|---|---|---|
| Title & Empty Catalog Render | `CHEFNAVI — Chef-Curated Food Delivery`, `0` broken images | **PASS** |
| Guest Cart Button & Drawer | Visible and opens cart drawer | **PASS** |
| `/admin` Route | Renders `CHEFNAVI Admin` login form | **PASS** |
| `/delivery` Route | Renders Delivery Partner portal login | **PASS** |
| `/restaurant` Route | Renders Restaurant Partner portal login | **PASS** |
| `/nonexistent-route-check` | Renders 404 fallback | **PASS** |
| Mobile (`390x844`) Layout | `mobileOverflow: false`, hamburger menu visible | **PASS** |
| Browser Errors & Sockets | `consoleErrs: 0`, `pageErrs: 0`, `failedReqs5xx: 0`, `socketReqs: 0` | **PASS** |
| Vercel Deployment Events | `25` deployment events inspected, `0` error messages | **PASS** |
