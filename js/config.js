// Target tetap tingkat perusahaan (sesuai laporan, Tabel 3.6)
export const TARGETS = { gpm: 34.2, aov: 540, ocr: 88.7, ret: 6.7, roas: 15.1, cac: 40.6, ctr: 3.0 };

// Warna status: satu arti di seluruh dashboard
export const COLORS = { ok: "#4d7cff", bad: "#f0a45d", neutral: "#4d7cff", dim: "#333d6e", trend: "#8fa8ff" };

// Definisi tiap KPI. hi = true berarti makin tinggi makin baik.
export const KPI_SPEC = {
    gpm: {
        label: "Margin laba (GPM)", group: "hasil", hi: true,
        f: v => v.toFixed(2) + "%", gap: v => v.toFixed(2) + " poin",
    },
    aov: {
        label: "Nilai pesanan (AOV)", group: "hasil", hi: true,
        f: v => "$" + d3.format(",.2f")(v), gap: v => "$" + d3.format(",.2f")(v),
    },
    ocr: {
        label: "Pesanan selesai (OCR)", group: "hasil", hi: true,
        f: v => v.toFixed(2) + "%", gap: v => v.toFixed(2) + " poin",
    },
    ret: {
        label: "Tingkat retur", group: "hasil", hi: false,
        f: v => v.toFixed(2) + "%", gap: v => v.toFixed(2) + " poin",
    },
    roas: {
        label: "Hasil iklan (ROAS)", group: "pendorong", hi: true,
        f: v => v.toFixed(2) + "x", gap: v => v.toFixed(2) + "x",
    },
    cac: {
        label: "Biaya akuisisi (CAC)", group: "pendorong", hi: false,
        f: v => "$" + d3.format(",.2f")(v), gap: v => "$" + d3.format(",.2f")(v),
    },
    ctr: {
        label: "Rasio klik (CTR)", group: "pendorong", hi: true,
        f: v => v.toFixed(2) + "%", gap: v => v.toFixed(2) + " poin",
    }
};

export const KPI_GROUPS = [
    { id: "hasil", title: "Kinerja Bisnis", ids: ["gpm", "aov", "ocr", "ret"] },
    { id: "pendorong", title: "Pemasaran", ids: ["roas", "cac", "ctr"] }
];

export const TAB_META = {
    ringkasan: {
        title: "Ringkasan Performa Bisnis",
        desc: "Tiga kartu KPI dan empat grafik untuk gambaran cepat kinerja bisnis."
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
        title: "Operasional & Retur Pesanan",
        desc: "Identifikasi penyebab retur, beban refund, dan tingkat pembatalan pesanan."
    }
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
    gpmCountry: "Semua",
    year: "Semua",
    statusChannel: "Semua",
    cacChannel: "Semua",
    txGpmCountry: "Semua",
    mktMetric: "cac",
    mktGroup: "Semua",
    opsDim: "category"
};