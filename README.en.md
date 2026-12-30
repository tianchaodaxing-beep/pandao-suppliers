# Supplier score comparison

[简体中文](README.md) · English

Set price, quality, delivery and service weights, then compare supplier scores.

Runs in your browser on this device. No sign-up and no paid API. The demo data is fictional.

[Use online](https://tianchaodaxing-beep.github.io/pandao-suppliers/) · [Download](https://github.com/tianchaodaxing-beep/pandao-suppliers/releases/latest) · [All tools](https://github.com/tianchaodaxing-beep/pandao-open-tools)

![Preview](docs/preview.png)

## Getting started

Download the release archive, unzip it and open `index.html`. On Windows you can also double-click `启动工具.cmd`. Keep the whole folder; copying only the HTML file will not work.

1. Enter the four weights; they must total 100%. Use Auto-normalize to 100% when in doubt.
2. Edit or import suppliers and their four scores, each from 0 to 100.
3. Results recalculate live; any supplier with a dimension below the floor or the critical line is marked red.
4. Use Copy selection memo to share the top pick, the weights and the low-score warnings, or Print for an A4 sheet.

## Files and data

Spreadsheets may be `.xlsx`, `.xls`, `.csv` or `.tsv`; only the first worksheet is read. One file holds at most 20,000 rows and 10 MB.

Input is processed on this device and is never uploaded by the tool; external feedback links open GitHub. You keep the exported files. This version does not save input automatically, so export what you need before closing.

## Scope

Weights must total 100% and each score runs from 0 to 100. The weighted score only reflects the weights you set; a critical single dimension is never hidden by a high total.

## Development and licence

Run `npm test` with Node.js 20 or newer. The page itself needs no Node.js and no dependencies.

1.1.0 rebuilds the interface and the maths: results recalculate live, the demo badge hides as soon as you edit, three cross-market presets and a one-step undo are added, and A4 white-paper printing is supported.

Free for personal and non-commercial use. Commercial use requires a separate written licence from [tianchaodaxing@gmail.com](mailto:tianchaodaxing@gmail.com). See [the licence](LICENSE).

Releases up to 1.0.5 keep the licence they shipped with. The spreadsheet library licence is in [third-party notices](THIRD_PARTY_NOTICES.md).

## Feedback and custom work

[Open an issue or a custom request](https://github.com/tianchaodaxing-beep/pandao-suppliers/issues)
