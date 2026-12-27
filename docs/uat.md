# Checklist UAT & Laporan Integrasi Backend (`bootcamp-FE`)

Dokumen ini merupakan artefak QA untuk **[FE-15]** guna memverifikasi alur end-to-end MVP sebelum demo serta mencatat status integrasi terhadap backend Go (`bootcamp-BE`).

---

## 1. Checklist UAT End-to-End (Mode Mock `VITE_USE_MOCK=true`)

| No  | Skenario UAT                                               | Langkah Uji                                                                                                                                                       | Ekspektasi                                                                                                                              | Status                                                                |
| --- | ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| 1   | **Booking Online → Slot Hilang → Tiket**                   | Buka `/:slug/book`, pilih layanan, tanggal, jam tersedia, isi nama & nomor WA, konfirmasi booking                                                                 | Redirect ke `/ticket/:kode_booking`; jam yang baru dipesan tidak muncul lagi sebagai slot tersedia                                      | [x] Lolos (Vitest `BookingPage.test.tsx`)                             |
| 2   | **Admin Login → Walk-in → Ubah Status → Tiket Ter-update** | Login di `/admin/login` (`owner@pangkasrapi.test` / `demo12345`), buka `/admin`, tambah walk-in, ubah status antrean (`menunggu` → `sedang_dilayani` → `selesai`) | Antrean walk-in tampil di daftar hari ini, perubahan status tersimpan & tercermin di `/ticket/:kode`                                    | [x] Lolos (Vitest `walkInAndWhatsapp.test.tsx`, `AdminDashboardPage`) |
| 3   | **Batal Membuka Slot**                                     | Batalkan booking yang berstatus aktif dari dashboard admin                                                                                                        | Status menjadi `batal` dan slot jam tersebut kembali tersedia di `/:slug/book`                                                          | [x] Lolos (MSW `handlers.test.ts`)                                    |
| 4   | **Libur Rutin, Libur Khusus & Jam Istirahat**              | Atur hari libur/jam istirahat di `/admin/settings`, lalu cek `/:slug/book`                                                                                        | Slot pada jam istirahat dan tanggal libur tidak dapat dipilih                                                                           | [x] Lolos (Vitest `slot` & `BookingPage.test.tsx`)                    |
| 5   | **Penanganan Error 409 & 429**                             | Simulasikan konflik slot (`409 SLOT_ALREADY_BOOKED`) dan batas request (`429 RATE_LIMITED`) saat submit booking                                                   | Muncul toast/alert ramah pengguna; pada `409` kembali ke pilih jam & refetch slot terbaru                                               | [x] Lolos (Vitest `BookingPage.test.tsx`)                             |
| 6   | **Responsif Mobile (360px) & Metrik PRD**                  | Uji halaman publik, booking, tiket, dan dashboard admin pada viewport `360px`                                                                                     | Layout tidak overflow horizontal, target sentuh nyaman (min `44px`), booking selesai `< 60 detik`, aksi ubah status admin `≤ 3` ketukan | [x] Lolos (Verifikasi UI lokal)                                       |

---

## 2. Hasil Uji Integrasi ke Backend Asli (`VITE_USE_MOCK=false`)

- **Tanggal Uji:** 27 Desember 2026
- **Target BE Ter-deploy:** `https://api.vii.web.id` (konfigurasi proxy dev: `VITE_API_BASE_URL=/api/v1`, `VITE_USE_MOCK=false`, `VITE_DEV_PROXY_TARGET=https://api.vii.web.id`)

### Hasil Pengujian Endpoint

| Endpoint                                                           | Hasil Aktual                                                                                      | Catatan                                                                                    |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| `GET https://api.vii.web.id/healthz`                               | **503 Service Unavailable** (`{"status":"degraded","database":"down","timezone":"Asia/Jakarta"}`) | Blocker sisi BE: `DATABASE_URL` di Vercel belum diperbarui setelah reset password Supabase |
| `GET https://api.vii.web.id/api/v1/businesses/pangkas-rapi-studio` | **500 Internal Server Error**                                                                     | Gagal mengakses DB karena koneksi database BE masih `down`                                 |

### Tindak Lanjut

- Pengujian live penuh (`healthz` → profil/slots publik → login admin → antrean → walk-in → booking online → tiket) akan dilanjutkan setelah tim BE memperbarui `DATABASE_URL` pada Vercel dan endpoint `GET https://api.vii.web.id/healthz` kembali mengembalikan `200` (`database: "up"`).
- Selama `database: "down"`, pengembangan dan demo UI tetap berjalan penuh menggunakan `VITE_USE_MOCK=true`.
