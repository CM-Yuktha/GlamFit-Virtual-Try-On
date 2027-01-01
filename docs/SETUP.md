# Local setup and deployment

## 1. Connect a Supabase project

1. Create a project at <https://supabase.com/dashboard>.
2. Open the project's **Connect** dialog or **Settings → API**.
3. Copy the **Project URL** and **publishable key** into `.env.local`:

   ```dotenv
   NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT.supabase.co
   NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_KEY
   ML_SERVICE_URL=http://127.0.0.1:8000
   HUGGINGFACE_TOKEN=YOUR_HUGGINGFACE_TOKEN
   ```

   Preserve any existing ML/Hugging Face settings. Use the publishable key, not a service-role/secret key. The browser uses this key with each user's session; database and storage policies enforce ownership.

4. In Supabase **SQL Editor**, run `supabase/migrations/202612040001_saved_looks.sql` once. Alternatively, link the project with the Supabase CLI and run `supabase db push`.
5. Check that the `looks` table and **private** `looks` bucket exist. The migration includes all required read, insert, and delete policies.

## 2. Configure email authentication

In **Authentication → Providers**, enable email/password and email confirmation. Set the minimum password length to at least 8.

In **Authentication → URL Configuration**:

- Local Site URL: `http://localhost:3000`
- Allowed redirect URLs: `http://localhost:3000/auth/callback**`
- Add the equivalent HTTPS callback URL for your deployed site.

Use a single origin consistently while developing; `localhost` and `127.0.0.1` have different cookies.

### Email templates (recommended for cross-device links)

Under **Authentication → Email Templates**, change the confirmation link in **Confirm signup** to:

```html
<a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=signup"
  >Confirm your GlamFit email</a
>
```

Change the link in **Reset password** to:

```html
<a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery"
  >Reset your GlamFit password</a
>
```

The `/auth/confirm` route verifies the token and creates the session, including when the email opens on another device. The standard `/auth/callback` PKCE flow is also supported for default Supabase links opened in the initiating browser. Expired links return to a recoverable account screen.

For a public portfolio demo, configure your own SMTP provider in Supabase so visitors can receive verification/recovery emails. The built-in email sender has delivery and recipient restrictions.

## 3. Install the makeup service

MediaPipe is pinned to **0.10.21**, the last release that provides the legacy solution API used by GlamFit, and is tested on **Python 3.11**.

Windows PowerShell, from the project folder:

```powershell
py -3.11 -m venv venv
venv\Scripts\python.exe -m pip install -r ml-service/requirements.txt
```

macOS/Linux:

```bash
python3.11 -m venv venv
venv/bin/python -m pip install -r ml-service/requirements.txt
```

If `venv` already exists, install its requirements directly. `npm run dev:ml` automatically uses the project virtual environment; `PYTHON_PATH` can override the interpreter. It loads the same development environment files as Next.js and binds to loopback.

## 4. Run

```bash
npm install
npm run dev
```

This starts Next.js and the makeup service together. For a local HTTP URL such as `http://localhost:8000` or `http://127.0.0.1:8000`, the launcher checks `/health` and reuses an existing GlamFit service or starts one on the configured port. External URLs use the configured service directly. `npm run dev:all` remains an alias. Use `npm run dev:web` for Next.js alone.

Open <http://localhost:3000>. Create an account, confirm the email, sign in, and try a well-lit frontal photo in the makeup studio. Save a generated result, reopen **My looks**, and try its comparison/download actions. The wardrobe studio also needs the Hugging Face Space to be available.

For live account isolation verification, sign into a second account: the first account's rows and private images should not be accessible. This verifies the deployed SQL policies rather than the local browser-test fixture.

## 5. Deploy a portfolio demo

### Next.js

- Deploy to a Node-compatible Next.js host such as Vercel.
- Add the same Supabase environment variables and a Hugging Face token in the host's environment settings.
- Use the remote makeup-service URL for `ML_SERVICE_URL`.
- Set the Supabase Site URL to the public HTTPS site and allow its callback URL.
- The clothes handler declares `maxDuration = 120`; select a hosting configuration that supports that runtime duration and image request sizes. Platform-level body/time limits can be lower than application limits.

### FastAPI

Run the Python service on a Python/container host with sufficient memory for MediaPipe. `ml-service/Dockerfile` is included.

```bash
docker build -t glamfit-ml ml-service
docker run --rm -p 8000:8000 -e ML_SERVICE_API_KEY=YOUR_RANDOM_SERVICE_KEY glamfit-ml
```

Set **the same random `ML_SERVICE_API_KEY`** on the Python host and Next.js host. Next.js supplies it using `X-API-Key`; the Python service rejects missing/mismatched keys when it is configured. This key is server-only. The health endpoint remains available without it. Host the service behind HTTPS or a private network.

## Troubleshooting

| Symptom                           | Check                                                                                      |
| --------------------------------- | ------------------------------------------------------------------------------------------ |
| Sign-in page shows setup guidance | Both `NEXT_PUBLIC_SUPABASE_*` values are set; restart Next.js after editing.               |
| Email never arrives               | Supabase email settings, SMTP, recipient restrictions, spam folder.                        |
| Link expired / recovery fails     | Request a fresh link; check Site URL, templates, and redirect allowlist.                   |
| Saving a look fails               | Migration ran; bucket is private and named `looks`; policies exist; user session is valid. |
| Makeup studio is offline          | Check `/health` at `ML_SERVICE_URL`. Locally, start `npm run dev:ml`, then retry.          |
| No face detected                  | Use a clear frontal face with even lighting, minimal occlusion, and one person.            |
| Wardrobe model is unavailable     | Check the public Space, token access, queue/GPU limits; retry without re-uploading.        |
| Camera does not open              | Allow browser camera access; use HTTPS or localhost; upload is also supported.             |
| Old saved makeup history          | Existing localStorage is untouched. New saves go to the authenticated cloud lookbook.      |

See `docs/ARCHITECTURE.md` for the component and data boundaries.
