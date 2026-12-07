# AYO'S WEARS — Build Plan

## Done
1. **Design system** — navy liquid-glass tokens, dark and white themes saved across visits, generated fashion photography, CDN-optimised images.
2. **Entry page** — brand presentation with only "Login as Customer" and "Login as Administrator".
3. **Auth screens (UI)** — customer sign-in, registration (name, email, phone, password), forgot and reset password, administrator login. These currently use a session stored on the device.
4. **Customer shell** — sticky glass header, mobile tab bar, notifications menu, profile menu, announcement bar.
5. **Customer home** — welcome, promo banner, featured collections, new arrivals, popular, recommended, recently added, notifications.
6. **Catalogue** — search, collection/category chips, price slider, sorting.
7. **Cart and wishlist state** — saved on the device, with totals and delivery fee (`src/lib/store.tsx`).

## Remaining
8. Product detail page `/shop/product/$slug` (gallery, size/style pickers).
9. Cart `/shop/cart`, checkout `/shop/checkout`, success/failure pages with the WhatsApp measurements button.
10. My Orders (timeline via `OrderTimeline`), Wishlist, Notifications, Profile pages.
11. Supabase: schema for all 13 tables, RLS policies, storage bucket, auth with email confirmation turned off, documented one-time admin setup (`profiles.role = 'admin'`, which customers can't change).
12. Replace `src/data/fixtures.ts` with Supabase queries.
13. Paystack: Netlify Functions for initialise, verify and webhook (signature check, idempotent), server-side price calculation.
14. Admin console `/admin/*`: overview with charts, products, categories, orders, customers, CMS, payments, delivery, settings.
15. Sitemap update, end-to-end testing against the 22-item checklist.
