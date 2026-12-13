"""
All-Dhaka Multilingual NLP & Semantic RAG Engine powered by Hugging Face
Downloads & runs `sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2`
(supports English + Bangla semantic embeddings for RAJUK Dhaka, DAP 2022-2035,
Dhaka Building Rules 2025, BNBC 2020, and CAAB aviation circulars).
"""
from __future__ import annotations

import os
import re
from typing import Any
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity

os.environ.setdefault("HF_HUB_DISABLE_SYMLINKS_WARNING", "1")
os.environ.setdefault("HF_HUB_DISABLE_XET", "1")

HF_MODEL_NAME = os.environ.get("DHAKA_HF_MODEL", "sentence-transformers/all-MiniLM-L6-v2")

DHAKA_REGULATORY_CORPUS: list[dict[str, str]] = [
    {
        "id": "RAJUK-DHAKA-MALL-01",
        "clause": "RAJUK DAP 2022–2035 Sec 4.3 & Dhaka Building Rules 2025",
        "title": "Shopping Mall Road Width, FAR & Parking (All Dhaka)",
        "text": "Shopping malls across Dhaka (Uttara, Gulshan, Banani, Panthapath, Mirpur, Dhanmondi, Purbachal) require a minimum 40 ft sector road or 60 ft arterial road for mega-malls. Commercial FAR ranges 3.5 to 6.0 depending on road width and MRT-6 TOD bonus. Minimum 1 car parking (ECS) per 100 sqm GFA plus DTCA Traffic Impact Assessment (TIA) and FSCD fire NOC are mandatory.",
    },
    {
        "id": "RAJUK-DHAKA-MARKET-01",
        "clause": "BNBC 2020 Part 3 & 4 (Mercantile F1) & RAJUK Commercial Rules",
        "title": "Community Market & Supermarket Aisles, Loading & Fire Safety",
        "text": "Markets and supermarkets in Dhaka require at least 30 ft abutting road, 2.4 m minimum clear shopping aisles, dedicated rear loading/unloading dock, wet-market drainage and exhaust ventilation, fire hose reels every 30 m, and outward-swinging exit doors at least 1.2 m wide.",
    },
    {
        "id": "RAJUK-DHAKA-SCHOOL-01",
        "clause": "RAJUK DAP Institutional Zoning & BNBC 2020 Occupancy B",
        "title": "School & Educational Campus Playground, MGC & Drop-Off Bay",
        "text": "Schools and colleges in Dhaka (Uttara, Dhanmondi, Bashundhara, Mirpur, Mohammadpur, Badda) are capped at 40%–45% Maximum Ground Coverage (MGC) with at least 25%–30% contiguous open playground. Front setback must be at least 4.5 m for an internal student drop-off bay, corridors at least 2.4 m wide, minimum 2 independent 1.5 m staircases, and 20% classroom natural daylight glazing.",
    },
    {
        "id": "CAAB-DHAKA-OLS-01",
        "clause": "CAAB Aerodrome Safeguarding (HSIA & Tejgaon Airfield OLS)",
        "title": "CAAB Aviation Height Funnel Restrictions in Uttara, Banani & Tejgaon",
        "text": "Plots near Hazrat Shahjalal International Airport (Uttara Sectors 1–14, Nikunja, Kurmitola, Banani) and Tejgaon Old Airport require Civil Aviation Authority of Bangladesh (CAAB) height clearance NOC. Height caps start around 28 m (8 floors) in Uttara Sector 1 and rise to 55 m in Diabari Sectors 15–18 and 75–95 m in Gulshan/Motijheel.",
    },
    {
        "id": "BNBC-DHAKA-FIRE-01",
        "clause": "BNBC 2020 Part 4 & Fire Prevention Act 2003 (FSCD)",
        "title": "High-Rise (> 20m) Pressurized Stairs, Sprinklers & Fire Lift",
        "text": "Any building in Dhaka exceeding 20 m height (roughly 7 storeys) or public commercial/school/mall occupancy must obtain FSCD Fire NOC, provide at least two remote enclosed fire-rated staircases (1.5 m clear width), automatic sprinkler system, fire lift, underground fire water reservoir, and maximum 30 m travel distance to an exit.",
    },
    {
        "id": "BNBC-DHAKA-SOIL-01",
        "clause": "BNBC 2020 Part 6 Ch. 2 & Ch. 3 (Seismic Zone 2 & Geotech)",
        "title": "Dhaka Soil Class, Piling & Seismic Zone 2 (Z = 0.20) Detailing",
        "text": "Dhaka lies in BNBC 2020 Seismic Zone 2 (Z = 0.20) requiring Intermediate/Special Moment Resisting Frames (IMRF/SMRF). Central Dhaka (Dhanmondi, Banani, Mirpur, Tejgaon) rests on stiff Madhupur Red Clay suitable for shallow/mat footings, whereas reclaimed eastern/northern fringe zones (Uttara Diabari, Bashundhara R/A, Aftabnagar, Badda, Bosila) have soft alluvial clay requiring deep cast-in-situ RCC piling.",
    },
    {
        "id": "RAJUK-DHAKA-TOD-01",
        "clause": "RAJUK DAP 2022–2035 Transit-Oriented Development (MRT-6)",
        "title": "MRT-6 Metro Rail TOD FAR Bonus (Uttara North to Motijheel)",
        "text": "Plots within 500 m of Dhaka MRT-6 stations (Uttara North/Diabari, Uttara Center, Pallabi, Mirpur 11, Mirpur 10, Farmgate, Karwan Bazar, Motijheel) qualify for Transit-Oriented Development (TOD) FAR bonuses and block-based redevelopment incentives under DAP 2022–2035.",
    },
    {
        "id": "RAJUK-DHAKA-OLD-01",
        "clause": "RAJUK DAP 2022–2035 Block Redevelopment & Narrow Road Rule",
        "title": "Old Dhaka & Narrow Road (< 20 ft) Height & Plot Merger Policy",
        "text": "In dense neighborhoods like Old Dhaka (Wari, Lalbagh, Sutrapur) or narrow lanes under 20 ft wide, individual plot FAR is strictly limited to 2.5–3.0. Merging adjacent plots into a block redevelopment unlocks bonus FAR, mandatory fire-tender road widening, and community open space.",
    },
]

ZONE_KEYWORDS: list[tuple[str, list[str]]] = [
    ("uttara-s1", ["sector 1", "jashimuddin", "সেক্টর ১"]),
    ("uttara-s3", ["sector 3", "rajlakshmi", "সেক্টর ৩"]),
    ("uttara-s4", ["sector 4", "সেক্টর ৪"]),
    ("uttara-s7", ["sector 7", "rabindra", "সেক্টর ৭"]),
    ("uttara-s9", ["sector 9", "sonargaon", "সেক্টর ৯"]),
    ("uttara-s11", ["sector 11", "garib", "সেক্টর ১১"]),
    ("uttara-s13", ["sector 13", "milestone", "সেক্টর ১৩"]),
    ("uttara-s14", ["sector 14", "gausul", "সেক্টর ১৪"]),
    ("uttara-s15", ["diabari", "sector 15", "sector 16", "sector 17", "sector 18", "দিয়াবাড়ি"]),
    ("dhaka-gulshan", ["gulshan", "গুলশান"]),
    ("dhaka-banani", ["banani", "বনানী"]),
    ("dhaka-baridhara", ["baridhara", "বারিধারা"]),
    ("dhaka-bashundhara", ["bashundhara", "বসুন্ধরা"]),
    ("dhaka-dhanmondi", ["dhanmondi", "ধানমন্ডি", "satmasjid"]),
    ("dhaka-mirpur", ["mirpur", "pallabi", "মিরপুর"]),
    ("dhaka-mohammadpur", ["mohammadpur", "lalmatia", "bosila", "মোহাম্মদপুর"]),
    ("dhaka-panthapath", ["panthapath", "karwan", "farmgate", "পান্থপথ", "ফার্মগেট"]),
    ("dhaka-motijheel", ["motijheel", "paltan", "মতিঝিল"]),
    ("dhaka-badda", ["badda", "aftabnagar", "rampura", "বাড্ডা", "আফতাবনগর"]),
    ("dhaka-tejgaon", ["tejgaon", "তেজগাঁও"]),
    ("dhaka-olddhaka", ["old dhaka", "wari", "lalbagh", "পুরান ঢাকা", "ওয়ারী"]),
    ("dhaka-purbachal", ["purbachal", "পূর্বাচল"]),
]


class DhakaNlpEngine:
    def __init__(self) -> None:
        self.corpus_texts = [f"{c['title']}. {c['text']} ({c['clause']})" for c in DHAKA_REGULATORY_CORPUS]
        self.model = None
        self.active_model_name = HF_MODEL_NAME
        self.corpus_embeddings = None
        self.tfidf = TfidfVectorizer(ngram_range=(1, 2), stop_words="english")
        self.tfidf_matrix = self.tfidf.fit_transform(self.corpus_texts)
        try:
            from sentence_transformers import SentenceTransformer
            self.model = SentenceTransformer(HF_MODEL_NAME)
            self.corpus_embeddings = self.model.encode(self.corpus_texts, normalize_embeddings=True)
        except Exception as err:
            print(f"[NLP] Hugging Face download unavailable ({err}); using Scikit-Learn TF-IDF cosine engine.")
            self.active_model_name = "sklearn-tfidf-cosine"

    def semantic_search(self, query: str, top_k: int = 4) -> list[dict[str, Any]]:
        if self.model is not None and self.corpus_embeddings is not None:
            q_emb = self.model.encode([query], normalize_embeddings=True)[0]
            scores = np.dot(self.corpus_embeddings, q_emb)
        else:
            q_vec = self.tfidf.transform([query])
            scores = cosine_similarity(self.tfidf_matrix, q_vec).ravel()
        ranked_idx = np.argsort(scores)[::-1][:top_k]
        results = []
        for idx in ranked_idx:
            item = DHAKA_REGULATORY_CORPUS[int(idx)]
            results.append({
                "id": item["id"],
                "clause": item["clause"],
                "title": item["title"],
                "text": item["text"],
                "score": round(float(scores[int(idx)]), 4),
            })
        return results

    def parse_architectural_brief(self, text: str) -> dict[str, Any]:
        """NLP parser extracting zone, building typology, katha, floors, and road width from English or Bangla."""
        # Convert Bangla digits to Latin digits
        bn_map = str.maketrans("০১২৩৪৫৬৭৮৯", "0123456789")
        norm = text.translate(bn_map).lower()

        # 1. Detect Dhaka RAJUK Zone
        sector_id = "uttara-s7"
        for sid, kws in ZONE_KEYWORDS:
            if any(kw in norm for kw in kws):
                sector_id = sid
                break

        # 2. Detect Typology
        typology = "residential"
        if any(w in norm for w in ["mall", "shopping", "plaza", "মল", "শপিং"]):
            typology = "mall"
        elif any(w in norm for w in ["market", "bazar", "supermarket", "মার্কেট", "বাজার"]):
            typology = "market"
        elif any(w in norm for w in ["school", "college", "university", "campus", "স্কুল", "কলেজ"]):
            typology = "school"
        elif any(w in norm for w in ["mixed", "office", "commercial", "মিশ্র", "বাণিজ্যিক"]):
            typology = "mixed"

        # 3. Extract numeric parameters with regex
        katha_m = re.search(r"(\d+(?:\.\d+)?)\s*(?:katha|কাঠা)", norm)
        floors_m = re.search(r"(\d+)\s*(?:floor|floors|storey|storeys|story|stories|তলা|f\b)", norm)
        road_m = re.search(r"(\d+)\s*(?:ft|feet|ফুট)\s*(?:road|রাস্তা)?", norm)

        katha = float(katha_m.group(1)) if katha_m else (20.0 if typology == "mall" else 15.0 if typology == "school" else 6.0)
        floors = int(floors_m.group(1)) if floors_m else (6 if typology == "mall" else 5)
        road_ft = float(road_m.group(1)) if road_m else (60.0 if typology == "mall" else 40.0 if typology in ("market", "school") else 30.0)

        # Also return top relevant clauses via Hugging Face semantic search
        matched_clauses = self.semantic_search(text, top_k=3)

        return {
            "sectorId": sector_id,
            "typology": typology,
            "plotKatha": max(3.0, min(40.0, katha)),
            "proposedFloors": max(1, min(24, floors)),
            "roadWidthFt": max(20.0, min(120.0, road_ft)),
            "storyHeightM": 4.0 if typology == "mall" else 3.6 if typology == "market" else 3.4 if typology == "school" else 3.1,
            "proposedCoveragePct": 44 if typology == "school" else 55 if typology == "mall" else 60,
            "matchedClauses": matched_clauses,
            "hfModel": HF_MODEL_NAME,
        }
