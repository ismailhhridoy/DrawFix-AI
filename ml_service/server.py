"""
FastAPI Microservice for All-Dhaka RAJUK ML (XGBoost + RandomForest) & Hugging Face NLP.
Run: uvicorn ml_service.server:app --host 127.0.0.1 --port 8001
"""
from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from xgboost import XGBClassifier, XGBRegressor

from ml_service.nlp_engine import DhakaNlpEngine, HF_MODEL_NAME
from ml_service.train_models import DHAKA_ZONES, FEATURE_COLS, TYPOLOGIES, train_all
from ml_service.civil_risk_engine import CivilRiskPredictor

ARTIFACTS_DIR = Path(__file__).resolve().parent / "artifacts"

app = FastAPI(title="DrawFix AI — All-Dhaka ML & Hugging Face NLP Service", version="1.0.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Ensure trained artifacts exist
if not (ARTIFACTS_DIR / "dhaka_cost_xgb.json").exists():
    train_all()

cost_model = XGBRegressor()
cost_model.load_model(str(ARTIFACTS_DIR / "dhaka_cost_xgb.json"))

approval_model = XGBClassifier()
approval_model.load_model(str(ARTIFACTS_DIR / "rajuk_approval_xgb.json"))

struct_model = joblib.load(ARTIFACTS_DIR / "dhaka_struct_rf.joblib")
metrics_data = json.loads((ARTIFACTS_DIR / "metrics.json").read_text(encoding="utf-8"))
nlp_engine = DhakaNlpEngine()
civil_risk_predictor = CivilRiskPredictor()

ZONE_INDEX = {z[0]: (i, z) for i, z in enumerate(DHAKA_ZONES)}
TYP_INDEX = {t: i for i, t in enumerate(TYPOLOGIES)}


class PredictRequest(BaseModel):
    sectorId: str = "uttara-s7"
    typology: str = "mall"
    plotKatha: float = 15.0
    roadWidthFt: float = 60.0
    proposedFloors: int = 6
    storyHeightM: float = 4.0
    proposedCoveragePct: float = 55.0


class SearchRequest(BaseModel):
    query: str
    top_k: int = 4


class BriefRequest(BaseModel):
    text: str


@app.get("/health")
def health() -> dict[str, Any]:
    return {
        "status": "ok",
        "hf_model": HF_MODEL_NAME,
        "ml_models": ["XGBRegressor (Cost)", "XGBClassifier (RAJUK Approval Risk)", "RandomForestRegressor (Concrete & Steel)"],
        "metrics": metrics_data,
    }


@app.post("/ml/predict")
def predict(req: PredictRequest) -> dict[str, Any]:
    z_idx, zone_tuple = ZONE_INDEX.get(req.sectorId, ZONE_INDEX["uttara-s7"])
    _, zone_name, dap_far, caab_max_m, soil_pile, _, mrt_tod = zone_tuple
    t_idx = TYP_INDEX.get(req.typology, 0)

    plot_sqm = req.plotKatha * 66.8902
    gfa_sqm = plot_sqm * (req.proposedCoveragePct / 100.0) * req.proposedFloors
    proposed_far = gfa_sqm / max(1.0, plot_sqm)
    proposed_h = req.proposedFloors * req.storyHeightM

    row = pd.DataFrame([{
        "zone_idx": z_idx,
        "typology_idx": t_idx,
        "katha": req.plotKatha,
        "road_ft": req.roadWidthFt,
        "floors": req.proposedFloors,
        "story_h": req.storyHeightM,
        "cov_pct": req.proposedCoveragePct,
        "dap_far_cap": dap_far,
        "caab_max_m": caab_max_m,
        "soil_pile_factor": soil_pile,
        "mrt_tod": mrt_tod,
        "proposed_far": proposed_far,
        "proposed_h": proposed_h,
        "gfa_sqm": gfa_sqm,
    }])[FEATURE_COLS]

    cost_sqft = float(cost_model.predict(row)[0])
    total_crore = float((gfa_sqm * 10.76391 * cost_sqft) / 10_000_000.0)
    approval_prob = float(approval_model.predict_proba(row)[0][1])
    struct_pred = struct_model.predict(row)[0]

    # Explainable risk drivers
    risk_drivers: list[str] = []
    if proposed_far > dap_far:
        risk_drivers.append(f"FAR ({proposed_far:.2f}) exceeds {zone_name} DAP cap ({dap_far})")
    if proposed_h > caab_max_m:
        risk_drivers.append(f"Height ({proposed_h:.1f}m) exceeds CAAB cap ({caab_max_m}m)")
    if req.typology == "school" and req.proposedCoveragePct > 45:
        risk_drivers.append("School MGC exceeds 45% (playground shortfall)")
    if req.typology == "mall" and req.roadWidthFt < 40:
        risk_drivers.append("Mall abutting road < 40 ft minimum")
    if soil_pile >= 1.25:
        risk_drivers.append("Soft reclaimed alluvial clay — deep RCC piling cost premium")
    if not risk_drivers:
        risk_drivers.append("All primary Dhaka DAP, CAAB & structural parameters within safe envelope")

    return {
        "source": "python-xgboost-ml",
        "zoneName": zone_name,
        "approvalProbabilityPct": round(approval_prob * 100.0, 1),
        "predictedCostPerSqftBdt": round(cost_sqft, 0),
        "predictedTotalCostCroreBdt": round(total_crore, 2),
        "estimatedConcreteM3": round(float(struct_pred[0]), 1),
        "estimatedSteelMT": round(float(struct_pred[1]), 1),
        "soilFoundationAdvice": (
            "Deep Cast-in-Situ RCC Piling (Soft Reclaimed Clay)"
            if soil_pile >= 1.22
            else "Mat / Raft Foundation (Medium Silty Clay)"
            if soil_pile >= 1.08
            else "Isolated / Combined RCC Footing (Stiff Madhupur Red Clay)"
        ),
        "mrtTodEligible": bool(mrt_tod),
        "riskDrivers": risk_drivers,
        "modelMetrics": {
            "costR2": metrics_data["cost_xgb_r2"],
            "approvalAuc": metrics_data["approval_xgb_roc_auc"],
            "structR2": metrics_data["structural_rf_r2"],
        },
    }


@app.post("/nlp/search")
def nlp_search(req: SearchRequest) -> dict[str, Any]:
    return {
        "source": "huggingface-transformer",
        "model": HF_MODEL_NAME,
        "results": nlp_engine.semantic_search(req.query, req.top_k),
    }


@app.post("/nlp/parse-brief")
def nlp_parse_brief(req: BriefRequest) -> dict[str, Any]:
    return {
        "source": "huggingface-nlp",
        **nlp_engine.parse_architectural_brief(req.text),
    }


class CivilRiskRequest(BaseModel):
    estimated_cost_crore: float = 12.0
    floors: int = 6
    gfa_sqm: float = 2800.0
    far_ratio_to_cap: float = 0.85
    caab_ratio_to_cap: float = 0.72
    soil_pile_factor: float = 1.05
    schedule_months: float = 22.0
    weekly_overtime_hrs: float = 5.0
    bim_clash_index: float = 2.0
    safety_compliance_score: float = 85.0


@app.post("/ml/civil-risk")
def civil_risk(req: CivilRiskRequest) -> dict[str, Any]:
    return civil_risk_predictor.predict(req.model_dump())
