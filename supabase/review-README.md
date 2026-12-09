# Review Desk with real logins and roles

Page: `docs/review/` (GitHub Pages: `.../terminal-experience/review/`).

Two modes:

- **Demo** (default, `docs/review/config.js` empty): data stays in this browser. A footer lets you switch between demo identities: QA, Supervisor and three analysts. No real login.
- **Real logins** (Supabase): every person signs in with their own email and password. The role decides what they can do, and the database enforces it.

| Role | Sees | Can do |
|---|---|---|
| analyst | only their own evaluations and PDFs | acknowledge and reply |
| supervisor | everything | read only |
| qa | everything | create and edit evaluations, upload PDFs |

## Set up (about 15 minutes)

1. Create a project at https://supabase.com (EU region).
2. SQL Editor → paste `supabase/review-schema.sql` → Run.
3. Authentication → Sign In / Providers → Email: turn **off** "Allow new users to sign up".
4. Authentication → Users → Add user → Create new user (email, password, tick Auto Confirm). Do this for every QA, supervisor and analyst, and send each person the page link and their password.
5. Everyone is an analyst by default. Promote QA and supervisors in SQL Editor:
   `update rd_profiles set role = 'qa' where id = (select id from auth.users where email = 'name@company.com');`
   (use `'supervisor'` for supervisors). The profile row appears after the person signs in once and enters their name.
6. Project Settings → API: copy the **Project URL** and the **anon public** key (never `service_role`) into `docs/review/config.js`, commit.

## Notes

- Real employee evaluations are personal data: get HR/DPO approval and a Supabase region and DPA that Compliance accepts before using real data.
- PDFs are stored in a private bucket and opened through short-lived signed links.
- Removing a person: Authentication → Users → delete.
