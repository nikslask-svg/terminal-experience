# Shared mode with login (Supabase)

The web version (`docs/`) can run in two modes:

- **Local** (default): data stays in each person's browser. No login.
- **Shared**: everyone signs in with their own email and password and sees the same data in real time. Every change records the person's name.

## Set up (about 10 minutes)

1. Create a free project at https://supabase.com (pick an EU region).
2. **SQL Editor** → paste `supabase/schema.sql` → Run. Then paste `supabase/seed.sql` → Run (demo data, optional).
3. **Authentication → Sign In / Providers → Email**: turn **off** "Allow new users to sign up". Access is then invite-only.
4. **Authentication → Users → Add user → Create new user**: enter the colleague's email and a password, tick "Auto Confirm User". Send them the site link and the password. They are asked for their display name on first sign-in.
5. **Project Settings → API**: copy the **Project URL** and the **anon public** key. Never use the `service_role` key.
6. On GitHub open `docs/config.js`, paste both values between the quotes, commit. The site updates in a minute or two.

The anon key is meant to be public. The data is protected by sign-in and the row-level-security policies in `schema.sql`.

## Notes

- Use dummy data only unless Compliance has approved the provider for real merchant data.
- To remove someone: Authentication → Users → delete.
- To go back to local mode, empty `docs/config.js`.
- Everyone who signs in can read and write all rows (no separate read-only role yet).
