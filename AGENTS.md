# AGENTS.md — AYO'S WEARS

Read **PLAN.md** first. It lists what is done and the next milestones.

## Architecture
- TanStack Start file routes live in `src/routes/`. `/` is the entry page, `/login` and `/reset-password` are customer auth, `/admin/login` is administrator login, and `/shop/*` is the customer dashboard (layout in `routes/shop.tsx`).
- `src/data/fixtures.ts` holds STUB data that mirrors the planned Supabase tables. Swap the accessors at the bottom of the file for real queries. Never hardcode prices or WhatsApp numbers elsewhere.
- `src/lib/store.tsx` holds cart, wishlist, preview session, notification read-state and toasts, saved on the device under `ayos-store-v1`.
- `src/lib/theme.tsx` sets `data-theme` on `<html>` before paint and saves the choice under `ayos-theme`.
- `src/lib/format.ts` has the Naira formatter and the `img()` helper for Netlify Image CDN URLs. Use `<Photo>` for images.
- `src/lib/seo.ts` provides a `seo()` helper for page heads. Mark private pages `noindex`.

## Conventions
- The design classes (`.glass`, `.btn-primary`, `.btn-glass`, `.icon-btn`, `.field`, `.chip`, `.eyebrow`, `.display`) are defined in `src/styles.css` inside `@layer components`, so Tailwind utilities can override them. Use CSS variables (`--accent`, `--text`, `--muted`), never fixed colours that only suit one theme.
- Only two roles exist: customer and administrator. No tailor role, and no public admin registration.
- Secrets (Paystack secret, Supabase service role) stay server-side in Netlify Functions. Calculate prices on the server.
