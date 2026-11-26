# Complete Production Hosting Guide: BIG LOOK PVT LTD

This document provides a **complete, step-by-step guide** to hosting the BIG LOOK Enterprise Manufacturing & Distribution system online for production use.

---

## Architecture Overview

```mermaid
flowchart TD
    Client["Browser / Mobile User"] --> Cloudflare["Cloudflare (DNS + SSL + CDN)"]
    Cloudflare --> ReverseProxy["Nginx Reverse Proxy / Load Balancer (Port 80/443)"]
    ReverseProxy -->|/api/* and /uploads/*| FastAPI["FastAPI Backend (Port 8000)"]
    ReverseProxy -->|/* Storefront & Admin| NextJS["Next.js Frontend (Port 3000)"]
    FastAPI --> DB[("Database: SQLite or PostgreSQL")]
    FastAPI --> Storage[("/uploads/products/ Persistent Storage")]
```

---

## Hosting Method 1: Cloud VPS (DigitalOcean / AWS EC2 / Linode / Hetzner)
> **Recommended For:** Full control, lowest cost (\$5–\$10/month), supports all custom uploads & background tasks.

### Step 1: Provision an Ubuntu 22.04 / 24.04 VPS
1. Create a Droplet / Instance on **DigitalOcean**, **AWS EC2**, or **Hetzner** with:
   - OS: **Ubuntu 22.04 LTS** (or 24.04)
   - Size: Minimum **2 GB RAM, 1-2 vCPUs** (e.g. DigitalOcean $12/mo plan)
2. Connect to your server via SSH:
   ```bash
   ssh root@your-server-ip
   ```

### Step 2: Install Node.js, Python & Nginx
```bash
# Update packages
sudo apt update && sudo apt upgrade -y

# Install Python 3.10+, pip, venv
sudo apt install -y python3 python3-pip python3-venv git curl nginx certbot python3-certbot-nginx

# Install Node.js 20 LTS
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs
```

### Step 3: Clone Codebase & Configure Directory
```bash
cd /var/www
git clone <your-git-repository-url> biglook
cd biglook

# Create persistent uploads directory
mkdir -p uploads/products
chmod -R 775 uploads
```

### Step 4: Setup Backend Virtualenv & Dependencies
```bash
python3 -m venv .venv
source .venv/bin/activate
pip install -r backend/requirements.txt
```

### Step 5: Setup Frontend Next.js Build
```bash
cd /var/www/biglook/frontend
npm install
npm run build
```

### Step 6: Create Systemd Services (Automatic Restart on Reboot)

**1. Backend Service:**
Create `/etc/systemd/system/biglook-backend.service`:
```ini
[Unit]
Description=BIG LOOK FastAPI Backend
After=network.target

[Service]
User=root
WorkingDirectory=/var/www/biglook
Environment="PYTHONPATH=/var/www/biglook"
Environment="PATH=/var/www/biglook/.venv/bin"
ExecStart=/var/www/biglook/.venv/bin/uvicorn backend.app.main:app --host 127.0.0.1 --port 8000 --workers 2
Restart=always

[Install]
WantedBy=multi-user.target
```

**2. Frontend Service:**
Create `/etc/systemd/system/biglook-frontend.service`:
```ini
[Unit]
Description=BIG LOOK Next.js Frontend
After=network.target

[Service]
User=root
WorkingDirectory=/var/www/biglook/frontend
Environment="NODE_ENV=production"
Environment="PORT=3000"
ExecStart=/usr/bin/npm run start
Restart=always

[Install]
WantedBy=multi-user.target
```

**Start and enable both services:**
```bash
sudo systemctl daemon-reload
sudo systemctl enable --now biglook-backend
sudo systemctl enable --now biglook-frontend
```

---

### Step 7: Configure Nginx as Reverse Proxy
Create `/etc/nginx/sites-available/biglook`:
```nginx
server {
    server_name yourdomain.com www.yourdomain.com;

    # Maximum file upload size (for product photos)
    client_max_body_size 25M;

    # Frontend (Next.js)
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }

    # Backend API endpoints
    location /api/ {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # Static file uploads (Product photos & Receipts)
    location /uploads/ {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host $host;
    }
}
```

Enable site & test:
```bash
sudo ln -s /etc/nginx/sites-available/biglook /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx
```

---

### Step 8: Secure with Free SSL Certificate (HTTPS)
Point your domain DNS A-record to your VPS IP, then run:
```bash
sudo certbot --nginx -d yourdomain.com -d www.yourdomain.com
```
Certbot will automatically install SSL certificates and setup automatic renewal!

---

## Hosting Method 2: Managed Cloud (Render / Railway / Vercel)
> **Recommended For:** Zero Linux server maintenance, 1-click deployments from GitHub.

### 1. Backend on Render.com or Railway.app
1. Push your repository to **GitHub**.
2. Sign up on [Render.com](https://render.com) or [Railway.app](https://railway.app).
3. Create a **New Web Service**:
   - Environment: **Python 3**
   - Build Command: `pip install -r backend/requirements.txt`
   - Start Command: `uvicorn backend.app.main:app --host 0.0.0.0 --port 8000`
   - Add a **Persistent Disk** mounted at `/app/uploads` (for persistent product images).
4. Copy your backend live URL (e.g., `https://biglook-api.onrender.com`).

### 2. Frontend on Vercel.com
1. Go to [Vercel.com](https://vercel.com) and import the `frontend` folder from your GitHub repo.
2. Under Framework Preset, select **Next.js**.
3. In `frontend/next.config.mjs`, update destination to your live Render backend URL:
   ```javascript
   destination: 'https://biglook-api.onrender.com/api/:path*'
   ```
4. Click **Deploy**. Vercel will give you a live production URL with global CDN & automatic SSL.

---

## Hosting Method 3: 1-Click Docker Compose Production
If your server already has Docker installed:
```bash
# Build and start all services in detached background mode
docker compose -f docker-compose.prod.yml up -d --build
```
Your frontend is live on port 3000 and backend on port 8000, with persistent data volumes for SQLite and uploaded images!
