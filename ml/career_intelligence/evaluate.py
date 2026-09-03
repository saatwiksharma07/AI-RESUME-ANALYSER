"""GO RESUME — Career Intelligence evaluator with stratified K-fold CV."""
from __future__ import annotations
import json, math, re
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DATA_PATH = ROOT / "training_data.json"
REPORT_PATH = ROOT / "evaluation.json"
SEED = 42
TEST_PER_CLASS = 1
CV_FOLDS = 5
SMOOTHING = 1.0


def tokenize(text: str) -> list[str]:
    return re.findall(r"[a-z][a-z0-9+#.-]*", str(text).lower())


def stratified_holdout(examples: list[dict]):
    groups = {}
    for item in examples:
        groups.setdefault(item["role"], []).append(item)
    train, test = [], []
    for role in sorted(groups):
        items = groups[role]
        offset = SEED % len(items)
        ordered = items[offset:] + items[:offset]
        test.extend(ordered[:TEST_PER_CLASS])
        train.extend(ordered[TEST_PER_CLASS:])
    return train, test


def stratified_folds(examples: list[dict], k: int):
    groups = {}
    for item in examples:
        groups.setdefault(item["role"], []).append(item)
    folds = [[] for _ in range(k)]
    for role in sorted(groups):
        items = groups[role]
        offset = SEED % len(items)
        ordered = items[offset:] + items[:offset]
        for index, item in enumerate(ordered):
            folds[index % k].append(item)
    return folds


def fit(examples: list[dict]):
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
    return {"classes": classes, "priors": priors, "counts": counts,
            "totals": totals, "vocab_size": vocab_size}


def predict(model: dict, text: str) -> str:
    scores = {}
    for role in model["classes"]:
        score = math.log(model["priors"][role])
        denominator = model["totals"][role] + SMOOTHING * model["vocab_size"]
        for word in tokenize(text):
            probability = (model["counts"][role][word] + SMOOTHING) / denominator
            score += math.log(probability)
        scores[role] = score
    return max(scores, key=scores.get)


def metrics(labels, predictions, classes):
    accuracy = sum(a == p for a, p in zip(labels, predictions)) / len(labels)
    precisions, recalls, f1s = [], [], []
    per_class = {}
    for role in classes:
        tp = sum(a == role and p == role for a, p in zip(labels, predictions))
        fp = sum(a != role and p == role for a, p in zip(labels, predictions))
        fn = sum(a == role and p != role for a, p in zip(labels, predictions))
        precision = tp / (tp + fp) if tp + fp else 0.0
        recall = tp / (tp + fn) if tp + fn else 0.0
        f1 = 2 * precision * recall / (precision + recall) if precision + recall else 0.0
        per_class[role] = {"precision": round(precision, 4), "recall": round(recall, 4),
                           "f1": round(f1, 4), "support": sum(a == role for a in labels)}
        precisions.append(precision); recalls.append(recall); f1s.append(f1)
    return {"accuracy": round(accuracy, 4),
            "macro_precision": round(sum(precisions) / len(precisions), 4),
            "macro_recall": round(sum(recalls) / len(recalls), 4),
            "macro_f1": round(sum(f1s) / len(f1s), 4), "per_class": per_class}


def confusion_matrix(labels, predictions, classes):
    matrix = {a: {p: 0 for p in classes} for a in classes}
    for actual, predicted in zip(labels, predictions):
        matrix[actual][predicted] += 1
    return matrix


def evaluate_holdout(examples):
    train, test = stratified_holdout(examples)
    model = fit(train)
    labels = [x["role"] for x in test]
    predictions = [predict(model, x["text"]) for x in test]
    classes = sorted(set(labels))
    result = metrics(labels, predictions, classes)
    result["confusion_matrix"] = confusion_matrix(labels, predictions, classes)
    result["training_documents"] = len(train)
    result["test_documents"] = len(test)
    return result


def evaluate_cross_validation(examples):
    folds = stratified_folds(examples, CV_FOLDS)
    fold_results, all_labels, all_predictions = [], [], []
    for index, test in enumerate(folds, 1):
        test_ids = {id(x) for x in test}
        train = [x for x in examples if id(x) not in test_ids]
        model = fit(train)
        labels = [x["role"] for x in test]
        predictions = [predict(model, x["text"]) for x in test]
        fold_metric = metrics(labels, predictions, sorted(set(labels)))
        fold_results.append({"fold": index, "training_documents": len(train),
                             "test_documents": len(test), "accuracy": fold_metric["accuracy"],
                             "macro_f1": fold_metric["macro_f1"]})
        all_labels.extend(labels); all_predictions.extend(predictions)
    classes = sorted({x["role"] for x in examples})
    return {"method": "stratified_k_fold", "folds": CV_FOLDS,
            "fold_results": fold_results,
            "aggregate": metrics(all_labels, all_predictions, classes),
            "confusion_matrix": confusion_matrix(all_labels, all_predictions, classes)}


def evaluate():
    payload = json.loads(DATA_PATH.read_text(encoding="utf-8"))
    examples = payload["examples"]
    holdout = evaluate_holdout(examples)
    cross_validation = evaluate_cross_validation(examples)
    report = {
        "version": "1.2.0",
        "algorithm": "multinomial_naive_bayes",
        "dataset_version": payload.get("version", "unknown"),
        "total_documents": len(examples),
        "classes": sorted({x["role"] for x in examples}),
        "evaluation": {
            "holdout": {"method": "stratified_holdout", "test_documents_per_class": TEST_PER_CLASS,
                         "seed": SEED, **holdout},
            "cross_validation": cross_validation,
        },
        "limitations": [
            "The current dataset is a small curated bootstrap set.",
            "Cross-validation reduces split variance but does not make a small dataset representative.",
            "The dataset is not representative of the labor market or any specific employer.",
            "Synthetic or curated examples should not be presented as real-world resume accuracy.",
            "These metrics are development diagnostics and must not be presented as hiring accuracy.",
        ],
    }
    REPORT_PATH.write_text(json.dumps(report, indent=2, sort_keys=True), encoding="utf-8")
    return report


if __name__ == "__main__":
    report = evaluate()
    holdout = report["evaluation"]["holdout"]
    cv = report["evaluation"]["cross_validation"]["aggregate"]
    print(f"Holdout Accuracy={holdout['accuracy']:.2%} Holdout Macro-F1={holdout['macro_f1']:.2%} "
          f"CV Accuracy={cv['accuracy']:.2%} CV Macro-F1={cv['macro_f1']:.2%} "
          f"Documents={report['total_documents']} Folds={CV_FOLDS}")
