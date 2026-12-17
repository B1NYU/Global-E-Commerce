# Global E-Commerce & Supply Chain Dashboard

Dashboard Business Intelligence berbasis D3.js untuk memantau kinerja transaksi, profitabilitas, pemasaran digital, serta retur dan operasional GlobalMart Retail Inc. Proyek ini menggunakan data publik Global E-Commerce & Supply Chain Database pada periode Januari 2022–Desember 2024.

- **Dashboard publik:** https://b1nyu.github.io/Global-E-Commerce/
- **Repositori:** https://github.com/B1NYU/Global-E-Commerce
- **Dataset:** https://www.kaggle.com/datasets/parsakh/global-e-commerce-and-supply-chain-database
- **Lisensi dataset:** MIT

## Gambaran Proyek

Dashboard mengubah data transaksi, pelanggan, produk, pemasok, pemasaran, dan retur menjadi tujuh KPI yang dapat dipantau melalui empat halaman:

1. **Dashboard / Ringkasan:** AOV, CTR, ROAS, peta OCR, GPM per kategori, tren CAC, dan status transaksi.
2. **Transaksi & Profit:** GPM, AOV, GPM per kategori, AOV reguler vs premium, pendapatan/GPM per negara, dan tabel monitoring.
3. **Pemasaran:** ROAS, CAC, CTR, kinerja per kanal, tren metrik pemasaran, toggle kelompok kanal, dan tabel monitoring.
4. **Operasional:** OCR, tingkat retur, alasan retur, beban refund, tingkat pembatalan per kanal, dan tabel monitoring.

Organisasi dan nama produk dalam laporan merupakan skenario fiktif yang disusun berdasarkan dataset publik.

## Fitur Utama

- Tujuh KPI utama beserta status terhadap target tetap.
- Filter tahun global dan pemilih beberapa bulan.
- Dropdown negara dan kanal pada visualisasi yang relevan.
- Toggle kelompok kanal, metrik tren pemasaran, dan dimensi refund.
- Sorotan/silang (cross-filter) dari elemen grafik beserta chip filter aktif.
- Drill-down periode dari titik grafik tren ke tahun dan bulan yang dipilih.
- Reset filter tahun, bulan, dan sorotan lintas grafik.
- Tooltip pada elemen grafik serta dukungan navigasi keyboard pada visualisasi tertentu.
- Navigasi empat tab, tabel monitoring, dan tata letak responsif.

## KPI dan Target

Target berikut adalah target historis yang ditetapkan dari persentil periode 36 bulan karena dataset tidak menyediakan target internal manajemen.

| KPI | Target | Arah |
|---|---:|---|
| GPM | ≥ 34,2% | Lebih tinggi lebih baik |
| AOV | ≥ USD 540 | Lebih tinggi lebih baik |
| OCR | ≥ 88,7% | Lebih tinggi lebih baik |
| Tingkat retur | ≤ 6,7% | Lebih rendah lebih baik |
| ROAS | ≥ 15,1x | Lebih tinggi lebih baik |
| CAC | ≤ USD 40,6 | Lebih rendah lebih baik |
| CTR | ≥ 3,0% | Lebih tinggi lebih baik |

> CAC dihitung dari biaya iklan dibagi pembeli aktual per kanal, bukan pelanggan baru murni. Pendapatan pada data pemasaran mencakup pesanan dibatalkan dan direfund, sehingga ROAS yang ditampilkan bersifat bruto.

## Teknologi

- HTML5 dan CSS3
- JavaScript ES Modules
- D3.js v7 melalui CDN
- Python untuk proses ETL
- pandas dan NumPy
- CSV dan GeoJSON sebagai sumber dashboard

## Struktur Repository

```text
.
├── index.html
├── css/
├── js/
│   ├── config.js
│   ├── filters.js
│   ├── helpers.js
│   ├── main.js
│   └── tabs.js
├── dataset/
│   ├── clean/
│   └── reference/
├── etl/
│   ├── etl.py
│   └── README.md
└── .gitignore
```

Folder `dataset/raw` dan data mentah berisi identitas pelanggan dapat tidak tersedia di repositori publik untuk melindungi data pribadi.

## Menjalankan Dashboard Secara Lokal

Dashboard memuat file melalui JavaScript dan disarankan dijalankan dengan server lokal; membuka `index.html` langsung dapat menyebabkan pemuatan file dibatasi oleh browser.

### Metode 1: Live Server (VS Code)

1. Buka folder repository di VS Code.
2. Pasang ekstensi **Live Server**.
3. Klik kanan `index.html`.
4. Pilih **Open with Live Server**.

Alamat bawaan umumnya `http://127.0.0.1:5500`.

### Metode 2: Python HTTP Server

Pastikan Python 3 tersedia, lalu jalankan dari root repository:

```powershell
cd "D:\BI\Global-E-Commerce"
python -m http.server 8000
```

Buka `http://localhost:8000` di browser. Untuk menghentikan server, tekan `Ctrl+C`.

## Menjalankan atau Mengulang ETL

Folder `dataset/raw` harus berisi delapan CSV sumber:

- `transactions.csv`
- `customers.csv`
- `returns.csv`
- `supplier_costs.csv`
- `products.csv`
- `marketing_spend.csv`
- `inventory.csv`
- `price_history.csv`

Instal dependensi dan jalankan skrip:

```powershell
cd "D:\BI\Global-E-Commerce"
python -m pip install pandas numpy
cd etl
python .\etl.py
```

Skrip akan membaca data mentah dari `dataset/raw` dan menulis tabel terperinci serta agregat ke `dataset/clean`. Penjelasan lengkap tersedia di [dokumentasi ETL](etl/README.md).

## Sumber dan Data

Sumber utama adalah **Global E-Commerce & Supply Chain Database** karya Parsa Khavarinejad yang dipublikasikan di Kaggle dengan lisensi MIT. Dashboard hanya menggunakan atribut yang diperlukan untuk analisis KPI dan visualisasi. Kolom identitas pelanggan seperti nama dan email tidak digunakan dalam dashboard.

## Pengujian

Pengujian proyek mencakup:

- Akurasi perhitungan KPI.
- Perpindahan antartab.
- Filter tahun dan bulan.
- Filter lokal negara/kanal.
- Toggle metrik dan kelompok tampilan.
- Sorotan silang lintas grafik.
- Drill-down periode.
- Reset filter.
- Responsivitas dan perilaku lintas peramban.

Untuk validasi manual, bandingkan nilai baseline dashboard tanpa filter dengan hasil agregasi pada skrip ETL/data bersih dan catat selisih yang ditemukan.

## Tim

Kelompok 9:

- Baihaqi Abimanyu Toro Putra — 10241014
- Devina Dian Saputri — 10241022
- Moh Irsyad Fiqi Ferdiansyah Difa Nanda — 10241042
- Zalfa Putri Sopyandi — 10241076

## Referensi

- [D3.js](https://d3js.org/)
- [Dataset Kaggle](https://www.kaggle.com/datasets/parsakh/global-e-commerce-and-supply-chain-database)
- Dokumentasi proses ETL tersedia pada [etl/README.md](etl/README.md).

## Catatan

Nilai pada dashboard dapat dipengaruhi filter periode, filter lokal, dan sorotan silang. Target KPI merupakan acuan tetap historis dan bukan target internal organisasi. Karena D3.js dimuat dari CDN, koneksi internet diperlukan saat membuka dashboard kecuali dependensi D3.js disimpan secara lokal dan referensinya diubah.
