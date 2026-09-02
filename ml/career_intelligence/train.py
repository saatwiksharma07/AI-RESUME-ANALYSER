"""
GO RESUME — Career Intelligence baseline trainer

Algorithm: Multinomial Naive Bayes over resume-style text.
This is a transparent baseline model, not an LLM.

Usage:
    python ml/career_intelligence/train.py

The script reads training_data.json and writes model.json.
Add real, permissioned, role-labeled resume data before making
production accuracy claims.
"""

from __future__ import annotations

import json
import re
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DATA_PATH = ROOT / "training_data.json"
MODEL_PATH = ROOT / "model.json"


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

    total_docs = len(examples)
    model = {
        "version": "1.0.0",
        "algorithm": "multinomial_naive_bayes",
        "description": payload["description"],
        "classes": classes,
        "vocabulary": sorted(vocabulary),
        "class_priors": {
            role: class_docs[role] / total_docs for role in classes
        },
        "token_counts": {
            role: dict(token_counts[role]) for role in classes
        },
        "total_tokens": {
            role: sum(token_counts[role].values()) for role in classes
        },
        "smoothing": 1.0,
        "training_documents": total_docs,
    }

    MODEL_PATH.write_text(
        json.dumps(model, indent=2, sort_keys=True),
        encoding="utf-8",
    )
    return model


if __name__ == "__main__":
    model = train()
    print(
        f"Trained {model['algorithm']} with "
        f"{model['training_documents']} documents, "
        f"{len(model['classes'])} roles and "
        f"{len(model['vocabulary'])} vocabulary terms."
    )
