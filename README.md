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

## Menjalankan

```bash
pnpm install
pnpm dev                # http://localhost:5173
```

## Environment

Salin `.env.example` menjadi `.env` (atau `.env.local`) sebelum menjalankan aplikasi secara lokal. File `.env` dan `.env.local` di-ignore oleh git.

```bash
cp .env.example .env
```

| Variabel            | Default   | Keterangan                                                                      |
| ------------------- | --------- | ------------------------------------------------------------------------------- |
| `VITE_API_BASE_URL` | `/api/v1` | Base URL API. Saat dev, `/api` di-proxy Vite ke `http://localhost:8080` (BE Go) |
| `VITE_USE_MOCK`     | `true`    | `true` = pakai mock API (MSW, issue FE-05); `false` = request ke BE asli        |

Login admin memakai cookie HttpOnly `admin_session` dari BE, jadi semua request dikirim dengan `credentials: 'include'`, dan FE tidak pernah menyimpan token.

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
