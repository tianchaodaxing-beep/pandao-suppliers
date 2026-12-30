# Supplier score comparison

[简体中文](README.md) · English

Score suppliers on price, delivery, quality and service, rank them under two sets of weights at once, and see who changed place, why, and who misses a required minimum.

Runs in your browser on this device, offline too. No sign-up and no paid API.

[Use online](https://tianchaodaxing-beep.github.io/pandao-suppliers/) · [Download](https://github.com/tianchaodaxing-beep/pandao-suppliers/releases/latest) · [All tools](https://github.com/tianchaodaxing-beep/pandao-open-tools)

![Preview](docs/preview.png)

## Getting started

Download the release archive, unzip it and open `index.html`. On Windows you can also double-click `启动工具.cmd`. Keep the whole folder; copying only the HTML file will not work.

1. In Scores, enter or import suppliers and their four scores, each from 0 to 100.
2. Pick weights for Plan A and Plan B (balanced, cost first, delivery first, strict quality) or type your own. Each plan must total 100%.
3. Set a floor for quality, delivery or any other score. A supplier below a floor is marked red and is not advised as first choice, even with the top total.
4. In Dashboard, read the steady first choice, how many suppliers changed place, how many miss a floor and the gap between the two leaders. Point at the chart for each supplier's score and place.
5. In Two plans, see who changed place, with whom, and which score caused it.
6. Use Excel or CSV to export the rankings and causes, or Print A4 for a one-page sheet.

## How the steady first choice and the main cause are worked out

Steady first choice: suppliers that miss a floor are left out and the rest are ranked again. The one with the better worst place across the two plans wins; if tied, the higher average total wins.

Main cause: effect of a score = (Plan B weight − Plan A weight) × (its score − the average of the suppliers it traded places with) ÷ 100. The score that pushes hardest in the direction of the move is the main cause.

## Files and data

Spreadsheets may be `.xlsx`, `.xls`, `.csv` or `.tsv`; only the first worksheet is read. Up to 500 suppliers at a time and 10 MB per file. The single-plan page takes up to 20,000 rows.

Input is processed on this device and is never uploaded by the tool; external feedback links open GitHub. You keep the exported files.

Changes are kept in this browser for next time. Before you change computers or clear the browser, use Save plan to write a JSON file and Open plan to restore it exactly.

## Scope

Each plan must total 100% and each score runs from 0 to 100. The weighted score only reflects the weights you set; a missed floor is never hidden by a high total.

The page with a single set of weights is kept as `classic.html`.

## Development and licence

Run `npm test` with Node.js 20 or newer. The page itself needs no Node.js and no dependencies.

The v2 deep version adds the dashboard, two weight plans side by side, floors for single scores, JSON plan files and the A4 evaluation sheet.

Free for personal and non-commercial use. Commercial use requires a separate written licence from [tianchaodaxing@gmail.com](mailto:tianchaodaxing@gmail.com). See [the licence](LICENSE).

Releases up to 1.0.5 keep the licence they shipped with. The spreadsheet library licence is in [third-party notices](THIRD_PARTY_NOTICES.md).

## Feedback and custom work

[Open an issue or a custom request](https://github.com/tianchaodaxing-beep/pandao-suppliers/issues)
