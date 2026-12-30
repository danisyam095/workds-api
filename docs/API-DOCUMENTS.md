# Document Management API

Dokumen adalah data privat. Semua route normal memerlukan sesi operator Better Auth. Binary disimpan di R2 privat; PostgreSQL menyimpan metadata, attachment, requirement, dan audit.

## Read slots and attachments

- `GET /api/v1/documents/requirements?ownerType=APPLICATION` returns the current slot configuration.
- `GET /api/v1/documents/owners/:ownerType/:ownerId` returns slot counts and document attachment metadata for an owner.

## Upload lifecycle

1. Client mengoptimalkan JPEG/JPG, PNG, atau WebP menjadi WebP quality 82, sisi terpanjang maksimal 2560 px, menghapus EXIF, dan membatasi hasil maksimal 10 MB. File asli tidak boleh menjadi fallback.
2. `POST /api/v1/documents/uploads` dengan `ownerType`, `ownerId`, dan `slotCode`. Server memeriksa owner dan requirement runtime, membuat metadata PENDING_UPLOAD dan attachment nonaktif, lalu mengembalikan presigned PUT 15 menit.
3. Client PUT file dengan header `Content-Type: image/webp`.
4. `POST /api/v1/documents/:id/complete` memeriksa object R2, ukuran, RIFF/WEBP container, VP8/VP8L/VP8X header dan dimensi, menghitung SHA-256 server-side, lalu mengaktifkan attachment. Duplikat SHA-256 pada owner yang sama mengembalikan 409 `DUPLICATE_DOCUMENT`; kirim `{ "confirmDuplicate": true }` untuk mengonfirmasi.
5. `GET /api/v1/documents/:id/download` mengembalikan presigned GET 5 menit hanya untuk attachment aktif.
6. `DELETE /api/v1/documents/:id` menonaktifkan attachment dan menyimpan metadata selama 30 hari. `POST /api/v1/documents/:id/restore` memulihkan dokumen dalam masa retensi jika kuota slot masih tersedia.

Upload baru menggantikan attachment aktif pada slot yang sama setelah verifikasi berhasil. Metadata dan audit lama dipertahankan.

## Cleanup

Worker Cron Production berjalan harian pada 00:00 UTC dan memanggil `POST /api/v1/documents/cleanup` dengan secret internal. PENDING_UPLOAD lebih dari 24 jam menjadi FAILED. DELETED yang melewati 30 hari dipindah ke PURGE_PENDING, object dihapus dari R2, lalu metadata ditandai PURGED. FAILED/PURGE_PENDING yang belum memiliki purgedAt direkonsiliasi pada batch maksimal 25 dokumen. Kegagalan tidak menghapus metadata.

## Requirements

Konfigurasi slot runtime ada di `document_requirements`. Jalankan `npm run documents:seed-requirements` setelah migrasi pada setiap environment, menggunakan direct Neon DATABASE_URL pada file .env yang tidak di-commit. Script idempotent dan memverifikasi 34 slot: 11 wajib dan 23 opsional.

## R2 secrets

Setiap environment memerlukan bucket privat dan API token R2 tersendiri. Set secrets `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, dan `DOCUMENT_CLEANUP_SECRET` pada GitHub Environment. `R2_ACCOUNT_ID` dan `R2_BUCKET_NAME` adalah vars Worker, bukan secret. Jangan memasukkan key ke source, client, log, atau chat.

## Verification limitation

Server memverifikasi signature container WebP, chunk header, ukuran, dimensi, dan SHA-256. Pemeriksaan ini bukan decode penuh dengan codec WebP; upload yang lolos struktur container tetapi payload codec-nya rusak masih memerlukan validasi decoder tambahan sebelum klaim decodability penuh dapat dibuat.
