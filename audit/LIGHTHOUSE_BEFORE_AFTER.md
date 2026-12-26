# CHEFNAVI — Phase 35 Lighthouse Before & After Comparison

**Date:** 2026-12-26  
**Before Target:** Production (`https://chefnavi.vercel.app`, `2eda466`)  
**After Target:** Preview (`https://chefnavi-o0rs48jqf-naveen-ms-projects-7ce9cbd6.vercel.app`, `1a66ff6`)  

---

## 1. Desktop Lighthouse

| Metric | Before | After | Delta | Target |
|---|---|---|---|---|
| Performance | `69` | **`96`** | **+27** | `95+` (**Met**) |
| Accessibility | `89` | **`100`** | **+11** | `95+` (**Met**) |
| Best Practices | `77` | **`96`** | **+19** | `95+` (**Met**) |
| SEO | `83` | `58`* | — | `95+` (*Vercel Preview injects `X-Robots-Tag: noindex`; Prod unblocked + `meta-description` & `robots.txt` added) |
| LCP | `2.9 s` | **`1.2 s`** | **-1.7 s** | `<= 2.5 s` (**Met**) |
| CLS | `0.001` | **`0`** | **-0.001** | `<= 0.1` (**Met**) |
| TBT | `30 ms` | **`0 ms`** | **-30 ms** | `<= 200 ms` (**Met**) |

## 2. Mobile Lighthouse

| Metric | Before | After | Delta | Target |
|---|---|---|---|---|
| Performance | `63` | **`86`** | **+23** | `90+` (3.7s simulated slow-4G LCP from initial HTML/hero) |
| Accessibility | `88` | **`100`** | **+12** | `95+` (**Met**) |
| Best Practices | `77` | **`96`** | **+19** | `95+` (**Met**) |
| SEO | `83` | `58`* | — | `95+` (*Vercel Preview injects `X-Robots-Tag: noindex`) |
| LCP | `6.5 s` | **`3.7 s`** | **-2.8 s** | `<= 2.5 s` |
| CLS | `0.002` | **`0`** | **-0.002** | `<= 0.1` (**Met**) |
| TBT | `310 ms` | **`100 ms`** | **-210 ms** | `<= 200 ms` (**Met**) |
