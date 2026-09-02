# Career Intelligence Model

GO RESUME now includes a small, transparent machine-learning layer in addition to its rule-based ATS engine and Gemini career coach.

## What it does

The model predicts the top career roles suggested by the structured resume signals. Current classes:

- Software Engineer
- Data Analyst
- Data Scientist
- ML Engineer
- Frontend Developer
- Backend Developer
- DevOps Engineer
- UI/UX Designer
- Product Manager
- Cybersecurity Analyst

## Model

Algorithm: **Multinomial Naive Bayes**.

The trainer learns token weights from `training_data.json` and exports a compact JSON artifact to `model.json`. The Vercel Python function reads that artifact directly, so runtime inference has no third-party Python dependency.

## Current dataset

The repository contains 60 curated bootstrap examples (6 per role). This is deliberately treated as a baseline. The application must not claim real-world accuracy from this small dataset.

For a stronger research/production model, expand the training set with real, permissioned, role-labeled resume data and add a held-out evaluation set.

## Retraining

From the repository root:

```bash
python ml/career_intelligence/train.py
```

The command regenerates `model.json` from `training_data.json`.

## API

Authenticated endpoint:

`POST /api/ml/predict`

The browser sends only structured resume fields needed for role prediction. The API checks the existing `go_resume_session` cookie before inference.

The endpoint returns the top three role predictions, model version, and training-document count.
