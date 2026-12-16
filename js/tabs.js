import { COLORS, TARGETS, LABEL_CHANNEL, LABEL_REASON, LABEL_STATUS, state } from "./config.js";
import {
    fmtYM, fmtNum, fmtMoney0, fmtMoney2, fmtShort,
    showTip, moveTip, tipAtEl, hideTip,
    updateKPIUtama, getChartSize, drawHBar
} from "./helpers.js";
import { getCrossFilters } from "./filters.js";

const COUNTRY_LABEL_OFFSETS = {
    Australia: { dx: 10, dy: 2, anchor: "start" },
    Canada: { dx: -12, dy: -9, anchor: "end" },
    France: { dx: -25, dy: 8, anchor: "end" },
    Germany: { dx: 22, dy: 18, anchor: "start" },
    Italy: { dx: 12, dy: 24, anchor: "start" },
    Netherlands: { dx: 25, dy: -4, anchor: "start" },
    Spain: { dx: -12, dy: 23, anchor: "end" },
    Sweden: { dx: 15, dy: -17, anchor: "start" },
    UK: { dx: -27, dy: -12, anchor: "end" },
    USA: { dx: 12, dy: 18, anchor: "start" }
};
const COUNTRY_FEATURE_NAMES = {
    UK: "United Kingdom",
    USA: "United States of America"
};

const CAC_CHART = {
    id: "cac", target: TARGETS.cac, higherIsBetter: false,
    format: fmtMoney2, axisFormat: fmtMoney0
};

const tableCell = (text, className = "") => ({ text: String(text), className });

function filterByYear(rows, year) {
    return year === "Semua" ? rows : rows.filter(d => d.year === year);
}

function updateKpiForSelectedYear(salesRows, marketingRows, displayedIds) {
    updateKPIUtama(
        filterByYear(salesRows, state.year),
        filterByYear(marketingRows, state.year),
        displayedIds
    );
}

function renderMonitoringTable(selector, columns, rows, totalRow) {
    const table = d3.select(selector);
    table.select("thead").selectAll("*").remove();
    table.select("tbody").selectAll("*").remove();
    table.select("tfoot").selectAll("*").remove();

    table.select("thead").append("tr").selectAll("th")
        .data(columns).join("th")
        .attr("class", d => d.numeric ? "numeric" : null)
        .text(d => d.label);

    const writeRows = (container, data) => {
        const row = container.selectAll("tr").data(data).join("tr")
            .attr("class", d => d.rowClass || null);
        row.selectAll("td").data(d => d.cells).join("td")
            .attr("class", d => d.className || null)
            .text(d => d.text);
    };

    if (rows.length) {
        writeRows(table.select("tbody"), rows);
    } else {
        table.select("tbody").append("tr").append("td")
            .attr("colspan", columns.length).text("Tidak ada data.");
    }
    if (totalRow) writeRows(table.select("tfoot"), [totalRow]);
}

function drawKpiTrend(spec, rows) {
    const { svg, W, H } = getChartSize("#chart-kpi-" + spec.id, 760, 280);
    svg.selectAll("*").remove();
    const values = rows.filter(d => Number.isFinite(d.value));
    const margin = { top: 18, right: 16, bottom: 38, left: 48 };
    const innerW = W - margin.left - margin.right, innerH = H - margin.top - margin.bottom;

    if (!values.length) {
        svg.append("text").attr("x", W / 2).attr("y", H / 2).attr("text-anchor", "middle")
            .style("fill", "var(--muted)").text("Tidak ada data.");
        return;
    }

    const extent = d3.extent(values, d => d.value);
    const min = Math.min(extent[0], spec.target), max = Math.max(extent[1], spec.target);
    const pad = Math.max((max - min) * 0.15, Math.abs(spec.target) * 0.04, 0.1);
    const yTicks = Math.max(4, Math.min(6, Math.floor(innerH / 44)));
    const y = d3.scaleLinear()
        .domain([Math.max(0, min - pad), max + pad])
        .nice(yTicks).range([innerH, 0]);
    const x = d3.scalePoint().domain(values.map(d => d.ym)).range([0, innerW]).padding(0.25);
    const step = innerW >= 680 ? 2 : innerW >= 460 ? 3 : 4;
    const tickMonths = values.length > 12 ? values.filter((_, i) => i % step === 0).map(d => d.ym) : values.map(d => d.ym);
    const g = svg.append("g").attr("transform", `translate(${margin.left},${margin.top})`);

    g.append("g").attr("class", "grid")
        .call(d3.axisLeft(y).ticks(yTicks).tickSize(-innerW).tickFormat(""));
    g.append("g").attr("class", "axis")
        .call(d3.axisLeft(y).ticks(yTicks).tickFormat(spec.axisFormat));
    g.append("g").attr("class", "axis")
        .attr("transform", `translate(0,${innerH})`)
        .call(d3.axisBottom(x).tickValues(tickMonths).tickFormat(fmtYM))
        .selectAll("text").attr("transform", "rotate(-22)").style("text-anchor", "end");

    const targetY = y(spec.target);
    const targetOperator = spec.higherIsBetter ? "≥" : "≤";
    g.append("line").attr("class", "target-line")
        .attr("x1", 0).attr("x2", innerW).attr("y1", targetY).attr("y2", targetY);
    g.append("text").attr("class", "target-label")
        .attr("x", innerW).attr("y", targetY - 6)
        .attr("text-anchor", "end").text(`Target ${targetOperator} ${spec.format(spec.target)}`);

    const line = d3.line().x(d => x(d.ym)).y(d => y(d.value));
    g.append("path").datum(values).attr("fill", "none")
        .attr("stroke", COLORS.trend).attr("stroke-width", 2.2).attr("d", line);

    g.selectAll("circle").data(values).join("circle")
        .attr("cx", d => x(d.ym)).attr("cy", d => y(d.value)).attr("r", 3.8)
        .attr("fill", d => (spec.higherIsBetter ? d.value >= spec.target : d.value <= spec.target) ? COLORS.ok : COLORS.bad)
        .attr("stroke", "#fff").attr("stroke-width", 1.2)
        .on("mouseenter", (ev, d) => showTip(ev, `<strong>${fmtYM(d.ym)}</strong><br>Nilai: <b>${spec.format(d.value)}</b><br>Target ${targetOperator} ${spec.format(spec.target)}`))
        .on("mousemove", moveTip)
        .on("mouseleave", hideTip);
}

function aggregateOcr(rows, key) {
    return Array.from(
        d3.rollup(rows, values => {
            const total = d3.sum(values, d => d.nTx);
            const completed = d3.sum(values.filter(d => d.status === "completed"), d => d.nTx);
            return { total, completed, ocr: total > 0 ? completed / total * 100 : 0 };
        }, d => d[key]),
        ([nama, values]) => ({ nama, ...values })
    );
}

function drawOcrMap(countryData, worldMap) {
    const { svg, W, H } = getChartSize("#chart-kpi-ocr", 760, 320);
    svg.selectAll("*").remove();
    if (!worldMap || !Array.isArray(worldMap.features)) {
        svg.append("rect").attr("class", "ocr-map-ocean").attr("width", W).attr("height", H);
        svg.append("text").attr("x", W / 2).attr("y", H / 2).attr("text-anchor", "middle")
            .style("fill", "var(--muted)").text("File peta GeoJSON tidak ditemukan.");
        return;
    }
    const landFeatures = worldMap.features.filter(f => f.properties.ADMIN !== "Antarctica");
    const mapGeo = { type: "FeatureCollection", features: landFeatures };
    const projection = d3.geoNaturalEarth1().fitExtent([[8, 6], [W - 8, H - 6]], mapGeo);
    const path = d3.geoPath(projection);
    svg.append("rect").attr("class", "ocr-map-ocean").attr("width", W).attr("height", H);
    svg.append("g").selectAll("path").data(landFeatures).join("path")
        .attr("class", "ocr-map-land").attr("d", path);

    const featuresByName = new Map(worldMap.features.map(feature => [feature.properties.ADMIN, feature]));
    const markets = countryData.map(d => {
        const featureName = COUNTRY_FEATURE_NAMES[d.nama] || d.nama;
        const feature = featuresByName.get(featureName);
        if (!feature) return null;

        let shape = feature;
        if (d.nama === "France" && feature.geometry.type === "MultiPolygon") {
            const mainlandAndCorsica = feature.geometry.coordinates.filter(polygon => {
                const [longitude, latitude] = d3.geoCentroid({ type: "Polygon", coordinates: polygon });
                return longitude > -8 && longitude < 10 && latitude > 41 && latitude < 52;
            });
            shape = { ...feature, geometry: { type: "MultiPolygon", coordinates: mainlandAndCorsica } };
        }
        return { ...d, shape };
    }).filter(Boolean);

    if (!markets.length) {
        svg.append("text").attr("x", W / 2).attr("y", H / 2).attr("text-anchor", "middle")
            .style("fill", "var(--muted)").text("Tidak ada data.");
        return;
    }

    const color = d3.scaleLinear()
        .domain([5, 0])
        .range(["#c5d3ff", "#2438c4"])
        .clamp(true);
    const marketPaths = svg.append("g").selectAll("path.ocr-map-market").data(markets).join("path")
        .attr("class", "ocr-map-market")
        .attr("d", d => path(d.shape))
        .attr("fill", d => color(Math.max(0, TARGETS.ocr - d.ocr)))
        .attr("tabindex", 0)
        .attr("role", "img")
        .attr("aria-label", d => `${d.nama}: OCR ${d.ocr.toFixed(2)} persen, ${fmtNum(d.completed)} dari ${fmtNum(d.total)} pesanan.`);

    const tipHtml = d => `<strong>${d.nama}</strong><br>OCR: <b>${d.ocr.toFixed(2)}%</b><br>Target: ${TARGETS.ocr.toFixed(1)}%<br>Pesanan selesai: ${fmtNum(d.completed)} dari ${fmtNum(d.total)}`;
    marketPaths.on("mouseenter", (ev, d) => showTip(ev, tipHtml(d)))
        .on("mousemove", moveTip).on("mouseleave", hideTip)
        .on("focus", function (ev, d) { tipAtEl(this, tipHtml(d)); })
        .on("blur", hideTip);

    const scaleRatio = Math.max(1, Math.min(1.5, projection.scale() / 85));
    const labels = svg.append("g");
    markets.forEach(market => {
        const [cx, cy] = path.centroid(market.shape);
        const { dx, dy, anchor } = COUNTRY_LABEL_OFFSETS[market.nama] || { dx: 0, dy: 0, anchor: "start" };
        const x = Math.max(10, Math.min(W - 10, cx + dx * scaleRatio));
        const y = Math.max(12, Math.min(H - 12, cy + dy * scaleRatio));

        labels.append("line").attr("class", "ocr-map-label-link")
            .attr("x1", cx).attr("y1", cy).attr("x2", x).attr("y2", y);
        labels.append("text").attr("class", "ocr-map-label")
            .attr("x", x).attr("y", y).attr("text-anchor", anchor)
            .attr("dominant-baseline", "middle").text(market.nama);
    });
}

function aggregateTransactionStatus(rows) {
    const count = status => d3.sum(rows.filter(d => d.status === status), d => d.nTx);
    const statuses = ["completed", "refunded", "cancelled"].map(key => ({
        key,
        label: LABEL_STATUS[key],
        count: count(key)
    }));
    return { statuses, total: d3.sum(statuses, d => d.count) };
}

function drawTransactionStatusPie({ statuses, total }) {
    const { svg, W, H } = getChartSize("#chart-kpi-status", 460, 280);
    svg.selectAll("*").remove();
    const colors = { completed: COLORS.ok, refunded: "#c9d4ff", cancelled: COLORS.bad };
    const legend = d3.select("#status-legend").selectAll(".lg")
        .data(statuses).join("span").attr("class", "lg");

    legend.each(function (d) {
        const item = d3.select(this);
        item.html("");
        item.append("i").attr("class", "sw").style("background", colors[d.key]);
        item.append("span").text(`${d.label} · ${fmtNum(d.count)} (${total > 0 ? (d.count / total * 100).toFixed(1) : "0.0"}%)`);
    });

    if (!total) {
        svg.append("text").attr("x", W / 2).attr("y", H / 2).attr("text-anchor", "middle")
            .style("fill", "var(--muted)").text("Tidak ada data.");
        return;
    }

    const radius = Math.max(60, Math.floor(Math.min(W, H) / 2 - 10));
    const pie = d3.pie().sort(null).value(d => d.count)(statuses);
    const arc = d3.arc().innerRadius(0).outerRadius(radius).padAngle(0.018).cornerRadius(3);
    const group = svg.append("g").attr("transform", `translate(${W / 2},${H / 2})`);
    const tipHtml = d => `${d.data.label}: <b>${fmtNum(d.data.count)}</b> pesanan (${(d.data.count / total * 100).toFixed(1)}%)<br>Total: ${fmtNum(total)} pesanan`;

    group.selectAll("path").data(pie).join("path")
        .attr("d", arc).attr("fill", d => colors[d.data.key])
        .attr("stroke", "#fff").attr("stroke-width", 1.5)
        .attr("tabindex", 0).attr("role", "img")
        .attr("aria-label", d => `${d.data.label}: ${fmtNum(d.data.count)} pesanan, ${(d.data.count / total * 100).toFixed(1)} persen dari ${fmtNum(total)} pesanan.`)
        .on("mouseenter", (ev, d) => showTip(ev, tipHtml(d)))
        .on("mousemove", moveTip).on("mouseleave", hideTip)
        .on("focus", function (ev, d) { tipAtEl(this, tipHtml(d)); })
        .on("blur", hideTip);
}

function summarizeTransactions(rows) {
    const completed = rows.filter(d => d.status === "completed");
    const revenue = d3.sum(completed, d => d.revenue);
    const profit = d3.sum(completed, d => d.profit);
    const orders = d3.sum(rows, d => d.nTx);
    const completedOrders = d3.sum(completed, d => d.nTx);
    return {
        orders, completedOrders, revenue, profit,
        gpm: revenue > 0 ? profit / revenue * 100 : 0,
        aov: completedOrders > 0 ? revenue / completedOrders : 0
    };
}

function renderTransactionTable(rows) {
    const categories = Array.from(
        d3.group(rows, d => d.category),
        ([nama, values]) => ({ nama, ...summarizeTransactions(values) })
    ).sort((a, b) => a.gpm - b.gpm);
    const total = summarizeTransactions(rows);
    const columns = [
        { label: "Kategori" },
        { label: "Total pesanan", numeric: true },
        { label: "Pesanan selesai", numeric: true },
        { label: "Pendapatan", numeric: true },
        { label: "Laba kotor", numeric: true },
        { label: "GPM", numeric: true },
        { label: "AOV", numeric: true },
        { label: "Status target GPM" }
    ];
    const selectedCategory = getCrossFilters().category;
    const toRow = d => ({
        rowClass: d.nama === selectedCategory ? "cross-selected-row" : null,
        cells: [
            tableCell(d.nama),
            tableCell(fmtNum(d.orders), "numeric"),
            tableCell(fmtNum(d.completedOrders), "numeric"),
            tableCell(fmtMoney0(d.revenue), "numeric"),
            tableCell(fmtMoney0(d.profit), "numeric"),
            tableCell(d.gpm.toFixed(2) + "%", "numeric"),
            tableCell(fmtMoney2(d.aov), "numeric"),
            tableCell(d.gpm >= TARGETS.gpm ? "Tercapai" : "Perlu perhatian", d.gpm >= TARGETS.gpm ? "status-ok" : "status-warn")
        ]
    });

    renderMonitoringTable("#table-tx", columns, categories.map(toRow), {
        rowClass: "total-row",
        cells: [tableCell("Total"), ...toRow({ nama: "", ...total }).cells.slice(1)]
    });
}

export function renderRingkasan({ salesFull, mktFull, worldMap }) {
    updateKpiForSelectedYear(salesFull, mktFull, ["aov", "ctr", "roas"]);

    const gpmRows = state.gpmCountry === "Semua"
        ? salesFull
        : salesFull.filter(d => d.country === state.gpmCountry);
    const categoryGpm = aggregateGpm(gpmRows, "category").sort((a, b) => a.gpm - b.gpm);
    drawGpmByCategory(categoryGpm, "#chart-kpi-gpm");

    const ocrRows = state.year === "Semua"
        ? salesFull
        : salesFull.filter(d => d.year === state.year);
    const countryOcr = aggregateOcr(ocrRows, "country").sort((a, b) => b.total - a.total);
    drawOcrMap(countryOcr, worldMap);

    const statusRows = state.statusChannel === "Semua"
        ? salesFull
        : salesFull.filter(d => d.channel === state.statusChannel);
    const transactionStatus = aggregateTransactionStatus(statusRows);
    drawTransactionStatusPie(transactionStatus);

    const cacRows = state.cacChannel === "Semua"
        ? mktFull
        : mktFull.filter(d => d.channel === state.cacChannel);
    const monthlyMarketing = Array.from(
        d3.rollup(cacRows, summarize, d => d.ym),
        ([ym, values]) => ({ ym, ...values })
    ).sort((a, b) => a.ym.localeCompare(b.ym));
    drawKpiTrend(CAC_CHART, monthlyMarketing.map(d => ({ ym: d.ym, value: d.cac })));
}

// ---------- Tab 2: Transaksi & Profit ----------
/* ============================================================
   tabs/transaksi.js — Tab 2: Transaksi & Profit
   ============================================================ */


// Agregasi pesanan selesai: pendapatan, laba, GPM per dimensi
function aggregateGpm(rows, key) {
    return Array.from(
        d3.rollup(rows.filter(d => d.status === "completed"), v => {
            const rev = d3.sum(v, d => d.revenue), prof = d3.sum(v, d => d.profit);
            const orders = d3.sum(v, d => d.nTx);
            return { rev, prof, orders, gpm: rev > 0 ? (prof / rev) * 100 : 0 };
        }, d => d[key]),
        ([nama, v]) => ({ nama, ...v })
    );
}

function aggregateSegment(rows) {
    return Array.from(
        d3.rollup(rows.filter(d => d.status === "completed"), v => {
            const rev = d3.sum(v, d => d.revenue), prof = d3.sum(v, d => d.profit), n = d3.sum(v, d => d.nTx);
            return { rev, n, aov: n > 0 ? rev / n : 0, gpm: rev > 0 ? (prof / rev) * 100 : 0 };
        }, d => d.isPremium),
        ([k, v]) => ({ nama: k === "1" ? "Premium" : "Reguler", ...v })
    ).sort((a, b) => b.nama.localeCompare(a.nama)); // Reguler dulu, lalu Premium
}

function drawGpmByCategory(catAgg, svgId = "#chart-tx-gpm-cat") {
    drawHBar({
        svgId, data: catAgg, labelKey: "nama", valKey: "gpm",
        fmtVal: d => d.toFixed(1) + "%", fmtAxis: d => d + "%",
        colorFn: d => d.gpm >= TARGETS.gpm ? COLORS.ok : COLORS.bad,
        tipFn: d => `<strong>${d.nama}</strong><br>GPM: <b>${d.gpm.toFixed(2)}%</b><br>Laba: <b>${fmtMoney0(d.prof)}</b><br>Pendapatan: ${fmtMoney0(d.rev)}`,
        ariaFn: d => `${d.nama}: GPM ${d.gpm.toFixed(1)} persen, ${d.gpm >= TARGETS.gpm ? "mencapai" : "belum mencapai"} target.`,
        targetVal: TARGETS.gpm, targetTxt: `Target ${TARGETS.gpm.toFixed(1)}%`,
        W: 480, H: 260, left: 106, right: 52
    });
}

// AOV Reguler vs Premium (warna mengikuti target, bukan segmen)
function drawAovBySegment(segAgg, svgId = "#chart-tx-segment") {
    const { svg: svgS, W, H } = getChartSize(svgId, 600, 290);
    svgS.selectAll("*").remove();

    if (!segAgg.length) {
        svgS.append("text").attr("x", W / 2).attr("y", H / 2).attr("text-anchor", "middle")
            .style("fill", "var(--muted)").text("Tidak ada data.");
        return;
    }

    const mg = { top: 24, right: 16, bottom: 56, left: 54 };
    const iW = W - mg.left - mg.right, iH = H - mg.top - mg.bottom;
    const g = svgS.append("g").attr("transform", `translate(${mg.left},${mg.top})`);
    const x = d3.scaleBand().domain(segAgg.map(d => d.nama)).range([0, iW]).padding(0.36);
    const y = d3.scaleLinear().domain([0, Math.max(TARGETS.aov * 1.15, d3.max(segAgg, d => d.aov) * 1.15)]).nice().range([iH, 0]);

    g.append("g").attr("class", "grid").call(d3.axisLeft(y).ticks(5).tickSize(-iW).tickFormat(""));
    g.append("g").attr("class", "axis").attr("transform", `translate(0,${iH})`).call(d3.axisBottom(x));
    g.append("g").attr("class", "axis").call(d3.axisLeft(y).ticks(5).tickFormat(fmtMoney0));

    const tipHtml = d => `<strong>Segmen ${d.nama}</strong><br>AOV: <b>${fmtMoney2(d.aov)}</b><br>GPM: <b>${d.gpm.toFixed(2)}%</b><br>Pesanan: ${fmtNum(d.n)}`;

    g.selectAll("rect").data(segAgg).join("rect")
        .attr("x", d => x(d.nama)).attr("width", x.bandwidth())
        .attr("y", d => y(d.aov)).attr("height", d => Math.max(0, iH - y(d.aov)))
        .attr("rx", 5).attr("fill", d => d.aov >= TARGETS.aov ? COLORS.ok : COLORS.bad)
        .attr("tabindex", 0).attr("role", "img")
        .attr("aria-label", d => `Segmen ${d.nama}: AOV ${fmtMoney2(d.aov)}, ${d.aov >= TARGETS.aov ? "mencapai" : "belum mencapai"} target`)
        .on("mouseenter", (ev, d) => showTip(ev, tipHtml(d)))
        .on("mousemove", moveTip).on("mouseleave", hideTip)
        .on("focus", function (ev, d) { tipAtEl(this, tipHtml(d)); })
        .on("blur", hideTip);

    const ty = y(TARGETS.aov);
    g.append("line").attr("class", "target-line").attr("x1", 0).attr("x2", iW).attr("y1", ty).attr("y2", ty);
    g.append("text").attr("class", "target-label").attr("x", iW).attr("y", ty - 6).attr("text-anchor", "end")
        .text(`Target ${fmtMoney0(TARGETS.aov)}`);

    g.selectAll("text.val").data(segAgg).join("text").attr("class", "val")
        .attr("x", d => x(d.nama) + x.bandwidth() / 2).attr("y", d => y(d.aov) - 7)
        .attr("text-anchor", "middle").style("font-size", "13px")
        .text(d => fmtMoney2(d.aov));

    g.selectAll("text.sub").data(segAgg).join("text")
        .attr("x", d => x(d.nama) + x.bandwidth() / 2).attr("y", iH + 34)
        .attr("text-anchor", "middle").style("font-size", "11.5px").style("fill", "var(--ink-soft)")
        .html(d => `<tspan x="${x(d.nama) + x.bandwidth() / 2}">GPM ${d.gpm.toFixed(1)}%</tspan><tspan x="${x(d.nama) + x.bandwidth() / 2}" dy="14">${fmtNum(d.n)} pesanan</tspan>`);
}

function drawRevenueByCountry(countryAgg) {
    drawHBar({
        svgId: "#chart-tx-country", data: countryAgg, labelKey: "nama", valKey: "rev",
        fmtVal: fmtShort, fmtAxis: fmtShort,
        colorFn: () => COLORS.neutral,
        extraTxt: d => ` · GPM ${d.gpm.toFixed(1)}%`,
        tipFn: d => `<strong>${d.nama}</strong><br>Pendapatan: <b>${fmtMoney0(d.rev)}</b><br>GPM: <b>${d.gpm.toFixed(2)}%</b>`,
        ariaFn: d => `${d.nama}: pendapatan ${fmtShort(d.rev)}, GPM ${d.gpm.toFixed(1)} persen.`,
        W: 960, H: 250, left: 92, right: 136
    });
}

export function renderTransaksi({ salesFull, mktFull }) {
    updateKpiForSelectedYear(salesFull, mktFull, ["gpm", "aov"]);

    const categoryRows = state.txGpmCountry === "Semua"
        ? salesFull
        : salesFull.filter(d => d.country === state.txGpmCountry);
    const catAgg = aggregateGpm(categoryRows, "category").sort((a, b) => a.gpm - b.gpm);
    const segAgg = aggregateSegment(filterByYear(salesFull, state.year));
    const countryAgg = aggregateGpm(filterByYear(salesFull, state.year), "country")
        .sort((a, b) => b.rev - a.rev);

    drawGpmByCategory(catAgg);
    drawAovBySegment(segAgg);
    drawRevenueByCountry(countryAgg);
    renderTransactionTable(salesFull);
}

// ---------- Tab 3: Pemasaran ----------
/* ============================================================
   tabs/pemasaran.js — Tab 3: Pemasaran
   ============================================================ */


// Agregasi metrik pemasaran dari kumpulan baris (per kanal atau per bulan)
function summarize(v) {
    const spend = d3.sum(v, d => d.spend), rev = d3.sum(v, d => d.revenue);
    const cust = d3.sum(v, d => d.customers);
    const clicks = d3.sum(v, d => d.clicks), impr = d3.sum(v, d => d.impressions);
    return {
        spend, rev, cust,
        roas: spend > 0 ? rev / spend : 0,
        cac: cust > 0 ? spend / cust : 0,
        ctr: impr > 0 ? (clicks / impr) * 100 : 0
    };
}

function drawChannelCharts(chanAgg, options = {}) {
    const group = options.group === undefined ? state.mktGroup : options.group;
    const filterGroup = rows => group === "Semua" ? rows
        : rows.filter(d => d.berbayar === (group === "Berbayar"));
    const byRoas = [...filterGroup(options.roasData || chanAgg)].sort((a, b) => b.roas - a.roas);
    const byCac = [...filterGroup(options.cacData || chanAgg)].sort((a, b) => b.cac - a.cac);

    const jenis = d => d.berbayar ? "berbayar" : "non-berbayar";

    drawHBar({
        svgId: options.roasSvg || "#chart-mkt-roas", data: byRoas, labelKey: "nama", valKey: "roas",
        fmtVal: d => d.toFixed(1) + "x", fmtAxis: d => d + "x",
        colorFn: d => d.roas >= TARGETS.roas ? COLORS.ok : COLORS.bad,
        tipFn: d => `<strong>${d.nama}</strong> (${jenis(d)})<br>ROAS bruto: <b>${d.roas.toFixed(2)}x</b><br>Biaya iklan: <b>${fmtMoney0(d.spend)}</b><br>CTR: ${d.ctr.toFixed(2)}%`,
        ariaFn: d => `${d.nama}: ROAS ${d.roas.toFixed(1)}x, ${d.roas >= TARGETS.roas ? "mencapai" : "belum mencapai"} target.`,
        targetVal: TARGETS.roas, targetTxt: `Target ${TARGETS.roas.toFixed(1)}x (gabungan)`,
        W: 480, H: 250, left: 104, right: 62
    });

    drawHBar({
        svgId: options.cacSvg || "#chart-mkt-cac", data: byCac, labelKey: "nama", valKey: "cac",
        fmtVal: fmtMoney2, fmtAxis: fmtMoney0,
        colorFn: d => d.cac <= TARGETS.cac ? COLORS.ok : COLORS.bad,
        tipFn: d => `<strong>${d.nama}</strong> (${jenis(d)})<br>CAC: <b>${fmtMoney2(d.cac)}</b><br>Pembeli aktif: <b>${fmtNum(d.cust)}</b><br>Biaya iklan: ${fmtMoney0(d.spend)}`,
        ariaFn: d => `${d.nama}: CAC ${fmtMoney2(d.cac)}, ${d.cac <= TARGETS.cac ? "di bawah" : "melebihi"} batas.`,
        targetVal: TARGETS.cac, targetTxt: `Batas ${fmtMoney2(TARGETS.cac)} (gabungan)`,
        W: 480, H: 250, left: 104, right: 70
    });
}

// Konfigurasi grafik tren per metrik (CAC / ROAS / CTR)
function trendConfig() {
    return {
        cac: { title: "Tren Bulanan Biaya Akuisisi (CAC $)", t: TARGETS.cac, tTxt: `Batas ${fmtMoney2(TARGETS.cac)}`, af: fmtMoney0, hi: false },
        roas: { title: "Tren Bulanan Imbal Hasil Iklan (ROAS x)", t: TARGETS.roas, tTxt: `Target ${TARGETS.roas.toFixed(1)}x`, af: d => d + "x", hi: true },
        ctr: { title: "Tren Bulanan Rasio Klik Tayang (CTR %)", t: TARGETS.ctr, tTxt: `Target ${TARGETS.ctr.toFixed(1)}%`, af: d => d.toFixed(1) + "%", hi: true }
    }[state.mktMetric];
}

function drawMonthlyTrend(mktRows) {
    const cfg = trendConfig();
    const metric = state.mktMetric;

    d3.select("#title-mkt-trend").text(cfg.title);
    const { svg: svgL, W, H } = getChartSize("#chart-mkt-trend", 1100, 290);
    svgL.selectAll("*").remove();

    const monthly = Array.from(
        d3.rollup(mktRows, summarize, d => d.ym),
        ([ym, v]) => ({ ym, ...v })
    ).sort((a, b) => a.ym.localeCompare(b.ym));

    if (!monthly.length) {
        svgL.append("text").attr("x", W / 2).attr("y", H / 2).attr("text-anchor", "middle")
            .style("fill", "var(--muted)").text("Tidak ada data.");
        return;
    }

    const mg = { top: 18, right: 18, bottom: 38, left: 52 };
    const iW = W - mg.left - mg.right, iH = H - mg.top - mg.bottom;
    const g = svgL.append("g").attr("transform", `translate(${mg.left},${mg.top})`);
    const x = d3.scalePoint().domain(monthly.map(d => d.ym)).range([0, iW]).padding(0.3);
    const y = d3.scaleLinear().domain([0, Math.max(cfg.t * 1.15, d3.max(monthly, d => d[metric]) * 1.12)]).nice().range([iH, 0]);
    const step = iW >= 950 ? 2 : iW >= 600 ? 3 : 4;
    const ticks = monthly.length > 14 ? monthly.filter((_, i) => i % step === 0).map(d => d.ym) : monthly.map(d => d.ym);

    g.append("g").attr("class", "grid").call(d3.axisLeft(y).ticks(5).tickSize(-iW).tickFormat(""));
    g.append("g").attr("class", "axis").attr("transform", `translate(0,${iH})`)
        .call(d3.axisBottom(x).tickValues(ticks).tickFormat(fmtYM))
        .selectAll("text").attr("transform", "rotate(-20)").style("text-anchor", "end");
    g.append("g").attr("class", "axis").call(d3.axisLeft(y).ticks(5).tickFormat(cfg.af));

    const ty = y(cfg.t);
    g.append("line").attr("class", "target-line").attr("x1", 0).attr("x2", iW).attr("y1", ty).attr("y2", ty);
    g.append("text").attr("class", "target-label").attr("x", iW).attr("y", ty - 6).attr("text-anchor", "end").text(cfg.tTxt);

    const line = d3.line().x(d => x(d.ym)).y(d => y(d[metric]));
    g.append("path").datum(monthly).attr("fill", "none").attr("stroke", COLORS.trend).attr("stroke-width", 2).attr("d", line);

    // Titik berwarna menurut pencapaian target bulan tsb
    g.selectAll("circle").data(monthly).join("circle")
        .attr("cx", d => x(d.ym)).attr("cy", d => y(d[metric])).attr("r", 4.2)
        .attr("fill", d => (cfg.hi ? d[metric] >= cfg.t : d[metric] <= cfg.t) ? COLORS.ok : COLORS.bad)
        .attr("stroke", "#fff").attr("stroke-width", 1.3)
        .on("mouseenter", function (ev, d) {
            d3.select(this).attr("r", 6.5);
            showTip(ev, `<strong>${fmtYM(d.ym)}</strong><br>CAC: <b>${fmtMoney2(d.cac)}</b><br>ROAS: <b>${d.roas.toFixed(2)}x</b><br>CTR: <b>${d.ctr.toFixed(2)}%</b>`);
        })
        .on("mousemove", moveTip)
        .on("mouseleave", function () { d3.select(this).attr("r", 4.2); hideTip(); });
}

function renderMarketingTable(channels, mktRows) {
    const visibleChannels = state.mktGroup === "Semua" ? channels
        : channels.filter(d => d.berbayar === (state.mktGroup === "Berbayar"));
    const visibleChannelKeys = new Set(visibleChannels.map(d => d.raw));
    const total = summarize(state.mktGroup === "Semua"
        ? mktRows
        : mktRows.filter(d => visibleChannelKeys.has(d.channel)));
    const columns = [
        { label: "Kanal" },
        { label: "Biaya iklan", numeric: true },
        { label: "Pendapatan iklan", numeric: true },
        { label: "Pelanggan", numeric: true },
        { label: "ROAS", numeric: true },
        { label: "CAC", numeric: true },
        { label: "CTR", numeric: true }
    ];
    const selectedChannel = getCrossFilters().channel;
    const toRow = d => ({
        rowClass: d.raw === selectedChannel ? "cross-selected-row" : null,
        cells: [
            tableCell(d.nama),
            tableCell(fmtMoney0(d.spend), "numeric"),
            tableCell(fmtMoney0(d.rev), "numeric"),
            tableCell(fmtNum(d.cust), "numeric"),
            tableCell(d.roas.toFixed(2) + "x", "numeric"),
            tableCell(fmtMoney2(d.cac), "numeric"),
            tableCell(d.ctr.toFixed(2) + "%", "numeric")
        ]
    });
    const totalRow = {
        rowClass: "total-row",
        cells: [
            tableCell(state.mktGroup === "Semua" ? "Total semua kanal" : `Total ${state.mktGroup.toLowerCase()}`),
            ...toRow({ nama: "", ...total }).cells.slice(1)
        ]
    };

    renderMonitoringTable("#table-mkt", columns, visibleChannels.map(toRow), totalRow);
}

function aggregateMarketingChannels(rows, db) {
    return Array.from(
        d3.rollup(rows, summarize, d => d.channel),
        ([raw, values]) => ({
            raw,
            nama: LABEL_CHANNEL[raw] || raw,
            berbayar: db.paid.get(raw) === true,
            ...values
        })
    );
}

export function renderPemasaran({ db, salesFull, mktFull, mktNoChan }) {
    updateKpiForSelectedYear(salesFull, mktFull, ["roas", "cac", "ctr"]);

    const chanAgg = aggregateMarketingChannels(mktNoChan, db);
    const roasAgg = aggregateMarketingChannels(filterByYear(mktNoChan, state.year), db);
    const cacAgg = aggregateMarketingChannels(filterByYear(mktNoChan, state.year), db);

    drawChannelCharts(chanAgg, { roasData: roasAgg, cacData: cacAgg });
    drawMonthlyTrend(filterByYear(mktFull, state.year));
    renderMarketingTable(chanAgg, mktFull);
}

// ---------- Tab 4: Retur & Operasional ----------
/* ============================================================
   tabs/operasional.js — Tab 4: Retur & Operasional
   ============================================================ */


function drawReturnReasons(reasonAgg) {
    drawHBar({
        svgId: "#chart-ops-reason", data: reasonAgg, labelKey: "nama", valKey: "nReturns",
        fmtVal: fmtNum, fmtAxis: fmtNum,
        colorFn: () => COLORS.neutral,
        tipFn: d => `<strong>${d.nama}</strong><br>Jumlah retur: <b>${fmtNum(d.nReturns)}</b><br>Total refund: <b>${fmtMoney0(d.refund)}</b>`,
        W: 480, H: 250, left: 146, right: 56
    });
}

function renderReturnsTable(reasonAgg) {
    const totalReturns = d3.sum(reasonAgg, d => d.nReturns);
    const totalRefund = d3.sum(reasonAgg, d => d.refund);
    const selectedReason = getCrossFilters().reason;
    const columns = [
        { label: "Alasan retur" },
        { label: "Kasus retur", numeric: true },
        { label: "Nilai refund", numeric: true },
        { label: "Kontribusi kasus", numeric: true },
        { label: "Rata-rata refund/kasus", numeric: true }
    ];
    const toRow = d => ({
        rowClass: d.raw === selectedReason ? "cross-selected-row" : null,
        cells: [
            tableCell(d.nama),
            tableCell(fmtNum(d.nReturns), "numeric"),
            tableCell(fmtMoney0(d.refund), "numeric"),
            tableCell(totalReturns > 0 ? (d.nReturns / totalReturns * 100).toFixed(2) + "%" : "0.00%", "numeric"),
            tableCell(fmtMoney2(d.nReturns > 0 ? d.refund / d.nReturns : 0), "numeric")
        ]
    });
    const totalRow = {
        rowClass: "total-row",
        cells: [
            tableCell("Total"),
            tableCell(fmtNum(totalReturns), "numeric"),
            tableCell(fmtMoney0(totalRefund), "numeric"),
            tableCell(totalReturns > 0 ? "100.00%" : "0.00%", "numeric"),
            tableCell(fmtMoney2(totalReturns > 0 ? totalRefund / totalReturns : 0), "numeric")
        ]
    };

    renderMonitoringTable("#table-ops", columns, reasonAgg.map(toRow), totalRow);
}

// Total refund per kategori / negara / pemasok (sesuai toggle)
function buildRefundData(retRows, supRows) {
    const byDim = (rows, key) => Array.from(
        d3.rollup(rows, v => ({ n: d3.sum(v, d => d.nReturns), refund: d3.sum(v, d => d.refund) }), d => d[key]),
        ([nama, v]) => ({ nama, ...v })
    ).sort((a, b) => b.refund - a.refund);

    if (state.opsDim === "category") {
        return { title: "Beban Refund ($) per Kategori", left: 112, data: byDim(retRows, "category") };
    }
    if (state.opsDim === "country") {
        return { title: "Beban Refund ($) per Negara", left: 90, data: byDim(retRows, "country") };
    }
    const data = Array.from(
        d3.rollup(supRows, v => ({ n: v.length, refund: d3.sum(v, d => d.refund) }), d => d.supplier),
        ([nama, v]) => ({ nama, ...v })
    ).sort((a, b) => b.refund - a.refund).slice(0, 8);
    return { title: "Beban Refund ($) per Pemasok (Top 8)", left: 122, data };
}

function drawRefundBurden(retRows, supRows) {
    const { title, left, data } = buildRefundData(retRows, supRows);
    d3.select("#title-ops-refund").text(title);
    const totRef = d3.sum(data, d => d.refund);

    drawHBar({
        svgId: "#chart-ops-refund", data, labelKey: "nama", valKey: "refund",
        fmtVal: fmtShort, fmtAxis: fmtShort,
        colorFn: () => COLORS.neutral,
        extraTxt: d => totRef > 0 ? ` · ${(d.refund / totRef * 100).toFixed(0)}%` : "",
        tipFn: d => `<strong>${d.nama}</strong><br>Total refund: <b>${fmtMoney0(d.refund)}</b><br>Kasus retur: ${fmtNum(d.n)}`,
        W: 480, H: 250, left, right: 90
    });
}

// Tingkat pembatalan per kanal (warna netral + garis rata-rata; tanpa ambang buatan)
function drawCancelRate(salesNoChan) {
    const cancelAgg = Array.from(
        d3.rollup(salesNoChan, v => {
            const tot = d3.sum(v, d => d.nTx);
            const canc = d3.sum(v.filter(d => d.status === "cancelled"), d => d.nTx);
            return { tot, canc, rate: tot > 0 ? (canc / tot) * 100 : 0 };
        }, d => d.channel),
        ([raw, v]) => ({ raw, nama: LABEL_CHANNEL[raw] || raw, ...v })
    ).sort((a, b) => b.rate - a.rate);

    const totAll = d3.sum(cancelAgg, d => d.tot);
    const avgCancel = totAll > 0 ? d3.sum(cancelAgg, d => d.canc) / totAll * 100 : 0;

    if (cancelAgg.length > 1) {
        const rentang = cancelAgg[0].rate - cancelAgg[cancelAgg.length - 1].rate;
        d3.select("#small-ops-cancel")
            .text(`Perbedaan tingkat pembatalan tertinggi–terendah: ${rentang.toFixed(2)} poin`);
    }

    drawHBar({
        svgId: "#chart-ops-cancel", data: cancelAgg, labelKey: "nama", valKey: "rate",
        fmtVal: d => d.toFixed(2) + "%", fmtAxis: d => d.toFixed(1) + "%",
        colorFn: () => COLORS.neutral,
        tipFn: d => `<strong>${d.nama}</strong><br>Tingkat pembatalan: <b>${d.rate.toFixed(2)}%</b><br>Dibatalkan: ${fmtNum(d.canc)} dari ${fmtNum(d.tot)} pesanan`,
        ariaFn: d => `${d.nama}: pembatalan ${d.rate.toFixed(2)} persen.`,
        targetVal: avgCancel, targetTxt: `Rata-rata ${avgCancel.toFixed(2)}%`, refKind: "avg",
        W: 960, H: 220, left: 108, right: 60
    });
}

export function renderOperasional({ salesFull, mktFull, salesNoChan, retFiltered, supFiltered }) {
    updateKpiForSelectedYear(salesFull, mktFull, ["ocr", "ret"]);

    const reasonRows = filterByYear(retFiltered, state.year);
    const reasonAgg = Array.from(
        d3.rollup(reasonRows, v => ({ nReturns: d3.sum(v, d => d.nReturns), refund: d3.sum(v, d => d.refund) }), d => d.reason),
        ([raw, v]) => ({ raw, nama: LABEL_REASON[raw] || raw, ...v })
    ).sort((a, b) => b.nReturns - a.nReturns);

    drawReturnReasons(reasonAgg);
    renderReturnsTable(reasonAgg);
    drawRefundBurden(
        filterByYear(retFiltered, state.year),
        filterByYear(supFiltered, state.year)
    );
    drawCancelRate(filterByYear(salesNoChan, state.year));
}