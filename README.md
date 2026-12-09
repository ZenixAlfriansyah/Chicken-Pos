# Kasir Ayam: POS Fried Chicken (Android + Cloudflare)

Tanpa login. Buka aplikasi, langsung dipakai. Semua HP memakai satu database di Cloudflare D1, jadi isinya selalu sama.

```
app/      Aplikasi Android (React + TypeScript + Tailwind, dibungkus Capacitor)
worker/   API (Cloudflare Workers) + database (D1) + migrasi
.github/  Workflow GitHub Actions untuk membangun APK
```

## 1. Deploy backend (sekali saja)

Butuh Node 20 dan akun Cloudflare.

```bash
cd worker
npm install
npx wrangler login

npx wrangler d1 create ayam-crispy-pos     # salin database_id ke wrangler.toml
npm run db:migrate:remote                  # membuat tabel + isi produk/addon awal
npx wrangler secret put APP_KEY            # disarankan: ketik kata acak panjang (lihat bawah)
npm run deploy                             # catat alamatnya, mis. https://ayam-crispy-pos-api.NAMA.workers.dev
```

**Tentang APP_KEY.** Ini bukan login. Ini kunci tersembunyi yang otomatis dibawa aplikasi, supaya orang yang kebetulan
menemukan alamat API Anda tidak bisa melihat atau mengubah penjualan. Isi dengan kata acak yang sama di Cloudflare
(langkah di atas) dan di GitHub (langkah 2). Kalau Anda tidak mau, lewati saja: API menjadi terbuka untuk siapa pun yang tahu alamatnya.

Produk awal: Dada, Paha Atas, Paha Bawah, Sayap. Addon awal: Original, Saus, Saus Sadas, Saus Mentai, Geprek, Nasi.
**Harga awal hanyalah contoh. Ubah di menu Produk sebelum berjualan.**

## 2. Bangun APK lewat GitHub

1. Buat repo GitHub, lalu push seluruh folder ini ke branch `main`.
2. Repo > Settings > Secrets and variables > Actions:
   - tab **Variables**: buat `API_URL` berisi alamat worker (tanpa garis miring di akhir).
   - tab **Secrets**: buat `APP_KEY` berisi kata acak yang sama dengan di Cloudflare (lewati jika tidak memakai APP_KEY).
3. Tab Actions > **Build APK** > Run workflow.
4. Unduh artifact **kasir-ayam-apk** yang berisi `app-debug.apk`.

## 3. Pasang di HP

Kirim `app-debug.apk` ke tiap HP, buka, izinkan "Instal dari sumber ini" bila diminta, lalu pasang.
Selesai. Tidak ada login. Transaksi di HP A muncul di HP B dalam sekitar 5 detik
(titik kecil di pojok atas: hijau = tersinkron, kuning = sedang sinkron, merah = gagal, ketuk untuk coba lagi).

## 4. Uji sendiri (tanpa HP)

```bash
cd worker
touch .dev.vars               # atau isi APP_KEY=kunci-uji
npm run db:migrate:local
npm run dev                   # terminal 1
npm run smoke                 # terminal 2 (tambahkan APP_KEY=kunci-uji di depannya jika dipakai)
```

Menjalankan tampilan di browser: `cd app && npm install && npm run dev` (meneruskan `/api` ke worker lokal).

## Aturan penting

- **Tanggal** memakai WIB (UTC+7). Waktu disimpan UTC, tanggal operasional dihitung server. Pergantian hari otomatis.
- **Minggu** = Senin sampai Minggu. Perbandingan "dari minggu lalu" memakai jumlah hari yang sama.
- **Performa** = pendapatan minggu ini / target × 100%. Target belum diatur menampilkan "Target belum diatur".
- **Rekap** hanya menandai tanggal selesai, tidak menghapus apa pun. Transaksi yang masuk setelah rekap ditandai "Rekap ulang" dan dicatat di `audit_logs`.
- **Addon** tiap ketuk menambah 1 untuk produk yang sedang aktif di tray, dan tidak masuk hitungan "produk terjual".
- **Produk yang sudah terjual** tidak bisa dihapus (hanya dinonaktifkan), supaya riwayat aman.
- **Laba bersih** hanya tampil jika modal semua item terjual sudah diisi dan ada pengeluaran tercatat.

## Belum ada di versi ini

Foto produk, QRIS/transfer (saat ini tunai), batalkan transaksi, layar stok, dan APK rilis bertanda tangan untuk Play Store
(versi debug sudah cukup untuk dipasang langsung).
