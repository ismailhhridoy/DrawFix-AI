# DrawFix AI — All-Dhaka RAJUK, Fire-Safety & BIM Datasets

This directory contains the structured datasets used to train and evaluate DrawFix AI's ML/NLP models for **All Dhaka (22 RAJUK zones)** and **BNBC 2020 fire-safety pre-compliance**:

| File | Rows / Items | Purpose |
| :--- | :---: | :--- |
| `dhaka_rajuk_dataset.csv` | 3,200 | All-Dhaka RAJUK DAP 2022–2035 parcel & construction dataset (Uttara Sectors 1–18, Gulshan, Banani, Dhanmondi, Mirpur, Bashundhara, Badda/Rampura, Motijheel, Purbachal, Old Dhaka). Trains XGBoost Cost (`R² = 0.977`), XGBoost Approval Risk (`AUC = 0.888`), and RandomForest Structural Takeoff (`R² = 0.995`). |
| `dhaka_bim_civil_risk.csv` | 2,400 | BIM & Civil Engineering risk and project viability dataset (integrated from Kaggle civil engineering & BIM risk notebooks). Trains RandomForest `Risk_Level` (`80.0%` acc) and LogisticRegression `is_good` viability (`75.5%` acc). |
| `dhaka_fire_safety_cases.csv` | 200 | Dhaka urban fire-safety & illegal commercial conversion pre-compliance dataset (Bailey Road, Moghbazar, Mirpur, Dhanmondi, Gulshan, Uttara, Old Dhaka, Keraniganj, Gazipur) covering single-stair traps, occupant load, stair width, travel distance, and kitchen/LPG proximity. |
| `bd_floorplans/*.json` | 3 | Processed Bangladesh residential floor-plan annotations (`bd_dhaka_2br_001.json`, `bd_uttara_3br_002.json`, `bd_cda_duplex_003.json`) integrated from `AI-BUILDER-BANGLADESH`. |

## Retraining Models
```powershell
npm run ml:train
python ml_service/civil_risk_engine.py
```
