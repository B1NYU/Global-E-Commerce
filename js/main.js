import { applyCrossHighlights, applyFilters, initFilters } from "./filters.js";
import { TAB_META, LABEL_CHANNEL, state } from "./config.js";
import { setupStaticElements, loadData, hideTip } from "./helpers.js";
import { renderRingkasan, renderTransaksi, renderPemasaran, renderOperasional } from "./tabs.js";

const filterWidthContext = document.createElement("canvas").getContext("2d");

function fitFilterSelectWidths() {
    if (!filterWidthContext) {
        throw new Error("Tidak dapat mengukur lebar dropdown filter.");
    }

    document.querySelectorAll(".page-controls select, .chart-filter select").forEach(select => {
        const selectedOption = select.options[select.selectedIndex];
        if (!selectedOption) return;

        const style = getComputedStyle(select);
        filterWidthContext.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
        const textWidth = filterWidthContext.measureText(selectedOption.text).width;
        const horizontalSpace = ["paddingLeft", "paddingRight", "borderLeftWidth", "borderRightWidth"]
            .reduce((total, property) => total + parseFloat(style[property]), 0);

        select.style.width = `${Math.ceil(textWidth + horizontalSpace)}px`;
    });
}

function populateChartFilterOptions(db) {
    const fill = (selector, values, allLabel, labelFn = value => value) => {
        d3.select(selector).selectAll("option").data(["Semua", ...values])
            .join("option").attr("value", d => d)
            .text(d => d === "Semua" ? allLabel : labelFn(d));
    };
    const unique = (rows, key) => [...new Set(rows.map(d => d[key]))].sort();

    const years = unique([...db.sales, ...db.marketing, ...db.returns, ...db.supplierReturns], "year");

    fill("#selGpmCountry", unique(db.sales, "country"), "Semua");
    fill("#selYear", years, "Semua");
    fill("#selStatusChannel", unique(db.sales, "channel"), "Semua Kanal", d => LABEL_CHANNEL[d] || d);
    fill("#selCacChannel", unique(db.marketing, "channel"), "Semua Kanal", d => LABEL_CHANNEL[d] || d);
    fill("#selTxGpmCountry", unique(db.sales, "country"), "Semua");
}

// ---------- Render terpusat ----------
/* ============================================================
   render.js — render terpusat untuk tab aktif
   ============================================================ */


const TAB_RENDERERS = {
    ringkasan: renderRingkasan,
    transaksi: renderTransaksi,
    pemasaran: renderPemasaran,
    operasional: renderOperasional
};

// Subjudul tiap grafik
const SUBTITLES = {
    "#small-kpi-gpm": "Perbandingan GPM kategori terhadap target",
    "#small-kpi-ocr": "Warna semakin gelap menunjukkan OCR makin dekat atau mencapai target",
    "#small-kpi-status": "Komposisi status pesanan untuk kanal terpilih",
    "#small-kpi-cac": "Biaya iklan ÷ pelanggan aktual per kanal terpilih",
    "#small-tx-gpm": "Perbandingan margin laba kotor per kategori",
    "#small-tx-aov": "Evaluasi segmen pelanggan terhadap target",
    "#small-tx-country": "Perbandingan pendapatan dan GPM per negara",
    "#small-mkt-roas": "Perbandingan ROAS per kanal",
    "#small-mkt-cac": "Perbandingan CAC per kanal",
    "#small-mkt-trend": "Titik navy = bulan mencapai target, gold = belum",
    "#small-ops-reason": "Jumlah kasus pengembalian",
    "#small-ops-refund": "Total nilai pengembalian dana dan persentase dari total",
    "#small-ops-cancel": "Perbandingan tingkat pembatalan pesanan per kanal"
};

function updateHeaderAndSubtitles() {
    const meta = TAB_META[state.tab];
    d3.select("#pageTitle").text(meta.title);
    const desc = d3.select("#pageDesc");
    desc.text(meta.desc).attr("hidden", state.tab === "ringkasan" ? true : null);

    Object.entries(SUBTITLES).forEach(([selector, teks]) => {
        const country = selector === "#small-tx-gpm" && state.txGpmCountry !== "Semua"
            ? ` · ${state.txGpmCountry}`
            : "";
        d3.select(selector).text(`${teks}${country}`);
    });
}

function createRenderer(db) {
    function render() {
        fitFilterSelectWidths();
        updateHeaderAndSubtitles();

        const ctx = {
            db,
            worldMap: db.worldMap,
            salesFull: applyFilters(db.sales),
            salesNoCat: applyFilters(db.sales),
            salesNoChan: applyFilters(db.sales),
            mktFull: applyFilters(db.marketing),
            mktNoChan: applyFilters(db.marketing),
            retFiltered: applyFilters(db.returns),
            supFiltered: applyFilters(db.supplierReturns)
        };

        TAB_RENDERERS[state.tab](ctx);
        applyCrossHighlights();
    }
    return render;
}

// ---------- Event listener ----------
/* ============================================================
   events.js — pendaftaran event listener (navigasi dan toggle)
   ============================================================ */


// Tandai tombol toggle yang aktif (aria-pressed + kelas .active)
function setPressed(selector, attr, val) {
    d3.selectAll(selector + " .toggle-btn").each(function () {
        const on = this.dataset[attr] === val;
        d3.select(this).classed("active", on).attr("aria-pressed", on);
    });
}

function bindChartFilters(render) {
    [
        ["#selGpmCountry", "gpmCountry"],
        ["#selStatusChannel", "statusChannel"],
        ["#selCacChannel", "cacChannel"],
        ["#selTxGpmCountry", "txGpmCountry"]
    ].forEach(([selector, key]) => {
        d3.select(selector).on("change", e => {
            state[key] = e.target.value;
            render();
        });
    });

    d3.select("#selYear").on("change", e => {
        state.year = e.target.value;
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
    bindChartFilters(render);
    initFilters(render);
    bindNavigation(render);
    bindToggles(render);

    let resizeTimer;
    let lastW = window.innerWidth;
    let lastH = window.innerHeight;
    window.addEventListener("resize", () => {
        if (window.innerWidth === lastW && window.innerHeight === lastH) return;
        lastW = window.innerWidth;
        lastH = window.innerHeight;
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(render, 120);
    });
}

// ---------- Inisialisasi ----------
/* ============================================================
   main.js — titik masuk dashboard
   Urutan: siapkan elemen statis -> muat CSV -> isi filter tiap grafik -> render
   ============================================================ */


function showLoadError(err) {
    console.error("Gagal memuat data dashboard:", err);
    document.getElementById("loading").hidden = true;
    const errBox = document.getElementById("loadError");
    errBox.hidden = false;
    errBox.innerHTML = `
    <strong>Perhatian:</strong> Gagal memuat data dari folder <code>dataset/</code>.<br>
    Buka file ini menggunakan <strong>Live Server</strong> di VS Code (klik kanan <code>index.html</code> &rarr; <em>Open with Live Server</em>).
  `;
    if (err && err.message) {
        const detail = document.createElement("div");
        detail.style.marginTop = "6px";
        detail.style.fontSize = "12px";
        detail.textContent = "Detail: " + err.message;
        errBox.appendChild(detail);
    }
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
    populateChartFilterOptions(db);

    const render = createRenderer(db);
    bindEvents(render);
    render();
}

main();