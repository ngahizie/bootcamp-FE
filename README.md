# bootcamp-FE — Reservasi & Antrean UMKM

Frontend (SPA) untuk MVP Sistem Reservasi & Antrean UMKM. Backend ada di repo terpisah [`bootcamp-BE`](https://github.com/ngahizie/bootcamp-BE) (Go). Kontrak API: `bootcamp-BE/docs/api-contract.md`.

## Stack

- Vite + React 19 + TypeScript (strict)
- Tailwind CSS v4 + shadcn/ui (Radix) + lucide-react
- ESLint + Prettier, Vitest + Testing Library (jsdom)
- pnpm

## Prasyarat

- Node.js ≥ 22
- pnpm (`corepack enable` atau `npm i -g pnpm`)

## Menjalankan (< 10 Menit)

```bash
pnpm install
cp .env.example .env    # Default sudah memakai VITE_USE_MOCK=true
pnpm dev                # http://localhost:5173
```

### Akun & Rute Demo (Mode Mock)

- **Profil Usaha Publik:** `/pangkas-rapi-studio`
- **Booking Online:** `/pangkas-rapi-studio/book`
- **Cek Tiket Publik:** `/ticket/INV-P6Q7R8`
- **Login Admin:** `/admin/login` (`owner@pangkasrapi.test` / `demo12345`)

## Environment

Salin `.env.example` menjadi `.env` (atau `.env.local`) sebelum menjalankan aplikasi secara lokal. File `.env` dan `.env.local` di-ignore oleh git.

```bash
cp .env.example .env
```

| Variabel                | Default                 | Keterangan                                                                                         |
| ----------------------- | ----------------------- | -------------------------------------------------------------------------------------------------- |
| `VITE_API_BASE_URL`     | `/api/v1`               | Base URL API. Produksi: `https://api.vii.web.id/api/v1` (set di dashboard hosting, bukan hardcode) |
| `VITE_USE_MOCK`         | `true`                  | `true` = pakai mock API (MSW); `false` = request ke BE asli                                        |
| `VITE_DEV_PROXY_TARGET` | `http://localhost:8080` | Opsional (dev saja): target proxy `/api` Vite (mis. `https://api.vii.web.id` tanpa BE lokal)       |

Login admin memakai cookie HttpOnly `admin_session` dari BE, jadi semua request di `src/api/client.ts` dikirim dengan `credentials: 'include'`, dan FE tidak pernah menyimpan token ataupun secret backend apa pun.

### Mode Menjalankan (Dev & Produksi)

1. **Dev dengan Mock (default):** `VITE_USE_MOCK=true`, `VITE_API_BASE_URL=/api/v1` (akun demo: `owner@pangkasrapi.test` / `demo12345`).
2. **Dev dengan BE Lokal (`localhost:8080`):** set `VITE_USE_MOCK=false`, `VITE_API_BASE_URL=/api/v1` (Vite mem-proxy `/api` ke `http://localhost:8080`).
3. **Dev dengan BE Ter-deploy (`api.vii.web.id`) tanpa BE lokal:** set `VITE_USE_MOCK=false`, `VITE_API_BASE_URL=/api/v1`, dan `VITE_DEV_PROXY_TARGET=https://api.vii.web.id` saat menjalankan `pnpm dev` (atau langsung set `VITE_API_BASE_URL=https://api.vii.web.id/api/v1` jika origin `http://localhost:5173` sudah diizinkan CORS di BE).
4. **Build / Deploy Produksi (Vercel):**
   - Set environment variable di dashboard hosting: `VITE_API_BASE_URL=https://api.vii.web.id/api/v1` dan `VITE_USE_MOCK=false`.
   - `vercel.json` sudah menyiapkan SPA rewrite ke `/index.html`.
   - **Koordinasi CORS & Cookie:** pastikan domain final FE (mis. `https://vii.web.id`) sudah terdaftar di `CORS_ALLOWED_ORIGINS` pada BE. Jika FE di `https://vii.web.id` dan BE di `https://api.vii.web.id`, BE dapat memakai `COOKIE_SAME_SITE=Lax` (same-site).

## Perintah

| Perintah                                               | Fungsi                                |
| ------------------------------------------------------ | ------------------------------------- |
| `pnpm dev`                                             | Dev server (port 5173)                |
| `pnpm build`                                           | Typecheck + build produksi ke `dist/` |
| `pnpm preview`                                         | Preview hasil build                   |
| `pnpm lint` / `pnpm lint:fix`                          | ESLint                                |
| `pnpm format` / `pnpm format:check`                    | Prettier                              |
| `pnpm typecheck`                                       | TypeScript (`tsc -b`)                 |
| `pnpm test` / `pnpm test:watch` / `pnpm test:coverage` | Vitest                                |

Menambah komponen shadcn: `pnpm dlx shadcn@latest add <nama>` (mis. `dialog`).

## CI & Verifikasi Lokal

Workflow GitHub Actions (`.github/workflows/ci.yml`) berjalan otomatis di setiap `push` dan `pull_request` ke `main`. Sebelum membuat PR, jalankan langkah yang sama secara lokal:

```bash
pnpm install --frozen-lockfile
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test:coverage
VITE_USE_MOCK=true pnpm build
```

Untuk memeriksa kerentanan dependensi produksi (bersifat peringatan / non-blocking di CI):

```bash
pnpm audit --prod
```

## UAT & Checklist Integrasi BE

Checklist UAT end-to-end serta catatan hasil uji integrasi ke backend asli (`https://api.vii.web.id`) terdokumentasi di [`docs/uat.md`](docs/uat.md).

## Struktur Folder

```
src/
  api/                # client fetch, tipe kontrak, hooks query (FE-02)
  mocks/              # MSW handlers, db localStorage, seed (FE-05)
  lib/                # utilitas murni: slot, phone, format, status (FE-03)
  features/
    public/           # profil usaha & alur booking (FE-07, FE-08)
    ticket/           # tiket & status antrean (FE-09)
    admin/            # login, antrean, walk-in, layanan, pengaturan
  components/
    ui/               # komponen shadcn
    layout/           # layout publik & admin (FE-04)
  test/               # setup Vitest
```
