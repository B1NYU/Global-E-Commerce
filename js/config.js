// Target tetap tingkat perusahaan (sesuai laporan, Tabel 3.6)
export const TARGETS = { gpm: 34.2, aov: 540, ocr: 88.7, ret: 6.7, roas: 15.1, cac: 40.6, ctr: 3.0 };

// Warna status: satu arti di seluruh dashboard
export const COLORS = { ok: "#315e78", bad: "#c49a35", neutral: "#8b9eaa", dim: "#e5edf1", trend: "#244d67" };

// Definisi tiap KPI. hi = true berarti makin tinggi makin baik.
export const KPI_SPEC = {
    gpm: {
        nama: "Margin Laba Kotor (GPM)", label: "Margin laba (GPM)", group: "hasil", hi: true,
        f: v => v.toFixed(2) + "%", gap: v => v.toFixed(2) + " poin",
        info: "Laba kotor ÷ pendapatan, hanya pesanan selesai. Makin tinggi makin baik."
    },
    aov: {
        nama: "Rata-Rata Nilai Pesanan (AOV)", label: "Nilai pesanan (AOV)", group: "hasil", hi: true,
        f: v => "$" + d3.format(",.2f")(v), gap: v => "$" + d3.format(",.2f")(v),
        info: "Pendapatan ÷ jumlah pesanan selesai. Makin tinggi makin baik."
    },
    ocr: {
        nama: "Tingkat Penyelesaian Pesanan (OCR)", label: "Pesanan selesai (OCR)", group: "hasil", hi: true,
        f: v => v.toFixed(2) + "%", gap: v => v.toFixed(2) + " poin",
        info: "Pesanan selesai ÷ semua pesanan (selesai + refund + dibatalkan)."
    },
    ret: {
        nama: "Tingkat Pengembalian Barang (Retur)", label: "Tingkat retur", group: "hasil", hi: false,
        f: v => v.toFixed(2) + "%", gap: v => v.toFixed(2) + " poin",
        info: "Pesanan berstatus refund/retur ÷ semua pesanan (termasuk yang dibatalkan). Makin rendah makin baik."
    },
    roas: {
        nama: "Imbal Hasil Belanja Iklan (ROAS, bruto)", label: "Hasil iklan (ROAS)", group: "pendorong", hi: true,
        f: v => v.toFixed(2) + "x", gap: v => v.toFixed(2) + "x",
        info: "Pendapatan iklan ÷ biaya iklan. Bersifat bruto: pendapatan mencakup pesanan batal dan refund."
    },
    cac: {
        nama: "Biaya Akuisisi Pelanggan (CAC)", label: "Biaya akuisisi (CAC)", group: "pendorong", hi: false,
        f: v => "$" + d3.format(",.2f")(v), gap: v => "$" + d3.format(",.2f")(v),
        info: "Biaya iklan ÷ pembeli aktif per kanal (bukan pelanggan baru murni). Makin rendah makin baik."
    },
    ctr: {
        nama: "Rasio Klik Tayang (CTR)", label: "Rasio klik (CTR)", group: "pendorong", hi: true,
        f: v => v.toFixed(2) + "%", gap: v => v.toFixed(2) + " poin",
        info: "Klik iklan ÷ tayangan iklan. Makin tinggi makin baik."
    }
};

export const KPI_GROUPS = [
    { id: "hasil", title: "Kinerja Bisnis", ids: ["gpm", "aov", "ocr", "ret"] },
    { id: "pendorong", title: "Pemasaran", ids: ["roas", "cac", "ctr"] }
];

export const TAB_META = {
    ringkasan: {
        title: "Ringkasan Umum Performa Bisnis",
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
        title: "Retur & Operasional Pesanan",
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
    ocrYear: "Semua",
    statusChannel: "Semua",
    cacChannel: "Semua",
    txGpmCountry: "Semua",
    txAovYear: "Semua",
    txCountryYear: "Semua",
    mktRoasYear: "Semua",
    mktCacYear: "Semua",
    mktTrendYear: "Semua",
    opsReasonYear: "Semua",
    opsRefundYear: "Semua",
    opsCancelYear: "Semua",
    mktMetric: "cac",
    mktGroup: "Semua",
    opsDim: "category"
};
