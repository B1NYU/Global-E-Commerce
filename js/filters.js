// Filter periode (tahun + beberapa bulan) dan sorotan silang
import { BULAN, LABEL_CHANNEL, LABEL_REASON, LABEL_STATUS, state } from "./config.js";
import { hideTip } from "./helpers.js";

const months = new Set();   // "01".."12"; kosong = semua
const cross = {};
const mm = i => String(i + 1).padStart(2, "0");

export const applyFilters = rows => rows.filter(d =>
    (state.year === "Semua" || d.year === state.year) &&
    (!months.size || months.has(d.ym.slice(5, 7))));

const keyOf = (labels, name) => Object.keys(labels).find(k => labels[k] === name) || name;

// Grafik -> [dimensi, nilai] dari elemen yang diklik
const PICK = {
    "chart-kpi-gpm": d => ["category", d.nama],
    "chart-tx-gpm-cat": d => ["category", d.nama],
    "chart-tx-country": d => ["country", d.nama],
    "chart-kpi-ocr": d => ["country", d.nama],
    "chart-tx-segment": d => d.nama && ["isPremium", d.nama === "Premium" ? "1" : "0"],
    "chart-kpi-status": d => d.data && ["status", d.data.key],
    "chart-mkt-roas": d => ["channel", keyOf(LABEL_CHANNEL, d.nama)],
    "chart-mkt-cac": d => ["channel", keyOf(LABEL_CHANNEL, d.nama)],
    "chart-ops-cancel": d => ["channel", keyOf(LABEL_CHANNEL, d.nama)],
    "chart-ops-reason": d => ["reason", keyOf(LABEL_REASON, d.nama)],
    "chart-ops-refund": d => [state.opsDim, d.nama]
};

const MARKS = {
    "chart-kpi-gpm": "rect.bar",
    "chart-tx-gpm-cat": "rect.bar",
    "chart-tx-country": "rect.bar",
    "chart-kpi-ocr": ".ocr-map-market",
    "chart-tx-segment": "rect",
    "chart-kpi-status": "path",
    "chart-mkt-roas": "rect.bar",
    "chart-mkt-cac": "rect.bar",
    "chart-ops-reason": "rect.bar",
    "chart-ops-refund": "rect.bar",
    "chart-ops-cancel": "rect.bar"
};

export const getCrossFilters = () => ({ ...cross });

export function applyCrossHighlights() {
    Object.entries(MARKS).forEach(([svgId, selector]) => {
        d3.select(`#${svgId}`).selectAll(selector).each(function (datum) {
            const hit = PICK[svgId](datum);
            const selectedValue = hit && cross[hit[0]];
            const selected = selectedValue !== undefined && selectedValue === hit[1];
            d3.select(this)
                .classed("cross-selected", selected)
                .classed("cross-dimmed", selectedValue !== undefined && !selected);
        });
    });
}

function label(k, v) {
    if (k === "channel") return LABEL_CHANNEL[v] || v;
    if (k === "reason") return LABEL_REASON[v] || v;
    if (k === "status") return LABEL_STATUS[v] || v;
    if (k === "isPremium") return v === "1" ? "Premium" : "Reguler";
    return v;
}

export function initFilters(render) {
    const controls = document.querySelector(".page-controls");
    controls.insertAdjacentHTML("afterbegin", `<div class="chips" id="chips"></div>`);
    document.getElementById("reset-year-filters").insertAdjacentHTML("beforebegin",
        `<details class="month-picker"><summary id="monthSummary">Semua</summary><div>${BULAN.map((b, i) =>
            `<button type="button" data-month="${mm(i)}" aria-pressed="false">${b}</button>`).join("")}</div></details>`);
    document.getElementById("reset-year-filters").textContent = "Reset Filter";
    const picker = controls.querySelector(".month-picker");

    function update() {
        picker.querySelectorAll("[data-month]").forEach(b => b.setAttribute("aria-pressed", months.has(b.dataset.month)));
        const names = [...months].sort().map(m => BULAN[+m - 1]);
        document.getElementById("monthSummary").textContent =
            !names.length ? "Semua" : names.length > 3 ? `${names.length} bulan` : names.join(", ");
        document.getElementById("chips").innerHTML = Object.entries(cross).map(([k, v]) =>
            `<button type="button" class="chip" data-key="${k}" title="Hapus sorotan">${label(k, v)} ✕</button>`).join("");
        hideTip();
        render();
    }

    function pick(el) {
        const svg = el.closest("svg");
        const d = svg && d3.select(el).datum();
        if (!d) return;
        // Titik pada grafik tren: drill-down ke bulan tersebut
        if (d.ym) {
            state.year = d.ym.slice(0, 4);
            document.getElementById("selYear").value = state.year;
            months.clear();
            months.add(d.ym.slice(5, 7));
            return update();
        }
        const hit = PICK[svg.id]?.(d);
        if (!hit || !hit[1]) return;
        const [k, v] = hit;
        if (cross[k] === v) delete cross[k]; else cross[k] = v;
        update();
    }

    document.addEventListener("click", e => {
        const month = e.target.closest("[data-month]");
        const chip = e.target.closest(".chip");
        if (!picker.contains(e.target)) picker.open = false;
        if (month) {
            const m = month.dataset.month;
            months.has(m) ? months.delete(m) : months.add(m);
            update();
        } else if (chip) {
            delete cross[chip.dataset.key];
            update();
        } else if (e.target.closest("svg")) pick(e.target);
    });
    document.addEventListener("keydown", e => {
        if (e.key === "Enter" && e.target.closest("svg")) pick(e.target);
    });
    document.getElementById("reset-year-filters").addEventListener("click", () => {
        months.clear();
        Object.keys(cross).forEach(k => delete cross[k]);
        state.year = "Semua";
        document.getElementById("selYear").value = "Semua";
        update();
    });
}