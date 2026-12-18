# Deploying Lightstream

One-time setup for the live site. Do the steps in order; each one says what it's for.

| Part | Where it runs | Address |
|---|---|---|
| Frontend (React) | Cloudflare Pages, free | `https://lightstream.ferrycode.com` |
| Backend, Postgres, Redis, Caddy | One Hetzner CX23 server, Docker Compose (`deploy/`) | `https://lightstream-api.ferrycode.com` |
| Uploaded files | AWS S3, Frankfurt | private bucket |

Expected cost: about €6 a month for the server, about €10–13 a year for the domain, cents for S3.

## 1. Domain (Cloudflare Registrar)

1. Create a Cloudflare account and buy `ferrycode.com` under **Domain Registration**. Cloudflare sells domains at cost, and its DNS is then already set up.
2. Nothing else for now; the DNS records come in steps 4 and 6.

## 2. AWS S3 (file storage)

1. In the **eu-central-1 (Frankfurt)** region, create a bucket, e.g. `ferrycode-lightstream-files`. Leave **Block all public access** on: files only ever leave through the app.
2. Bucket → **Management → Lifecycle rule**: expire current objects after **1 day**. The app deletes files itself after 30 minutes; this rule catches any it missed.
3. IAM → **Users → Create user** `lightstream-app` (no console access). Attach this inline policy, with your bucket name. It allows only the calls the app makes, and only on this bucket:

   ```json
   {
     "Version": "2012-10-17",
     "Statement": [
       { "Effect": "Allow", "Action": "s3:ListBucket", "Resource": "arn:aws:s3:::ferrycode-lightstream-files" },
       { "Effect": "Allow", "Action": ["s3:GetObject", "s3:PutObject", "s3:DeleteObject"],
         "Resource": "arn:aws:s3:::ferrycode-lightstream-files/*" }
     ]
   }
   ```
4. The user → **Security credentials → Create access key** (use case: application running outside AWS). Keep the key ID and secret for step 5.

## 3. Hetzner server

1. Create an SSH key on your Mac if you have none: `ssh-keygen -t ed25519`.
2. In the Hetzner Cloud console, create a server: location **Nuremberg** or **Falkenstein**, image **Ubuntu 24.04**, type **CX23**, add your SSH public key (`~/.ssh/id_ed25519.pub`).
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

In Cloudflare → `ferrycode.com` → **DNS**, add an **A** record: name `lightstream-api`, value the server's IPv4, proxy status **DNS only** (grey cloud). Caddy on the server gets its own HTTPS certificate, which needs requests to reach it directly.

## 5. Server files and secrets

1. Copy the `deploy/` folder to the server: `scp -r deploy deploy@<server-ip>:~/lightstream`
2. On the server: `cd ~/lightstream && cp .env.example .env && chmod 600 .env`, then fill in `.env`:
   - `POSTGRES_PASSWORD` and `JWT_SECRET`: make each **new** with `openssl rand -base64 32`. Never reuse the development values from `application.properties`; anyone who knows the JWT secret can forge a log-in.
   - `STORAGE_BUCKET`, `STORAGE_ACCESS_KEY`, `STORAGE_SECRET_KEY`: from step 2.
3. If a value is missing, the app refuses to start and its log names it: `docker compose logs app`.

## 6. Frontend on Cloudflare Pages

1. Cloudflare → **Workers & Pages → Create → Pages → Connect to Git**, pick this repository.
2. Build settings: root directory `frontend`, build command `npm run build`, output directory `dist`.
3. Environment variable: `VITE_API_BASE_URL` = `https://lightstream-api.ferrycode.com`.
4. After the first build: **Custom domains → Set up**, `lightstream.ferrycode.com`. Cloudflare adds the DNS record itself.

Unknown paths such as `/history` are served `index.html` automatically, so React Router works on refresh.

## 7. Start the backend

Automatic deploys (build the image, push it to GitHub's registry, restart the server) come with the deploy workflow. To start or restart by hand, on the server:

```sh
cd ~/lightstream
docker compose pull && docker compose up -d
docker compose ps          # all four services should be Up
docker compose logs -f app # Ctrl+C to stop watching
```

Check: `https://lightstream-api.ferrycode.com/api/v1/me` answers 401 (not logged in), and the site at `https://lightstream.ferrycode.com` can send and receive a file.
