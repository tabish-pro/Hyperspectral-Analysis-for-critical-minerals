"""
REE (Rare Earth Element) Data Service
Reads the USGS Global REE Occurrence Database Excel file and provides
GeoJSON + statistics for the Flask API.
"""

import json
import openpyxl
from pathlib import Path
from collections import Counter
import functools

# ── Path to the USGS REE database ─────────────────────────────────────────────
REE_DB_PATH = Path(
    r"C:\Users\oshih\OneDrive - nagaokaut.ac.jp\Nakayama Lab"
    r"\Cambridge University\Cambrige work\Hyperspectral"
    r"\REE database\USGS\Data"
    r"\Global_REE_occurrence_database_excel"
    r"\Global_REE_occurrence_database.xlsx"
)

# Status → colour mapping (hex)
STATUS_COLORS = {
    "Deposit":       "#10b981",   # emerald
    "Deposit(?)":    "#34d399",
    "Occurrence":    "#f59e0b",   # amber
    "Occurrence(?)": "#fbbf24",
    "Showing":       "#6366f1",   # brand
    "Showing(?)":    "#818cf8",
}

# Deposit type → short label
DEP_TYPE_SHORT = {
    "shoreline placer":                "Placer (shore)",
    "alluvial placer":                 "Placer (alluvial)",
    "alkaline igneous":                "Alkaline igneous",
    "carbonatite":                     "Carbonatite",
    "carbonatite with residual enrichment": "Carbonatite+",
    "other igneous deposit":           "Other igneous",
    "bauxite":                         "Bauxite",
    "supergene":                       "Supergene",
    "uranium deposit":                 "U-deposit",
    "unclassified":                    "Unclassified",
}

def _clean(v):
    """Return None for blank/space-only strings."""
    if v is None: return None
    s = str(v).strip()
    return s if s and s not in (' ', 'None') else None


def _safe_float(v):
    try: return float(v)
    except: return None


@functools.lru_cache(maxsize=1)
def load_all() -> dict:
    """Load the Excel file once and return GeoJSON FeatureCollection."""
    if not REE_DB_PATH.exists():
        return {"type": "FeatureCollection", "features": [], "error": "Database file not found"}

    wb = openpyxl.load_workbook(str(REE_DB_PATH), read_only=True, data_only=True)
    ws = wb.active
    headers = [c.value for c in next(ws.iter_rows(max_row=1))]

    features = []
    for row in ws.iter_rows(min_row=2, values_only=True):
        d = dict(zip(headers, row))

        lat = _safe_float(d.get("Latitude"))
        lon = _safe_float(d.get("Longitude"))
        if lat is None or lon is None: continue
        if not (-90 <= lat <= 90 and -180 <= lon <= 180): continue

        status   = _clean(d.get("Status"))   or "Unknown"
        dep_type = _clean(d.get("Dep_Type")) or "unclassified"
        color    = STATUS_COLORS.get(status, "#94a3b8")

        props = {
            "id":         d.get("OBJECTID"),
            "name":       _clean(d.get("Name"))       or "Unnamed",
            "country":    _clean(d.get("Country"))     or "Unknown",
            "region":     _clean(d.get("Region"))      or "Unknown",
            "state_prov": _clean(d.get("State_Prov")),
            "status":     status,
            "dep_type":   dep_type,
            "dep_type_short": DEP_TYPE_SHORT.get(dep_type, dep_type.capitalize()),
            "rec_type":   _clean(d.get("Rec_Type")),
            "commods":    _clean(d.get("Commods")),
            "ree_mins":   _clean(d.get("REE_Mins")),
            "sig_mins":   _clean(d.get("Sig_Mins")),
            "ree_value":  _clean(d.get("REE")),
            "hree_note":  _clean(d.get("HREE_Note")),
            "lree_note":  _clean(d.get("LREE_Note")),
            "ree_ratio":  _clean(d.get("REE_Ratio")),
            "host_lith":  _clean(d.get("Host_Lith")),
            "age_mzn":    _clean(d.get("Age_Mzn")),
            "company":    _clean(d.get("Company")),
            "comments":   _clean(d.get("Comments")),
            # Resource estimate fields
            "ore_mt":     _safe_float(d.get("RR_Ore_Mt")),
            "treo_mt":    _safe_float(d.get("RR_TREO_Mt")),
            "treo_grade": _safe_float(d.get("RR_TREOgrd")),
            "p_status":   _clean(d.get("P_Status")),
            "discov_yr":  _safe_float(d.get("Discov_Yr")),
            "color":      color,
        }

        features.append({
            "type": "Feature",
            "geometry": {"type": "Point", "coordinates": [lon, lat]},
            "properties": props
        })

    wb.close()
    return {"type": "FeatureCollection", "features": features, "count": len(features)}


@functools.lru_cache(maxsize=1)
def get_stats() -> dict:
    """Return aggregate statistics for the full dataset."""
    fc = load_all()
    features = fc.get("features", [])
    if not features:
        return {"error": "No data"}

    countries  = Counter()
    regions    = Counter()
    statuses   = Counter()
    dep_types  = Counter()
    rec_types  = Counter()
    p_statuses = Counter()
    discoveries_by_decade = Counter()

    for f in features:
        p = f["properties"]
        countries[p["country"]]  += 1
        regions[p["region"]]     += 1
        statuses[p["status"]]    += 1
        dep_types[p["dep_type_short"]] += 1
        if p.get("rec_type"):   rec_types[p["rec_type"]] += 1
        if p.get("p_status"):   p_statuses[p["p_status"]] += 1
        yr = p.get("discov_yr")
        if yr:
            decade = int(yr // 10) * 10
            discoveries_by_decade[str(decade)] += 1

    return {
        "total": len(features),
        "countries": dict(countries.most_common(30)),
        "regions":   dict(regions.most_common()),
        "statuses":  dict(statuses.most_common()),
        "dep_types": dict(dep_types.most_common(15)),
        "rec_types": dict(rec_types.most_common()),
        "p_statuses":dict(p_statuses.most_common()),
        "discoveries_by_decade": dict(sorted(discoveries_by_decade.items())),
    }


def filter_features(region=None, country=None, dep_type=None,
                    status=None, search=None, limit=None):
    """Return filtered list of features."""
    fc = load_all()
    out = []
    for f in fc.get("features", []):
        p = f["properties"]
        if region    and region.lower()   not in p["region"].lower():    continue
        if country   and country.lower()  not in p["country"].lower():   continue
        if dep_type  and dep_type.lower() not in p["dep_type"].lower():  continue
        if status    and status.lower()   not in p["status"].lower():    continue
        if search:
            s = search.lower()
            if not any(s in str(p.get(k, "")).lower()
                       for k in ("name", "country", "commods", "ree_mins", "comments")):
                continue
        out.append(f)
        if limit and len(out) >= limit: break
    return out
