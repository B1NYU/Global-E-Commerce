# Dokumentasi ETL / Data Preparation

Dokumen ini membahas skrip etl.py secara menyeluruh mulai dari data sumber yang diolah, tahapan persiapan data, hingga file keluaran yang dihasilkan. Skrip ini bertujuan untuk menyusun data menjadi tabel fakta dan dimensi, serta menyiapkan agregat yang nantinya digunakan untuk visualisasi D3.js.

## Kebutuhan dan cara menjalankan

Skrip telah dijalankan dengan Python 3.12.5, pandas 2.3.3, dan numpy 2.3.4. Jalankan perintah berikut di PowerShell; sesuaikan lokasi folder jika proyek berada di tempat lain:

```powershell
Set-Location "D:\laragon\www\Business Inteligence\Global-E-Commerce\etl"
python .\etl.py
```

Skrip menentukan lokasi berdasarkan file `etl.py`, bukan current working directory. Skrip membaca delapan CSV dari `Global-E-Commerce\dataset\raw` (tersimpan secara lokal), lalu menulis 12 file CSV di `Global-E-Commerce\dataset\clean`. Hasil pemeriksaan kualitas, integrasi, dan akurasi hanya ditampilkan di terminal.
Dependensi yang diperlukan:

```powershell
python -m pip install pandas numpy
```

Jangan gunakan opsi `python -I` pada perintah ini: isolated mode dapat menyembunyikan instalasi paket pandas beserta dependensinya dari interpreter.

## Data masukan

Folder sumber harus berisi delapan file CSV berikut. Nama file harus sama persis:

| File | Isi |
|---|---|
| `transactions.csv` | Transaksi, status, tanggal, produk, pelanggan, dan nilai penjualan |
| `customers.csv` | Profil dan atribut pelanggan |
| `returns.csv` | Data retur dan pengembalian dana |
| `supplier_costs.csv` | Biaya, waktu kirim, dan pemasok produk |
| `products.csv` | Informasi produk dan kategori |
| `marketing_spend.csv` | Belanja dan kinerja pemasaran bulanan per kanal |
| `inventory.csv` | Informasi persediaan produk |
| `price_history.csv` | Riwayat harga produk per bulan |

Letakkan delapan file sumber di `Global-E-Commerce\dataset\raw` sebelum menjalankan skrip.

## Tahapan ETL
1. **Extract**: membaca delapan CSV mentah.
2. **Validasi kualitas dan relasi**: memeriksa jumlah baris, nilai kosong, duplikasi, keunikan kunci, integritas referensial, rentang tanggal, rumus revenue/profit, serta konsistensi metrik pemasaran.
3. **Transformasi dan perlindungan privasi**: mengubah kolom tanggal, membentuk `date_key` dan `year_month`, membuat flag status transaksi dan kelompok usia, memetakan negara ke wilayah serta kanal berbayar, dan menambahkan atribut pemasok utama. Kolom `first_name`, `last_name`, dan `email` dihapus dari tabel pelanggan hasil ETL.
4. **Pemodelan**: membentuk tiga tabel fakta (`fact_transactions`, `fact_returns`, `fact_marketing_monthly`) dan lima dimensi (`dim_date`, `dim_customer`, `dim_product`, `dim_country`, `dim_channel`). Grain pemasaran tetap bulan × kanal, sehingga tidak digabung langsung per baris dengan transaksi harian.
5. **Ekspor**: menyimpan 8 tabel terperinci dan 4 agregat D3 langsung di folder `dataset\clean`.
6. **Pemeriksaan**: menampilkan hasil validasi kualitas, integrasi, dan uji akurasi KPI di terminal. Hasil pemeriksaan tidak ditulis ke file.

## Keluaran

File hasil tabel dibuat langsung di `dataset\clean`, sesuai struktur folder proyek:

### Tabel terperinci

`dim_date.csv`, `dim_customer.csv`, `dim_product.csv`, `dim_country.csv`, `dim_channel.csv`, `fact_transactions.csv`, `fact_returns.csv`, dan `fact_marketing_monthly.csv`.

### Agregat untuk visualisasi D3.js

| File | Grain |
|---|---|
| `sales_monthly.csv` | Bulan × kanal × kategori × negara × status × status premium |
| `returns_monthly.csv` | Bulan transaksi × kategori × negara × alasan retur |
| `marketing_monthly.csv` | Bulan × kanal |
| `kpi_monthly.csv` | Bulan |

Keempat file agregat D3 pada data yang diuji berukuran total sekitar 2,789 MB (desimal), di bawah batas 10 MB.

## Hasil verifikasi

Skrip dijalankan terhadap delapan CSV sumber yang tersedia. Hasilnya:

- 100.000 transaksi, 7.126 retur, dan 216 baris pemasaran dipertahankan pada tabel fakta terkait.
- Semua 26 uji akurasi berstatus `LULUS` pada terminal.
- Seluruh 12 tabel CSV yang dihasilkan memiliki header, jumlah baris, dan isi yang sama dengan CSV bernama sama yang sudah ada di folder `dataset\clean`.
- Dari 71 pemeriksaan kualitas, 59 berstatus `LULUS`, 11 `INFO`, dan satu `PERLU DIHAPUS`. Temuan terakhir adalah kolom identitas pelanggan sebelum transformasi; ketiga kolom tersebut memang dihapus dari `dim_customer.csv`.

Untuk mengulang verifikasi, jalankan perintah di atas dan periksa ringkasan kualitas, integrasi, serta uji akurasi pada terminal.