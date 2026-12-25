# CHEFNAVI — Restaurant Coordinate Migration Plan (Phase 23.1)

**Current Production `/api/restaurants` Snapshot (`task-724`):**
- `CN-IND-01` (`CHEFNAVI Central Kitchen — Indiranagar`): `pickupLocation: { lat: null, lng: null }`
- `CN-KOR-02` (`CHEFNAVI Cloud Kitchen — Koramangala`): `pickupLocation: { lat: null, lng: null }`
- `CN-8901` (`chefsarathi`): `pickupLocation: { lat: null, lng: null }`, `geo: null`

---

## 1. Demo Restaurants (`CN-IND-01`, `CN-KOR-02`)
- **Staging Coordinates Verified:**
  - `CN-IND-01`: `{ lat: 11.0085, lng: 76.9510 }`, GeoJSON `[76.9510, 11.0085]` (RS Puram, Coimbatore)
  - `CN-KOR-02`: `{ lat: 11.0183, lng: 76.9685 }`, GeoJSON `[76.9685, 11.0183]` (Gandhipuram, Coimbatore)
- **Migration Rule (`scripts/migrate-delivery.js`):**
  - Only updates `CN-IND-01` and `CN-KOR-02` when both `geo` and `pickupLocation.lat`/`lng` are `null`.
  - Requires owner confirmation that these demo kitchens are intended to serve the Coimbatore demo region (or replacement with actual kitchen coordinates if they are real branches).

## 2. Real Restaurant (`CN-8901` — `chefsarathi`)
- **Strict Policy:** **NEVER** assign fabricated or demo coordinates to `CN-8901`.
- **Enforcement Already Active:**
  - `services/checkout.js:65-66` blocks checkout (`409`) for any restaurant without a valid `geo` or `pickupLocation`.
  - `services/dispatch.js:18` excludes orders without `pickupLocation.type: 'Point'` from 30 km rider discovery.
- **Required Owner Action:**
  - Log into the `chefsarathi` (`CN-8901`) **Restaurant Dashboard → Restaurant Profile** and pin/save its actual pickup entrance coordinates before accepting live orders.
