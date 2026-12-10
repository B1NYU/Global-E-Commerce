// Target tetap tingkat perusahaan (sesuai laporan, Tabel 3.6)
export const TARGETS = { gpm: 34.2, aov: 540, ocr: 88.7, ret: 6.7, roas: 15.1, cac: 40.6, ctr: 3.0 };

// Baseline 36 bulan (Jan 2022 - Des 2024)
export const BASELINES = { gpm: 33.86, aov: 529.56, ocr: 87.83, ret: 7.13, roas: 13.86, cac: 44.06, ctr: 2.70 };

// Warna status: satu arti di seluruh dashboard
export const COLORS = { ok: "#2a7650", bad: "#d9728f", neutral: "#7a98b2", dim: "#d5dfd8", trend: "#4a7391" };

// Definisi tiap KPI. hi = true berarti makin tinggi makin baik.
export const KPI_SPEC = {
    gpm: {
        nama: "Margin Laba Kotor (GPM)", group: "hasil", hi: true,
        f: v => v.toFixed(2) + "%", gap: v => v.toFixed(2) + " poin",
        info: "Laba kotor ÷ pendapatan, hanya pesanan selesai. Makin tinggi makin baik."
    },
    aov: {
        nama: "Rata-Rata Nilai Pesanan (AOV)", group: "hasil", hi: true,
        f: v => "$" + d3.format(",.2f")(v), gap: v => "$" + d3.format(",.2f")(v),
        info: "Pendapatan ÷ jumlah pesanan selesai. Makin tinggi makin baik."
    },
    ocr: {
        nama: "Tingkat Penyelesaian Pesanan (OCR)", group: "hasil", hi: true,
        f: v => v.toFixed(2) + "%", gap: v => v.toFixed(2) + " poin",
        info: "Pesanan selesai ÷ semua pesanan (selesai + refund + dibatalkan)."
    },
    ret: {
        nama: "Tingkat Pengembalian Barang (Retur)", group: "hasil", hi: false,
        f: v => v.toFixed(2) + "%", gap: v => v.toFixed(2) + " poin",
        info: "Pesanan berstatus refund/retur ÷ semua pesanan (termasuk yang dibatalkan). Makin rendah makin baik."
    },
    roas: {
        nama: "Imbal Hasil Belanja Iklan (ROAS, bruto)", group: "pendorong", hi: true,
        f: v => v.toFixed(2) + "x", gap: v => v.toFixed(2) + "x",
        info: "Pendapatan iklan ÷ biaya iklan. Bersifat bruto: pendapatan mencakup pesanan batal dan refund."
    },
    cac: {
        nama: "Biaya Akuisisi Pelanggan (CAC)", group: "pendorong", hi: false,
        f: v => "$" + d3.format(",.2f")(v), gap: v => "$" + d3.format(",.2f")(v),
        info: "Biaya iklan ÷ pembeli aktif per kanal (bukan pelanggan baru murni). Makin rendah makin baik."
    },
    ctr: {
        nama: "Rasio Klik Tayang (CTR)", group: "pendorong", hi: true,
        f: v => v.toFixed(2) + "%", gap: v => v.toFixed(2) + " poin",
        info: "Klik iklan ÷ tayangan iklan. Makin tinggi makin baik."
    }
};

export const KPI_GROUPS = [
    { id: "hasil", title: "KPI hasil (lagging)", ids: ["gpm", "aov", "ocr", "ret"] },
    { id: "pendorong", title: "KPI pendorong pemasaran (leading)", ids: ["roas", "cac", "ctr"] }
];

export const TAB_META = {
    ringkasan: {
        title: "Ringkasan Umum Performa Bisnis",
        desc: "Gambaran singkat pendapatan, margin laba, penyelesaian pesanan, dan efisiensi iklan."
    },
    transaksi: {
        title: "Transaksi & Profitabilitas",
        desc: "Analisis margin laba kotor (GPM), nilai pesanan (AOV), segmen pelanggan, dan negara."
    },
    pemasaran: {
        title: "Efisiensi Pemasaran Digital",
        desc: "Evaluasi ROAS, biaya akuisisi pelanggan (CAC), dan CTR per kanal pemasaran."
    },
    operasional: {
        title: "Retur & Operasional Pesanan",
        desc: "Identifikasi penyebab retur, beban refund, dan tingkat pembatalan pesanan."
    }
};

// Filter yang berlaku di tiap tab
export const FILTER_APPLIES = {
    ringkasan: { tahun: true, kategori: true, negara: true, channel: true },
    transaksi: { tahun: true, kategori: true, negara: true, channel: true },
    pemasaran: { tahun: true, kategori: false, negara: false, channel: true },
    operasional: { tahun: true, kategori: true, negara: true, channel: true }
};

export const FILTER_LABEL = { tahun: "Tahun", kategori: "Kategori", negara: "Negara", channel: "Kanal" };

// Id elemen <select> untuk tiap filter
export const FILTER_SELECT = {
    tahun: "#selTahun", kategori: "#selKategori", negara: "#selNegara", channel: "#selChannel"
};

export const LABEL_CHANNEL = {
    organic_search: "Organic Search", paid_search: "Paid Search", social_media: "Social Media",
    email: "Email", direct: "Direct", referral: "Referral"
};

export const LABEL_REASON = {
    not_as_described: "Tidak Sesuai Deskripsi", defective: "Barang Cacat", changed_mind: "Berubah Pikiran",
    wrong_item: "Barang Salah", late_delivery: "Pengiriman Terlambat"
};

export const LABEL_STATUS = { completed: "Selesai", refunded: "Retur / Refund", cancelled: "Dibatalkan" };

export const BULAN = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];


export const state = {
    tab: "ringkasan",
    tahun: "Semua",
    kategori: "Semua",
    negara: "Semua",
    channel: "Semua",
    mktMetric: "cac",
    mktGroup: "Semua",
    opsDim: "category"
};
