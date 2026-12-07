# Kantor Desa Bontomarannu

Aplikasi kantor desa untuk mengarsipkan pindaian surat ke **Cloud Object Storage** S3 (RustFS).


## Kebutuhan
- Node.js 20 atau lebih baru
- Object Storage S3 (RustFS) dengan bucket **surat-desa**

## Konfigurasi
Semua pengaturan ada di file `.env`.

## Menjalankan tanpa Docker
```
npm install
npm start
```
Aplikasi berjalan di port **8083**. Endpoint cek kesehatan: `/health`.

## Tugas
Repository ini **belum memiliki Dockerfile** dan **konfigurasinya belum benar**.
Perbaiki konfigurasi, tulis Dockerfile, lalu jalankan aplikasi sebagai container.
