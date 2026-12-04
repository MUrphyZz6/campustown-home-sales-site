# campustown-home-sales-site

A static data site about the College-town home sales dataset. It answers ten questions about the
data, lets a visitor filter and explore the sales, and discusses one data-quality problem and what
it was like to build the site with a coding agent.

**Live site:** https://murphyzz6.github.io/campustown-home-sales-site/

## What the site contains

- **Ten questions, Q1 to Q10.** Each has a written answer with the exact numbers, a chart and a
  table. Q1 to Q6 always answer for the full dataset; Q7 to Q10 have their own controls and
  recompute from the data when a reader changes them.
- **Explore.** Filters for campus area, city, year sold, bedrooms, price range, year built and the
  three home features; five key numbers that follow the filters; a map of the eighteen cities that
  filters when a city is picked; a two-city comparison; and a results table that sorts on any
  column. Every filter is stored in the page address, so a copied link shows the same view.
- **Insights.** Two short answers: one on the price rule and what it changed, one on working with a
  coding agent rather than a notebook.
- **Data and methods.** The price rule, the days-on-market definition, how missing values are
  handled, the chart types used, and the dataset citation.
- Light and dark modes, and a layout that needs no sideways scrolling on a phone.

## How it is built

Plain HTML, CSS and JavaScript. No framework, no library, no build step. `index.html` holds the
markup and the styles; `site.js` reads `data/college_town_home_sales.csv` in the browser and
computes every figure when the page loads, so nothing on the page is hard-coded. A push to `main`
publishes the repository as it stands, through `.github/workflows/pages.yml`.

## How it was built

Every step was a separate pull request, so the history shows the site being built and improved
rather than appearing all at once:

| Pull request | What it added |
|---|---|
| #1 | The first page: median sale price by city, above a table |
| #2 | A report page answering two questions, each with a written answer and a chart |
| #3 | A light and dark mode toggle |
| #4 | All ten questions, with seven chart types |
| #5 | View-only settings on Q1, Q2, Q4, Q5 and Q6 |
| #6 | Q9 as a column chart with a collapsible table |
| #7 | The Insights section |
| #8 | The Explore section: filters, map, comparison, sortable table |
| #9, #10, #11 | Three design rounds: typefaces, controls and sort icons, axis labels |

Every figure was checked by running the shipped `site.js` under Node against an independent pandas
calculation, and each rendered page was inspected in a headless browser. `AGENT_LOG.md` records each
round, including the mistakes and how they were caught.

## Data notes

- **Price rule.** A valid price is a `sale_price` from $10,000 to $5,000,000, inclusive: 35,371 of
  the 35,442 rows. Only Q2 and Q9 use all rows, as their questions ask.
- **Days on market** is `contract_date` minus `list_date`, counted to the contract and not to
  closing. Rows missing either date are excluded rather than counted as zero.
- **Missing values** are never read as zero. In the feature filters a blank is Unknown, not "no".
- The price rule trims only the low tail. The 31 sales above $5,000,000 stay in the data whenever a
  question uses all rows, which is why the site reports medians rather than averages.

## What is in this repository

| Path | What it is |
|---|---|
| `index.html` | The page: markup, styles and the theme script. |
| `site.js` | Reads the CSV, computes every answer, draws the charts, the map and the controls. |
| `data/college_town_home_sales.csv` | The dataset, version 1.0: 35,442 rows. The only file the page reads. |
| `data/*.xlsx`, `.sqlite`, `.duckdb`, `.parquet` | The same data in other formats. In SQLite and DuckDB the table is `home_sales`. |
| `docs/data_description_sheet.md` | What every column means, and the five known problems. |
| `AGENTS.md` | Project instructions for the coding agent. |
| `AGENT_LOG.md` | A dated entry for every round with the agent. |
| `.github/workflows/pages.yml` | Publishes the repository to GitHub Pages on every push to `main`. |

The five dataset files are never edited.

## Tools used

- **DeepSeek Harness**, running a coding agent that read the repository, wrote the page, opened the
  pull requests and checked the figures. Not GitHub Copilot and not Claude Code.
- **Inter** and **Source Serif 4**, both open source, loaded from Google Fonts.
- **GitHub Pages**, published by this repository's own workflow.

## Citation

College-town home sales dataset, version 1.0 (2026). University of Illinois-Deloitte Foundation
Center for Business Emerging Technologies. Data collected March 2026.
