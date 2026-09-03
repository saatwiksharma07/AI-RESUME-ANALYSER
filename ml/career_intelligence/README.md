# Career Intelligence ML

GO RESUME uses a transparent Multinomial Naive Bayes baseline to classify resume-style text into career roles. It is intentionally separate from the ATS rules and Gemini coaching layer.

## Current dataset

`training_data.json` contains 60 curated bootstrap examples across 10 career roles. This is suitable for demonstrating the ML pipeline, but it is not a representative labor-market dataset.

## Train the model

From the repository root:

```bash
python ml/career_intelligence/train.py
```

This regenerates `model.json` and records the model version and dataset version.

## Evaluate the model

```bash
python ml/career_intelligence/evaluate.py
```

This creates `evaluation.json` using a deterministic stratified holdout: one test example per role and the remaining examples for training. The report includes:

- Accuracy
- Macro precision
- Macro recall
- Macro F1
- Per-role precision/recall/F1
- Confusion matrix
- Dataset/split metadata
- Explicit limitations

## Why the split is small

The current dataset has only six examples per role. Holding out one example per role leaves five examples per role for training. Metrics can therefore move significantly when one example changes.

Do **not** present these development metrics as hiring accuracy or real-world model accuracy.

## Recommended next dataset milestone

Before making strong ML performance claims, expand the dataset with real, permissioned, role-labeled resume/profile examples. Keep labels consistent, remove personal information, document the source and license, and use separate train/validation/test data for model selection and final evaluation.
