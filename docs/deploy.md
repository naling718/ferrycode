# Deploying Ferrycode

One-time setup for the live site. Do the steps in order; each one says what it's for.

| Part | Where it runs | Address |
|---|---|---|
| Frontend (React) | Cloudflare Pages, free | `https://ferrycode.app` |
| Backend, Postgres, Redis, Caddy | One Hetzner CX23 server, Docker Compose (`deploy/`) | `https://api.ferrycode.app` |
| Uploaded files | AWS S3, Ireland | private bucket |

Expected cost: about €7.40 a month for the server (with 23% VAT), about €13 a year for the domain (`.app` renews at $14.20), cents for S3.

## 1. Domain (Cloudflare Registrar)

1. Create a Cloudflare account and buy `ferrycode.app` under **Domain Registration**. Cloudflare sells domains at cost, and its DNS is then already set up.
2. Nothing else for now; the DNS records come in steps 4 and 6.

## 2. AWS S3 (file storage)

1. In the **eu-west-1 (Ireland)** region, create a bucket, e.g. `ferrycode-files`. Leave **Block all public access** on: files only ever leave through the app.
2. Bucket → **Management → Lifecycle rule**: expire current objects after **1 day**. The app deletes files itself after 30 minutes; this rule catches any it missed.
3. IAM → **Users → Create user** `ferrycode-app` (no console access). Attach this inline policy, with your bucket name. It allows only the calls the app makes, and only on this bucket:

   ```json
   {
     "Version": "2012-10-17",
     "Statement": [
       { "Effect": "Allow", "Action": "s3:ListBucket", "Resource": "arn:aws:s3:::ferrycode-files" },
       { "Effect": "Allow", "Action": ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"],
         "Resource": "arn:aws:s3:::ferrycode-files/*" }
     ]
   }
   ```
4. The user → **Security credentials → Create access key** (use case: application running outside AWS). Keep the key ID and secret for step 5.

## 3. Hetzner server

1. Create an SSH key on your Mac if you have none: `ssh-keygen -t ed25519`.
2. In the Hetzner Cloud console, create a server: location **Nuremberg** or **Falkenstein**, image **Ubuntu 26.04**, type **CX23**, add your SSH public key (`~/.ssh/id_ed25519.pub`).
3. **Firewalls → Create firewall**, allow inbound TCP **22, 80, 443** only, and apply it to the server.
4. Log in and install Docker, then create a `deploy` user that may run Docker:

   ```sh
   ssh root@<server-ip>
   curl -fsSL https://get.docker.com | sh
   adduser --disabled-password --gecos "" deploy
   usermod -aG docker deploy
   mkdir -p /home/deploy/.ssh && cp ~/.ssh/authorized_keys /home/deploy/.ssh/
   chown -R deploy:deploy /home/deploy/.ssh
   ```

## 4. DNS for the API

In Cloudflare → `ferrycode.app` → **DNS**, add an **A** record: name `api`, value the server's IPv4, proxy status **DNS only** (grey cloud). Caddy on the server gets its own HTTPS certificate, which needs requests to reach it directly.

## 5. Server files and secrets

1. Copy the `deploy/` folder to the server: `scp -r deploy deploy@<server-ip>:~/ferrycode`
2. On the server: `cd ~/ferrycode && cp .env.example .env && chmod 600 .env`, then fill in `.env`:
   - `POSTGRES_PASSWORD` and `JWT_SECRET`: make each **new** with `openssl rand -base64 32`. Don't show them in screenshots or chats, and never reuse the development values from `application.properties`; anyone who knows the JWT secret can forge a log-in.
   - `STORAGE_BUCKET`, `STORAGE_ACCESS_KEY`, `STORAGE_SECRET_KEY`: from step 2.
3. If a value is missing, the app refuses to start and its log names it: `docker compose logs app`.

## 6. Frontend on Cloudflare Pages

1. Cloudflare → **Workers & Pages → Create → Continue to Pages** (the small link at the bottom; the buttons above it create a Worker) **→ Connect to Git**, pick this repository.
2. Build settings: root directory `frontend`, build command `npm run build`, output directory `dist`.
3. Environment variable: `VITE_API_BASE_URL` = `https://api.ferrycode.app`.
4. After the first build: **Custom domains → Set up**, `ferrycode.app`. Cloudflare adds the DNS record itself. If you opened the address before this step, your network may remember "not found" for up to 30 minutes.

Unknown paths such as `/history` are served `index.html` automatically, so React Router works on refresh.

## 7. Automatic deploys from GitHub

`.github/workflows/deploy.yml` runs after CI passes on `main`. It builds the backend image, pushes it to `ghcr.io/naling718/ferrycode`, then copies `deploy/compose.yaml` and `deploy/Caddyfile` to the server and restarts what changed. It never touches the server's `.env`.

1. **Make the image public, once.** After the workflow's first run, open GitHub → your profile → **Packages → ferrycode → Package settings → Change visibility → Public**. Until then the server can't pull it.
2. **A deploy key, used only by GitHub.** On your Mac:

   ```sh
   ssh-keygen -t ed25519 -f ~/.ssh/ferrycode_deploy -N "" -C github-deploy
   ssh-copy-id -i ~/.ssh/ferrycode_deploy.pub deploy@<server-ip>
   ```
3. **The server's fingerprint**, so the workflow only connects to your server: `ssh-keyscan <server-ip>`. Before saving it, check that it matches the fingerprint you accepted when you first logged in.
4. In the repository → **Settings → Secrets and variables → Actions**:
   - **Variables** tab: `DEPLOY_HOST` = the server's IP address. While it's unset, the workflow still builds the image and skips the server.
   - **Secrets** tab: `DEPLOY_SSH_KEY` = the whole of `~/.ssh/ferrycode_deploy` (the private file, without `.pub`), and `DEPLOY_KNOWN_HOSTS` = the output of step 3.
5. Start a deploy: **Actions → Deploy → Run workflow** (on `main`), or merge any PR.

Check: `https://api.ferrycode.app/api/v1/me` answers 401 (not logged in), and the site at `https://ferrycode.app` can send and receive a file.

## Running the server by hand

On the server, in `~/ferrycode`:

```sh
docker compose ps           # all four services should be Up
docker compose logs -f app  # follow the app's log; Ctrl+C to stop
docker compose pull && docker compose up -d   # what the workflow does
```

**Roll back** to an earlier version: every image is also tagged with its commit, e.g. `522ac24` (see **Packages** on GitHub).

```sh
APP_IMAGE=ghcr.io/naling718/ferrycode:522ac24 docker compose up -d app
```

This lasts until the next deploy, which goes back to `latest`. To stay on the old version, revert the bad commit on `main`; the revert then deploys normally.
