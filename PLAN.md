# AYO'S WEARS — Project Status

## Implemented in the existing application

- Preserved the navy liquid-glass design system, responsive customer shell, catalogue, product details, cart, wishlist and device-local preview mode.
- Added Supabase customer registration, login, reset-password flow, profile management, logout and protected customer routes.
- Connected the storefront to live categories, products, announcements and store settings when Supabase is configured. Production does not silently substitute fixture catalogue data.
- Added customer-owned order history and detail/tracking views, with Row Level Security enforcing access to customer data.
- Added server-side order creation; current database prices and delivery fee determine the persisted totals.
- Added manual bank-transfer references and private proof uploads, administrator verification/rejection, signed proof viewing and payment/order status updates.
- Added administrator authentication/role checks, protected admin pages, live sales/order/customer data, catalogue/category operations, product availability/image upload, order status management and store settings.
- Added secure administrator invitations and revocation, with verified-email activation, protected primary administrator access, database role controls and server-side authorization.
- Added optional Resend and WhatsApp Cloud API order notifications. Provider status is reported honestly; credentials remain server-side.
- Added ordered Supabase migrations, Storage policies, Nitro/Vercel build configuration, `.env.example` and deployment documentation.
- Migrated responsive image URLs away from Netlify's image CDN, using Supabase Storage transformations for stored product images and original URLs for other assets. Updated SEO origins, and made robots.txt/sitemap.xml request-aware for deployment previews.
- Audited the migration sequence: the final migration now includes explicit grants, profile column-level updates, common query/FK indexes, and payment-specific proof upload paths. Instructions for applying a fresh schema from the Dashboard are in README.md.
- Verified `pnpm install --frozen-lockfile`, `pnpm typecheck` and `pnpm build` in the current environment. No deployment was performed.

## Still required before production

1. Apply all four migrations to the real Supabase project and verify them against that project's PostgreSQL/Auth/Storage configuration; no project credentials were available here.
2. Set `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` in local/Vercel environments. Set `VITE_SITE_URL` for the production canonical origin when needed. Create or verify `praisejahayodeji@gmail.com`; the administrator migration grants primary access only after email verification.
3. Configure Auth site/redirect URLs, email confirmation policy, real categories/products, delivery fee and bank-transfer account details.
4. If desired, configure Resend and/or WhatsApp Cloud API credentials; WhatsApp also needs a valid recipient and approved four-placeholder template. These providers were not connected or tested.
5. Complete authenticated end-to-end testing against configured services, including customer/admin authorization, payment-proof storage, provider delivery and mobile/keyboard flows. No credentials or live database were available for these checks.
6. The current administrator product editor changes product name/price and availability, creates/deletes products, and uploads photographs; editing every product field or removing individual photographs is not yet surfaced. Category creation/deletion is available. Notification provider delivery history is not persisted or shown in the admin UI.
7. An Auth user with payment-backed orders cannot currently be deleted because the payment-to-order foreign key restricts the cascade. Decide customer data retention/erasure before adding account deletion.

## Environment variables

See [.env.example](.env.example). Supabase public URL/anon key are browser build variables; the Supabase service-role key and optional Resend/WhatsApp credentials are server-only. Never prefix secrets with `VITE_`.

## Deployment

Vercel hosts the TanStack Start app through Nitro's Vercel preset: `NITRO_PRESET=vercel pnpm build` produces the Vercel Build Output API directory. The Vercel project should use Node 24 and that build command. Netlify configuration and function files remain in the repository for the legacy environment. Production deployment and cutover remain explicit operator actions and have not been performed.
