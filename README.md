# VYVRO SHOP OS (Phase 1)

Multi-store e-commerce platform by Vyvro Media Agency.

## Supabase
1. SQL Editor mein `supabase/01_foundation.sql` chalayein (ek baar).
2. Authentication > Sign In / Providers: "Allow new users to sign up" band karein.
3. Authentication > Users > Add user > Create new user ("Auto Confirm User" on) se apna account banayein.
4. SQL Editor mein apna email likhkar chalayein:
   `update public.profiles set is_super_admin = true where id = (select id from auth.users where email = 'AAPKA-EMAIL');`

## Cloudflare Pages
- Build command: `npm run build`
- Output directory: `dist`
- Environment variables: `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`

Secret / service_role key kabhi yahan mat daalein.
