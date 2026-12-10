import { COLORS, TARGETS, BASELINES, BULAN, KPI_SPEC, KPI_GROUPS } from "./config.js";
import { state } from "./config.js";

export const fmtYM = ym => BULAN[+ym.slice(5, 7) - 1] + " " + ym.slice(2, 4);

export const fmtNum = d3.format(",.0f");
export const fmtMoney0 = d => "$" + d3.format(",.0f")(d);
export const fmtMoney2 = d => "$" + d3.format(",.2f")(d);

export const fmtShort = d => {
    if (Math.abs(d) >= 1e6) return "$" + (d / 1e6).toFixed(1) + "M";
    if (Math.abs(d) >= 1e3) return "$" + (d / 1e3).toFixed(0) + "K";
    return "$" + d.toFixed(0);
};

export const REDUCED_MOTION =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// ---------- Tooltip ----------
/* ============================================================
   ui/tooltip.js — tooltip mengambang untuk grafik
   ============================================================ */

const tooltip = d3.select("#tooltip");

export const moveTip = ev => {
    const left = ev.pageX + 260 > window.innerWidth ? ev.pageX - 230 : ev.pageX + 12;
    tooltip.style("left", left + "px").style("top", (ev.pageY - 24) + "px");
};

export const showTip = (ev, html) => {
    tooltip.style("opacity", 1).html(html);
    moveTip(ev);
};

// Tooltip untuk navigasi keyboard: diposisikan di samping elemen yang fokus
export const tipAtEl = (el, html) => {
    const r = el.getBoundingClientRect();
    tooltip.style("opacity", 1).html(html);
    const left = Math.min(r.right + window.scrollX + 8, window.scrollX + window.innerWidth - 250);
    tooltip.style("left", left + "px").style("top", (r.top + window.scrollY) + "px");
};

export const hideTip = () => tooltip.style("opacity", 0);

// ---------- Persiapan elemen statis (legenda & scroll SVG) ----------
/* ============================================================
   ui/setup.js — persiapan awal elemen statis (SVG & legenda)
   ============================================================ */


// Legenda grafik (satu sumber, dipakai ulang lewat atribut data-legend)
const LEGENDS = {
    target: `<span class="lg"><i class="sw" style="background:${COLORS.ok}"></i>Mencapai target</span>
           <span class="lg"><i class="sw" style="background:${COLORS.bad}"></i>Belum mencapai</span>
           <span class="lg"><i class="ln"></i>Garis target</span>`,
    avg: `<span class="lg"><i class="sw" style="background:${COLORS.neutral}"></i>Tingkat pembatalan</span>
        <span class="lg"><i class="ln gray"></i>Rata-rata semua kanal</span>`,
    trend: `<span class="lg"><i class="sw" style="background:${COLORS.ok}"></i>Bulan mencapai target</span>
          <span class="lg"><i class="sw" style="background:${COLORS.bad}"></i>Bulan belum mencapai</span>
          <span class="lg"><i class="ln"></i>Garis target</span>`
};

// Bungkus tiap SVG agar bisa digeser horizontal di layar kecil
function wrapChartsForScroll() {
    document.querySelectorAll(".chart-box svg").forEach(s => {
        const vb = s.viewBox.baseVal;
        const wrap = document.createElement("div");
        wrap.className = "chart-scroll";
        s.parentNode.insertBefore(wrap, s);
        wrap.appendChild(s);
        s.style.setProperty("--minw", Math.round(Math.min(vb.width * 0.85, 600)) + "px");
    });
}

function renderLegends() {
    document.querySelectorAll("[data-legend]").forEach(el => {
        el.innerHTML = LEGENDS[el.dataset.legend];
    });
    document.getElementById("legend-ring-trend").innerHTML =
        `<span class="lg"><i class="sw" style="background:rgba(217,114,143,0.18)"></i>Nov–Des (musim puncak)</span>`;
}

export function setupStaticElements() {
    wrapChartsForScroll();
    renderLegends();
}

// ---------- Muat data CSV ----------
/* ============================================================
   data.js — memuat dan memetakan file CSV ke objek JavaScript
   ============================================================ */

const DATA_DIR = "dataset/clean/";

export async function loadData() {
    const [salesRaw, mktRaw, retRaw, factRetRaw, prodRaw, chanRaw] = await Promise.all([
        d3.csv(DATA_DIR + "sales_monthly.csv"),
        d3.csv(DATA_DIR + "marketing_monthly.csv"),
        d3.csv(DATA_DIR + "returns_monthly.csv"),
        d3.csv(DATA_DIR + "fact_returns.csv"),
        d3.csv(DATA_DIR + "dim_product.csv"),
        d3.csv(DATA_DIR + "dim_channel.csv")
    ]);

    const prodSupplier = new Map(prodRaw.map(d => [d.product_id, d.primary_supplier_name || "Lainnya"]));
    const paid = new Map(chanRaw.map(d => [d.channel, d.is_paid === "1"]));

    const sales = salesRaw.map(d => ({
        ym: d.year_month, year: d.year_month.slice(0, 4), channel: d.channel, category: d.category,
        country: d.country, status: d.status, isPremium: d.is_premium,
        nTx: +d.n_tx || 0, revenue: +d.revenue_usd || 0, profit: +d.profit_usd || 0
    }));

    const marketing = mktRaw.map(d => ({
        ym: d.year_month, year: d.year_month.slice(0, 4), channel: d.channel,
        spend: +d.spend_usd || 0, impressions: +d.impressions || 0, clicks: +d.clicks || 0,
        customers: +d.actual_customers || 0, revenue: +d.actual_revenue_usd || 0
    }));

    const returns = retRaw.map(d => ({
        ym: d.year_month, year: d.year_month.slice(0, 4), category: d.category, country: d.country,
        reason: d.reason, nReturns: +d.n_returns || 0, refund: +d.refund_amount_usd || 0
    }));

    const supplierReturns = factRetRaw.map(d => ({
        ym: d.transaction_year_month, year: d.transaction_year_month.slice(0, 4), category: d.category,
        country: d.country, supplier: prodSupplier.get(d.product_id) || "Lainnya",
        refund: +d.refund_amount_usd || 0
    }));

    return { sales, marketing, returns, supplierReturns, paid };
}

// ---------- Filter data ----------
/* ============================================================
   filters.js — menyaring dataset berdasarkan state filter
   ============================================================ */


// `abaikan` = nama filter yang sengaja dilewati (dipakai grafik yang
// menampilkan semua pilihan pada dimensi itu, mis. semua kategori).
export function filterSales(db, abaikan = null) {
    return db.sales.filter(d =>
        (state.tahun === "Semua" || d.year === state.tahun) &&
        (abaikan === "kategori" || state.kategori === "Semua" || d.category === state.kategori) &&
        (abaikan === "negara" || state.negara === "Semua" || d.country === state.negara) &&
        (abaikan === "channel" || state.channel === "Semua" || d.channel === state.channel)
    );
}

export function filterMarketing(db, abaikan = null) {
    return db.marketing.filter(d =>
        (state.tahun === "Semua" || d.year === state.tahun) &&
        (abaikan === "channel" || state.channel === "Semua" || d.channel === state.channel)
    );
}

// Data retur tidak memuat kanal, jadi hanya tahun, kategori, dan negara.
export function filterReturns(rows) {
    return rows.filter(d =>
        (state.tahun === "Semua" || d.year === state.tahun) &&
        (state.kategori === "Semua" || d.category === state.kategori) &&
        (state.negara === "Semua" || d.country === state.negara)
    );
}

// Irisan = filter selain tahun (kategori / negara / kanal)
export const irisanAktif = () =>
    state.kategori !== "Semua" || state.negara !== "Semua" || state.channel !== "Semua";

export const filterAktif = () =>
    state.tahun !== "Semua" || irisanAktif();

// ---------- Hitung KPI ----------
/* ============================================================
   metrics.js — perhitungan KPI dan status terhadap target
   ============================================================ */


export function hitungMetrik(salesRows, mktRows) {
    const totalTx = d3.sum(salesRows, d => d.nTx);
    const compRows = salesRows.filter(d => d.status === "completed");
    const compTx = d3.sum(compRows, d => d.nTx);
    const refTx = d3.sum(salesRows.filter(d => d.status === "refunded"), d => d.nTx);
    const rev = d3.sum(compRows, d => d.revenue);
    const prof = d3.sum(compRows, d => d.profit);

    const spend = d3.sum(mktRows, d => d.spend);
    const mktRev = d3.sum(mktRows, d => d.revenue);
    const cust = d3.sum(mktRows, d => d.customers);
    const clicks = d3.sum(mktRows, d => d.clicks);
    const impr = d3.sum(mktRows, d => d.impressions);

    return {
        totalTx, compTx, refTx, rev, prof,
        gpm: rev > 0 ? (prof / rev) * 100 : 0,
        aov: compTx > 0 ? rev / compTx : 0,
        ocr: totalTx > 0 ? (compTx / totalTx) * 100 : 0,
        retRate: totalTx > 0 ? (refTx / totalTx) * 100 : 0,
        spend, cust,
        roas: spend > 0 ? mktRev / spend : 0,
        cac: cust > 0 ? spend / cust : 0,
        ctr: impr > 0 ? (clicks / impr) * 100 : 0
    };
}

// Status tiap KPI terhadap target tetap: ok (tercapai) / near (hampir) / miss (belum)
export function bangunKartu(m) {
    const nilai = { gpm: m.gpm, aov: m.aov, ocr: m.ocr, ret: m.retRate, roas: m.roas, cac: m.cac, ctr: m.ctr };
    const adaData = {
        gpm: m.rev > 0, aov: m.compTx > 0, ocr: m.totalTx > 0, ret: m.totalTx > 0,
        roas: m.spend > 0, cac: m.cust > 0, ctr: m.spend > 0
    };

    return Object.keys(KPI_SPEC).map(id => {
        const s = KPI_SPEC[id], v = nilai[id], t = TARGETS[id];
        if (!adaData[id]) return { id, ...s, ada: false, status: "none" };
        const ok = s.hi ? v >= t : v <= t;
        const progress = s.hi ? v / t : t / v;
        const status = ok ? "ok" : (progress >= 0.95 ? "near" : "miss");
        return { id, ...s, ada: true, v, t, ok, progress, status, selisih: Math.abs(v - t) };
    });
}

// ---------- Kartu KPI ----------
/* ============================================================
   ui/kpi.js — kartu KPI (hasil vs pendorong)
   ============================================================ */


const STATUS_TEXT = { ok: "Tercapai", near: "Hampir tercapai", miss: "Belum tercapai" };

function gapText(c) {
    if (c.ok) return `Lebih baik ${c.gap(c.selisih)} dari target`;
    if (c.hi) return `Kurang ${c.gap(c.selisih)} dari target`;
    return `Lebih tinggi ${c.gap(c.selisih)} dari batas`;
}

function renderCard(grid, c, bandingkan) {
    const card = grid.append("article").attr("class", "kartu " + c.status);

    const top = card.append("div").attr("class", "kartu-top");
    top.append("div").attr("class", "nama").text(c.nama);
    top.append("button").attr("type", "button").attr("class", "info")
        .attr("aria-label", "Definisi " + c.nama + ": " + c.info)
        .attr("data-tip", c.info).text("ⓘ");

    card.append("div").attr("class", "nilai").text(c.ada ? c.f(c.v) : "–");

    const row = card.append("div").attr("class", "status-row");
    if (!c.ada) {
        row.append("span").attr("class", "pill").text("Tidak ada data");
    } else {
        row.append("span").attr("class", "pill " + c.status).text(STATUS_TEXT[c.status]);
        row.append("span").attr("class", "gap").text(gapText(c));
        card.append("div").attr("class", "progress")
            .append("span").style("width", (c.ok ? 100 : Math.max(2, c.progress * 100)) + "%");
    }

    card.append("div").attr("class", "detail").text(
        `${irisanAktif() ? "Target perusahaan" : "Target"} ${c.hi ? "≥" : "≤"} ${c.f(TARGETS[c.id])}` +
        (bandingkan ? ` · Rata-rata 2022–2024: ${c.f(BASELINES[c.id])}` : "")
    );
}

export function renderKPI(cards) {
    const box = d3.select("#kpi");
    box.html("");
    const bandingkan = filterAktif();

    KPI_GROUPS.forEach(g => {
        const items = cards.filter(c => g.ids.includes(c.id));
        if (!items.length) return;

        const sec = box.append("div").attr("class", "kpi-group");
        sec.append("h2").text(g.title);
        const grid = sec.append("div").attr("class", "kpi-grid")
            .style("--cols", state.tab === "ringkasan" ? 4 : Math.min(items.length, 4));

        items.forEach(c => renderCard(grid, c, bandingkan));
    });
}

// Hitung KPI lalu tampilkan. `displayedIds` membatasi KPI yang muncul (null = semua).
export function updateKPIUtama(salesRows, mktRows, displayedIds = null) {
    const cards = bangunKartu(hitungMetrik(salesRows, mktRows));
    renderKPI(displayedIds ? cards.filter(c => displayedIds.includes(c.id)) : cards);
    return cards;
}

// ---------- Grafik batang horizontal ----------
/* ============================================================
   ui/hbar.js — helper grafik batang horizontal (dipakai banyak tab)
   ============================================================ */


export function drawHBar({
    svgId, data, labelKey, valKey, fmtVal, fmtAxis,
    colorFn, onClick, tipFn, ariaFn, extraTxt,
    targetVal, targetTxt, refKind = "target",
    W = 480, H = 250, left = 122, right = 76
}) {
    const svg = d3.select(svgId);
    svg.selectAll("*").remove();

    if (!data.length) {
        svg.append("text").attr("x", W / 2).attr("y", H / 2)
            .attr("text-anchor", "middle").style("fill", "#5a695f").style("font-size", "13px")
            .text("Tidak ada data untuk filter ini.");
        return;
    }

    const m = { top: 20, right, bottom: 28, left };
    const iW = W - m.left - m.right;
    const iH = H - m.top - m.bottom;
    const g = svg.append("g").attr("transform", `translate(${m.left},${m.top})`);

    const y = d3.scaleBand().domain(data.map(d => d[labelKey])).range([0, iH]).padding(0.28);
    const maxD = d3.max(data, d => d[valKey]) || 1;
    const maxX = targetVal ? Math.max(maxD * 1.05, targetVal * 1.12) : maxD * 1.05;
    const x = d3.scaleLinear().domain([0, maxX]).nice().range([0, iW]);

    // Grid & sumbu
    g.append("g").attr("class", "grid").call(d3.axisBottom(x).ticks(5).tickSize(iH).tickFormat(""));
    g.append("g").attr("class", "axis").attr("transform", `translate(0,${iH})`)
        .call(d3.axisBottom(x).ticks(5).tickFormat(fmtAxis || fmtVal));
    g.append("g").attr("class", "axis")
        .call(d3.axisLeft(y).tickSize(0).tickPadding(8)).select(".domain").remove();

    // Batang
    const bars = g.selectAll("rect.bar").data(data).join("rect")
        .attr("class", onClick ? "bar clickable" : "bar")
        .attr("rx", 4).attr("x", 0)
        .attr("y", d => y(d[labelKey])).attr("height", y.bandwidth())
        .attr("width", 0).attr("fill", colorFn)
        .attr("tabindex", 0)
        .attr("role", onClick ? "button" : "img")
        .attr("aria-label", d => ariaFn ? ariaFn(d) : `${d[labelKey]}: ${fmtVal(d[valKey])}`);

    if (onClick) {
        bars.on("click", (_, d) => onClick(d));
        bars.on("keydown", (ev, d) => {
            if (ev.key === "Enter" || ev.key === " ") { ev.preventDefault(); onClick(d); }
        });
    }

    bars
        .on("mouseenter", function (ev, d) {
            d3.select(this).attr("stroke", "#2b362f").attr("stroke-width", 1.5);
            showTip(ev, tipFn(d));
        })
        .on("mousemove", moveTip)
        .on("mouseleave", function () { d3.select(this).attr("stroke", "none"); hideTip(); })
        .on("focus", function (ev, d) {
            d3.select(this).attr("stroke", "#2b362f").attr("stroke-width", 2.5);
            tipAtEl(this, tipFn(d));
        })
        .on("blur", function () { d3.select(this).attr("stroke", "none"); hideTip(); });

    bars.transition().duration(REDUCED_MOTION ? 0 : 420).attr("width", d => Math.max(0, x(d[valKey])));

    // Garis acuan digambar SEBELUM label nilai agar label (berhalo putih) tetap terbaca
    if (targetVal !== undefined && targetVal !== null) {
        const tx = x(targetVal);
        const cls = refKind === "avg" ? "avg" : "";
        g.append("line").attr("class", "target-line " + cls)
            .attr("x1", tx).attr("x2", tx).attr("y1", -4).attr("y2", iH);
        g.append("text").attr("class", "target-label " + cls)
            .attr("x", tx).attr("y", -8).attr("text-anchor", "middle").text(targetTxt);
    }

    // Label nilai di ujung batang
    g.selectAll("text.val").data(data).join("text")
        .attr("class", "val")
        .attr("x", d => x(d[valKey]) + 6)
        .attr("y", d => y(d[labelKey]) + y.bandwidth() / 2 + 4)
        .text(d => fmtVal(d[valKey]) + (extraTxt ? extraTxt(d) : ""));
}
