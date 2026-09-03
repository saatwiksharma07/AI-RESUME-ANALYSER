"""
GO RESUME — Career Intelligence baseline trainer

Algorithm: Multinomial Naive Bayes over resume-style text.
This is a transparent baseline model, not an LLM.

Usage:
    python ml/career_intelligence/train.py

The script reads training_data.json and writes model.json.
Run evaluate.py after training to measure a deterministic stratified holdout.
Add real, permissioned, role-labeled resume data before making
production accuracy claims.
"""

from __future__ import annotations

import json
import math
import re
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DATA_PATH = ROOT / "training_data.json"
MODEL_PATH = ROOT / "model.json"
SMOOTHING = 1.0
TOP_FEATURES = 40
MODEL_VERSION = "1.1.0"


def tokenize(text: str) -> list[str]:
    return re.findall(r"[a-z][a-z0-9+#.-]*", str(text).lower())


def train() -> dict:
    payload = json.loads(DATA_PATH.read_text(encoding="utf-8"))
    examples = payload["examples"]
    classes = sorted({item["role"] for item in examples})
    class_docs = Counter(item["role"] for item in examples)
    token_counts = {role: Counter() for role in classes}
    vocabulary = set()

    for item in examples:
        tokens = tokenize(item["text"])
        token_counts[item["role"]].update(tokens)
        vocabulary.update(tokens)

    vocab_size = len(vocabulary)
    model = {
        "version": MODEL_VERSION,
        "algorithm": "multinomial_naive_bayes",
        "description": payload["description"],
        "classes": classes,
        "class_priors": {
            role: class_docs[role] / len(examples) for role in classes
        },
        "weights": {},
        "training_documents": len(examples),
        "smoothing": SMOOTHING,
        "top_features_per_class": TOP_FEATURES,
        "evaluation": {
            "status": "run evaluate.py to generate stratified holdout metrics",
            "dataset_version": payload.get("version", "unknown"),
        },
    }

    for role in classes:
        total_role = sum(token_counts[role].values())
        other_roles = [item for item in classes if item != role]
        total_other = sum(sum(token_counts[item].values()) for item in other_roles)
        scored = []

        for token in vocabulary:
            role_probability = (
                token_counts[role][token] + SMOOTHING
            ) / (total_role + SMOOTHING * vocab_size)
            other_probability = (
                sum(token_counts[item][token] for item in other_roles) + SMOOTHING
            ) / (total_other + SMOOTHING * vocab_size)
            scored.append((math.log(role_probability / other_probability), token))

        scored.sort(reverse=True)
        model["weights"][role] = {
            token: round(weight, 6) for weight, token in scored[:TOP_FEATURES]
        }

    MODEL_PATH.write_text(
        json.dumps(model, indent=2, sort_keys=True),
        encoding="utf-8",
    )
    return model


if __name__ == "__main__":
    model = train()
    print(
        f"Trained {model['algorithm']} v{model['version']} with "
        f"{model['training_documents']} documents, "
        f"{len(model['classes'])} roles and "
        f"{sum(len(v) for v in model['weights'].values())} learned features."
    )
