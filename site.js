/*
 * College-town home sales: two questions
 *
 * Every number on the page is computed here, in the browser, from the CSV in data/.
 * Nothing is precomputed, hard-coded or estimated.
 *
 * Q1 uses valid prices only: $10,000 to $5,000,000, inclusive.
 * Q2 uses every row, with no price rule.
 */
(function (global) {
  'use strict';

  var DATA_PATH = 'data/college_town_home_sales.csv';
  var PRICE_LOW = 10000;
  var PRICE_HIGH = 5000000;

  /* Parse one line that contains quoted fields, following RFC 4180. */
  function parseQuotedLine(line) {
    var out = [], field = '', inQuotes = false, n = line.length;
    for (var i = 0; i < n; i++) {
      var c = line.charCodeAt(i);
      if (inQuotes) {
        if (c === 34) {
          if (line.charCodeAt(i + 1) === 34) { field += '"'; i++; }
          else inQuotes = false;
        } else {
          field += line.charAt(i);
        }
      } else if (c === 34) {
        inQuotes = true;
      } else if (c === 44) {
        out.push(field); field = '';
      } else {
        field += line.charAt(i);
      }
    }
    out.push(field);
    return out;
  }

  /* No quoted field spans a line break in this dataset, so splitting on lines is safe. */
  function parseCsv(text) {
    if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
    var lines = text.split('\n');
    var rows = [];
    for (var i = 0; i < lines.length; i++) {
      var line = lines[i];
      if (line.charCodeAt(line.length - 1) === 13) line = line.slice(0, -1);
      if (line === '') continue;
      rows.push(line.indexOf('"') >= 0 ? parseQuotedLine(line) : line.split(','));
    }
    return rows;
  }

  function median(sorted) {
    var n = sorted.length;
    if (!n) return NaN;
    var mid = n >> 1;
    return (n % 2) ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  }

  function computeReport(csvText, low, high) {
    var lo = low == null ? PRICE_LOW : low;
    var hi = high == null ? PRICE_HIGH : high;

    var rows = parseCsv(csvText);
    if (!rows.length) throw new Error('The dataset is empty.');

    var header = rows[0];
    var iCity = header.indexOf('city');
    var iState = header.indexOf('state');
    var iPrice = header.indexOf('sale_price');
    if (iCity < 0 || iPrice < 0) throw new Error('Unexpected dataset columns; expected city and sale_price.');

    var total = 0, skipped = 0, below = 0, above = 0;
    var validCount = 0;
    var all = new Map();      // place -> prices, every row
    var validOnly = new Map(); // place -> prices, valid prices only

    for (var r = 1; r < rows.length; r++) {
      var row = rows[r];
      if (!row || row.length < 2) continue;
      total++;

      var raw = (row[iPrice] || '').trim();
      var price = raw === '' ? NaN : Number(raw);
      if (!isFinite(price)) { skipped++; continue; }

      var place = (row[iCity] || '').trim();
      if (iState >= 0) place += ', ' + (row[iState] || '').trim();

      var bucket = all.get(place);
      if (!bucket) { bucket = []; all.set(place, bucket); }
      bucket.push(price);

      if (price < lo) { below++; continue; }
      if (price > hi) { above++; continue; }
      validCount++;

      var vb = validOnly.get(place);
      if (!vb) { vb = []; validOnly.set(place, vb); }
      vb.push(price);
    }

    /* Q1: median of valid prices only. */
    var q1 = [];
    validOnly.forEach(function (prices, place) {
      prices.sort(function (a, b) { return a - b; });
      q1.push({ place: place, sales: prices.length, median: median(prices) });
    });
    q1.sort(function (a, b) {
      if (b.median !== a.median) return b.median - a.median;
      return a.place < b.place ? -1 : a.place > b.place ? 1 : 0;
    });

    /* Q2: mean and median of every row, no price rule. */
    var q2 = [];
    all.forEach(function (prices, place) {
      prices.sort(function (a, b) { return a - b; });
      var n = prices.length;
      var sum = 0, over = 0, max = prices[n - 1];
      for (var i = 0; i < n; i++) {
        sum += prices[i];
        if (prices[i] > hi) over++;
      }
      var mean = sum / n;
      var med = median(prices);
      q2.push({
        place: place,
        sales: n,
        sum: sum,
        mean: mean,
        median: med,
        gapPct: ((mean - med) / med) * 100,
        aboveCap: over,
        max: max,
        /* How much the single largest sale lifts the mean. */
        meanDropFromMax: n > 1 ? mean - (sum - max) / (n - 1) : 0
      });
    });
    q2.sort(function (a, b) {
      if (b.gapPct !== a.gapPct) return b.gapPct - a.gapPct;
      return a.place < b.place ? -1 : a.place > b.place ? 1 : 0;
    });

    return {
      total: total,
      skipped: skipped,
      below: below,
      above: above,
      validCount: validCount,
      priceLow: lo,
      priceHigh: hi,
      q1: q1,
      q2: q2
    };
  }

  function formatInt(v) { return Number(v).toLocaleString('en-US'); }
  function formatMoney(v) { return '$' + Math.round(v).toLocaleString('en-US'); }
  function formatPct(v) { return v.toFixed(1) + '%'; }

  var WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
  function word(n) {
    var w = WORDS[n] || String(n);
    return w.charAt(0).toUpperCase() + w.slice(1);
  }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text != null) node.textContent = text;
    return node;
  }

  function renderQ1(report) {
    document.getElementById('q1-answer').innerHTML = '';

    var top = report.q1[0];
    var second = report.q1[1];
    var answer = document.getElementById('q1-answer');

    var line = el('span');
    line.appendChild(el('strong', null, top.place));
    line.appendChild(document.createTextNode(
      ' has the highest median sale price: ' + formatMoney(top.median) +
      ', from ' + formatInt(top.sales) + ' sales with valid prices.'
    ));
    answer.appendChild(line);

    if (second) {
      answer.appendChild(document.createTextNode(
        ' The next highest is ' + second.place + ' at ' + formatMoney(second.median) +
        ', from ' + formatInt(second.sales) + ' sales.'
      ));
    }

    var max = top.median;
    var chart = document.getElementById('q1-chart');
    var tbody = document.getElementById('q1-table');
    var chartFrag = document.createDocumentFragment();
    var tableFrag = document.createDocumentFragment();

    report.q1.forEach(function (c, i) {
      var row = el('div', 'bar-row' + (i === 0 ? ' is-top' : ''));
      row.setAttribute('role', 'img');
      row.setAttribute('aria-label', c.place + ': median ' + formatMoney(c.median) + ' from ' + formatInt(c.sales) + ' sales');
      row.appendChild(el('div', 'bar-label', c.place));

      var track = el('div', 'bar-track');
      var fill = el('div', 'bar-fill fill-single');
      fill.style.width = (max > 0 ? (c.median / max) * 100 : 0).toFixed(2) + '%';
      track.appendChild(fill);
      row.appendChild(track);

      row.appendChild(el('div', 'bar-value', formatMoney(c.median)));
      chartFrag.appendChild(row);

      var tr = el('tr', i === 0 ? 'is-top' : null);
      tr.appendChild(el('td', null, c.place));
      var td1 = el('td', 'num', formatInt(c.sales));
      var td2 = el('td', 'num', formatMoney(c.median));
      tr.appendChild(td1);
      tr.appendChild(td2);
      tableFrag.appendChild(tr);
    });

    chart.textContent = '';
    chart.appendChild(chartFrag);
    tbody.textContent = '';
    tbody.appendChild(tableFrag);
  }

  function renderQ2(report) {
    var top = report.q2[0];
    var answer = document.getElementById('q2-answer');
    answer.innerHTML = '';

    var first = el('span');
    first.appendChild(el('strong', null, top.place));
    first.appendChild(document.createTextNode(
      ' has the largest gap: its mean sale price is ' + formatMoney(top.mean) +
      ' against a median of ' + formatMoney(top.median) + ', so the mean sits ' +
      formatPct(top.gapPct) + ' above the median.'
    ));
    answer.appendChild(first);

    var why;
    if (top.aboveCap > 0) {
      why = ' ' + word(top.aboveCap) + ' of its ' + formatInt(top.sales) +
        ' sales are above $5,000,000, and the largest, ' + formatMoney(top.max) + ', is about ' +
        formatInt(Math.round(top.max / top.median)) + ' times the median. Removing that one sale would ' +
        'lower the mean by about ' + formatMoney(top.meanDropFromMax) + ' and leave the median at ' +
        formatMoney(top.median) + '. A mean is pulled by a handful of very large sales; a median only ' +
        'counts position in the list.';
    } else {
      why = ' A few very expensive sales pull the mean up, while the median only counts position in the list.';
    }
    answer.appendChild(document.createTextNode(why));

    var max = top.mean;
    var chart = document.getElementById('q2-chart');
    var tbody = document.getElementById('q2-table');
    var chartFrag = document.createDocumentFragment();
    var tableFrag = document.createDocumentFragment();

    report.q2.forEach(function (c, i) {
      var row = el('div', 'bar-row' + (i === 0 ? ' is-top' : ''));
      row.setAttribute('role', 'img');
      row.setAttribute('aria-label',
        c.place + ': mean ' + formatMoney(c.mean) + ', median ' + formatMoney(c.median) +
        ', mean ' + formatPct(c.gapPct) + ' above the median, from ' + formatInt(c.sales) + ' sales');
      row.appendChild(el('div', 'bar-label', c.place));

      var pair = el('div', 'pair');

      var tMean = el('div', 'bar-track');
      var fMean = el('div', 'bar-fill fill-mean');
      fMean.style.width = (max > 0 ? (c.mean / max) * 100 : 0).toFixed(2) + '%';
      tMean.appendChild(fMean);
      pair.appendChild(tMean);

      var tMed = el('div', 'bar-track');
      var fMed = el('div', 'bar-fill fill-median');
      fMed.style.width = (max > 0 ? (c.median / max) * 100 : 0).toFixed(2) + '%';
      tMed.appendChild(fMed);
      pair.appendChild(tMed);

      row.appendChild(pair);
      row.appendChild(el('div', 'bar-value', '+' + formatPct(c.gapPct)));
      chartFrag.appendChild(row);

      var tr = el('tr', i === 0 ? 'is-top' : null);
      tr.appendChild(el('td', null, c.place));
      tr.appendChild(el('td', 'num', formatInt(c.sales)));
      tr.appendChild(el('td', 'num', formatMoney(c.mean)));
      tr.appendChild(el('td', 'num', formatMoney(c.median)));
      tr.appendChild(el('td', 'num', '+' + formatPct(c.gapPct)));
      tableFrag.appendChild(tr);
    });

    chart.textContent = '';
    chart.appendChild(chartFrag);
    tbody.textContent = '';
    tbody.appendChild(tableFrag);
  }

  function render(report) {
    document.getElementById('m-read').textContent = formatInt(report.total);
    document.getElementById('m-skip').textContent = formatInt(report.skipped);
    document.getElementById('m-below').textContent = formatInt(report.below);
    document.getElementById('m-above').textContent = formatInt(report.above);
    document.getElementById('m-valid').textContent = formatInt(report.validCount);
    document.getElementById('method').hidden = false;

    document.getElementById('status').textContent =
      'Loaded ' + formatInt(report.total) + ' sales from ' + DATA_PATH +
      ' and computed both answers below.';

    renderQ1(report);
    renderQ2(report);

    document.getElementById('q1-section').hidden = false;
    document.getElementById('q2-section').hidden = false;
  }

  function fail(message) {
    var status = document.getElementById('status');
    if (status) status.textContent = '';
    var box = document.getElementById('error');
    if (box) {
      box.hidden = false;
      box.textContent = message;
    }
  }

  function boot() {
    fetch(DATA_PATH)
      .then(function (response) {
        if (!response.ok) throw new Error('could not load ' + DATA_PATH + ' (' + response.status + ')');
        return response.text();
      })
      .then(function (text) {
        render(computeReport(text, PRICE_LOW, PRICE_HIGH));
      })
      .catch(function (error) {
        fail('The page could not compute its answers: ' + error.message + '.');
      });
  }

  function setupThemeToggle() {
    var button = document.getElementById('theme-toggle');
    if (!button) return;

    function isDark() {
      return document.documentElement.getAttribute('data-theme') === 'dark';
    }
    function paint() {
      var dark = isDark();
      button.textContent = dark ? 'Switch to light mode' : 'Switch to dark mode';
      button.setAttribute('aria-pressed', dark ? 'true' : 'false');
    }

    button.addEventListener('click', function () {
      var next = isDark() ? 'light' : 'dark';
      document.documentElement.setAttribute('data-theme', next);
      try { localStorage.setItem('theme', next); } catch (e) { /* storage can be blocked */ }
      paint();
    });

    paint();
  }

  var api = {
    parseCsv: parseCsv,
    computeReport: computeReport,
    formatMoney: formatMoney,
    formatInt: formatInt,
    formatPct: formatPct,
    PRICE_LOW: PRICE_LOW,
    PRICE_HIGH: PRICE_HIGH
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;

  if (typeof document !== 'undefined') {
    setupThemeToggle();
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
