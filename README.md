# FPL xGA Stats

Aplikasi analisis Fantasy Premier League untuk melihat statistik pemain, jadwal, dan proyeksi expected points (xP). Halaman detail pemain menampilkan ringkasan tertulis berdasarkan data dan jadwal yang tersedia.

## Menjalankan proyek

Gunakan Node.js 26 dan npm (versi ini juga digunakan untuk deployment di Vercel):

```bash
npm ci
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000). Data diambil melalui layanan proxy FPL dan arsip yang dikonfigurasi di `services/index.ts`; koneksi internet diperlukan.

## Cara membaca analisis xP

Angka xP adalah **estimasi rata-rata poin**, bukan prediksi pasti atau angka resmi FPL. Model di `utils/expected-points.ts` menggunakan statistik FPL musim berjalan dan, jika tersedia, statistik musim sebelumnya serta hingga lima gameweek terakhir yang sudah selesai.

- xG dan xA per 90 menit dikonversi menjadi poin gol sesuai posisi dan poin assist; statistik musim lalu berbobot 15% jika tersedia. Statistik lima gameweek terakhir ditambahkan dengan bobot hingga 50%, bergantung pada jumlah menitnya.
- Menit, start, dan jumlah pertandingan tim digunakan untuk memperkirakan peluang bermain dan mencapai 60 menit. Peluang ketersediaan FPL diterapkan sekali. Jika status diragukan tanpa persentase, model memakai asumsi 50%.
- Clean sheet diperkirakan dari xGC menggunakan asumsi distribusi Poisson; pengurangan gol kebobolan hanya untuk kiper dan bek. Penyelamatan kiper, bonus historis, kartu, gol bunuh diri, serta penalti yang diselamatkan/digagalkan juga diperhitungkan.
- Tingkat kesulitan fixture (FDR) kandang/tandang menyesuaikan komponen menyerang dan bertahan. Setiap pertandingan dihitung secara independen lalu dijumlahkan untuk double gameweek; blank gameweek bernilai nol.
- Tampilan detail menyebutkan lawan, total xP gameweek berikutnya, menit, xG, xA, dan status pemain jika bermasalah. Gunakan bersama informasi cedera, rotasi, harga, dan berita tim sebelum mengambil keputusan transfer atau kapten.
- Wildcard memilih skuad 15 pemain sesuai anggaran dan kuota posisi, lalu memilih 11 starter dengan formasi legal. Starter diurutkan GKP–DEF–MID–FWD; kiper cadangan ditampilkan pertama di bench, diikuti pemain lapangan berdasarkan xP. Karena optimisasi dilakukan dalam dua tahap, skuad tersebut belum tentu memberikan starting eleven terbaik secara global.
- Di My Team, Suggested Transfer menampilkan hingga lima alternatif satu transfer dengan peningkatan xP pemain terbesar untuk tiga gameweek mendatang. Kandidat harus memiliki posisi yang sama, belum dimiliki, tersedia, terjangkau, dan tidak melanggar batas tiga pemain per klub. Rekomendasi hanya simulasi, bukan transfer yang dikirim ke FPL; selisih xP pemain bukan proyeksi peningkatan starting XI dan tidak termasuk kapten, auto-sub, free transfer, atau penalti hit. Skuad dan bank menggunakan snapshot deadline terakhir, bukan transfer terbaru. Jika snapshot menggunakan Free Hit, rekomendasi dinonaktifkan karena skuad setelah chip berakhir bisa berbeda. Harga jual otomatis adalah estimasi jika harga aktual tidak disediakan API; periksa skuad dan masukkan harga jual serta bank aktual di FPL sebelum mengambil keputusan.

### Batasan

Bobot form, menit bermain, probabilitas clean sheet, dan penyesuaian FDR adalah heuristik yang belum dikalibrasi atau diuji terhadap hasil historis; nilainya tidak menjamin akurasi prediksi. Peluang clean sheet dan jumlah penyelamatan dimodelkan secara sederhana. Poin kontribusi defensif tidak diproyeksikan karena statistik agregat gameweek tidak cukup untuk menghitung peluang ambang per pertandingan dengan andal. Data yang minim dapat menghasilkan estimasi yang tidak stabil; pemain tanpa menit musim ini mendapat xP nol. Peluang untuk gameweek setelah berikutnya menggunakan estimasi ketersediaan gameweek berikutnya sebagai pendekatan.

Angka untuk gameweek yang telah lewat dihitung ulang menggunakan data yang tersedia **sekarang**, bukan rekaman proyeksi sebelum deadline; jangan gunakan perbandingan historis tersebut untuk mengukur akurasi model. Statistik musim berjalan dapat mencakup pertandingan yang sedang berlangsung. Jadwal yang belum diumumkan dianggap tidak ada fixture, sehingga xP untuk gameweek tersebut nol. Musim arsip saat ini dikonfigurasi melalui `previousSeason` di `utils/index.ts`.

## Data Viz

Choose the X and Y metrics, position, and minimum minutes to compare players. Options include points, price, ownership, xP, xG, xA, xGI, xGC, clean sheets, saves, bonus, and defensive contribution. xP3 is the sum of up to three upcoming gameweeks. Per-90 metrics require minutes played. The distribution chart shows points per game by position; each player belongs to one range.

## Pemeriksaan

```bash
npm test
npm run lint
npx tsc --noEmit
npm run build
```

`npm test` menggunakan test runner bawaan Node.js dan mewajibkan cakupan minimal 80% baris dan cabang untuk **modul xP, pemilihan gameweek, pengurutan susunan, suggested transfer, data visualization, dan cache**, bukan seluruh aplikasi. Pengujian juga memeriksa hasil optimisasi wildcard dan starting eleven.
