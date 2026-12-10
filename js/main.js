import { TAB_META, FILTER_APPLIES, FILTER_LABEL, FILTER_SELECT, LABEL_CHANNEL, state } from "./config.js";
import { setupStaticElements, loadData, filterSales, filterMarketing, filterReturns, irisanAktif, hideTip } from "./helpers.js";
import { renderRingkasan, renderTransaksi, renderPemasaran, renderOperasional } from "./tabs.js";

const LABEL_ID = { tahun: "#lbTahun", kategori: "#lbKategori", negara: "#lbNegara", channel: "#lbChannel" };

// Isi opsi dropdown dari data (dipanggil sekali saat inisialisasi)
function populateFilterOptions(db) {
    const unik = key => [...new Set(db.sales.map(d => d[key]))].sort();

    const isi = (selector, values, labelSemua, labelFn = d => d) => {
        d3.select(selector).selectAll("option").data(["Semua", ...values])
            .join("option").attr("value", d => d).text(d => d === "Semua" ? labelSemua : labelFn(d));
    };

    isi("#selKategori", unik("category"), "Semua Kategori");
    isi("#selNegara", unik("country"), "Semua Negara");
    isi("#selChannel", unik("channel"), "Semua Kanal", d => LABEL_CHANNEL[d] || d);
}

function updateSelectAvailability(applies) {
    Object.keys(FILTER_SELECT).forEach(k => {
        d3.select(FILTER_SELECT[k]).property("disabled", !applies[k])
            .attr("title", applies[k] ? null : "Filter ini tidak berlaku di tab ini");
        d3.select(LABEL_ID[k]).classed("disabled", !applies[k]);
    });
}

// Chip filter aktif (bisa dihapus satu per satu)
function renderChips(applies, rerender) {
    const nilaiFilter = {
        tahun: state.tahun,
        kategori: state.kategori,
        negara: state.negara,
        channel: state.channel === "Semua" ? "Semua" : (LABEL_CHANNEL[state.channel] || state.channel)
    };
    const aktif = Object.keys(nilaiFilter).filter(k => state[k] !== "Semua");
    const chips = d3.select("#chips");
    chips.html("");

    if (!aktif.length) {
        chips.append("span").attr("class", "none").text("Menampilkan semua data (2022–2024)");
        return;
    }

    chips.append("span").attr("class", "none").text("Filter aktif:");
    aktif.forEach(k => {
        const b = chips.append("button").attr("type", "button")
            .attr("class", "chip" + (applies[k] ? "" : " muted"))
            .attr("aria-label", `Hapus filter ${FILTER_LABEL[k]} ${nilaiFilter[k]}`)
            .attr("title", applies[k] ? "Klik untuk menghapus filter" : "Tidak berlaku di tab ini · klik untuk menghapus")
            .on("click", () => {
                state[k] = "Semua";
                d3.select(FILTER_SELECT[k]).property("value", "Semua");
                rerender();
            });
        b.append("span").text(`${FILTER_LABEL[k]}: ${nilaiFilter[k]}`);
        b.append("span").attr("class", "x").attr("aria-hidden", "true").text("✕");
    });
}

// Catatan jika sebagian elemen tidak terpengaruh filter / target berlaku untuk perusahaan
function renderHint() {
    const hints = [];

    if (state.tab === "pemasaran") {
        hints.push("Data pemasaran hanya tersedia per bulan × kanal, sehingga filter Kategori dan Negara tidak berlaku di tab ini.");
    } else if (state.tab === "ringkasan" && (state.kategori !== "Semua" || state.negara !== "Semua")) {
        hints.push("ROAS, CAC, dan CTR tidak terpengaruh filter Kategori/Negara (data pemasaran hanya per bulan × kanal).");
    } else if (state.tab === "operasional" && state.channel !== "Semua") {
        hints.push("Filter Kanal memengaruhi kartu OCR/Retur dan grafik pembatalan, tetapi tidak grafik alasan retur dan beban refund (data retur tidak memuat kanal).");
    }

    if (irisanAktif() && state.tab !== "pemasaran") {
        hints.push("Target KPI adalah target tingkat perusahaan; nilai untuk irisan yang dipilih hanya dibandingkan sebagai acuan.");
    }

    const hint = hints.join(" ");
    d3.select("#filterHint").property("hidden", !hint).text(hint);
}

function renderFilterUI(rerender) {
    const applies = FILTER_APPLIES[state.tab];
    updateSelectAvailability(applies);
    renderChips(applies, rerender);
    renderHint();
}

// ---------- Render terpusat ----------
/* ============================================================
   render.js — render terpusat: menyaring data lalu memanggil tab aktif
   ============================================================ */


const TAB_RENDERERS = {
    ringkasan: renderRingkasan,
    transaksi: renderTransaksi,
    pemasaran: renderPemasaran,
    operasional: renderOperasional
};

// Subjudul tiap grafik + keterangan periode
const SUBTITLES = {
    "#small-ring-trend": "Perkembangan penjualan",
    "#small-ring-status": "Selesai vs Retur/Refund vs Dibatalkan",
    "#small-tx-gpm": "Klik batang untuk memfilter kategori",
    "#small-tx-aov": "Evaluasi segmen pelanggan terhadap target",
    "#small-tx-country": "Klik batang untuk memfilter negara",
    "#small-mkt-roas": "Klik batang untuk memfilter kanal",
    "#small-mkt-cac": "Klik batang untuk memfilter kanal",
    "#small-mkt-trend": "Titik hijau = bulan mencapai target, merah muda = belum",
    "#small-ops-reason": "Jumlah kasus pengembalian",
    "#small-ops-refund": "Total nilai pengembalian dana dan persentase dari total",
    "#small-ops-cancel": "Klik batang untuk memfilter kanal"
};

function updateHeaderAndSubtitles() {
    const meta = TAB_META[state.tab];
    d3.select("#pageTitle").text(meta.title);
    d3.select("#pageDesc").text(meta.desc);

    const periode = state.tahun === "Semua" ? "2022–2024" : "tahun " + state.tahun;
    Object.entries(SUBTITLES).forEach(([selector, teks]) => {
        d3.select(selector).text(`${teks} · ${periode}`);
    });
}

function createRenderer(db) {
    function render() {
        updateHeaderAndSubtitles();
        renderFilterUI(render);

        // Beberapa grafik menampilkan semua pilihan pada satu dimensi,
        // jadi butuh data yang filter dimensi itu diabaikan.
        const ctx = {
            db,
            render,
            salesFull: filterSales(db),
            salesNoCat: filterSales(db, "kategori"),
            salesNoCountry: filterSales(db, "negara"),
            salesNoChan: filterSales(db, "channel"),
            mktFull: filterMarketing(db),
            mktNoChan: filterMarketing(db, "channel"),
            retFiltered: filterReturns(db.returns),
            supFiltered: filterReturns(db.supplierReturns)
        };

        TAB_RENDERERS[state.tab](ctx);
    }
    return render;
}

// ---------- Event listener ----------
/* ============================================================
   events.js — pendaftaran event listener (filter, navigasi, toggle)
   ============================================================ */


// Tandai tombol toggle yang aktif (aria-pressed + kelas .active)
function setPressed(selector, attr, val) {
    d3.selectAll(selector + " .toggle-btn").each(function () {
        const on = this.dataset[attr] === val;
        d3.select(this).classed("active", on).attr("aria-pressed", on);
    });
}

function bindFilters(render) {
    Object.keys(FILTER_SELECT).forEach(key => {
        d3.select(FILTER_SELECT[key]).on("change", e => {
            state[key] = e.target.value;
            render();
        });
    });

    d3.select("#reset").on("click", () => {
        Object.keys(FILTER_SELECT).forEach(key => {
            state[key] = "Semua";
            d3.select(FILTER_SELECT[key]).property("value", "Semua");
        });
        render();
    });
}

function bindNavigation(render) {
    d3.selectAll(".nav-btn").on("click", function () {
        state.tab = this.dataset.tab;
        d3.selectAll(".nav-btn").classed("active", false).attr("aria-current", null);
        d3.select(this).classed("active", true).attr("aria-current", "page");
        d3.selectAll(".tab-panel").attr("hidden", true);
        d3.select("#tab-" + state.tab).attr("hidden", null);
        hideTip();
        render();
    });
}

function bindToggles(render) {
    const bind = (groupSelector, dataAttr, stateKey) => {
        d3.selectAll(groupSelector + " .toggle-btn").on("click", function () {
            state[stateKey] = this.dataset[dataAttr];
            setPressed(groupSelector, dataAttr, state[stateKey]);
            render();
        });
    };

    bind("#toggle-mkt", "metric", "mktMetric");
    bind("#toggle-group-mkt", "g", "mktGroup");
    bind("#toggle-ops", "dim", "opsDim");
}

function bindEvents(render) {
    bindFilters(render);
    bindNavigation(render);
    bindToggles(render);
}

// ---------- Inisialisasi ----------
/* ============================================================
   main.js — titik masuk dashboard
   Urutan: siapkan elemen statis -> muat CSV -> isi filter -> render
   ============================================================ */


function showLoadError(err) {
    console.error("Gagal memuat CSV:", err);
    document.getElementById("loading").hidden = true;
    const errBox = document.getElementById("loadError");
    errBox.hidden = false;
    errBox.innerHTML = `
    <strong>Perhatian:</strong> Gagal memuat file CSV dari folder <code>dataset/</code>.<br>
    Buka file ini menggunakan <strong>Live Server</strong> di VS Code (klik kanan <code>index.html</code> &rarr; <em>Open with Live Server</em>).
  `;
}

async function main() {
    setupStaticElements();

    let db;
    try {
        db = await loadData();
    } catch (err) {
        showLoadError(err);
        return;
    }

    document.getElementById("loading").hidden = true;
    populateFilterOptions(db);

    const render = createRenderer(db);
    bindEvents(render);
    render();
}

main();
