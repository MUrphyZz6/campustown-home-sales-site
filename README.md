# campustown-home-sales-site

A static data page that answers one question: what did homes actually sell for in each
college town in this dataset? It is built from the College-town home sales dataset and
published with GitHub Pages.

**Live site:** https://murphyzz6.github.io/campustown-home-sales-site/

## What this site is for

For someone comparing college towns - a buyer, a parent, or a student moving for a degree -
a single average sale price hides more than it shows. This page shows the median sale price
in each of the 18 cities in the dataset, ranked highest to lowest, so the cities can be
compared at a glance, and repeats the same 18 numbers as a table for reading exact values.

## How the numbers are defined

- **Qualifying sale:** a row in `data/college_town_home_sales.csv` whose `sale_price` is at
  least $10,000. This drops 40 sales (four of them under $1,000, one at $0), leaving 35,402
  of the 35,442 rows. The rule is stated on the page itself.
- **Median sale price:** the middle value of the qualifying sale prices in a city. When a
  city has an even number of qualifying sales, the median is the mean of the two middle
  values, which is why one city (Pittsboro, NC) has a median of 876,985.5 before the page
  rounds it for display.
- **Ranking:** cities are ordered by that median, highest first.

Every figure is computed in the browser from the CSV at load time. None of them is typed in
by hand.

## Data notes

The dataset has five known problems. This is what the page does about each one.

1. **Prices that are impossible.** Only the low tail is trimmed, by the $10,000 rule above.
   The high tail is kept: 31 sales are over $5,000,000, up to $81,510,000. That is why the
   page shows medians rather than means - a median is not moved by them, while an average of
   the same rows would be meaningless.
2. **Days on market.** Not used. The page does not show days on market, so the missing
   `list_date` and `contract_date` values do not affect it.
3. **The street address is not unique.** Not used. Nothing here is grouped or deduplicated by
   address, so the 66 rows that share 16 addresses change nothing on this page.
4. **`home_type` is unreliable.** Not used.
5. **Impossible values in other columns** (0 sq ft living area, a home reporting 60 bathrooms,
   a $1,000,000,000 annual tax bill). Not used. The page reads only `city`, `state` and
   `sale_price`.

## What is in this repository

| Path | What it is |
|---|---|
| `index.html` | The page: layout, styles and footnotes. |
| `site.js` | Reads the CSV, applies the price rule, computes the medians, draws the chart and the table. |
| `data/college_town_home_sales.csv` | The dataset, version 1.0: 35,442 rows. The only file the page reads. |
| `data/*.xlsx`, `.sqlite`, `.duckdb`, `.parquet` | The same data in other formats, for checking a figure a second way. In SQLite and DuckDB the table is `home_sales`. |
| `docs/data_description_sheet.md` | What every column means, and the five problems listed above. |
| `AGENTS.md` | Project instructions for the AI coding agent. |
| `AGENT_LOG.md` | Log of the sessions with the agent. |
| `.github/workflows/pages.yml` | Publishes the repository to GitHub Pages on every push to `main`. |

The five dataset files are not edited. Any file made from them is saved under a new name.

## Tools used

- DeepSeek Harness running an AI coding agent, which read the repository, wrote `index.html`
  and `site.js`, and opened the pull request. The prompts are recorded in `AGENT_LOG.md`.
- Plain HTML, CSS and JavaScript. No framework, no library, no build step.
- GitHub Pages, published by this repository's own workflow.

## Citation

College-town home sales dataset, version 1.0 (2026). University of Illinois-Deloitte
Foundation Center for Business Emerging Technologies. Data collected March 2026.
