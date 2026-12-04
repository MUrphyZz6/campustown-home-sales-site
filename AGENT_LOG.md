# Agent log

Add a dated entry each time you work with your AI coding agent, with the newest entry at the bottom. Each entry records what you asked the agent, what it produced, and what you checked or changed. Paste your key prompts in exactly as you typed them. Include at least one time the agent got something wrong, and how you caught it.

Copy this outline for each entry:

```markdown
## YYYY-MM-DD: What you worked on

- **Asked:** "Paste your prompt here."
- **Agent produced:** What it made or changed.
- **Checked or changed:** How you checked it, and what you fixed.
```

## 2026-11-17: Median sale price bar chart by city

- **Asked:** "Follow the Website Project Part 1 guide and do the GitHub part of it."
- **Agent produced:** A first real page in place of the placeholder. `index.html` now holds the layout, the styles and the footnotes; `site.js` fetches `data/college_town_home_sales.csv`, applies the $10,000 price rule, takes the median per city, and draws a horizontal bar chart above a table of the same 18 cities, ranked highest to lowest.
- **Where it went wrong, and how I caught it:** The guide's step 2 says to keep "the table and the $10,000 rule" as they are, so the agent started to add a chart above a table that did not exist yet - this repository was still on the template placeholder page (`<h1>This site is under construction</h1>`). I checked `index.html` before accepting anything and had it build the missing table and price rule in the same pull request instead of adding a chart over an empty page.
- **Checked or changed:** Ran the shipped `site.js` under Node against the full CSV and compared every figure with a separate pandas calculation: 35,442 rows, 40 sales under $10,000, 35,402 qualifying sales, 18 cities, and all 18 medians identical (Davis $889,000 down to Urbana $229,900). Then rendered the page in headless Chrome to confirm 18 bars and 18 table rows actually appear. One deliberate change from the guide's screenshots: the guide shows Pittsboro as `$876,985.5`, which its own text flags as a rounding bug; this page rounds to whole dollars, `$876,986`.

## 2026-12-04: Report page answering two questions

- **Asked:**

  ```
  Read AGENTS.md and docs/data_description_sheet.md first. You have my approval to go ahead without waiting for a plan review.

  Turn index.html into a report page for the college-town home sales data. For now, answer only these two questions, each in its own section with a written answer and a chart:

  Q1. Which city has the highest median sale price? Show the median sale price of every city.
  Q2. Using all rows (no price rule), which city's mean sale price is furthest above its median, as a percent of the median? Show the mean and median of every city, and explain in one or two sentences what causes the largest gap.

  Rules: a valid price is a sale_price from $10,000 to $5,000,000, inclusive, and Q1 uses valid prices only. City means city and state together, for example "Champaign, IL". Compute every number from data/college_town_home_sales.csv in the page.

  When you are done, commit the changes and open a pull request into main.
  ```

- **Agent produced:** Rewrote `index.html` as a report page and extended `site.js`. The page reports what it read before answering: 35,442 rows read, 0 skipped, 40 sales below $10,000 and 31 above $5,000,000, leaving 35,371 valid for Q1. Q1 answers Davis, CA at $889,000 from 941 valid sales, with a bar chart and a table of all 18 cities. Q2 answers Athens, GA, whose mean of $491,377 sits 32.8% above its median of $370,000; that section has a paired mean/median bar chart, a table of all 18 cities, and a written explanation naming the four sales above $5,000,000 and the largest at $81,510,000.
- **Where it went wrong, and how I caught it:** My first version drew the mean and the median in two shades of the same teal, so the pair of bars in Q2 was hard to tell apart. I caught it by rendering the page in a headless browser and looking at the result instead of trusting the code. I had the two series moved to clearly different colours, amber for the mean and teal for the median, and kept the legend.
- **Checked or changed:** Ran the shipped `site.js` under Node against the full CSV and compared every figure with an independent pandas calculation: all 18 Q1 medians and all 18 Q2 mean, median and gap rows matched exactly, the row arithmetic 35,442 - 40 - 31 = 35,371 held, and the effect of the single largest sale on the Athens mean came to $28,802. Then dumped the rendered DOM from headless Chrome to confirm 18 chart rows and 18 table rows in each section, and that the amber mean bar is always at least as long as the teal median bar.

## 2026-12-04: Light and dark mode toggle

- **Asked:**

  ```
  I merged that pull request. Next, add a light and dark mode toggle at the top of the page. Make sure the charts stay readable in both modes. When you are done, commit the changes and open a pull request into main.
  ```

- **Agent produced:** A toggle button at the top right of the page. Clicking it switches the whole page between light and dark. The choice is saved in the browser, so it survives a reload, and it is applied by a small script in the head before the page paints, so there is no flash of the wrong colours. The dark palette redefines the same CSS variables as the light one, which means the charts, the tables and the text all switch together without any second set of rules. With no saved choice the page follows the operating system's light or dark setting.
- **Where it went wrong, and how I caught it:** My first automated check of the toggle recorded nothing, because it read the bar colours before the page had finished loading the 9 MB CSV, so the chart did not exist yet. The page was fine; the check was wrong. I made the check wait until the chart had rendered, and it then passed. It was a useful reminder that this page cannot draw anything until the whole CSV has been read.
- **Checked or changed:** Clicked the button in a headless browser and recorded the result: the label flips between "Switch to dark mode" and "Switch to light mode", `aria-pressed` flips with it, `localStorage.theme` stores the choice, the page background, text colour and bar colour all change, a second click returns to the starting theme, and both sections still show 18 chart rows in each mode. Computed WCAG contrast for both palettes: body text 14.9:1 in light and 15.7:1 in dark, the median bar 7.1:1 and 8.5:1, the mean bar 3.8:1 and 8.8:1, all above the 3:1 needed for graphics and the 4.5:1 needed for text. Looked at a screenshot of each mode rather than trusting the numbers alone.



## 2026-12-04: Ten-question report page

- **Asked:** The assignment asks for a site that answers ten questions, each in its own section labelled Q1 to Q10, with a written answer that states the exact numbers and a chart that shows the answer, using at least three different chart types. Q1 to Q6 must always show the full dataset under the same rules, while Q7 to Q10 must depend on settings a visitor chooses and recompute when those settings change. For Q8 and Q10 a visitor must be able to enter any amount, ranges include both end values, and a sale above $5,000,000 is never counted even if a larger amount is typed. My instruction was to put all ten questions on the site, following the assignment page.
- **Agent produced:** `index.html` now has ten labelled sections and `site.js` computes every answer from the CSV. Six chart types are used: a bar chart for Q1, Q6, Q7 and Q8, a dumbbell chart for Q2, a slope chart for Q3, a diverging bar chart for Q4, a box plot for Q5, a line chart for Q9 and a histogram for Q10. Each section has a written answer with exact numbers, its chart, and a table, and every chart labels the values a reader needs. Q7 has a bedroom selector, Q8 two number inputs for the price range, Q9 a city and year selector, and Q10 a campus selector plus number inputs for budget and minimum bedrooms; all four recompute the answer and the chart whenever a setting changes.
- **Where it went wrong, and how I caught it:** The first box plot for Q5 drew its whiskers out to the smallest and largest value in each campus area. The slowest sale in the dataset took 661 days, so every box was squashed into a sliver at the left edge and the chart told you almost nothing. I caught it by looking at the rendered screenshot instead of trusting the code, and changed the whiskers to stop at the most extreme sale within 1.5 times the interquartile range, which made the boxes and medians readable.
- **Checked or changed:** Ran the shipped `site.js` under Node against the full CSV and compared every figure with two independent pandas runs: all 18 Q1 medians, all 18 Q2 mean, median and gap rows, both Q3 rankings, all 11 Q4 changes, all 11 Q5 medians and all 11 Q6 tax burdens matched exactly. Q5 was compared by campus name because four campus areas share the median of 7 days and pandas orders equal values arbitrarily. For the four interactive questions I compared four bedroom counts, four price ranges (including a single-price range of $400,000 to $400,000, and an input of 0 to 9,000,000 that a reader expects to be clamped to the price scope), three city and year pairs, and three budget and bedroom settings. Then in a headless browser I changed every control and confirmed that the Q7 to Q10 answers changed while Q1 and Q4 stayed the same, counted the chart elements across the six chart types, and checked that impossible settings show a clear message rather than an error.
## 2026-12-04: View-only controls on Q1 to Q6

- **Asked:** The course example shows a question with a city and a year selector, and I was asked to add that kind of visitor-selectable setting to the questions where it can be used. The assignment also says Q1 to Q6 must always answer for the full dataset and must not change with the site's filters, so the new settings on those six questions change only the order of the rows or which row is highlighted, never the answer.
- **Agent produced:** `index.html` gains a control in Q1, Q2 and Q4 to choose the row order, and in Q5 and Q6 a selector that highlights one campus area. `site.js` re-renders the chart and the table when one of these changes, while the written answer keeps coming from the computed best or worst values, so it stays the same whatever a reader picks. A highlighted campus is drawn in the accent colour and its table row is marked.
- **Where it went wrong, and how I caught it:** In the first version the highlight disappeared for Q1 and Q6. The bar renderer hands a mapped row object to the highlight test, and I compared `it.place` and `it.uni` on that object, which are not fields of it, so the test was always false. Q7 and Q8 were unaffected because they test the row index instead, which hid the mistake until a browser test looked for the highlighted row rather than only for the numbers. I changed the test to compare the rendered label and checked Q1, Q2, Q5 and Q6 again.
- **Checked or changed:** Re-ran the Node comparison against both pandas runs, so every number is still the one verified earlier. Then, in a headless browser, changed all five new controls and confirmed that the six answers were unchanged, that Q1 and Q4 re-ordered their rows, that the Q1 bar chart still highlights Davis, CA, that the Q2 dumbbell still marks Athens, GA, and that Q5 and Q6 highlighted the campus I picked. Q7 still answers with Urbana, IL for four bedrooms afterwards.
## 2026-12-04: Q9 as a column chart with a collapsible table

- **Asked:** bring Q9 closer to the example on the assignment page: a column chart with the busiest month picked out, and the numbers behind a "view these numbers as a table" control rather than always on the page.
- **Agent produced:** replaced the line chart in Q9 with a column chart. Each month is a bar, every bar carries its count, the busiest month is drawn in the accent colour with a bold month label, and the axis is labelled with the year. The monthly table now sits behind a "View these numbers as a table" disclosure, closed by default, with the peak month still marked inside it. The written answer is unchanged.
- **Checked or changed:** re-ran the Node comparison against both pandas runs, so every number is still the one verified earlier, since only the drawing changed. Then dumped the rendered page from a headless browser to confirm twelve bars, the peak styling on exactly one month, and the disclosure with its summary text. Finally rendered the section and looked at it, because a chart can be structurally right and still look wrong; the bars, the value labels and the axis all read correctly in the light palette.
## 2026-12-04: Insights section

- **Asked:** add the Part 2 Insights section: two answers of 150 to 300 words, one on a data-quality problem and how I handled it, shown with numbers and at least one chart or table, and one comparing a coding agent with doing the analysis in pandas or SQL in a notebook.
- **Agent produced:** a new Insights section after Q10. P1 explains the price rule and what it changed, with a dumbbell chart of the mean before and after the rule for all 18 cities and a table of the mean and median before and after. P2 compares the two ways of working and names two mistakes the agent actually made on this project. Every figure quoted in the prose is computed by the page from the CSV, not typed in.
- **Checked or changed:** I turned every number in the two answers into an assertion in a Node script and ran it against the shipped `site.js`: Athens at $491,377 falling to $455,639 with a $35,738 drop, Charlottesville losing $36,106, State College gaining $1,046, Davis at no change, and 18 rows in both the chart and the table. All of them matched, and the ten questions still passed the checks they passed before. Then I rendered the section and read it, because a chart can be correct and still be unreadable.
## 2026-12-04: Part 3 required features

- **Asked:** add the ten required features: site filters with live key numbers, an interactive map that filters, a range slider with number inputs, a home feature filter that treats blanks as unknown, filters stored in the page address, a side-by-side comparison of two cities, a sortable table, a responsive layout, light and dark modes, and a data and methods section.
- **Agent produced:** a new Explore section after Q6, with filters for campus area, city, year sold, bedrooms, price range, garage, basement and fireplace, each feature offering Any, Yes, No and Unknown. A year-built range has a slider and a number input for each end, kept in sync. Five key numbers sit under the filters and update with them. The map places the eighteen cities at the median latitude and longitude of their sales and filters the section when a city is picked. A two-city comparison shows sales and median price side by side, and a results table sorts on any column header. Every filter is written to the page address and restored when the link is opened. A Data and methods section states the price rule, how days on market is computed, how missing values are handled, the chart types used and the dataset citation.
- **Where it went wrong, and how I caught it:** two real faults, both caught by measuring rather than by looking. The living-area slider ran from 0 to 121,400 square feet because of a few extreme rows, so the range a reader actually wants was squeezed into a few pixels at the left; I replaced it with the year built, which the assignment also allows and which runs 1900 to 2026. Then, at a true 375-pixel width, the page overflowed sideways by 26 pixels: a native select grows to its longest option, and "The University of North Carolina at Chapel Hill" pushed the control past the edge. Headless Chrome will not open a window narrower than about 500 pixels, so I measured inside a 375-pixel iframe, where the media queries do evaluate at that width, and made the controls full width on phones. The page now stops overflowing and no table needs sideways scrolling.
- **Checked or changed:** every filtered figure was compared with an independent pandas run at eleven settings, including per-city counts and medians, and all matched. Browser tests confirmed that the key numbers move with the filters, that picking a city on the map filters the section, that clicking a header re-sorts the table, and that the address carries the state. The ten questions, the insights figures and the two essay answers still pass the checks they passed before.