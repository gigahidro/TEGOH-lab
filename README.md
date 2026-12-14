# TEGOH Learning Lab (`lab.tegoh.id`)

Layanan media pembelajaran interaktif dan katalog *multi-game* terpisah dari platform utama `TEGOH2`, lengkap dengan database SQLite terisolasi, jembatan SSO HMAC-SHA256, mode tamu/penguji, refleksi siswa, kuesioner uji coba TP, dan dashboard analitik guru.

## Menjalankan Secara Lokal

```bash
cp .env.example .env
npm install
npm run build
npm start
```

Atau mode pengembangan (backend + Vite hot reload):

```bash
npm run dev:server
npm run dev:client
```

## Pengujian Otomatis

```bash
npm test
```

## Deployment ke `lab.tegoh.id` (VPS 4 Hostinger)

1. **DNS Record** di panel domain `tegoh.id`:
   - Type: `A`, Name: `lab`, Content: `187.53.138.34`
2. **Clone & Build** di server (`/var/www/tegoh-learning-lab`):
   ```bash
   npm install
   cp .env.example .env
   # Isi LEARNING_LAB_SSO_SECRET (sama dengan .env di /var/www/TEGOH2) dan SESSION_COOKIE_SECRET acak
   npm run build
   ```
3. **Systemd & Nginx:**
   ```bash
   sudo cp deploy/tegoh-learning-lab.service /etc/systemd/system/
   sudo systemctl daemon-reload && sudo systemctl enable --now tegoh-learning-lab
   sudo cp deploy/nginx-lab.tegoh.id.conf /etc/nginx/sites-available/lab.tegoh.id
   sudo ln -s /etc/nginx/sites-available/lab.tegoh.id /etc/nginx/sites-enabled/
   sudo nginx -t && sudo systemctl reload nginx
   sudo certbot --nginx -d lab.tegoh.id
   ```
4. **Di `.env` Web Utama (`TEGOH2`):**
   ```env
   LEARNING_LAB_URL=https://lab.tegoh.id
   LEARNING_LAB_SSO_SECRET=<secret-yang-sama>
   ```
