/**
 * Kode tiket contoh yang ditampilkan UI.
 * Harus sama dengan booking seed backend (`INV-DEM236`, `INV-DEM237`)
 * agar tautan demo tetap bisa dibuka saat FE memakai API asli.
 */
export const DEMO_SAMPLE_TICKETS = [
  {
    kode: 'INV-DEM237',
    label: 'Antrean aktif',
  },
  {
    kode: 'INV-DEM236',
    label: 'Selesai',
  },
] as const

export const PRIMARY_DEMO_TICKET_CODE = DEMO_SAMPLE_TICKETS[0].kode

export const PRIMARY_DEMO_TICKET_PATH = `/ticket/${PRIMARY_DEMO_TICKET_CODE}`
