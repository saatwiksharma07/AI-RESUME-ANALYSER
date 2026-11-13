# GO RESUME — Local Accuracy Evaluation

Existing parser and Job Match regression fixtures are **invented examples**, not independent evidence of real-world accuracy. This guide supports evaluating labeled, permissioned resume text and job descriptions without putting personal documents in GitHub.

## Prepare a labeled dataset

Use only documents their owners permit you to evaluate. Prefer anonymized extracted text over raw PDFs. Remove contact details, identification numbers, secrets and irrelevant sensitive details. Never attach private source documents to GitHub issues, PRs, CI traces, shared screenshots or reports.

**Job Match:** Follow tests/fixtures/job-descriptions.synthetic.json with dataset_type set to "permissioned". Every case contains text and expected.required / expected.preferred arrays with canonical skills from job/job-match-requirements.js. Label explicitly required and preferred technical skills. A requirement such as "Python or Java" is an alternative, **not** two independent mandatory requirements. Record these as unsupported cases until the scoring contract supports alternative groups. The live Job Match UI now withholds both Evidence Match and Intelligence Match when it recognizes such a clause, instead of incorrectly scoring each option as independently required.

**Resume parser:** Follow tests/fixtures/resumes.synthetic.json with dataset_type set to "permissioned". Every expected object needs string arrays for summary, skills, companies, roles, durations, degrees, educationYears and projects. Values are compared case-insensitively with normalized whitespace. Keep layout information and annotations separate in private working notes. This evaluator accepts already-extracted text, not PDFs.

## Explicitly excluded cases (required for honest accuracy reporting)

Some examples cannot be scored by the current contract. Instead of labeling
unsupported alternative conditions as if every alternative were mandatory,
record them locally with an `exclude_reason`, keeping the source text private:

```json
{
  "dataset_type": "permissioned",
  "cases": [
    {
      "text": "Required: Python or Java",
      "exclude_reason": "alternative_group"
    },
    {
      "text": "Required: Python",
      "expected": { "required": ["python"], "preferred": [] }
    }
  ]
}
```

Allowed reasons: `alternative_group`, `scanned_pdf`,
`unsupported_layout`, `unscorable`. The evaluator prints **total, scored and
excluded** case counts with exclusion reasons. It does not count excluded cases
as true positives or as exact matches. The `--strict` flag intentionally fails
if any case is excluded, so synthetic CI fixtures cannot quietly skip coverage.

Do **not** use exclusions to hide ordinary parsing mistakes. Require manual
annotation and record exclusions with the release report. A dataset with no
scorable cases is rejected. This is still a text-based evaluator; scanned PDF
or layout failures must be evaluated in a separate authorized browser test.

## Run the local evaluator

Run these commands from the repository root:

    node tests/evaluate-accuracy.js job tests/fixtures/job-descriptions.synthetic.json --strict
    node tests/evaluate-accuracy.js resume tests/fixtures/resumes.synthetic.json --strict

For private permissioned datasets, place JSON files in the ignored local directory and run:

    node tests/evaluate-accuracy.js job tests/fixtures/private/jobs.json
    node tests/evaluate-accuracy.js resume tests/fixtures/private/resumes.json

The runner invokes the actual application parsing code locally in Node. It reports only aggregate TP/FP/FN, precision, recall, F1 and exact-case agreement, never document text or individual failed examples. It sends no network requests. The --strict flag fails when any field differs and is used only for invented CI fixtures.

For PDF.js page extraction and column geometry, perform separate browser testing with authorized PDFs in a private local environment. The text-based evaluator cannot measure OCR or raw PDF reading order.

## Independent validation

Use an untouched representative sample annotated independently, ideally reviewed by a second person. Report denominators and exclusions, and stratify by resume layout, job family and requirement phrasing. Record omitted and unscorable cases explicitly. Evaluate false matches and missed requirements separately, including negations, aliases and alternative skills.

Do not advertise real ATS acceptance rates, hiring probabilities, or production model accuracy from synthetic scores. Dataset type is self-reported; the CLI cannot validate consent, provenance or annotation independence.

## Privacy and source control

The .gitignore excludes tests/fixtures/private/, tests/fixtures/*.local.json and tests/fixtures/*.real.json. Forced Git adds can override these patterns, so inspect staged changes. Never upload permissioned raw data to CI, GitHub or production. Add entirely invented regression fixtures for each newly discovered bug instead.

## Known limitations and exit criteria

- Alternative-group job requirements such as "Python or Java" are not modeled as one requirement. Recognized alternatives cause a visible manual-review warning and no numerical match score. The local evaluator requires `exclude_reason: "alternative_group"` for these cases; without this explicit exclusion it exits with a schema/error status rather than reporting misleading statistics. More complex expressions may still need manual review.
- Resume field evaluation covers extracted text, not PDF geometry or OCR.
- Independent per-field metrics on permissioned resumes, real JD priority accuracy, clear sample sizes, a reviewed error analysis and end-to-end acceptance tests remain prerequisites to a credible public beta.
