
import os
from pathlib import Path

import numpy as np
import pandas as pd

PROJECT_DIR = Path(__file__).resolve().parent.parent
DATASET_DIR = PROJECT_DIR / "dataset"
RAW = DATASET_DIR / "raw"
OUT = DATASET_DIR / "clean"
WH = OUT
D3 = OUT

os.makedirs(OUT, exist_ok=True)


def rd(name):
    return pd.read_csv(os.path.join(RAW, name + ".csv"))


tx_raw = rd("transactions")
cu_raw = rd("customers")
rt_raw = rd("returns")
sc = rd("supplier_costs")
pr_raw = rd("products")
ms_raw = rd("marketing_spend")
inv = rd("inventory")
ph = rd("price_history")

# DQ Checks
DQ = []

def dq(name, value, expected, status, note=""):
    DQ.append(dict(pemeriksaan=name, hasil=value, acuan=expected, status=status, catatan=note))

def ok(cond):
    return "LULUS" if cond else "PERLU DICEK"

ROWS = {"transactions": 100000, "customers": 8000, "returns": 7126, "supplier_costs": 998,
        "products": 500, "inventory": 500, "marketing_spend": 216, "price_history": 18000}
ALL_RAW = {"transactions": tx_raw, "customers": cu_raw, "returns": rt_raw, "supplier_costs": sc,
           "products": pr_raw, "inventory": inv, "marketing_spend": ms_raw, "price_history": ph}
for n, d in ALL_RAW.items():
    dq(f"Jumlah baris {n}", len(d), ROWS[n], ok(len(d) == ROWS[n]))
    dq(f"Jumlah kolom {n}", d.shape[1], "-", "INFO")
    nn = int(d.isna().sum().sum())
    dq(f"Nilai kosong {n}", nn, 0, ok(nn == 0))
    dd = int(d.duplicated().sum())
    dq(f"Baris duplikat {n}", dd, 0, ok(dd == 0))

KEYS = {"transactions": ["transaction_id"], "customers": ["customer_id"], "products": ["product_id"],
        "returns": ["return_id"], "inventory": ["product_id"], "marketing_spend": ["year_month", "channel"],
        "price_history": ["product_id", "year_month"]}
for n, k in KEYS.items():
    dk = int(ALL_RAW[n].duplicated(subset=k).sum())
    dq(f"Kunci unik {n} {k}", dk, 0, ok(dk == 0))

def miss(child, parent):
    return int((~child.isin(parent)).sum())

for label, v in [
    ("transactions.customer_id ke customers", miss(tx_raw.customer_id, cu_raw.customer_id)),
    ("transactions.product_id ke products", miss(tx_raw.product_id, pr_raw.product_id)),
    ("returns.transaction_id ke transactions", miss(rt_raw.transaction_id, tx_raw.transaction_id)),
    ("supplier_costs.product_id ke products", miss(sc.product_id, pr_raw.product_id)),
    ("inventory.product_id ke products", miss(inv.product_id, pr_raw.product_id)),
    ("price_history.product_id ke products", miss(ph.product_id, pr_raw.product_id)),
]:
    dq(f"Relasi {label}: kunci tidak ditemukan", v, 0, ok(v == 0))

ref_ids = set(tx_raw.loc[tx_raw.status == "refunded", "transaction_id"])
ret_ids = set(rt_raw.transaction_id)
dq("Retur tepat 1:1 dengan transaksi refunded", f"{len(ref_ids)} refunded, {len(ret_ids)} retur, selisih {len(ref_ids ^ ret_ids)}",
   "selisih 0", ok(ref_ids == ret_ids and rt_raw.transaction_id.is_unique))

tx_raw["_d"] = pd.to_datetime(tx_raw.date, format="%Y-%m-%d", errors="coerce")
dq("Format tanggal transaksi YYYY-MM-DD (tidak bisa dibaca)", int(tx_raw._d.isna().sum()), 0, ok(tx_raw._d.isna().sum() == 0))
dq("Rentang tanggal transaksi", f"{tx_raw._d.min().date()} s.d. {tx_raw._d.max().date()}", "2022-01-01 s.d. 2024-12-31",
   ok(str(tx_raw._d.min().date()) == "2022-01-01" and str(tx_raw._d.max().date()) == "2024-12-31"))
rt_raw["_rd"] = pd.to_datetime(rt_raw.return_date)
tmp = rt_raw.merge(tx_raw[["transaction_id", "_d"]], on="transaction_id")
bad = int((tmp._rd < tmp._d).sum())
dq("Tanggal retur sebelum tanggal transaksi", bad, 0, ok(bad == 0))
dq("Rentang tanggal retur", f"{rt_raw._rd.min().date()} s.d. {rt_raw._rd.max().date()}",
   "melampaui 2024", "INFO", "Retur sampai Januari 2025; dihitung menurut bulan transaksi")

c_rev = tx_raw.quantity * tx_raw.unit_price_usd * (1 - tx_raw.discount_pct)
n1 = int(((c_rev - tx_raw.revenue_usd).abs() > 0.01).sum())
dq("revenue_usd = quantity x unit_price x (1 - discount)", n1, 0, ok(n1 == 0))
n2 = int(((tx_raw.revenue_usd - tx_raw.cost_usd - tx_raw.profit_usd).abs() > 0.01).sum())
dq("profit_usd = revenue_usd - cost_usd", n2, 0, ok(n2 == 0))
n3 = int(((tx_raw.revenue_usd - tx_raw.cost_usd - tx_raw.shipping_cost_usd - tx_raw.profit_usd).abs() > 0.01).sum())
dq("profit_usd juga dikurangi shipping_cost_usd?", n3, "-", "INFO",
   "profit_usd belum dikurangi biaya kirim; GPM mengikuti profit_usd")

ctr_d = (ms_raw.clicks / ms_raw.impressions - ms_raw.ctr).abs().max()
dq("ctr = clicks / impressions (bentuk desimal)", round(float(ctr_d), 6), "<= 0,00005", ok(ctr_d <= 0.00005),
   "ctr disimpan sebagai desimal: 0,038 = 3,8%")
roas_d = ((ms_raw.actual_revenue_usd / ms_raw.spend_usd) - ms_raw.roas).abs().max()
dq("roas = actual_revenue_usd / spend_usd", round(float(roas_d), 6), "<= 0,01", ok(roas_d <= 0.01))
cac_d = ((ms_raw.spend_usd / ms_raw.actual_customers) - ms_raw.cac_usd).abs().max()
dq("cac_usd = spend_usd / actual_customers", round(float(cac_d), 6), "<= 0,01", ok(cac_d <= 0.01))

combo_tx = set(zip(tx_raw._d.dt.strftime("%Y-%m"), tx_raw.channel))
combo_ms = set(zip(ms_raw.year_month, ms_raw.channel))
dq("Kombinasi bulan x kanal di marketing tanpa transaksi", len(combo_ms - combo_tx), 0, ok(len(combo_ms - combo_tx) == 0))

# definisi kolom marketing: dicek terhadap transaksi SEMUA status (bukan hanya completed)
_ym = tx_raw._d.dt.strftime("%Y-%m")
_g = tx_raw.assign(ym=_ym).groupby(["ym", "channel"])
_ms = ms_raw.set_index(["year_month", "channel"])
_rev_all = _g.revenue_usd.sum().round(2)
_ord_all = _g.size()
_cus_all = _g.customer_id.nunique()
_j = _ms.join([_rev_all.rename("tx_rev"), _ord_all.rename("tx_ord"), _cus_all.rename("tx_cus")], how="left")
_r = float((abs(_j.actual_revenue_usd - _j.tx_rev) < 0.01).mean())
_o = float((_j.actual_orders == _j.tx_ord).mean())
_c = float((_j.actual_customers == _j.tx_cus).mean())
dq("marketing.actual_revenue_usd = total revenue semua status transaksi (per bulan x kanal)",
   f"{_r*100:.1f}% sel cocok", "100%", ok(_r == 1.0),
   "Dasar ROAS pemasaran mencakup pesanan batal dan refund; GPM dan AOV memakai completed saja")
dq("marketing.actual_orders = jumlah transaksi semua status (per bulan x kanal)",
   f"{_o*100:.1f}% sel cocok", "100%", ok(_o == 1.0))
dq("marketing.actual_customers = pelanggan unik semua status (per bulan x kanal)",
   f"{_c*100:.1f}% sel cocok", "100%", ok(_c == 1.0))

m_c = tx_raw[["transaction_id", "country", "category", "customer_id", "product_id"]].merge(
    cu_raw[["customer_id", "country"]], on="customer_id", suffixes=("", "_cu"))
dq("country transaksi = country pelanggan", int((m_c.country != m_c.country_cu).sum()), 0,
   ok((m_c.country != m_c.country_cu).sum() == 0))
m_p = tx_raw[["product_id", "category"]].merge(pr_raw[["product_id", "category"]], on="product_id", suffixes=("", "_pr"))
dq("category transaksi = category produk", int((m_p.category != m_p.category_pr).sum()), 0,
   ok((m_p.category != m_p.category_pr).sum() == 0))

pl = tx_raw[["product_id", "_d"]].merge(pr_raw[["product_id", "launch_date"]], on="product_id")
dq("Transaksi sebelum tanggal peluncuran produk", int((pl._d < pd.to_datetime(pl.launch_date)).sum()), 0,
   ok((pl._d < pd.to_datetime(pl.launch_date)).sum() == 0))
cr = tx_raw[["customer_id", "_d"]].merge(cu_raw[["customer_id", "registration_date"]], on="customer_id")
dq("Transaksi sebelum tanggal registrasi pelanggan", int((cr._d < pd.to_datetime(cr.registration_date)).sum()), 0,
   ok((cr._d < pd.to_datetime(cr.registration_date)).sum() == 0))

pc = sc.groupby("product_id").is_primary.apply(lambda s: int(s.astype(bool).sum()))
dq("Tepat 1 pemasok utama per produk", f"{int((pc == 1).sum())} dari {len(pc)} produk", "500 dari 500",
   ok(bool((pc == 1).all()) and len(pc) == 500))

pii = [c for c in ["first_name", "last_name", "email"] if c in cu_raw.columns]
dq("Data pribadi di customers.csv", ", ".join(pii) if pii else "tidak ada", "tidak ada",
   "PERLU DIHAPUS" if pii else "LULUS", "Dibuang pada tahap ETL; tidak masuk warehouse maupun D3")

raw_mb = os.path.getsize(os.path.join(RAW, "transactions.csv")) / 1e6
dq("Ukuran transactions.csv mentah (MB)", round(raw_mb, 2), "<= 10 MB untuk D3", "INFO",
   "File mentah tidak dikirim ke D3; yang dikirim adalah agregat di folder d3")

# Cleaning
REGION = {"Australia": "Oceania", "Canada": "Amerika Utara", "USA": "Amerika Utara",
          "France": "Eropa", "Germany": "Eropa", "Italy": "Eropa", "Netherlands": "Eropa",
          "Spain": "Eropa", "Sweden": "Eropa", "UK": "Eropa"}
PAID = {"paid_search", "social_media"}
DAYS = {"Monday": "Senin", "Tuesday": "Selasa", "Wednesday": "Rabu", "Thursday": "Kamis",
        "Friday": "Jumat", "Saturday": "Sabtu", "Sunday": "Minggu"}

# dim_customer: data pribadi dibuang
cu = cu_raw.drop(columns=["first_name", "last_name", "email"]).copy()
cu["registration_date"] = pd.to_datetime(cu.registration_date)
cu["age_group"] = pd.cut(cu.age, bins=[17, 24, 34, 44, 54, 64, 200],
                         labels=["18-24", "25-34", "35-44", "45-54", "55-64", "65+"]).astype(str)
cu["is_premium"] = cu.is_premium.astype(int)
cu["email_verified"] = cu.email_verified.astype(int)

tx = tx_raw.drop(columns=["_d"]).copy()
tx["date"] = pd.to_datetime(tx.date, format="%Y-%m-%d")
tx["date_key"] = tx.date.dt.strftime("%Y%m%d").astype(int)
tx["year_month"] = tx.date.dt.strftime("%Y-%m")
tx["is_completed"] = (tx.status == "completed").astype(int)
tx["is_refunded"] = (tx.status == "refunded").astype(int)
tx["is_cancelled"] = (tx.status == "cancelled").astype(int)
rt_raw = rt_raw.drop(columns=["_rd"])

# dim_product + pemasok utama (1:1 karena tepat 1 is_primary per produk)
sc_p = sc[sc.is_primary.astype(bool)][["product_id", "supplier_name", "unit_cost_usd", "lead_time_days",
                                       "reliability_score"]].rename(columns={
    "supplier_name": "primary_supplier_name",
    "unit_cost_usd": "primary_supplier_unit_cost_usd",
    "lead_time_days": "primary_supplier_lead_time_days",
    "reliability_score": "primary_supplier_reliability"})
dim_product = pr_raw.copy()
dim_product["launch_date"] = pd.to_datetime(dim_product.launch_date)
dim_product = dim_product.merge(sc_p, on="product_id", how="left", validate="1:1")

dim_date = pd.DataFrame({"date": pd.date_range("2022-01-01", "2024-12-31", freq="D")})
dim_date["date_key"] = dim_date.date.dt.strftime("%Y%m%d").astype(int)
dim_date["year"] = dim_date.date.dt.year
dim_date["quarter"] = "Q" + dim_date.date.dt.quarter.astype(str)
dim_date["month"] = dim_date.date.dt.month
dim_date["year_month"] = dim_date.date.dt.strftime("%Y-%m")
dim_date["day_name"] = dim_date.date.dt.day_name().map(DAYS)
dim_date["is_weekend"] = (dim_date.date.dt.dayofweek >= 5).astype(int)

countries = sorted(tx.country.unique())
assert all(c in REGION for c in countries), "ada negara tanpa wilayah"
dim_country = pd.DataFrame({"country": countries, "region": [REGION[c] for c in countries]})
channels = sorted(tx.channel.unique())
dim_channel = pd.DataFrame({"channel": channels, "is_paid": [int(c in PAID) for c in channels]})
dim_customer = cu.copy()

# Tabel Fakta
fact_tx = tx[["transaction_id", "date_key", "year_month", "customer_id", "product_id", "channel",
              "payment_method", "status", "country", "category", "quantity", "unit_price_usd",
              "discount_pct", "revenue_usd", "cost_usd", "profit_usd", "shipping_cost_usd",
              "is_completed", "is_refunded", "is_cancelled"]].copy()

rt = rt_raw.copy()
rt["return_date"] = pd.to_datetime(rt.return_date)
rt = rt.merge(tx[["transaction_id", "date", "year_month", "category", "country"]].rename(
    columns={"date": "transaction_date", "year_month": "transaction_year_month"}),
    on="transaction_id", how="left", validate="m:1")
rt["transaction_date_key"] = rt.transaction_date.dt.strftime("%Y%m%d").astype(int)
rt["return_date_key"] = rt.return_date.dt.strftime("%Y%m%d").astype(int)
rt["days_to_return"] = (rt.return_date - rt.transaction_date).dt.days
fact_ret = rt[["return_id", "transaction_id", "transaction_date_key", "return_date_key",
               "transaction_year_month", "customer_id", "product_id", "category", "country", "reason",
               "refund_amount_usd", "restocked", "days_to_return"]].copy()

mk = ms_raw.copy()
mk["month_key"] = pd.to_datetime(mk.year_month + "-01").dt.strftime("%Y%m%d").astype(int)
fact_mk = mk[["year_month", "month_key", "channel", "spend_usd", "impressions", "clicks", "actual_orders",
              "actual_customers", "actual_revenue_usd", "cost_per_order_usd", "month_multiplier"]].copy()

m = fact_tx.merge(dim_customer[["customer_id"]], on="customer_id", how="left", validate="m:1") \
            .merge(dim_product[["product_id"]], on="product_id", how="left", validate="m:1")
dq("Fan-out setelah join fact_transactions ke dim_customer dan dim_product", len(m), len(fact_tx),
   ok(len(m) == len(fact_tx)), "validate=m:1 dijalankan; baris tidak bertambah")
dq("Jumlah baris fact_transactions = transaksi mentah", len(fact_tx), len(tx_raw), ok(len(fact_tx) == len(tx_raw)))
dq("Jumlah baris fact_returns = retur mentah", len(fact_ret), len(rt_raw), ok(len(fact_ret) == len(rt_raw)))
dq("Jumlah baris fact_marketing_monthly = marketing mentah", len(fact_mk), len(ms_raw), ok(len(fact_mk) == len(ms_raw)))

INT = []

def match(name, child, parent, note=""):
    tot = len(child)
    hit = int(child.isin(parent).sum())
    INT.append(dict(relasi=name, baris_sumber=tot, baris_cocok=hit,
                    match_rate_pct=round(hit / tot * 100, 2), catatan=note))

match("transactions.customer_id -> dim_customer", tx.customer_id, dim_customer.customer_id)
match("transactions.product_id -> dim_product", tx.product_id, dim_product.product_id)
match("transactions.country -> dim_country", tx.country, dim_country.country)
match("transactions.channel -> dim_channel", tx.channel, dim_channel.channel)
match("transactions.date -> dim_date", tx.date, dim_date.date)
match("returns.transaction_id -> fact_transactions", rt_raw.transaction_id, fact_tx.transaction_id,
      "relasi 1:1 untuk transaksi refunded")
key_tx = set(zip(tx.year_month, tx.channel))
key_mk = list(zip(mk.year_month, mk.channel))
INT.append(dict(relasi="marketing (year_month, channel) -> transactions (year_month, channel)",
                baris_sumber=len(key_mk), baris_cocok=sum(k in key_tx for k in key_mk),
                match_rate_pct=round(sum(k in key_tx for k in key_mk) / len(key_mk) * 100, 2),
                catatan="integrasi lewat dim_date (bulan) dan dim_channel; grain harian vs bulanan"))
match("products.product_id -> supplier primary", dim_product.product_id,
      sc_p.product_id, "1 pemasok utama per produk")

# Save helper
def save(df, path):
    out = df.copy()
    for c in out.columns:
        if pd.api.types.is_datetime64_any_dtype(out[c]):
            out[c] = out[c].dt.strftime("%Y-%m-%d")
    out.to_csv(path, index=False)
    return os.path.getsize(path)

sizes = {}
for name, df in [("dim_date", dim_date), ("dim_country", dim_country), ("dim_channel", dim_channel),
                 ("dim_customer", dim_customer), ("dim_product", dim_product),
                 ("fact_transactions", fact_tx), ("fact_returns", fact_ret),
                 ("fact_marketing_monthly", fact_mk)]:
    sizes[name] = save(df, os.path.join(WH, name + ".csv"))

# D3 exports (agregat)
sales = tx.merge(dim_customer[["customer_id", "is_premium"]], on="customer_id", how="left", validate="m:1")
sales_m = (sales.groupby(["year_month", "channel", "category", "country", "status", "is_premium"], as_index=False)
           .agg(n_tx=("transaction_id", "size"), quantity=("quantity", "sum"),
                revenue_usd=("revenue_usd", "sum"), cost_usd=("cost_usd", "sum"),
                profit_usd=("profit_usd", "sum"), shipping_cost_usd=("shipping_cost_usd", "sum")))
for c in ["revenue_usd", "cost_usd", "profit_usd", "shipping_cost_usd"]:
    sales_m[c] = sales_m[c].round(2)
sales_m["is_premium"] = sales_m.is_premium.astype(int)

ret_m = (fact_ret.groupby(["transaction_year_month", "category", "country", "reason"], as_index=False)
         .agg(n_returns=("return_id", "size"), refund_amount_usd=("refund_amount_usd", "sum")))
ret_m = ret_m.rename(columns={"transaction_year_month": "year_month"})
ret_m["refund_amount_usd"] = ret_m.refund_amount_usd.round(2)

mk_m = mk[["year_month", "channel", "spend_usd", "impressions", "clicks", "actual_orders",
           "actual_customers", "actual_revenue_usd"]].copy()
mk_m["ctr_pct"] = (mk_m.clicks / mk_m.impressions * 100).round(4)
mk_m["roas"] = (mk_m.actual_revenue_usd / mk_m.spend_usd).round(4)
mk_m["cac_usd"] = (mk_m.spend_usd / mk_m.actual_customers).round(4)

s_all = sales_m.groupby("year_month").agg(n_tx=("n_tx", "sum"))
s_c = sales_m[sales_m.status == "completed"].groupby("year_month").agg(
    n_completed=("n_tx", "sum"), rev_c=("revenue_usd", "sum"), profit_c=("profit_usd", "sum"))
s_r = sales_m[sales_m.status == "refunded"].groupby("year_month").agg(n_refunded=("n_tx", "sum"))
m_all = mk_m.groupby("year_month").agg(spend=("spend_usd", "sum"), rev_m=("actual_revenue_usd", "sum"),
                                        cust=("actual_customers", "sum"), clicks=("clicks", "sum"),
                                        impr=("impressions", "sum"))
k = s_all.join(s_c).join(s_r).join(m_all)
k["GPM_pct"] = k.profit_c / k.rev_c * 100
k["AOV_usd"] = k.rev_c / k.n_completed
k["OCR_pct"] = k.n_completed / k.n_tx * 100
k["return_rate_pct"] = k.n_refunded / k.n_tx * 100
k["ROAS_x"] = k.rev_m / k.spend
k["CAC_usd"] = k.spend / k.cust
k["CTR_pct"] = k.clicks / k.impr * 100
kpi_m = k.reset_index()[["year_month", "n_tx", "n_completed", "n_refunded", "GPM_pct", "AOV_usd",
                         "OCR_pct", "return_rate_pct", "ROAS_x", "CAC_usd", "CTR_pct"]].round(4)

sizes_d3 = {}
for name, df in [("sales_monthly", sales_m), ("returns_monthly", ret_m),
                 ("marketing_monthly", mk_m), ("kpi_monthly", kpi_m)]:
    sizes_d3[name] = save(df, os.path.join(D3, name + ".csv"))
d3_total_mb = sum(sizes_d3.values()) / 1e6

# Uji akurasi
UJI = []

def uji(name, hitung, acuan, tol, note=""):
    if isinstance(hitung, (int, float, np.floating, np.integer)) and isinstance(acuan, (int, float)):
        selisih = round(float(hitung) - float(acuan), 6)
        st = ok(abs(float(hitung) - float(acuan)) <= tol)
    else:
        selisih = "-"
        st = ok(hitung == acuan)
    UJI.append(dict(uji=name, nilai_hitung=round(float(hitung), 6) if isinstance(hitung, (int, float, np.floating, np.integer)) else hitung,
                    nilai_acuan=acuan, selisih=selisih, status=st, catatan=note))

# 1. Konsistensi jumlah: mentah vs warehouse vs D3
uji("Jumlah transaksi: mentah vs D3", int(len(tx_raw)), int(sales_m.n_tx.sum()), 0)
uji("Total revenue: mentah vs D3", float(tx_raw.revenue_usd.sum()), float(sales_m.revenue_usd.sum()), 0.5)
uji("Total profit: mentah vs D3", float(tx_raw.profit_usd.sum()), float(sales_m.profit_usd.sum()), 0.5)
uji("Jumlah retur: mentah vs D3", int(len(rt_raw)), int(ret_m.n_returns.sum()), 0)
uji("Total belanja iklan: mentah vs D3", float(ms_raw.spend_usd.sum()), float(mk_m.spend_usd.sum()), 0.5)

# 2. KPI agregat dari D3 vs angka di dokumen kelompok
def pooled_from_d3(sub_sales, sub_mk):
    c = sub_sales[sub_sales.status == "completed"]
    rev_c = c.revenue_usd.sum()
    n_all = sub_sales.n_tx.sum()
    n_c = c.n_tx.sum()
    n_r = sub_sales[sub_sales.status == "refunded"].n_tx.sum()
    return dict(GPM=c.profit_usd.sum() / rev_c * 100, AOV=rev_c / n_c, OCR=n_c / n_all * 100,
                RET=n_r / n_all * 100, ROAS=sub_mk.actual_revenue_usd.sum() / sub_mk.spend_usd.sum(),
                CAC=sub_mk.spend_usd.sum() / sub_mk.actual_customers.sum(),
                CTR=sub_mk.clicks.sum() / sub_mk.impressions.sum() * 100)

full = pooled_from_d3(sales_m, mk_m)
base_s = sales_m[sales_m.year_month.isin(["2022-01", "2022-02", "2022-03"])]
base_m = mk_m[mk_m.year_month.isin(["2022-01", "2022-02", "2022-03"])]
base = pooled_from_d3(base_s, base_m)
DRAFT_FULL = dict(GPM=33.86, AOV=529.56, OCR=87.83, RET=7.13, ROAS=13.86, CAC=44.06, CTR=2.70)
DRAFT_BASE = dict(GPM=34.00, AOV=525.18, OCR=88.37, RET=6.75, ROAS=14.62, CAC=40.23, CTR=2.77)
for kname in ["GPM", "AOV", "OCR", "RET", "ROAS", "CAC", "CTR"]:
    uji(f"Agregat 2022-2024 {kname} vs dokumen", round(full[kname], 4), DRAFT_FULL[kname], 0.005,
        "dibulatkan 2 desimal")
for kname in ["GPM", "AOV", "OCR", "RET", "ROAS", "CAC", "CTR"]:
    uji(f"Baseline Jan-Mar 2022 {kname} vs dokumen", round(base[kname], 4), DRAFT_BASE[kname], 0.005,
        "dibulatkan 2 desimal")

# 3. KPI bulanan dari D3 vs perhitungan langsung dari transaksi mentah (jalur independen)
t = tx.copy()
t_c = t[t.is_completed == 1]
gc = t_c.groupby("year_month")
gb = t.groupby("year_month")
direct = pd.DataFrame({
    "GPM_pct": gc.profit_usd.sum() / gc.revenue_usd.sum() * 100,
    "AOV_usd": gc.revenue_usd.sum() / gc.size(),
    "OCR_pct": gb.is_completed.mean() * 100,
    "return_rate_pct": gb.is_refunded.mean() * 100,
})
mkg = mk.groupby("year_month").agg(spend=("spend_usd", "sum"), rev=("actual_revenue_usd", "sum"),
                                    cust=("actual_customers", "sum"), clicks=("clicks", "sum"),
                                    impr=("impressions", "sum"))
direct["ROAS_x"] = mkg.rev / mkg.spend
direct["CAC_usd"] = mkg.spend / mkg.cust
direct["CTR_pct"] = mkg.clicks / mkg.impr * 100
kd = kpi_m.set_index("year_month")
for col in ["GPM_pct", "AOV_usd", "OCR_pct", "return_rate_pct", "ROAS_x", "CAC_usd", "CTR_pct"]:
    diff = float((kd[col] - direct[col]).abs().max())
    uji(f"KPI bulanan {col}: D3 vs mentah (selisih maks 36 bulan)", round(diff, 6), 0.0, 0.001)

print(pd.DataFrame(DQ)[["pemeriksaan", "hasil", "acuan", "status"]].to_string(index=False))
print("\n== Integrasi ==")
print(pd.DataFrame(INT).to_string(index=False))
print("\n== Uji akurasi ==")
print(pd.DataFrame(UJI).to_string(index=False))
print("\n== Ukuran (byte) tabel terperinci ==", sizes)
print("== Ukuran D3 (byte) ==", sizes_d3, "| total MB:", round(d3_total_mb, 3))
print("== Pooled 2022-2024 (D3) ==", {k2: round(v, 4) for k2, v in full.items()})
print("== Baseline Jan-Mar 2022 (D3) ==", {k2: round(v, 4) for k2, v in base.items()})
