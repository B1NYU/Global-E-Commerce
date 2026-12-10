import { COLORS, TARGETS, LABEL_CHANNEL, LABEL_REASON, LABEL_STATUS, state } from "./config.js";
import {
    fmtYM, fmtNum, fmtMoney0, fmtMoney2, fmtShort,
    showTip, moveTip, tipAtEl, hideTip,
    hitungMetrik, updateKPIUtama, drawHBar
} from "./helpers.js";

const isPeakMonth = ym => ym.slice(5) === "11" || ym.slice(5) === "12";

function insightRingkasan(cards, monthly) {
    const ada = cards.filter(c => c.ada);
    const nOk = ada.filter(c => c.status === "ok").length;
    const nNear = ada.filter(c => c.status === "near").length;
    const nMiss = ada.filter(c => c.status === "miss").length;
    const terjauh = [...ada].sort((a, b) => a.progress - b.progress)[0];
    const totRev = d3.sum(monthly, d => d.rev);
    const revPuncak = d3.sum(monthly.filter(d => isPeakMonth(d.ym)), d => d.rev);
    const scopeNote = (state.kategori !== "Semua" || state.negara !== "Semua")
        ? " ROAS, CAC, dan CTR tidak terpengaruh filter Kategori/Negara." : "";

    d3.select("#insightBox").html(
        ada.length
            ? `<strong>Ringkasan:</strong> Dari ${ada.length} KPI, <strong>${nOk}</strong> tercapai, <strong>${nNear}</strong> hampir tercapai, <strong>${nMiss}</strong> belum tercapai. ` +
            `Terjauh dari target: <strong>${terjauh.nama}</strong> (${(terjauh.progress * 100).toFixed(0)}% dari target). ` +
            (totRev > 0 ? `Pendapatan Nov–Des menyumbang <strong>${(revPuncak / totRev * 100).toFixed(0)}%</strong> dari total periode ini.` : "") + scopeNote
            : "<strong>Ringkasan:</strong> Tidak ada data untuk kombinasi filter ini."
    );
}

// Tren pendapatan bulanan (garis + area + pita musim puncak Nov–Des)
function drawTrend(monthly) {
    const svgT = d3.select("#chart-ring-trend");
    svgT.selectAll("*").remove();
    const W = 580, H = 260, mg = { top: 20, right: 20, bottom: 42, left: 56 };
    const iW = W - mg.left - mg.right, iH = H - mg.top - mg.bottom;

    if (!monthly.length) {
        svgT.append("text").attr("x", W / 2).attr("y", H / 2).attr("text-anchor", "middle")
            .style("fill", "#5a695f").text("Tidak ada data untuk filter ini.");
        return;
    }

    const g = svgT.append("g").attr("transform", `translate(${mg.left},${mg.top})`);
    const x = d3.scalePoint().domain(monthly.map(d => d.ym)).range([0, iW]).padding(0.3);
    const y = d3.scaleLinear().domain([0, (d3.max(monthly, d => d.rev) || 1) * 1.15]).nice().range([iH, 0]);
    const ticks = monthly.length > 14 ? monthly.filter((_, i) => i % 3 === 0).map(d => d.ym) : monthly.map(d => d.ym);

    // Pita Nov–Des (musim puncak)
    const step = x.step();
    monthly.filter(d => d.ym.slice(5) === "11").forEach(d => {
        const x0 = x(d.ym) - step / 2;
        const hasDec = monthly.some(e => e.ym === d.ym.slice(0, 5) + "12");
        const x1 = x(d.ym) + step * (hasDec ? 1.5 : 0.5);
        g.append("rect").attr("x", Math.max(0, x0)).attr("width", Math.min(iW, x1) - Math.max(0, x0))
            .attr("y", 0).attr("height", iH).attr("fill", "rgba(217,114,143,0.14)");
    });

    g.append("g").attr("class", "grid").call(d3.axisLeft(y).ticks(5).tickSize(-iW).tickFormat(""));
    g.append("g").attr("class", "axis").attr("transform", `translate(0,${iH})`)
        .call(d3.axisBottom(x).tickValues(ticks).tickFormat(fmtYM))
        .selectAll("text").attr("transform", "rotate(-22)").style("text-anchor", "end");
    g.append("g").attr("class", "axis").call(d3.axisLeft(y).ticks(5).tickFormat(fmtShort));

    const area = d3.area().x(d => x(d.ym)).y0(iH).y1(d => y(d.rev));
    g.append("path").datum(monthly).attr("fill", "rgba(74,115,145,0.13)").attr("d", area);
    const line = d3.line().x(d => x(d.ym)).y(d => y(d.rev));
    g.append("path").datum(monthly).attr("fill", "none").attr("stroke", COLORS.trend).attr("stroke-width", 2.4).attr("d", line);

    g.selectAll("circle").data(monthly).join("circle")
        .attr("cx", d => x(d.ym)).attr("cy", d => y(d.rev)).attr("r", 3.6)
        .attr("fill", COLORS.trend).attr("stroke", "#fff").attr("stroke-width", 1.2)
        .on("mouseenter", function (ev, d) {
            d3.select(this).attr("r", 6);
            showTip(ev, `<strong>${fmtYM(d.ym)}</strong><br>Pendapatan: <b>${fmtMoney0(d.rev)}</b><br>Laba: <b>${fmtMoney0(d.prof)}</b><br>Pesanan selesai: ${fmtNum(d.n)}`);
        })
        .on("mousemove", moveTip)
        .on("mouseleave", function () { d3.select(this).attr("r", 3.6); hideTip(); });
}

// Donat proporsi status transaksi (3 warna dengan perbedaan hue DAN terang)
function drawStatusDonut(salesRows, ocr) {
    const svgD = d3.select("#chart-ring-status");
    svgD.selectAll("*").remove();

    const order = ["completed", "refunded", "cancelled"];
    const colors = { completed: COLORS.ok, refunded: COLORS.bad, cancelled: "#9db0c2" };
    const mapS = d3.rollup(salesRows, v => d3.sum(v, d => d.nTx), d => d.status);
    const pieData = order.map(k => ({ key: k, label: LABEL_STATUS[k], n: mapS.get(k) || 0 }));
    const totS = d3.sum(pieData, d => d.n);

    if (totS === 0) {
        svgD.append("text").attr("x", 180).attr("y", 110).attr("text-anchor", "middle")
            .style("fill", "#5a695f").text("Tidak ada data.");
        d3.select("#legenda-status").selectAll("*").remove();
        return;
    }

    const gD = svgD.append("g").attr("transform", "translate(180,110)");
    const arc = d3.arc().innerRadius(55).outerRadius(92).padAngle(0.03).cornerRadius(3);
    const arcH = d3.arc().innerRadius(52).outerRadius(98).padAngle(0.03).cornerRadius(3);
    const pie = d3.pie().sort(null).value(d => d.n)(pieData);

    gD.selectAll("path").data(pie).join("path")
        .attr("d", arc).attr("fill", d => colors[d.data.key])
        .on("mouseenter", function (ev, d) {
            d3.select(this).transition().duration(120).attr("d", arcH);
            showTip(ev, `<strong>${d.data.label}</strong><br>Jumlah: <b>${fmtNum(d.data.n)}</b> (${(d.data.n / totS * 100).toFixed(2)}%)`);
        })
        .on("mousemove", moveTip)
        .on("mouseleave", function () { d3.select(this).transition().duration(120).attr("d", arc); hideTip(); });

    gD.append("text").attr("text-anchor", "middle").attr("dy", "-4px")
        .style("font-size", "11px").style("fill", "#5a695f").text("Pesanan selesai");
    gD.append("text").attr("text-anchor", "middle").attr("dy", "18px")
        .style("font-size", "19px").style("font-weight", "700").style("fill", "#2b362f")
        .text(ocr.toFixed(2) + "%");

    d3.select("#legenda-status").selectAll("span.item").data(pieData).join("span")
        .attr("class", "item")
        .html(d => `<span class="dot" style="background:${colors[d.key]}"></span>${d.label}: <b>${(d.n / totS * 100).toFixed(1)}%</b> (${fmtNum(d.n)})`);
}

export function renderRingkasan({ salesFull: salesRows, mktFull: mktRows }) {
    const m = hitungMetrik(salesRows, mktRows);
    const cards = updateKPIUtama(salesRows, mktRows);

    const monthly = Array.from(
        d3.rollup(salesRows.filter(d => d.status === "completed"), v => ({
            rev: d3.sum(v, d => d.revenue), prof: d3.sum(v, d => d.profit), n: d3.sum(v, d => d.nTx)
        }), d => d.ym),
        ([ym, v]) => ({ ym, ...v })
    ).sort((a, b) => a.ym.localeCompare(b.ym));

    insightRingkasan(cards, monthly);
    drawTrend(monthly);
    drawStatusDonut(salesRows, m.ocr);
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
            return { rev, prof, gpm: rev > 0 ? (prof / rev) * 100 : 0 };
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

function insightTransaksi(catAgg, segAgg) {
    const lowCat = catAgg[0];
    const highCat = catAgg[catAgg.length - 1];
    const reg = segAgg.find(d => d.nama === "Reguler");
    const prem = segAgg.find(d => d.nama === "Premium");

    let segTxt = "";
    if (reg && prem && reg.aov > 0) {
        const beda = (prem.aov / reg.aov - 1) * 100;
        segTxt = ` AOV pelanggan Premium <strong>${Math.abs(beda).toFixed(1)}% ${beda < 0 ? "lebih rendah" : "lebih tinggi"}</strong> dibanding Reguler.`;
    }

    d3.select("#insightBox").html(
        lowCat
            ? `<strong>Insight Produk &amp; Transaksi:</strong> Margin terendah ada di kategori <strong>${lowCat.nama}</strong> (${lowCat.gpm.toFixed(2)}%) dan tertinggi di <strong>${highCat.nama}</strong> (${highCat.gpm.toFixed(2)}%).${segTxt}`
            : "<strong>Insight Produk &amp; Transaksi:</strong> Tidak ada data untuk kombinasi filter ini."
    );
}

function drawGpmByCategory(catAgg, render) {
    drawHBar({
        svgId: "#chart-tx-gpm-cat", data: catAgg, labelKey: "nama", valKey: "gpm",
        fmtVal: d => d.toFixed(1) + "%", fmtAxis: d => d + "%",
        colorFn: d => (state.kategori !== "Semua" && state.kategori !== d.nama) ? COLORS.dim : (d.gpm >= TARGETS.gpm ? COLORS.ok : COLORS.bad),
        onClick: d => {
            state.kategori = state.kategori === d.nama ? "Semua" : d.nama;
            d3.select("#selKategori").property("value", state.kategori);
            render();
        },
        tipFn: d => `<strong>${d.nama}</strong><br>GPM: <b>${d.gpm.toFixed(2)}%</b><br>Laba: <b>${fmtMoney0(d.prof)}</b><br>Pendapatan: ${fmtMoney0(d.rev)}`,
        ariaFn: d => `${d.nama}: GPM ${d.gpm.toFixed(1)} persen, ${d.gpm >= TARGETS.gpm ? "mencapai" : "belum mencapai"} target. Tekan Enter untuk memfilter.`,
        targetVal: TARGETS.gpm, targetTxt: `Target ${TARGETS.gpm.toFixed(1)}%`,
        W: 480, H: 260, left: 122
    });
}

// AOV Reguler vs Premium (warna mengikuti target, bukan segmen)
function drawAovBySegment(segAgg) {
    const svgS = d3.select("#chart-tx-segment");
    svgS.selectAll("*").remove();

    if (!segAgg.length) {
        svgS.append("text").attr("x", 230).attr("y", 130).attr("text-anchor", "middle")
            .style("fill", "#5a695f").text("Tidak ada data.");
        return;
    }

    const W = 460, H = 270, mg = { top: 28, right: 100, bottom: 62, left: 56 };
    const iW = W - mg.left - mg.right, iH = H - mg.top - mg.bottom;
    const g = svgS.append("g").attr("transform", `translate(${mg.left},${mg.top})`);
    const x = d3.scaleBand().domain(segAgg.map(d => d.nama)).range([0, iW]).padding(0.42);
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
    g.append("text").attr("class", "target-label").attr("x", iW + 6).attr("y", ty + 4).attr("text-anchor", "start")
        .text(`Target ${fmtMoney0(TARGETS.aov)}`);

    g.selectAll("text.val").data(segAgg).join("text").attr("class", "val")
        .attr("x", d => x(d.nama) + x.bandwidth() / 2).attr("y", d => y(d.aov) - 7)
        .attr("text-anchor", "middle").style("font-size", "13px")
        .text(d => fmtMoney2(d.aov));

    g.selectAll("text.sub").data(segAgg).join("text")
        .attr("x", d => x(d.nama) + x.bandwidth() / 2).attr("y", iH + 36)
        .attr("text-anchor", "middle").style("font-size", "11.5px").style("fill", "#3f4f45")
        .html(d => `<tspan x="${x(d.nama) + x.bandwidth() / 2}">GPM ${d.gpm.toFixed(1)}%</tspan><tspan x="${x(d.nama) + x.bandwidth() / 2}" dy="14">${fmtNum(d.n)} pesanan</tspan>`);
}

function drawRevenueByCountry(countryAgg, render) {
    drawHBar({
        svgId: "#chart-tx-country", data: countryAgg, labelKey: "nama", valKey: "rev",
        fmtVal: fmtShort, fmtAxis: fmtShort,
        colorFn: d => (state.negara === "Semua" || state.negara === d.nama) ? COLORS.neutral : COLORS.dim,
        extraTxt: d => ` · GPM ${d.gpm.toFixed(1)}%`,
        onClick: d => {
            state.negara = state.negara === d.nama ? "Semua" : d.nama;
            d3.select("#selNegara").property("value", state.negara);
            render();
        },
        tipFn: d => `<strong>${d.nama}</strong><br>Pendapatan: <b>${fmtMoney0(d.rev)}</b><br>GPM: <b>${d.gpm.toFixed(2)}%</b>`,
        ariaFn: d => `${d.nama}: pendapatan ${fmtShort(d.rev)}, GPM ${d.gpm.toFixed(1)} persen. Tekan Enter untuk memfilter.`,
        W: 960, H: 250, left: 100, right: 150
    });
}

export function renderTransaksi({ salesFull, mktFull, salesNoCat, salesNoCountry, render }) {
    updateKPIUtama(salesFull, mktFull, ["gpm", "aov"]);

    const catAgg = aggregateGpm(salesNoCat, "category").sort((a, b) => a.gpm - b.gpm);
    const segAgg = aggregateSegment(salesFull);
    const countryAgg = aggregateGpm(salesNoCountry, "country").sort((a, b) => b.rev - a.rev);

    insightTransaksi(catAgg, segAgg);
    drawGpmByCategory(catAgg, render);
    drawAovBySegment(segAgg);
    drawRevenueByCountry(countryAgg, render);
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

function insightPemasaran(chanAgg) {
    const insightRoas = [...chanAgg].sort((a, b) => b.roas - a.roas);
    const insightCac = [...chanAgg].sort((a, b) => b.cac - a.cac);
    const pb = chanAgg.filter(d => d.berbayar), nb = chanAgg.filter(d => !d.berbayar);
    const totSpend = d3.sum(chanAgg, d => d.spend);
    const pbSpend = d3.sum(pb, d => d.spend);
    const pbRoas = pbSpend > 0 ? d3.sum(pb, d => d.rev) / pbSpend : 0;
    const nbSpend = d3.sum(nb, d => d.spend);
    const nbRoas = nbSpend > 0 ? d3.sum(nb, d => d.rev) / nbSpend : 0;

    d3.select("#insightBox").html(
        chanAgg.length
            ? `<strong>Insight Pemasaran:</strong> Kanal ROAS tertinggi: <strong>${insightRoas[0].nama}</strong> (${insightRoas[0].roas.toFixed(1)}x); CAC tertinggi: <strong>${insightCac[0].nama}</strong> (${fmtMoney2(insightCac[0].cac)}). ` +
            (pb.length && totSpend > 0 ? `Kanal berbayar menyerap <strong>${(pbSpend / totSpend * 100).toFixed(0)}%</strong> biaya iklan dengan ROAS ${pbRoas.toFixed(1)}x` + (nb.length && nbSpend > 0 ? ` (non-berbayar ${nbRoas.toFixed(1)}x).` : ".") : "")
            : "<strong>Insight Pemasaran:</strong> Tidak ada data pemasaran."
    );
}

function drawChannelCharts(chanAgg, render) {
    const tampil = state.mktGroup === "Semua" ? chanAgg
        : chanAgg.filter(d => d.berbayar === (state.mktGroup === "Berbayar"));
    const byRoas = [...tampil].sort((a, b) => b.roas - a.roas);
    const byCac = [...tampil].sort((a, b) => b.cac - a.cac);

    const pilihKanal = d => {
        state.channel = state.channel === d.raw ? "Semua" : d.raw;
        d3.select("#selChannel").property("value", state.channel);
        render();
    };
    const dimmed = d => state.channel !== "Semua" && state.channel !== d.raw;
    const jenis = d => d.berbayar ? "berbayar" : "non-berbayar";

    drawHBar({
        svgId: "#chart-mkt-roas", data: byRoas, labelKey: "nama", valKey: "roas",
        fmtVal: d => d.toFixed(1) + "x", fmtAxis: d => d + "x",
        colorFn: d => dimmed(d) ? COLORS.dim : (d.roas >= TARGETS.roas ? COLORS.ok : COLORS.bad),
        onClick: pilihKanal,
        tipFn: d => `<strong>${d.nama}</strong> (${jenis(d)})<br>ROAS bruto: <b>${d.roas.toFixed(2)}x</b><br>Biaya iklan: <b>${fmtMoney0(d.spend)}</b><br>CTR: ${d.ctr.toFixed(2)}%`,
        ariaFn: d => `${d.nama}: ROAS ${d.roas.toFixed(1)}x, ${d.roas >= TARGETS.roas ? "mencapai" : "belum mencapai"} target. Tekan Enter untuk memfilter.`,
        targetVal: TARGETS.roas, targetTxt: `Target ${TARGETS.roas.toFixed(1)}x (gabungan)`,
        W: 480, H: 250, left: 112, right: 80
    });

    drawHBar({
        svgId: "#chart-mkt-cac", data: byCac, labelKey: "nama", valKey: "cac",
        fmtVal: fmtMoney2, fmtAxis: fmtMoney0,
        colorFn: d => dimmed(d) ? COLORS.dim : (d.cac <= TARGETS.cac ? COLORS.ok : COLORS.bad),
        onClick: pilihKanal,
        tipFn: d => `<strong>${d.nama}</strong> (${jenis(d)})<br>CAC: <b>${fmtMoney2(d.cac)}</b><br>Pembeli aktif: <b>${fmtNum(d.cust)}</b><br>Biaya iklan: ${fmtMoney0(d.spend)}`,
        ariaFn: d => `${d.nama}: CAC ${fmtMoney2(d.cac)}, ${d.cac <= TARGETS.cac ? "di bawah" : "melebihi"} batas. Tekan Enter untuk memfilter.`,
        targetVal: TARGETS.cac, targetTxt: `Batas ${fmtMoney2(TARGETS.cac)} (gabungan)`,
        W: 480, H: 250, left: 112, right: 90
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
    const svgL = d3.select("#chart-mkt-trend");
    svgL.selectAll("*").remove();

    const monthly = Array.from(
        d3.rollup(mktRows, summarize, d => d.ym),
        ([ym, v]) => ({ ym, ...v })
    ).sort((a, b) => a.ym.localeCompare(b.ym));

    if (!monthly.length) return;

    const W = 960, H = 245, mg = { top: 20, right: 26, bottom: 40, left: 56 };
    const iW = W - mg.left - mg.right, iH = H - mg.top - mg.bottom;
    const g = svgL.append("g").attr("transform", `translate(${mg.left},${mg.top})`);
    const x = d3.scalePoint().domain(monthly.map(d => d.ym)).range([0, iW]).padding(0.3);
    const y = d3.scaleLinear().domain([0, Math.max(cfg.t * 1.15, d3.max(monthly, d => d[metric]) * 1.12)]).nice().range([iH, 0]);
    const ticks = monthly.length > 16 ? monthly.filter((_, i) => i % 2 === 0).map(d => d.ym) : monthly.map(d => d.ym);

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

export function renderPemasaran({ db, salesFull, mktFull, mktNoChan, render }) {
    updateKPIUtama(salesFull, mktFull, ["roas", "cac", "ctr"]);

    const chanAgg = Array.from(
        d3.rollup(mktNoChan, summarize, d => d.channel),
        ([raw, v]) => ({ raw, nama: LABEL_CHANNEL[raw] || raw, berbayar: db.paid.get(raw) === true, ...v })
    );

    insightPemasaran(chanAgg);
    drawChannelCharts(chanAgg, render);
    drawMonthlyTrend(mktFull);
}

// ---------- Tab 4: Retur & Operasional ----------
/* ============================================================
   tabs/operasional.js — Tab 4: Retur & Operasional
   ============================================================ */


function insightOperasional(reasonAgg, catRefund) {
    const totRefund = d3.sum(catRefund, d => d.refund);
    const topR = reasonAgg[0];
    const topC = catRefund[0];

    d3.select("#insightBox").html(
        topR
            ? `<strong>Insight Retur &amp; Operasional:</strong> Penyebab retur terbanyak: <strong>${topR.nama}</strong> (${fmtNum(topR.nReturns)} kasus, refund ${fmtShort(topR.refund)}). ` +
            (topC && totRefund > 0 ? `Kategori dengan beban refund terbesar: <strong>${topC.nama}</strong> (${fmtShort(topC.refund)}, ${(topC.refund / totRefund * 100).toFixed(0)}% dari total refund). Perbaiki deskripsi produk dan QC pemasok pada kategori ini.` : "")
            : "<strong>Insight Retur &amp; Operasional:</strong> Tidak ada data retur untuk filter ini."
    );
}

function drawReturnReasons(reasonAgg) {
    drawHBar({
        svgId: "#chart-ops-reason", data: reasonAgg, labelKey: "nama", valKey: "nReturns",
        fmtVal: fmtNum, fmtAxis: fmtNum,
        colorFn: () => COLORS.neutral,
        tipFn: d => `<strong>${d.nama}</strong><br>Jumlah retur: <b>${fmtNum(d.nReturns)}</b><br>Total refund: <b>${fmtMoney0(d.refund)}</b>`,
        W: 480, H: 250, left: 150
    });
}

// Total refund per kategori / negara / pemasok (sesuai toggle)
function buildRefundData(retRows, supRows) {
    const byDim = (rows, key) => Array.from(
        d3.rollup(rows, v => ({ n: d3.sum(v, d => d.nReturns), refund: d3.sum(v, d => d.refund) }), d => d[key]),
        ([nama, v]) => ({ nama, ...v })
    ).sort((a, b) => b.refund - a.refund);

    if (state.opsDim === "category") {
        return { title: "Beban Refund ($) per Kategori", left: 122, data: byDim(retRows, "category") };
    }
    if (state.opsDim === "country") {
        return { title: "Beban Refund ($) per Negara", left: 92, data: byDim(retRows, "country") };
    }
    const data = Array.from(
        d3.rollup(supRows, v => ({ n: v.length, refund: d3.sum(v, d => d.refund) }), d => d.supplier),
        ([nama, v]) => ({ nama, ...v })
    ).sort((a, b) => b.refund - a.refund).slice(0, 8);
    return { title: "Beban Refund ($) per Pemasok (Top 8)", left: 125, data };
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
        W: 480, H: 250, left, right: 96
    });
}

// Tingkat pembatalan per kanal (warna netral + garis rata-rata; tanpa ambang buatan)
function drawCancelRate(salesNoChan, render) {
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
            .text(`Klik batang untuk memfilter kanal · Selisih tertinggi–terendah hanya ${rentang.toFixed(2)} poin: perbedaan antarkanal kecil`);
    }

    drawHBar({
        svgId: "#chart-ops-cancel", data: cancelAgg, labelKey: "nama", valKey: "rate",
        fmtVal: d => d.toFixed(2) + "%", fmtAxis: d => d.toFixed(1) + "%",
        colorFn: d => (state.channel !== "Semua" && state.channel !== d.raw) ? COLORS.dim : COLORS.neutral,
        onClick: d => {
            state.channel = state.channel === d.raw ? "Semua" : d.raw;
            d3.select("#selChannel").property("value", state.channel);
            render();
        },
        tipFn: d => `<strong>${d.nama}</strong><br>Tingkat pembatalan: <b>${d.rate.toFixed(2)}%</b><br>Dibatalkan: ${fmtNum(d.canc)} dari ${fmtNum(d.tot)} pesanan`,
        ariaFn: d => `${d.nama}: pembatalan ${d.rate.toFixed(2)} persen. Tekan Enter untuk memfilter.`,
        targetVal: avgCancel, targetTxt: `Rata-rata ${avgCancel.toFixed(2)}%`, refKind: "avg",
        W: 960, H: 220, left: 118
    });
}

export function renderOperasional({ salesFull, mktFull, salesNoChan, retFiltered, supFiltered, render }) {
    updateKPIUtama(salesFull, mktFull, ["ocr", "ret"]);

    const reasonAgg = Array.from(
        d3.rollup(retFiltered, v => ({ nReturns: d3.sum(v, d => d.nReturns), refund: d3.sum(v, d => d.refund) }), d => d.reason),
        ([raw, v]) => ({ nama: LABEL_REASON[raw] || raw, ...v })
    ).sort((a, b) => b.nReturns - a.nReturns);

    const catRefund = Array.from(
        d3.rollup(retFiltered, v => d3.sum(v, d => d.refund), d => d.category),
        ([nama, refund]) => ({ nama, refund })
    ).sort((a, b) => b.refund - a.refund);

    insightOperasional(reasonAgg, catRefund);
    drawReturnReasons(reasonAgg);
    drawRefundBurden(retFiltered, supFiltered);
    drawCancelRate(salesNoChan, render);
}
