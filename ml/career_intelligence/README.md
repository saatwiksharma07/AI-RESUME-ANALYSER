# Career Intelligence ML

GO RESUME uses a transparent Multinomial Naive Bayes baseline to classify resume-style text into career roles. This is a small, interpretable ML classifier—not a custom LLM—and it is separate from the ATS rules and Gemini coaching layer.

## Current curated dataset

The trainer combines two checked-in datasets:

- `training_data.json`: 120 curated bootstrap examples across 10 technology/product roles.
- `training_data_extended.json`: 60 supplemental curated examples across 6 business and non-technical roles.
- **Combined total:** 180 examples across 16 roles (dataset version `1.1.0+1.0.0`).

These are handcrafted development examples, not a representative or independently collected sample of real resumes. Results should be treated as a demonstration of the pipeline, not evidence of real-world hiring or career-classification accuracy.

## Train the model

From the repository root:

```bash
python ml/career_intelligence/train.py
```

This regenerates `model.json` from both datasets and records the model and dataset versions.

## Evaluate the model

From the repository root:

```bash
python ml/career_intelligence/evaluate.py
```

This regenerates `evaluation.json` with both:

- **Stratified 5-fold cross-validation** across the curated dataset.
- **Deterministic stratified holdout:** one test example per role (16 test examples total) and the remaining 164 examples for training.

The report includes accuracy, macro precision/recall/F1, per-role metrics, a confusion matrix, and split metadata.

The checked-in evaluation currently reports 97.22% cross-validation accuracy and 100% holdout accuracy. The holdout contains only one example per class, so 100% is a very small-sample result—not a reliable estimate of performance on unseen real resumes. High scores can also reflect the controlled vocabulary and construction of the curated examples.

## Limitations and next milestone

- Do not present these development metrics as hiring accuracy or real-world model accuracy.
- The current dataset is small and curated; it may not capture the diversity, ambiguity, formatting, or overlap found in real career profiles.
- Before making production performance claims, expand the dataset with permissioned, role-labeled examples; remove personal information; document provenance and licensing; and use a separate, representative test set that is not used to tune the model.
- Track per-role errors and confusion patterns, especially between adjacent technical roles, before using predictions to drive consequential recommendations.
