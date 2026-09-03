"""
GO RESUME — Career Intelligence evaluator

Evaluates the same Multinomial Naive Bayes baseline used by train.py.
The split is stratified so every career role is represented in the test set.
No external ML dependency is required.

Usage:
    python ml/career_intelligence/evaluate.py

The report is written to evaluation.json.
Accuracy/F1 from this tiny curated dataset are development diagnostics only,
not evidence of real-world hiring performance.
"""

from __future__ import annotations

import json
import math
import re
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DATA_PATH = ROOT / "training_data.json"
REPORT_PATH = ROOT / "evaluation.json"
SEED = 42
TEST_PER_CLASS = 1
SMOOTHING = 1.0


def tokenize(text: str) -> list[str]:
    return re.findall(r"[a-z][a-z0-9+#.-]*", str(text).lower())


def stratified_split(examples: list[dict]) -> tuple[list[dict], list[dict]]:
    groups: dict[str, list[dict]] = {}
    for item in examples:
        groups.setdefault(item["role"], []).append(item)

    train, test = [], []
    # Deterministic rotation avoids dependence on external random packages.
    for role in sorted(groups):
        items = groups[role]
        offset = SEED % len(items)
        ordered = items[offset:] + items[:offset]
        test.extend(ordered[:TEST_PER_CLASS])
        train.extend(ordered[TEST_PER_CLASS:])
    return train, test


def fit(examples: list[dict]) -> dict:
    classes = sorted({item["role"] for item in examples})
    docs = Counter(item["role"] for item in examples)
    counts = {role: Counter() for role in classes}
    vocabulary = set()

    for item in examples:
        words = tokenize(item["text"])
        counts[item["role"]].update(words)
        vocabulary.update(words)

    vocab_size = max(1, len(vocabulary))
    priors = {role: docs[role] / len(examples) for role in classes}
    totals = {role: sum(counts[role].values()) for role in classes}
    return {
        "classes": classes,
        "priors": priors,
        "counts": counts,
        "totals": totals,
        "vocabulary": vocabulary,
        "vocab_size": vocab_size,
    }


def predict(model: dict, text: str) -> str:
    words = tokenize(text)
    scores = {}
    for role in model["classes"]:
        score = math.log(model["priors"][role])
        denominator = model["totals"][role] + SMOOTHING * model["vocab_size"]
        for word in words:
            probability = (model["counts"][role][word] + SMOOTHING) / denominator
            score += math.log(probability)
        scores[role] = score
    return max(scores, key=scores.get)


def confusion_matrix(labels: list[str], predictions: list[str], classes: list[str]) -> dict:
    matrix = {actual: {predicted: 0 for predicted in classes} for actual in classes}
    for actual, predicted in zip(labels, predictions):
        matrix[actual][predicted] += 1
    return matrix


def evaluate() -> dict:
    payload = json.loads(DATA_PATH.read_text(encoding="utf-8"))
    examples = payload["examples"]
    train, test = stratified_split(examples)
    model = fit(train)

    labels = [item["role"] for item in test]
    predictions = [predict(model, item["text"]) for item in test]
    classes = sorted(set(labels))
    matrix = confusion_matrix(labels, predictions, classes)

    accuracy = sum(a == p for a, p in zip(labels, predictions)) / len(labels)
    per_class = {}
    precisions, recalls, f1s = [], [], []
    for role in classes:
        tp = matrix[role][role]
        fp = sum(matrix[actual][role] for actual in classes if actual != role)
        fn = sum(matrix[role][predicted] for predicted in classes if predicted != role)
        precision = tp / (tp + fp) if tp + fp else 0.0
        recall = tp / (tp + fn) if tp + fn else 0.0
        f1 = 2 * precision * recall / (precision + recall) if precision + recall else 0.0
        per_class[role] = {
            "precision": round(precision, 4),
            "recall": round(recall, 4),
            "f1": round(f1, 4),
            "support": sum(matrix[role].values()),
        }
        precisions.append(precision)
        recalls.append(recall)
        f1s.append(f1)

    report = {
        "version": "1.1.0",
        "algorithm": "multinomial_naive_bayes",
        "dataset_version": payload.get("version", "unknown"),
        "total_documents": len(examples),
        "training_documents": len(train),
        "test_documents": len(test),
        "classes": classes,
        "split": {
            "method": "stratified_holdout",
            "test_documents_per_class": TEST_PER_CLASS,
            "seed": SEED,
        },
        "metrics": {
            "accuracy": round(accuracy, 4),
            "macro_precision": round(sum(precisions) / len(precisions), 4),
            "macro_recall": round(sum(recalls) / len(recalls), 4),
            "macro_f1": round(sum(f1s) / len(f1s), 4),
        },
        "per_class": per_class,
        "confusion_matrix": matrix,
        "limitations": [
            "Only 60 curated examples are available.",
            "The holdout set contains one example per role, so metrics have high variance.",
            "The dataset is not representative of the labor market.",
            "These metrics are development diagnostics and must not be presented as hiring accuracy.",
        ],
    }
    REPORT_PATH.write_text(json.dumps(report, indent=2, sort_keys=True), encoding="utf-8")
    return report


if __name__ == "__main__":
    report = evaluate()
    metrics = report["metrics"]
    print(
        f"Accuracy={metrics['accuracy']:.2%} "
        f"Macro-F1={metrics['macro_f1']:.2%} "
        f"Train={report['training_documents']} Test={report['test_documents']}"
    )
