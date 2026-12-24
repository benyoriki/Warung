# Warung Sembako

**Belanja Hemat, Lengkap, Praktis Setiap Hari.**

Toko online, kasir (POS), gudang, keuangan, dan laporan dalam satu aplikasi statis. HTML, CSS, dan JavaScript biasa, tanpa build, tanpa server, tanpa database online.

## Unggah ke GitHub Pages

1. Buat repository, lalu unggah **isi** folder ini (bukan foldernya).
2. Buka **Settings > Pages**, pilih **Deploy from a branch**, branch `main`, folder `/ (root)`.
3. Buka alamat yang diberikan GitHub. Toko ada di `index.html`, petugas masuk lewat `login.html`.

Jika memperbarui repository KOPDAR lama, **timpa di alamat yang sama** agar data lama di browser bisa dimigrasikan.

## Akun demo

| Peran | Email | Kata sandi | Akses |
|---|---|---|---|
| Superadmin | superadmin@warung | super123 | Semua menu, pengguna, backup |
| Admin | admin@warung | admin123 | Operasional toko dan keuangan |
| Kasir | kasir@warung | kasir123 | Kasir, pesanan, transaksi |
| Admin Gudang | gudang@warung | gudang123 | Produk, stok, laporan |

Ganti kata sandi sebelum dipakai. **Login ini hanya simulasi demo**, bukan sistem keamanan: siapa pun yang menguasai browser bisa membaca datanya.

## Penyimpanan data

Semua data tersimpan di **localStorage** browser dengan awalan `WARUNG_SEMBAKO_`.

- Data **tidak tersinkron** antar perangkat atau browser. Pesanan yang dibuat pelanggan dari HP-nya sendiri **tidak muncul** di komputer toko; hanya tombol WhatsApp yang mengirim detail pesanan.
- Menghapus data browser akan menghapus data toko. Unduh backup JSON secara rutin di **Backup & Data** (Superadmin).
- Kapasitas localStorage terbatas (umumnya sekitar 5 MB), jadi jangan unggah terlalu banyak foto.
- Data KOPDAR (`app_database_v1`) dibaca dan dimigrasikan, tidak dihapus.

## Pengaturan awal

Di **Pengaturan Toko**, isi nama, alamat, nomor WhatsApp, jam buka, ongkir, minimal belanja, banner, warna, dan lebar struk (58 atau 80 mm). Ganti juga data dan transaksi contoh sesuai toko Anda.

## Struktur

```
index.html  login.html  admin.html   halaman utama
kasir.html  gudang.html              pengalih alamat lama
*.css                                style.css, admin.css
*.js                                 database, seed, catalog, services, art, ui,
                                     store, login, admin, pos, inventory, finance, settings
assets/                              gambar dan ikon
```

## Batasan

- Gambar produk berupa ilustrasi kemasan, bukan foto asli. Unggah foto sendiri lewat menu **Produk**.
- QRIS dan transfer hanya simulasi, belum ada payment gateway.
- Belum ada mode offline penuh (tanpa service worker).
- Belum diuji pada printer thermal dan HP fisik.

Website Developer benyoriki.com
