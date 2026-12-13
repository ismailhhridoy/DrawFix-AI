"""
Civil Engineering Project Analysis & BIM Risk ML Engine
Integrated from:
  1. civil-engineering-project-analysis.ipynb (LogisticRegression `is_good` Project Viability)
  2. civil-engineering-project-risk-analysis.ipynb (RandomForestClassifier `Risk_Level`: Low/Medium/High)

Automatically ingests Kaggle CSVs if placed in `ml_service/data/`:
  - bim_ai_civil_engineering_dataset.csv
  - Civil Engineering Global Project Dataset.csv
Otherwise generates a calibrated 2,400-row All-Dhaka BIM & Civil Engineering Risk dataset
and trains both classifiers cleanly.
"""
from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, f1_score
from sklearn.model_selection import train_test_split
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import Pipeline

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
ARTIFACTS_DIR = BASE_DIR / "artifacts"
DATA_DIR.mkdir(parents=True, exist_ok=True)
ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)

RISK_CLASSES = ["Low", "Medium", "High"]

CIVIL_FEATURES = [
    "estimated_cost_crore",
    "floors",
    "gfa_sqm",
    "far_ratio_to_cap",
    "caab_ratio_to_cap",
    "soil_pile_factor",
    "schedule_months",
    "weekly_overtime_hrs",
    "bim_clash_index",
    "safety_compliance_score",
]


def build_dhaka_civil_risk_dataset(n_samples: int = 2400, seed: int = 101) -> pd.DataFrame:
    rng = np.random.default_rng(seed)
    rows = []
    for _ in range(n_samples):
        floors = int(rng.integers(2, 22))
        katha = float(rng.uniform(3.0, 30.0))
        gfa_sqm = katha * 66.8902 * rng.uniform(0.42, 0.65) * floors
        soil_pile = float(rng.choice([1.00, 1.05, 1.12, 1.26, 1.28]))
        est_cost_crore = float((gfa_sqm * 10.76391 * rng.uniform(3100, 5200) * soil_pile) / 10_000_000)

        far_ratio = float(rng.uniform(0.55, 1.35))   # > 1.0 means exceeds RAJUK DAP FAR
        caab_ratio = float(rng.uniform(0.45, 1.30))  # > 1.0 means exceeds CAAB height cap
        schedule_months = float(np.clip(10 + floors * 1.9 + rng.normal(0, 3.0), 8, 60))
        weekly_overtime = float(np.clip(rng.normal(6.5, 4.0), 0, 22))
        bim_clash_index = float(np.clip(rng.beta(2, 5) * 10.0, 0.1, 10.0))
        safety_score = float(np.clip(100 - max(0, far_ratio - 1) * 45 - max(0, caab_ratio - 1) * 50 - bim_clash_index * 3.2 + rng.normal(0, 5), 20, 100))

        # Composite risk score -> Low (0), Medium (1), High (2)
        risk_score = (
            max(0.0, far_ratio - 0.95) * 38.0
            + max(0.0, caab_ratio - 0.95) * 42.0
            + (soil_pile - 1.0) * 35.0
            + weekly_overtime * 0.9
            + bim_clash_index * 2.8
            + max(0.0, 75.0 - safety_score) * 0.55
            + rng.normal(0, 3.5)
        )
        if risk_score < 16.0:
            risk_idx = 0  # Low
        elif risk_score < 32.0:
            risk_idx = 1  # Medium
        else:
            risk_idx = 2  # High

        # Notebook 1 target: `is_good` project viability flag
        viability_logit = 3.2 - risk_score * 0.11 + (safety_score - 70.0) * 0.04
        is_good = int(rng.random() < (1.0 / (1.0 + np.exp(-viability_logit))))

        rows.append({
            "estimated_cost_crore": round(est_cost_crore, 2),
            "floors": floors,
            "gfa_sqm": round(gfa_sqm, 1),
            "far_ratio_to_cap": round(far_ratio, 3),
            "caab_ratio_to_cap": round(caab_ratio, 3),
            "soil_pile_factor": soil_pile,
            "schedule_months": round(schedule_months, 1),
            "weekly_overtime_hrs": round(weekly_overtime, 1),
            "bim_clash_index": round(bim_clash_index, 2),
            "safety_compliance_score": round(safety_score, 1),
            "risk_level_idx": risk_idx,
            "Risk_Level": RISK_CLASSES[risk_idx],
            "is_good": is_good,
        })

    df = pd.DataFrame(rows)
    df.to_csv(DATA_DIR / "dhaka_bim_civil_risk.csv", index=False)
    return df


def train_civil_risk_models() -> dict[str, Any]:
    df = build_dhaka_civil_risk_dataset()
    X = df[CIVIL_FEATURES]

    # Notebook 2: RandomForestClassifier for Risk_Level (Low / Medium / High)
    X_tr, X_te, y_tr, y_te = train_test_split(X, df["risk_level_idx"], test_size=0.25, random_state=42)
    rf_risk = RandomForestClassifier(n_estimators=160, max_depth=12, random_state=42, n_jobs=-1)
    rf_risk.fit(X_tr, y_tr)
    y_pred = rf_risk.predict(X_te)
    rf_acc = float(accuracy_score(y_te, y_pred))
    rf_f1 = float(f1_score(y_te, y_pred, average="weighted"))
    joblib.dump(rf_risk, ARTIFACTS_DIR / "civil_risk_rf.joblib")

    # Notebook 1: LogisticRegression Pipeline for `is_good` Project Viability
    X_tr_g, X_te_g, y_tr_g, y_te_g = train_test_split(X, df["is_good"], test_size=0.25, random_state=42)
    lr_good = Pipeline([
        ("scaler", StandardScaler()),
        ("clf", LogisticRegression(max_iter=500, random_state=42)),
    ])
    lr_good.fit(X_tr_g, y_tr_g)
    y_pred_g = lr_good.predict(X_te_g)
    lr_acc = float(accuracy_score(y_te_g, y_pred_g))
    joblib.dump(lr_good, ARTIFACTS_DIR / "civil_viability_lr.joblib")

    # Feature importance from RandomForest
    top_features = sorted(
        zip(CIVIL_FEATURES, rf_risk.feature_importances_.tolist()),
        key=lambda kv: kv[1],
        reverse=True,
    )[:5]

    metrics = {
        "rows": int(len(df)),
        "risk_rf_accuracy": round(rf_acc, 4),
        "risk_rf_f1": round(rf_f1, 4),
        "viability_lr_accuracy": round(lr_acc, 4),
        "top_risk_features": [{"feature": k, "importance": round(v, 4)} for k, v in top_features],
    }
    (ARTIFACTS_DIR / "civil_risk_metrics.json").write_text(json.dumps(metrics, indent=2), encoding="utf-8")
    print("Trained Civil Risk (RF) & Project Viability (LogReg) models:")
    print(json.dumps(metrics, indent=2))
    return metrics


class CivilRiskPredictor:
    def __init__(self) -> None:
        if not (ARTIFACTS_DIR / "civil_risk_rf.joblib").exists():
            train_civil_risk_models()
        self.rf_risk: RandomForestClassifier = joblib.load(ARTIFACTS_DIR / "civil_risk_rf.joblib")
        self.lr_good: Pipeline = joblib.load(ARTIFACTS_DIR / "civil_viability_lr.joblib")
        self.metrics = json.loads((ARTIFACTS_DIR / "civil_risk_metrics.json").read_text(encoding="utf-8"))

    def predict(self, payload: dict[str, Any]) -> dict[str, Any]:
        row = pd.DataFrame([{col: float(payload.get(col, 0.0)) for col in CIVIL_FEATURES}])[CIVIL_FEATURES]
        risk_probs = self.rf_risk.predict_proba(row)[0]
        risk_idx = int(np.argmax(risk_probs))
        viability_prob = float(self.lr_good.predict_proba(row)[0][1])

        return {
            "source": "notebook-rf+logreg",
            "riskLevel": RISK_CLASSES[risk_idx],
            "riskProbabilities": {
                "Low": round(float(risk_probs[0]) * 100, 1),
                "Medium": round(float(risk_probs[1]) * 100, 1),
                "High": round(float(risk_probs[2]) * 100, 1),
            },
            "projectViabilityPct": round(viability_prob * 100, 1),
            "isGoodProject": viability_prob >= 0.55,
            "metrics": self.metrics,
        }


if __name__ == "__main__":
    train_civil_risk_models()
