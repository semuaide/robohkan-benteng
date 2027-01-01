# Robohkan Benteng

Puzzle pembongkaran 3D potret untuk portal Semuaide GitHub. Robohkan inti kristal pada benteng, jaga rumah warga, dan selesaikan lima pulau.

Lima level dapat dimainkan: Pulau Penjaga, Tebing Gema, Menara Kembar, Benteng Awan, dan Inti Terakhir. Level terbuka berurutan dan progres tersimpan di perangkat.

## Menjalankan

```bash
npm install
npm run dev
npm test
npm run build
npm run preview
```

Build memakai `base: "./"` agar bisa dibuka dari subfolder. Hasil ada di `dist/`.

## Kontrol

- Seret layar untuk memutar kamera.
- Pilih **Bom**, **Hantam**, atau **Tarik**, lalu ketuk sasaran.
- Hantam: ketuk titik awal, lalu seret ke arah pukulan.
- Keyboard: `1`/`2`/`3` memilih alat, `R` mengulang, `P` atau `Esc` menjeda.

Tambahkan `?tahap=1` untuk membuka tahap tertentu saat uji.

## Portal

- Simpanan memakai kunci `semuaide_robohkan_benteng_v1` dengan bidang `portalBookIds`. Jangan memanggil `localStorage.clear()`.
- Menang memberi buku lengkap. Kalah memberi satu kartu sinopsis yang bisa dibaca sebelum bermain lagi.
- Tombol **Kembali ke Portal** mengarah ke https://semuaide.github.io/
- Halaman memakai `robots.txt` dan meta `noindex, nofollow`.
