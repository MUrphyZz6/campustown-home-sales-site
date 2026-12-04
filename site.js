/*
 * College-town home sales: ten questions
 *
 * Every number on the page is computed here, in the browser, from the CSV in data/.
 * Nothing is precomputed, hard-coded or estimated.
 *
 * Price scope: a valid price is a sale_price from $10,000 to $5,000,000, inclusive.
 * Q1, Q3 (second ranking), Q4, Q5, Q6, Q7, Q8 and Q10 use valid prices only.
 * Q2 and Q9 use all rows, as their questions say.
 */
(function (global) {
  'use strict';

  var DATA_PATH = 'data/college_town_home_sales.csv';
  var PRICE_LOW = 10000;
  var PRICE_HIGH = 5000000;
  var MS_DAY = 86400000;
  var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  /* ---------------- CSV ---------------- */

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

  /* ---------------- numbers ---------------- */

  function quantileSorted(sorted, p) {
    var n = sorted.length;
    if (!n) return NaN;
    if (n === 1) return sorted[0];
    var pos = (n - 1) * p;
    var lo = Math.floor(pos), hi = Math.ceil(pos);
    if (lo === hi) return sorted[lo];
    return sorted[lo] + (pos - lo) * (sorted[hi] - sorted[lo]);
  }
  function medianSorted(a) { return quantileSorted(a, 0.5); }
  function meanOf(a) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i]; return a.length ? s / a.length : NaN; }
  function byAsc(a, b) { return a - b; }

  function dayNumber(text) {
    if (!text) return null;
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text.trim());
    if (!m) return null;
    return Date.UTC(+m[1], +m[2] - 1, +m[3]) / MS_DAY;
  }

  function formatInt(v) { return Number(v).toLocaleString('en-US'); }
  function formatMoney(v) { return '$' + Math.round(v).toLocaleString('en-US'); }
  function formatPct(v, digits) { return (v >= 0 ? '+' : '') + v.toFixed(digits == null ? 2 : digits) + '%'; }
  function formatDays(v) { return v.toFixed(1) + ' d'; }
  function formatMiles(v) { return v.toFixed(1) + ' mi'; }
  function signedMoney(v) {
    if (Math.abs(v) < 0.5) return 'no change';
    return (v > 0 ? '+' : '-') + '$' + Math.round(Math.abs(v)).toLocaleString('en-US');
  }
  /* 1 = yes, 0 = no, blank = unknown. A blank is never read as "no". */
  function flagOf(raw) {
    var t = (raw == null ? '' : String(raw)).trim();
    if (t === '1') return 'yes';
    if (t === '0') return 'no';
    return 'unknown';
  }
  function numOf(raw) {
    var t = (raw == null ? '' : String(raw)).trim();
    return t === '' ? NaN : Number(t);
  }

  /* ---------------- dataset ---------------- */

  function isValid(r) { return r.price >= PRICE_LOW && r.price <= PRICE_HIGH; }

  function loadDataset(csvText) {
    var rows = parseCsv(csvText);
    if (!rows.length) throw new Error('The dataset is empty.');
    var h = rows[0];
    var at = {
      city: h.indexOf('city'), state: h.indexOf('state'), uni: h.indexOf('university'),
      price: h.indexOf('sale_price'), beds: h.indexOf('beds'), miles: h.indexOf('miles_to_campus'),
      list: h.indexOf('list_date'), contract: h.indexOf('contract_date'),
      sale: h.indexOf('sale_date'), tax: h.indexOf('tax_annual_amount'),
      sqft: h.indexOf('living_area_sqft'), lat: h.indexOf('latitude'), lon: h.indexOf('longitude'),
      built: h.indexOf('year_built'),
      garage: h.indexOf('has_garage'), basement: h.indexOf('has_basement'), fireplace: h.indexOf('has_fireplace')
    };
    if (at.city < 0 || at.price < 0) throw new Error('Unexpected dataset columns.');

    var data = { total: 0, skipped: 0, below: 0, above: 0, valid: 0, rows: [] };
    var places = {}, unis = {}, years = {}, beds = {};
    var sqftLo = Infinity, sqftHi = 0;
    var builtLo = Infinity, builtHi = 0;

    for (var r = 1; r < rows.length; r++) {
      var row = rows[r];
      if (!row || row.length < 2) continue;
      data.total++;

      var raw = (row[at.price] || '').trim();
      var price = raw === '' ? NaN : Number(raw);
      if (!isFinite(price)) { data.skipped++; continue; }
      if (price < PRICE_LOW) data.below++;
      else if (price > PRICE_HIGH) data.above++;
      else data.valid++;

      var place = (row[at.city] || '').trim() + ', ' + (row[at.state] || '').trim();
      var uni = at.uni >= 0 ? (row[at.uni] || '').trim() : '';
      var bedsRaw = at.beds >= 0 ? (row[at.beds] || '').trim() : '';
      var bedNum = bedsRaw === '' ? NaN : Number(bedsRaw);
      var milesRaw = at.miles >= 0 ? (row[at.miles] || '').trim() : '';
      var miles = milesRaw === '' ? NaN : Number(milesRaw);
      var taxRaw = at.tax >= 0 ? (row[at.tax] || '').trim() : '';
      var tax = taxRaw === '' ? NaN : Number(taxRaw);

      var listD = at.list >= 0 ? dayNumber(row[at.list]) : null;
      var contractD = at.contract >= 0 ? dayNumber(row[at.contract]) : null;
      var saleD = at.sale >= 0 ? dayNumber(row[at.sale]) : null;

      var year = NaN, month = NaN;
      if (saleD != null) {
        var d = new Date(saleD * MS_DAY);
        year = d.getUTCFullYear();
        month = d.getUTCMonth() + 1;
      }

      data.rows.push({
        place: place, uni: uni, price: price, beds: bedNum, miles: miles,
        dom: (listD != null && contractD != null) ? contractD - listD : NaN,
        tax: tax, year: year, month: month,
        sqft: at.sqft >= 0 ? numOf(row[at.sqft]) : NaN,
        lat: at.lat >= 0 ? numOf(row[at.lat]) : NaN,
        lon: at.lon >= 0 ? numOf(row[at.lon]) : NaN,
        yearBuilt: at.built >= 0 ? numOf(row[at.built]) : NaN,
        garage: flagOf(at.garage >= 0 ? row[at.garage] : ''),
        basement: flagOf(at.basement >= 0 ? row[at.basement] : ''),
        fireplace: flagOf(at.fireplace >= 0 ? row[at.fireplace] : '')
      });

      var sq = at.sqft >= 0 ? numOf(row[at.sqft]) : NaN;
      if (!isNaN(sq)) { if (sq < sqftLo) sqftLo = sq; if (sq > sqftHi) sqftHi = sq; }
      var yb = at.built >= 0 ? numOf(row[at.built]) : NaN;
      if (!isNaN(yb)) { if (yb < builtLo) builtLo = yb; if (yb > builtHi) builtHi = yb; }

      places[place] = 1;
      if (uni) unis[uni] = 1;
      if (!isNaN(year)) years[year] = 1;
      if (!isNaN(bedNum)) beds[bedNum] = 1;
    }

    data.places = Object.keys(places).sort();
    data.unis = Object.keys(unis).sort();
    data.years = Object.keys(years).map(Number).sort(byAsc);
    data.bedValues = Object.keys(beds).map(Number).sort(byAsc);
    data.sqftBounds = {
      min: isFinite(sqftLo) ? Math.floor(sqftLo / 50) * 50 : 0,
      max: sqftHi > 0 ? Math.ceil(sqftHi / 50) * 50 : 1000
    };
    data.yearBounds = {
      min: isFinite(builtLo) ? Math.floor(builtLo) : 1900,
      max: builtHi > 0 ? Math.ceil(builtHi) : 2026
    };

    /* Each city's map position is the median latitude and longitude of its sales. */
    var coords = new Map();
    data.rows.forEach(function (r) {
      if (isNaN(r.lat) || isNaN(r.lon)) return;
      var c = coords.get(r.place);
      if (!c) { c = { lat: [], lon: [] }; coords.set(r.place, c); }
      c.lat.push(r.lat);
      c.lon.push(r.lon);
    });
    data.cityPoints = [];
    coords.forEach(function (c, place) {
      c.lat.sort(byAsc); c.lon.sort(byAsc);
      data.cityPoints.push({ place: place, lat: medianSorted(c.lat), lon: medianSorted(c.lon) });
    });
    data.cityPoints.sort(function (a, b) { return a.place < b.place ? -1 : 1; });

    return data;
  }

  /* ---------------- Q1: highest median, valid prices ---------------- */

  function q1(data) {
    var groups = new Map();
    data.rows.forEach(function (r) {
      if (!isValid(r)) return;
      var a = groups.get(r.place);
      if (!a) { a = []; groups.set(r.place, a); }
      a.push(r.price);
    });
    var items = [];
    groups.forEach(function (prices, place) {
      prices.sort(byAsc);
      items.push({ place: place, count: prices.length, median: medianSorted(prices) });
    });
    items.sort(function (a, b) { return b.median - a.median || (a.place < b.place ? -1 : 1); });
    return { items: items, best: items[0], second: items[1] };
  }

  /* ---------------- Q2: mean vs median, all rows ---------------- */

  function q2(data) {
    var groups = new Map();
    data.rows.forEach(function (r) {
      var a = groups.get(r.place);
      if (!a) { a = []; groups.set(r.place, a); }
      a.push(r.price);
    });
    var items = [];
    groups.forEach(function (prices, place) {
      prices.sort(byAsc);
      var n = prices.length, sum = 0, overCap = 0;
      for (var i = 0; i < n; i++) { sum += prices[i]; if (prices[i] > PRICE_HIGH) overCap++; }
      var mean = sum / n, med = medianSorted(prices), max = prices[n - 1];
      items.push({
        place: place, count: n, mean: mean, median: med, max: max, aboveCap: overCap,
        gap: ((mean - med) / med) * 100,
        meanDropFromMax: n > 1 ? mean - (sum - max) / (n - 1) : 0
      });
    });
    items.sort(function (a, b) { return b.gap - a.gap || (a.place < b.place ? -1 : 1); });
    return { items: items, best: items[0] };
  }

  /* ---------------- Q3: rank by mean, all rows vs valid prices ---------------- */

  function q3(data) {
    var all = new Map(), val = new Map();
    data.rows.forEach(function (r) {
      var a = all.get(r.place); if (!a) { a = []; all.set(r.place, a); } a.push(r.price);
      if (isValid(r)) { var v = val.get(r.place); if (!v) { v = []; val.set(r.place, v); } v.push(r.price); }
    });
    var items = [];
    all.forEach(function (prices, place) {
      var validPrices = val.get(place) || [];
      items.push({
        place: place,
        meanAll: meanOf(prices),
        meanValid: meanOf(validPrices),
        countValid: validPrices.length
      });
    });
    var byAll = items.slice().sort(function (a, b) { return b.meanAll - a.meanAll || (a.place < b.place ? -1 : 1); });
    byAll.forEach(function (it, i) { it.rankAll = i + 1; });
    var byValid = items.slice().sort(function (a, b) { return b.meanValid - a.meanValid || (a.place < b.place ? -1 : 1); });
    byValid.forEach(function (it, i) { it.rankValid = i + 1; });
    items.forEach(function (it) { it.delta = it.rankAll - it.rankValid; });
    var changed = items.filter(function (it) { return it.delta !== 0; })
      .sort(function (a, b) { return a.rankAll - b.rankAll; });
    return { items: byAll, changed: changed };
  }

  /* ---------------- Q4: percent change in median price, 2024 to 2025 ---------------- */

  function q4(data) {
    var y24 = new Map(), y25 = new Map();
    data.rows.forEach(function (r) {
      if (!isValid(r) || !r.uni) return;
      var target = r.year === 2024 ? y24 : (r.year === 2025 ? y25 : null);
      if (!target) return;
      var a = target.get(r.uni); if (!a) { a = []; target.set(r.uni, a); } a.push(r.price);
    });
    var items = [];
    y24.forEach(function (prices, uni) {
      var other = y25.get(uni);
      if (!other) return;
      prices.sort(byAsc); other.sort(byAsc);
      var m24 = medianSorted(prices), m25 = medianSorted(other);
      items.push({
        uni: uni, m24: m24, m25: m25, n24: prices.length, n25: other.length,
        pct: ((m25 - m24) / m24) * 100
      });
    });
    items.sort(function (a, b) { return b.pct - a.pct || (a.uni < b.uni ? -1 : 1); });
    var decreases = items.filter(function (it) { return it.pct < 0; });
    return { items: items, biggest: items[0], decreases: decreases };
  }

  /* ---------------- Q5: median days on market by campus area ---------------- */

  function q5(data) {
    var groups = new Map();
    data.rows.forEach(function (r) {
      if (!isValid(r) || !r.uni || isNaN(r.dom)) return;
      var a = groups.get(r.uni); if (!a) { a = []; groups.set(r.uni, a); } a.push(r.dom);
    });
    var items = [];
    groups.forEach(function (doms, uni) {
      doms.sort(byAsc);
      var q1v = quantileSorted(doms, 0.25), q3v = quantileSorted(doms, 0.75);
      var iqr = q3v - q1v;
      var loFence = q1v - 1.5 * iqr, hiFence = q3v + 1.5 * iqr;
      var whiskLo = doms[0], whiskHi = doms[doms.length - 1];
      for (var i = 0; i < doms.length; i++) { if (doms[i] >= loFence) { whiskLo = doms[i]; break; } }
      for (var j = doms.length - 1; j >= 0; j--) { if (doms[j] <= hiFence) { whiskHi = doms[j]; break; } }
      var outside = 0;
      for (var k = 0; k < doms.length; k++) { if (doms[k] < whiskLo || doms[k] > whiskHi) outside++; }
      items.push({
        uni: uni, count: doms.length, median: medianSorted(doms),
        q1: q1v, q3: q3v, whiskLo: whiskLo, whiskHi: whiskHi,
        outliers: outside, min: doms[0], max: doms[doms.length - 1]
      });
    });
    items.sort(function (a, b) { return a.median - b.median || (a.uni < b.uni ? -1 : 1); });
    return { items: items, fastest: items[0], slowest: items[items.length - 1] };
  }

  /* ---------------- Q6: tax as a percent of sale price ---------------- */

  function q6(data) {
    var groups = new Map();
    data.rows.forEach(function (r) {
      if (!isValid(r) || !r.uni) return;
      if (!(r.tax > 0)) return;
      if (!(r.tax < 0.10 * r.price)) return;
      var g = groups.get(r.uni);
      if (!g) { g = { tax: 0, price: 0, n: 0 }; groups.set(r.uni, g); }
      g.tax += r.tax; g.price += r.price; g.n++;
    });
    var items = [];
    groups.forEach(function (g, uni) {
      items.push({ uni: uni, tax: g.tax, price: g.price, count: g.n, pct: (g.tax / g.price) * 100 });
    });
    items.sort(function (a, b) { return b.pct - a.pct || (a.uni < b.uni ? -1 : 1); });
    return { items: items, highest: items[0], lowest: items[items.length - 1] };
  }

  /* ---------------- Q7: exact bedroom count, lowest median ---------------- */

  function q7(data, bedroomCount) {
    var groups = new Map();
    data.rows.forEach(function (r) {
      if (!isValid(r) || r.beds !== bedroomCount) return;
      var a = groups.get(r.place); if (!a) { a = []; groups.set(r.place, a); } a.push(r.price);
    });
    var items = [];
    groups.forEach(function (prices, place) {
      prices.sort(byAsc);
      items.push({ place: place, count: prices.length, median: medianSorted(prices) });
    });
    items.sort(function (a, b) { return a.median - b.median || (a.place < b.place ? -1 : 1); });
    return { bedrooms: bedroomCount, items: items, lowest: items[0], citiesWithSales: items.length };
  }

  /* ---------------- Q8: shortest median days on market in a price range ---------------- */

  function q8(data, minPrice, maxPrice) {
    var lo = Math.max(Number(minPrice) || 0, PRICE_LOW);
    var hi = Math.min(Number(maxPrice) || 0, PRICE_HIGH);
    var items = [], rowsUsed = 0;
    if (!(lo > hi)) {
      var groups = new Map();
      data.rows.forEach(function (r) {
        if (!isValid(r) || isNaN(r.dom)) return;
        if (r.price < lo || r.price > hi) return;
        rowsUsed++;
        var a = groups.get(r.place); if (!a) { a = []; groups.set(r.place, a); } a.push(r.dom);
      });
      groups.forEach(function (doms, place) {
        doms.sort(byAsc);
        items.push({ place: place, count: doms.length, median: medianSorted(doms) });
      });
      items.sort(function (a, b) { return a.median - b.median || (a.place < b.place ? -1 : 1); });
    }
    return { lo: lo, hi: hi, rowsUsed: rowsUsed, items: items, shortest: items[0], valid: lo <= hi };
  }

  /* ---------------- Q9: monthly sales for a city and year, all rows ---------------- */

  function q9(data, place, year) {
    var counts = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    var total = 0;
    data.rows.forEach(function (r) {
      if (r.place !== place || r.year !== Number(year) || isNaN(r.month)) return;
      counts[r.month - 1]++;
      total++;
    });
    var peak = -1, peakCount = 0;
    for (var i = 0; i < 12; i++) if (counts[i] > peakCount) { peakCount = counts[i]; peak = i; }
    return { place: place, year: Number(year), months: counts, total: total, peakMonth: peak, peakCount: peakCount };
  }

  /* ---------------- Q10: median distance to campus under conditions ---------------- */

  function q10(data, uni, maxBudget, minBeds) {
    var budget = Math.min(Number(maxBudget) || 0, PRICE_HIGH);
    var minBed = Number(minBeds) || 0;
    var miles = [];
    data.rows.forEach(function (r) {
      if (!isValid(r) || r.uni !== uni) return;
      if (r.price > budget) return;
      if (!(r.beds >= minBed)) return;
      if (isNaN(r.miles)) return;
      miles.push(r.miles);
    });
    miles.sort(byAsc);
    return {
      uni: uni, budget: budget, minBeds: minBed, count: miles.length,
      median: miles.length ? medianSorted(miles) : NaN,
      values: miles
    };
  }

  /* ---------------- Insights: the price rule, before and after ---------------- */

  function insight(data) {
    var all = q2(data), both = q3(data), valid = q1(data);
    var meanValid = new Map(), medianValid = new Map();
    both.items.forEach(function (it) { meanValid.set(it.place, it.meanValid); });
    valid.items.forEach(function (it) { medianValid.set(it.place, it.median); });

    var items = all.items.map(function (it) {
      var mv = meanValid.has(it.place) ? meanValid.get(it.place) : it.mean;
      var mdv = medianValid.has(it.place) ? medianValid.get(it.place) : it.median;
      return {
        place: it.place,
        meanAll: it.mean, meanValid: mv,
        medianAll: it.median, medianValid: mdv,
        delta: mv - it.mean
      };
    });
    items.sort(function (a, b) { return a.delta - b.delta || (a.place < b.place ? -1 : 1); });
    return { items: items };
  }

  /* ---------------- DOM helpers ---------------- */

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function clear(node) { node.textContent = ''; }
  var NS = 'http://www.w3.org/2000/svg';
  function svgEl(tag, attrs, text) {
    var n = document.createElementNS(NS, tag);
    if (attrs) for (var k in attrs) if (attrs[k] != null) n.setAttribute(k, attrs[k]);
    if (text != null) n.textContent = text;
    return n;
  }
  function caption(host, type, hint) {
    var p = el('p', 'caption');
    p.appendChild(el('b', null, type));
    p.appendChild(document.createTextNode(' - ' + hint));
    host.appendChild(p);
  }
  function noData(host, message) {
    clear(host);
    host.appendChild(el('div', 'nodata', message));
  }

  /* Sort direction icon: two chevrons, the active one filled with the accent colour. */
  function sortIcon(dir) {
    var s = svgEl('svg', {
      class: 'sort-icon', viewBox: '0 0 10 16', width: '10', height: '16',
      'aria-hidden': 'true', focusable: 'false'
    });
    s.appendChild(svgEl('path', { d: 'M5 1.5L8.3 5.4H1.7z', class: dir === 'asc' ? 'on' : null }));
    s.appendChild(svgEl('path', { d: 'M5 14.5L1.7 10.6h6.6z', class: dir === 'desc' ? 'on' : null }));
    return s;
  }

  /* Order rows for display only. The answer a question states never depends on this. */
  function sortItems(items, mode, keyFn, nameKey) {
    var copy = items.slice();
    function byName(a, b) { return a[nameKey] < b[nameKey] ? -1 : a[nameKey] > b[nameKey] ? 1 : 0; }
    if (mode === 'name') {
      copy.sort(byName);
    } else if (mode === 'asc') {
      copy.sort(function (a, b) { return keyFn(a) - keyFn(b) || byName(a, b); });
    } else {
      copy.sort(function (a, b) { return keyFn(b) - keyFn(a) || byName(a, b); });
    }
    return copy;
  }
  function table(host, captionText, headers, rows, opts) {
    var isTop = (opts && opts.isTop) || function () { return false; };
    var wrap = el('div', 'table-wrap');
    var t = el('table');
    var cap = el('caption', null, captionText);
    t.appendChild(cap);
    var thead = el('thead'), trh = el('tr');
    headers.forEach(function (h) {
      trh.appendChild(el('th', h.num ? 'num' : null, h.label));
    });
    thead.appendChild(trh);
    t.appendChild(thead);
    var tbody = el('tbody');
    rows.forEach(function (cells, i) {
      var tr = el('tr', isTop(i) ? 'is-top' : null);
      cells.forEach(function (c, j) {
        tr.appendChild(el('td', headers[j].num ? 'num' : null, c));
      });
      tbody.appendChild(tr);
    });
    t.appendChild(tbody);
    wrap.appendChild(t);
    host.appendChild(wrap);
  }

  /* ---------------- chart: horizontal bars ---------------- */

  function renderBars(host, cfg) {
    var max = 0;
    cfg.items.forEach(function (it) { if (it.value > max) max = it.value; });
    var bars = el('div', 'bars');
    var frag = document.createDocumentFragment();
    cfg.items.forEach(function (it, i) {
      var accent = cfg.accent ? cfg.accent(it, i) : false;
      var row = el('div', 'bar-row' + (accent ? ' is-top' : ''));
      row.setAttribute('role', 'img');
      row.setAttribute('aria-label', it.label + ': ' + it.display + (it.count != null ? ', ' + formatInt(it.count) + ' sales' : ''));
      var lab = el('div', 'bar-label', it.label);
      if (it.count != null) lab.appendChild(el('span', 'bar-n', ' (' + formatInt(it.count) + ')'));
      row.appendChild(lab);
      var track = el('div', 'bar-track');
      var fill = el('div', 'bar-fill fill-single');
      fill.style.width = (max > 0 ? (it.value / max) * 100 : 0).toFixed(2) + '%';
      track.appendChild(fill);
      row.appendChild(track);
      row.appendChild(el('div', 'bar-value', it.display));
      frag.appendChild(row);
    });
    bars.appendChild(frag);
    host.appendChild(bars);
    if (cfg.axis) host.appendChild(el('p', 'axis-note', cfg.axis));
  }

  /* ---------------- chart: dumbbell (Q2) ---------------- */

  function renderDumbbell(host, items, highlightPlace) {
    var W = 920, rowH = 26, top = 26, left = 130, right = 96;
    var H = top + items.length * rowH + 30;
    var maxV = 0, minV = Infinity;
    items.forEach(function (it) {
      if (it.mean > maxV) maxV = it.mean;
      if (it.median > minV) minV = it.median;
      if (it.median > maxV) maxV = it.median;
    });
    if (minV > maxV) minV = 0;
    var x0 = left, x1 = W - right;
    function X(v) { return x0 + (v / maxV) * (x1 - x0); }

    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'chart', role: 'img',
      'aria-label': 'Dumbbell chart of median and mean sale price by city' });

    [0, 0.25, 0.5, 0.75, 1].forEach(function (f) {
      var v = maxV * f, x = X(v);
      svg.appendChild(svgEl('line', { x1: x, y1: top - 10, x2: x, y2: H - 14, class: 'grid' }));
      svg.appendChild(svgEl('text', { x: x, y: top - 14, class: 'tick', 'text-anchor': 'middle' }, formatMoney(v)));
    });

    items.forEach(function (it, i) {
      var y = top + i * rowH + rowH / 2;
      var on = highlightPlace && it.place === highlightPlace;
      svg.appendChild(svgEl('text', {
        x: left - 10, y: y + 4, class: 'lbl', 'text-anchor': 'end',
        'font-weight': on ? 700 : null, fill: on ? 'var(--accent)' : null
      }, it.place));
      svg.appendChild(svgEl('line', { x1: X(it.median), y1: y, x2: X(it.mean), y2: y, class: 'conn' }));
      svg.appendChild(svgEl('circle', { cx: X(it.median), cy: y, r: 3.6, class: 'dot' }));
      svg.appendChild(svgEl('circle', { cx: X(it.mean), cy: y, r: 3.6, class: 'dot2' }));
      svg.appendChild(svgEl('text', {
        x: W - right + 14, y: y + 4, class: 'val',
        fill: on ? 'var(--accent)' : null, 'font-weight': on ? 650 : null
      }, formatPct(it.gap, 1)));
    });

    svg.appendChild(svgEl('text', {
      x: (x0 + x1) / 2, y: H - 6, class: 'axis-title', 'text-anchor': 'middle'
    }, 'Sale price, US dollars'));

    var target = host.querySelector('.legend');
    if (!target) {
      var lg = el('div', 'legend');
      var a = el('span'); a.appendChild(el('i', 'swatch median')); a.appendChild(document.createTextNode('Median'));
      var b = el('span'); b.appendChild(el('i', 'swatch mean')); b.appendChild(document.createTextNode('Mean'));
      lg.appendChild(a); lg.appendChild(b);
      host.appendChild(lg);
    }
    host.appendChild(svg);
  }

  /* ---------------- chart: slope (Q3) ---------------- */

  function renderSlope(host, items) {
    var W = 920, rowH = 26, top = 40, bottom = 18, left = 210, right = 210;
    var n = items.length;
    var H = top + n * rowH + bottom;
    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'chart', role: 'img',
      'aria-label': 'Slope chart of city rank by mean sale price, all rows against valid prices only' });
    var xL = left, xR = W - right;
    function Y(rank) { return top + (rank - 1) * rowH + rowH / 2; }

    svg.appendChild(svgEl('text', { x: xL, y: 20, class: 'tick', 'text-anchor': 'end' }, 'All rows'));
    svg.appendChild(svgEl('text', { x: xR, y: 20, class: 'tick', 'text-anchor': 'start' }, 'Valid prices only'));

    items.forEach(function (it) {
      var changed = it.delta !== 0;
      var stroke = changed ? 'var(--accent)' : 'var(--muted)';
      var width = changed ? 2.4 : 1.2;
      svg.appendChild(svgEl('line', {
        x1: xL, y1: Y(it.rankAll), x2: xR, y2: Y(it.rankValid),
        stroke: stroke, 'stroke-width': width, 'stroke-linecap': 'round',
        opacity: changed ? 1 : 0.5
      }));
      svg.appendChild(svgEl('text', { x: xL - 12, y: Y(it.rankAll) + 4, class: 'lbl', 'text-anchor': 'end' },
        it.rankAll + '. ' + it.place));
      svg.appendChild(svgEl('text', { x: xR + 12, y: Y(it.rankValid) + 4, class: 'lbl' },
        it.rankValid + '. ' + it.place + (changed ? ' (' + (it.delta > 0 ? '+' : '') + it.delta + ')' : '')));
      svg.appendChild(svgEl('circle', { cx: xL, cy: Y(it.rankAll), r: 3, fill: stroke }));
      svg.appendChild(svgEl('circle', { cx: xR, cy: Y(it.rankValid), r: 3, fill: stroke }));
    });
    host.appendChild(svg);
  }

  /* ---------------- chart: diverging bars (Q4) ---------------- */

  function renderDiverging(host, items, axisNote) {
    var maxAbs = 0;
    items.forEach(function (it) { maxAbs = Math.max(maxAbs, Math.abs(it.pct)); });
    if (!maxAbs) maxAbs = 1;
    var wrap = el('div', 'bars');
    items.forEach(function (it) {
      var row = el('div', 'div-row');
      row.setAttribute('role', 'img');
      row.setAttribute('aria-label', it.uni + ': ' + formatPct(it.pct));
      row.appendChild(el('div', 'bar-label', it.uni));
      var track = el('div', 'div-track');
      track.appendChild(el('div', 'div-mid'));
      var fill = el('div', 'div-fill ' + (it.pct >= 0 ? 'up' : 'down'));
      var pctOfHalf = (Math.abs(it.pct) / maxAbs) * 50;
      if (it.pct >= 0) { fill.style.left = '50%'; } else { fill.style.right = '50%'; }
      fill.style.width = pctOfHalf + '%';
      track.appendChild(fill);
      row.appendChild(track);
      row.appendChild(el('div', 'bar-value', formatPct(it.pct)));
      wrap.appendChild(row);
    });
    host.appendChild(wrap);
    if (axisNote) host.appendChild(el('p', 'axis-note', axisNote));
  }

  /* ---------------- chart: box plot (Q5) ---------------- */

  function renderBoxPlot(host, items, highlight) {
    var W = 920, rowH = 30, top = 34, left = 210, right = 76;
    var H = top + items.length * rowH + 32;
    var maxV = 0;
    items.forEach(function (it) { maxV = Math.max(maxV, it.whiskHi); });
    if (!maxV) maxV = 1;
    var x0 = left, x1 = W - right;
    function X(v) { return x0 + (v / maxV) * (x1 - x0); }

    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'chart', role: 'img',
      'aria-label': 'Box plot of days on market by campus area' });

    [0, 0.25, 0.5, 0.75, 1].forEach(function (f) {
      var v = maxV * f, x = X(v);
      svg.appendChild(svgEl('line', { x1: x, y1: top - 8, x2: x, y2: H - 12, class: 'grid' }));
      svg.appendChild(svgEl('text', { x: x, y: top - 12, class: 'tick', 'text-anchor': 'middle' }, Math.round(v) + ' d'));
    });

    items.forEach(function (it, i) {
      var y = top + i * rowH + rowH / 2, bh = 12;
      var on = highlight && it.uni === highlight;
      svg.appendChild(svgEl('text', {
        x: left - 10, y: y + 4, class: 'lbl', 'text-anchor': 'end',
        'font-weight': on ? 700 : null, fill: on ? 'var(--accent)' : null
      }, it.uni));
      svg.appendChild(svgEl('line', { x1: X(it.whiskLo), y1: y, x2: X(it.whiskHi), y2: y, stroke: 'var(--muted)', 'stroke-width': 1 }));
      svg.appendChild(svgEl('line', { x1: X(it.whiskLo), y1: y - 5, x2: X(it.whiskLo), y2: y + 5, stroke: 'var(--muted)', 'stroke-width': 1 }));
      svg.appendChild(svgEl('line', { x1: X(it.whiskHi), y1: y - 5, x2: X(it.whiskHi), y2: y + 5, stroke: 'var(--muted)', 'stroke-width': 1 }));
      svg.appendChild(svgEl('rect', {
        x: X(it.q1), y: y - bh / 2, width: Math.max(1, X(it.q3) - X(it.q1)), height: bh,
        fill: on ? 'var(--accent)' : 'var(--bar)', opacity: on ? 0.45 : 0.35, rx: 2
      }));
      svg.appendChild(svgEl('line', {
        x1: X(it.median), y1: y - bh / 2, x2: X(it.median), y2: y + bh / 2,
        stroke: on ? 'var(--accent)' : 'var(--bar)', 'stroke-width': 2.4
      }));
      svg.appendChild(svgEl('text', {
        x: W - right + 10, y: y + 4, class: 'val',
        fill: on ? 'var(--accent)' : null, 'font-weight': on ? 650 : null
      }, formatDays(it.median)));
    });

    svg.appendChild(svgEl('text', {
      x: (x0 + x1) / 2, y: H - 6, class: 'axis-title', 'text-anchor': 'middle'
    }, 'Days on market, from listing to contract'));

    host.appendChild(svg);
    host.appendChild(el('p', 'caption', 'Box: interquartile range. Line: median. Whiskers stop at the most extreme sale within 1.5 times the interquartile range, so the slowest few sales are not drawn.'));
  }

  /* ---------------- chart: columns (Q9) ---------------- */

  function renderColumns(host, res) {
    var W = 920, H = 330, left = 56, right = 20, top = 30, bottom = 60;
    var x0 = left, x1 = W - right, y0 = top, y1 = H - bottom;
    var maxV = Math.max.apply(null, res.months);
    if (!maxV) maxV = 1;
    var slot = (x1 - x0) / 12;
    var bw = slot * 0.62;
    function Y(v) { return y1 - (v / maxV) * (y1 - y0); }

    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'chart', role: 'img',
      'aria-label': 'Column chart of sales per month for ' + res.place + ' in ' + res.year });

    [0, 0.5, 1].forEach(function (f) {
      var v = maxV * f;
      svg.appendChild(svgEl('line', { x1: x0, y1: Y(v), x2: x1, y2: Y(v), class: 'grid' }));
      svg.appendChild(svgEl('text', { x: x0 - 8, y: Y(v) + 4, class: 'tick', 'text-anchor': 'end' }, Math.round(v)));
    });

    for (var m = 0; m < 12; m++) {
      var cx = x0 + slot * m + slot / 2;
      var topY = Y(res.months[m]);
      var peak = m === res.peakMonth;
      svg.appendChild(svgEl('rect', {
        x: cx - bw / 2, y: topY, width: bw, height: Math.max(0, y1 - topY),
        fill: peak ? 'var(--accent)' : 'var(--bar)', opacity: peak ? 1 : 0.5, rx: 2
      }));
      svg.appendChild(svgEl('text', {
        x: cx, y: topY - 7, class: 'val' + (peak ? ' peak' : ''), 'text-anchor': 'middle'
      }, res.months[m]));
      svg.appendChild(svgEl('text', {
        x: cx, y: y1 + 18, class: 'tick' + (peak ? ' peak' : ''), 'text-anchor': 'middle'
      }, MONTHS[m]));
    }

    svg.appendChild(svgEl('line', { x1: x0, y1: y1, x2: x1, y2: y1, class: 'axis' }));
    svg.appendChild(svgEl('text', { x: (x0 + x1) / 2, y: H - 10, class: 'tick', 'text-anchor': 'middle' },
      'Month of sale, ' + res.year));

    host.appendChild(svg);
  }

  /* ---------------- chart: histogram (Q10) ---------------- */

  function renderHistogram(host, res) {
    if (!res.values.length) { noData(host, 'No sales match these settings.'); return; }
    var maxMiles = res.values[res.values.length - 1];
    var binWidth = 0.5;
    var binCount = Math.max(1, Math.ceil(maxMiles / binWidth));
    var counts = new Array(binCount).fill(0);
    res.values.forEach(function (v) {
      var i = Math.min(binCount - 1, Math.floor(v / binWidth));
      counts[i]++;
    });
    var W = 920, H = 300, left = 52, right = 20, top = 26, bottom = 46;
    var x0 = left, x1 = W - right, y0 = top, y1 = H - bottom;
    var maxC = Math.max.apply(null, counts);
    var bw = (x1 - x0) / binCount;

    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'chart', role: 'img',
      'aria-label': 'Histogram of distance to campus for the sales that match' });

    counts.forEach(function (c, i) {
      var h = (c / maxC) * (y1 - y0);
      svg.appendChild(svgEl('rect', {
        x: x0 + i * bw + 1, y: y1 - h, width: Math.max(1, bw - 2), height: h,
        fill: 'var(--bar)', opacity: 0.75, rx: 1
      }));
      if (c) svg.appendChild(svgEl('text', { x: x0 + i * bw + bw / 2, y: y1 - h - 5, class: 'val', 'text-anchor': 'middle' }, c));
    });

    var medX = x0 + (res.median / maxMiles) * (x1 - x0);
    svg.appendChild(svgEl('line', { x1: medX, y1: y0 - 6, x2: medX, y2: y1, stroke: 'var(--accent)', 'stroke-width': 2, 'stroke-dasharray': '5 4' }));
    svg.appendChild(svgEl('text', { x: medX + 6, y: y0 - 10, class: 'lbl', fill: 'var(--accent)' }, 'median ' + formatMiles(res.median)));

    [0, 0.25, 0.5, 0.75, 1].forEach(function (f) {
      var miles = maxMiles * f, x = x0 + f * (x1 - x0);
      svg.appendChild(svgEl('text', { x: x, y: y1 + 18, class: 'tick', 'text-anchor': 'middle' }, miles.toFixed(1)));
    });
    svg.appendChild(svgEl('text', { x: (x0 + x1) / 2, y: H - 6, class: 'tick', 'text-anchor': 'middle' }, 'Straight-line miles to campus'));
    svg.appendChild(svgEl('line', { x1: x0, y1: y1, x2: x1, y2: y1, class: 'axis' }));

    host.appendChild(svg);
    host.appendChild(el('p', 'caption', 'Bins are 0.5 miles wide. The dashed line marks the median.'));
  }

  /* ---------------- chart: dumbbell of the mean, all rows against valid prices (Insights) ---------------- */

  function renderMeanShift(host, items) {
    var W = 920, rowH = 26, top = 34, left = 150, right = 118;
    var H = top + items.length * rowH + 32;
    var maxV = 0;
    items.forEach(function (it) { maxV = Math.max(maxV, it.meanAll, it.meanValid); });
    if (!maxV) maxV = 1;
    var x0 = left, x1 = W - right;
    function X(v) { return x0 + (v / maxV) * (x1 - x0); }

    var lg = el('div', 'legend');
    var s1 = el('span'); s1.appendChild(el('i', 'swatch mean')); s1.appendChild(document.createTextNode('Mean, all rows'));
    var s2 = el('span'); s2.appendChild(el('i', 'swatch median')); s2.appendChild(document.createTextNode('Mean, valid prices only'));
    lg.appendChild(s1); lg.appendChild(s2);
    host.appendChild(lg);

    var svg = svgEl('svg', { viewBox: '0 0 ' + W + ' ' + H, class: 'chart', role: 'img',
      'aria-label': 'Dumbbell chart of mean sale price by city, all rows against valid prices only' });

    [0, 0.25, 0.5, 0.75, 1].forEach(function (f) {
      var v = maxV * f, x = X(v);
      svg.appendChild(svgEl('line', { x1: x, y1: top - 10, x2: x, y2: H - 16, class: 'grid' }));
      svg.appendChild(svgEl('text', { x: x, y: top - 14, class: 'tick', 'text-anchor': 'middle' }, formatMoney(v)));
    });

    items.forEach(function (it, i) {
      var y = top + i * rowH + rowH / 2;
      var moved = Math.abs(it.delta) >= 0.5;
      svg.appendChild(svgEl('text', {
        x: left - 10, y: y + 4, class: 'lbl', 'text-anchor': 'end',
        'font-weight': moved ? 650 : null
      }, it.place));
      svg.appendChild(svgEl('line', { x1: X(it.meanValid), y1: y, x2: X(it.meanAll), y2: y, class: 'conn' }));
      svg.appendChild(svgEl('circle', { cx: X(it.meanValid), cy: y, r: 3.4, class: 'dot' }));
      svg.appendChild(svgEl('circle', { cx: X(it.meanAll), cy: y, r: 3.4, class: 'dot2' }));
      svg.appendChild(svgEl('text', {
        x: W - right + 14, y: y + 4, class: 'val',
        'font-weight': moved ? 650 : null
      }, signedMoney(it.delta)));
    });

    svg.appendChild(svgEl('text', {
      x: (x0 + x1) / 2, y: H - 6, class: 'axis-title', 'text-anchor': 'middle'
    }, 'Mean sale price, US dollars'));

    host.appendChild(svg);
  }

  /* ---------------- renderers ---------------- */

  var R = {};

  R.q1 = function (data) {
    var res = q1(data), host = document.getElementById('q1-viz');
    var ans = document.getElementById('q1-answer');
    clear(ans);
    var s = el('span');
    s.appendChild(el('strong', null, res.best.place));
    s.appendChild(document.createTextNode(
      ' has the highest median sale price: ' + formatMoney(res.best.median) + ', from ' +
      formatInt(res.best.count) + ' sales with valid prices. The next highest is ' + res.second.place +
      ' at ' + formatMoney(res.second.median) + ', from ' + formatInt(res.second.count) + ' sales.'));
    ans.appendChild(s);

    var selected = document.getElementById('q1-sort');
    var mode = selected ? selected.value : 'desc';
    var items = sortItems(res.items, mode, function (it) { return it.median; }, 'place');
    var order = mode === 'name' ? ', in city order' : (mode === 'asc' ? ', lowest first' : ', highest first');

    clear(host);
    caption(host, 'Bar chart', 'median sale price of every city' + order);
    renderBars(host, {
      accent: function (it) { return it.label === res.best.place; },
      axis: 'Bar length: median sale price, US dollars',
      items: items.map(function (it) {
        return { label: it.place, value: it.median, display: formatMoney(it.median) };
      })
    });
    table(host, 'Median sale price of every city, valid prices only',
      [{ label: 'City' }, { label: 'Valid sales', num: true }, { label: 'Median sale price', num: true }],
      items.map(function (it) { return [it.place, formatInt(it.count), formatMoney(it.median)]; }),
      { isTop: function (i) { return items[i].place === res.best.place; } });
  };

  R.q2 = function (data) {
    var res = q2(data), host = document.getElementById('q2-viz');
    var ans = document.getElementById('q2-answer');
    var top = res.best;
    clear(ans);
    var s = el('span');
    s.appendChild(el('strong', null, top.place));
    s.appendChild(document.createTextNode(
      ' has the largest gap: a mean of ' + formatMoney(top.mean) + ' against a median of ' +
      formatMoney(top.median) + ', so the mean sits ' + top.gap.toFixed(1) + '% above the median.'));
    ans.appendChild(s);
    if (top.aboveCap > 0) {
      ans.appendChild(document.createTextNode(
        ' ' + top.aboveCap + ' of its ' + formatInt(top.count) + ' sales are above $5,000,000, and the largest, ' +
        formatMoney(top.max) + ', is about ' + formatInt(Math.round(top.max / top.median)) +
        ' times the median; removing that one sale would lower the mean by about ' +
        formatMoney(top.meanDropFromMax) + ' and leave the median unchanged.'));
    }

    var selected = document.getElementById('q2-sort');
    var mode = selected ? selected.value : 'desc';
    var items = sortItems(res.items, mode, function (it) { return it.gap; }, 'place');
    var order = mode === 'name' ? ', in city order' : (mode === 'asc' ? ', smallest gap first' : ', largest gap first');

    clear(host);
    caption(host, 'Dumbbell chart', 'median and mean of every city, all rows' + order);
    host.appendChild(el('div', 'legend'));
    renderDumbbell(host, items, res.best.place);
    table(host, 'Mean and median of every city, all rows',
      [{ label: 'City' }, { label: 'Sales', num: true }, { label: 'Mean', num: true },
       { label: 'Median', num: true }, { label: 'Mean above median', num: true }],
      items.map(function (it) {
        return [it.place, formatInt(it.count), formatMoney(it.mean), formatMoney(it.median), formatPct(it.gap, 1)];
      }), { isTop: function (i) { return items[i].place === res.best.place; } });
  };

  R.q3 = function (data) {
    var res = q3(data), host = document.getElementById('q3-viz');
    var ans = document.getElementById('q3-answer');
    clear(ans);
    if (!res.changed.length) {
      ans.appendChild(document.createTextNode('No city changes rank when sales above $5,000,000 and below $10,000 are removed.'));
    } else {
      var s = el('span');
      s.appendChild(document.createTextNode(res.changed.length + (res.changed.length === 1 ? ' city changes' : ' cities change') + ' rank: '));
      res.changed.forEach(function (it, i) {
        if (i) s.appendChild(document.createTextNode('; '));
        s.appendChild(el('strong', null, it.place));
        s.appendChild(document.createTextNode(' moves from #' + it.rankAll + ' to #' + it.rankValid +
          ' (' + (it.delta > 0 ? '+' : '') + it.delta + ')'));
      });
      s.appendChild(document.createTextNode('.'));
      ans.appendChild(s);
      ans.appendChild(document.createTextNode(' Every other city keeps its position.'));
    }

    clear(host);
    caption(host, 'Slope chart', 'rank by mean sale price, all rows on the left, valid prices only on the right');
    renderSlope(host, res.items);
    table(host, 'Rank by mean sale price, both definitions',
      [{ label: 'City' }, { label: 'Mean, all rows', num: true }, { label: 'Rank', num: true },
       { label: 'Mean, valid prices', num: true }, { label: 'Rank', num: true }, { label: 'Change', num: true }],
      res.items.map(function (it) {
        return [it.place, formatMoney(it.meanAll), it.rankAll, formatMoney(it.meanValid), it.rankValid,
          it.delta === 0 ? 'no change' : ((it.delta > 0 ? '+' : '') + it.delta)];
      }), {});
  };

  R.q4 = function (data) {
    var res = q4(data), host = document.getElementById('q4-viz');
    var ans = document.getElementById('q4-answer');
    clear(ans);
    var s = el('span');
    s.appendChild(el('strong', null, res.biggest.uni));
    s.appendChild(document.createTextNode(' had the largest increase, ' + formatPct(res.biggest.pct) +
      ', from a median of ' + formatMoney(res.biggest.m24) + ' in 2024 to ' + formatMoney(res.biggest.m25) + ' in 2025.'));
    ans.appendChild(s);
    if (res.decreases.length) {
      ans.appendChild(document.createTextNode(' ' + (res.decreases.length === 1 ? 'One campus area decreased' : res.decreases.length + ' campus areas decreased') + ': ' +
        res.decreases.map(function (d) { return d.uni + ' (' + formatPct(d.pct) + ')'; }).join(', ') + '.'));
    } else {
      ans.appendChild(document.createTextNode(' No campus area decreased.'));
    }

    var selected = document.getElementById('q4-sort');
    var mode = selected ? selected.value : 'desc';
    var items = sortItems(res.items, mode, function (it) { return it.pct; }, 'uni');
    var order = mode === 'name' ? ', in campus order' : (mode === 'asc' ? ', largest decrease first' : ', largest increase first');

    clear(host);
    caption(host, 'Diverging bar chart', 'percent change in median sale price, 2024 to 2025' + order);
    renderDiverging(host, items, 'Bar length: percent change in median sale price, 2024 to 2025');
    table(host, 'Percent change in median sale price, 2024 to 2025',
      [{ label: 'Campus area' }, { label: 'Median 2024', num: true }, { label: 'Sales 2024', num: true },
       { label: 'Median 2025', num: true }, { label: 'Sales 2025', num: true }, { label: 'Change', num: true }],
      items.map(function (it) {
        return [it.uni, formatMoney(it.m24), formatInt(it.n24), formatMoney(it.m25), formatInt(it.n25), formatPct(it.pct)];
      }), { isTop: function () { return false; } });
  };

  R.q5 = function (data) {
    var res = q5(data), host = document.getElementById('q5-viz');
    var ans = document.getElementById('q5-answer');
    clear(ans);
    var s = el('span');
    s.appendChild(document.createTextNode('The slowest campus area is '));
    s.appendChild(el('strong', null, res.slowest.uni));
    s.appendChild(document.createTextNode(' with a median of ' + formatDays(res.slowest.median) +
      ', and the fastest is ' + res.fastest.uni + ' at ' + formatDays(res.fastest.median) + '.'));
    ans.appendChild(s);

    var picked = document.getElementById('q5-highlight');
    var highlight = picked ? picked.value : '';

    clear(host);
    caption(host, 'Box plot', 'days on market for every campus area, sorted by median');
    renderBoxPlot(host, res.items, highlight);
    table(host, 'Days on market by campus area',
      [{ label: 'Campus area' }, { label: 'Sales with both dates', num: true }, { label: 'Median days', num: true }],
      res.items.map(function (it) { return [it.uni, formatInt(it.count), formatDays(it.median)]; }),
      { isTop: function (i) { return !!highlight && res.items[i].uni === highlight; } });
  };

  R.q6 = function (data) {
    var res = q6(data), host = document.getElementById('q6-viz');
    var ans = document.getElementById('q6-answer');
    clear(ans);
    var s = el('span');
    s.appendChild(document.createTextNode('The highest tax burden is '));
    s.appendChild(el('strong', null, res.highest.uni));
    s.appendChild(document.createTextNode(' at ' + res.highest.pct.toFixed(3) + '% of sale price, and the lowest is ' +
      res.lowest.uni + ' at ' + res.lowest.pct.toFixed(3) + '%.'));
    ans.appendChild(s);

    var picked = document.getElementById('q6-highlight');
    var highlight = picked ? picked.value : '';

    clear(host);
    caption(host, 'Bar chart', 'total annual tax divided by total sale price, per campus area');
    renderBars(host, {
      accent: function (it) {
        return highlight ? it.label === highlight : it.label === res.highest.uni;
      },
      axis: 'Bar length: total annual tax as a percent of total sale price',
      items: res.items.map(function (it) {
        return { label: it.uni, value: it.pct, display: it.pct.toFixed(2) + '%' };
      })
    });
    table(host, 'Property tax as a percent of sale price',
      [{ label: 'Campus area' }, { label: 'Sales used', num: true }, { label: 'Total tax', num: true },
       { label: 'Total sale price', num: true }, { label: 'Tax as % of price', num: true }],
      res.items.map(function (it) {
        return [it.uni, formatInt(it.count), formatMoney(it.tax), formatMoney(it.price), it.pct.toFixed(3) + '%'];
      }), { isTop: function (i) { return highlight ? res.items[i].uni === highlight : i === 0; } });
  };

  R.q7 = function (data) {
    var beds = Number(document.getElementById('q7-beds').value);
    var res = q7(data, beds);
    var host = document.getElementById('q7-viz'), ans = document.getElementById('q7-answer');
    clear(host); clear(ans);
    if (!res.items.length) {
      ans.textContent = 'No city has a sale with exactly ' + beds + ' bedrooms at a valid price.';
      noData(host, 'No sales match these settings.');
      return;
    }
    var s = el('span');
    s.appendChild(el('strong', null, res.lowest.place));
    s.appendChild(document.createTextNode(' has the lowest median sale price for exactly ' + beds +
      ' bedrooms: ' + formatMoney(res.lowest.median) + ', from ' + formatInt(res.lowest.count) + ' sales. ' +
      res.citiesWithSales + ' cities have at least one such sale.'));
    ans.appendChild(s);

    caption(host, 'Bar chart', 'median sale price by city, exactly ' + beds + ' bedrooms, lowest first');
    renderBars(host, {
      accent: function (it, i) { return i === 0; },
      axis: 'Bar length: median sale price, US dollars',
      items: res.items.map(function (it) {
        return { label: it.place, value: it.median, display: formatMoney(it.median), count: it.count };
      })
    });
    table(host, 'Every city, exactly ' + beds + ' bedrooms',
      [{ label: 'City' }, { label: 'Sales', num: true }, { label: 'Median sale price', num: true }],
      res.items.map(function (it) { return [it.place, formatInt(it.count), formatMoney(it.median)]; }),
      { isTop: function (i) { return i === 0; } });
  };

  R.q8 = function (data) {
    var lo = Number(document.getElementById('q8-min').value);
    var hi = Number(document.getElementById('q8-max').value);
    var res = q8(data, lo, hi);
    var host = document.getElementById('q8-viz'), ans = document.getElementById('q8-answer');
    clear(host); clear(ans);

    if (!res.valid) {
      ans.textContent = 'The highest price is below the lowest price, so no sale can match. Prices are clamped to $10,000 to $5,000,000.';
      noData(host, 'No sales match these settings.');
      return;
    }
    if (!res.items.length) {
      ans.textContent = 'No sale with both dates falls between ' + formatMoney(res.lo) + ' and ' + formatMoney(res.hi) + '.';
      noData(host, 'No sales match these settings.');
      return;
    }
    var s = el('span');
    s.appendChild(el('strong', null, res.shortest.place));
    s.appendChild(document.createTextNode(' has the shortest median days on market, ' + formatDays(res.shortest.median) +
      ' from ' + formatInt(res.shortest.count) + ' sales, for prices from ' + formatMoney(res.lo) + ' to ' +
      formatMoney(res.hi) + ' inclusive. ' + formatInt(res.rowsUsed) + ' sales fall in that range and ' +
      res.items.length + ' cities have at least one.'));
    ans.appendChild(s);

    caption(host, 'Bar chart', 'median days on market by city, shortest first');
    renderBars(host, {
      accent: function (it, i) { return i === 0; },
      axis: 'Bar length: median days on market',
      items: res.items.map(function (it) {
        return { label: it.place, value: it.median, display: formatDays(it.median), count: it.count };
      })
    });
    table(host, 'Every city, prices from ' + formatMoney(res.lo) + ' to ' + formatMoney(res.hi),
      [{ label: 'City' }, { label: 'Sales used', num: true }, { label: 'Median days on market', num: true }],
      res.items.map(function (it) { return [it.place, formatInt(it.count), formatDays(it.median)]; }),
      { isTop: function (i) { return i === 0; } });
  };

  R.q9 = function (data) {
    var place = document.getElementById('q9-city').value;
    var year = Number(document.getElementById('q9-year').value);
    var res = q9(data, place, year);
    var host = document.getElementById('q9-viz'), ans = document.getElementById('q9-answer');
    clear(host); clear(ans);

    if (!res.total) {
      ans.textContent = 'No sale with a recorded sale date for ' + place + ' in ' + year + '.';
      noData(host, 'No sales match these settings.');
      return;
    }
    var s = el('span');
    s.appendChild(document.createTextNode(place + ' recorded ' + formatInt(res.total) + ' sales in ' + year +
      '. The busiest month was '));
    s.appendChild(el('strong', null, MONTHS[res.peakMonth] + ' with ' + formatInt(res.peakCount)));
    s.appendChild(document.createTextNode(', and the quietest was ' +
      MONTHS[res.months.indexOf(Math.min.apply(null, res.months))] + ' with ' +
      formatInt(Math.min.apply(null, res.months)) + '.'));
    ans.appendChild(s);

    caption(host, 'Column chart', 'sales recorded each month in ' + place + ', ' + year + ', busiest month highlighted');
    renderColumns(host, res);

    var details = el('details', 'table-details');
    details.appendChild(el('summary', null, 'View these numbers as a table'));
    table(details, 'Sales per month, ' + place + ' ' + year,
      [{ label: 'Month' }, { label: 'Sales', num: true }],
      res.months.map(function (c, i) { return [MONTHS[i], formatInt(c)]; }),
      { isTop: function (i) { return i === res.peakMonth; } });
    host.appendChild(details);
  };

  R.q10 = function (data) {
    var uni = document.getElementById('q10-uni').value;
    var budget = Number(document.getElementById('q10-budget').value);
    var beds = Number(document.getElementById('q10-beds').value);
    var res = q10(data, uni, budget, beds);
    var host = document.getElementById('q10-viz'), ans = document.getElementById('q10-answer');
    clear(host); clear(ans);

    if (!res.count) {
      ans.textContent = 'No sale in ' + uni + ' meets a budget of ' + formatMoney(res.budget) +
        ' and at least ' + res.minBeds + ' bedrooms.';
      noData(host, 'No sales match these settings.');
      return;
    }
    var s = el('span');
    s.appendChild(document.createTextNode(formatInt(res.count) + ' sales in ' + uni + ' sold for at most ' +
      formatMoney(res.budget) + ' with at least ' + res.minBeds + ' bedrooms. Their '));
    s.appendChild(el('strong', null, 'median distance to campus is ' + formatMiles(res.median)));
    s.appendChild(document.createTextNode(' (straight-line miles).'));
    ans.appendChild(s);

    caption(host, 'Histogram', 'distance to campus for the ' + formatInt(res.count) + ' sales that match');
    renderHistogram(host, res);
  };

  R.insights = function (data) {
    var res = insight(data);
    var host = document.getElementById('p1-viz');
    clear(host);
    caption(host, 'Dumbbell chart', 'mean sale price by city, all rows against valid prices only, biggest change first');
    renderMeanShift(host, res.items);
    table(host, 'Mean and median sale price, before and after the price rule',
      [{ label: 'City' }, { label: 'Mean, all rows', num: true }, { label: 'Mean, valid prices', num: true },
       { label: 'Change in mean', num: true }, { label: 'Median, all rows', num: true },
       { label: 'Median, valid prices', num: true }],
      res.items.map(function (it) {
        return [it.place, formatMoney(it.meanAll), formatMoney(it.meanValid), signedMoney(it.delta),
          formatMoney(it.medianAll), formatMoney(it.medianValid)];
      }),
      { isTop: function () { return false; } });
  };

  /* ---------------- Explore: filters, map, comparison, sortable table ---------------- */

  var EXPLORE = {
    filters: {
      area: '', city: '', year: '', beds: '',
      pmin: null, pmax: null, ybmin: null, ybmax: null,
      garage: 'any', basement: 'any', fireplace: 'any'
    },
    ybActive: false,
    cmpA: '',
    cmpB: '',
    sortKey: 'medianPrice',
    sortDir: 'desc'
  };

  function exploreMatches(r, f, ybActive) {
    if (!isValid(r)) return false;
    if (f.area && r.uni !== f.area) return false;
    if (f.city && r.place !== f.city) return false;
    if (f.year !== '' && r.year !== Number(f.year)) return false;
    if (f.beds !== '' && r.beds !== Number(f.beds)) return false;
    if (f.pmin != null && r.price < f.pmin) return false;
    if (f.pmax != null && r.price > f.pmax) return false;
    if (ybActive) {
      if (f.ybmin != null && !(r.yearBuilt >= f.ybmin)) return false;
      if (f.ybmax != null && !(r.yearBuilt <= f.ybmax)) return false;
    }
    if (f.garage !== 'any' && r.garage !== f.garage) return false;
    if (f.basement !== 'any' && r.basement !== f.basement) return false;
    if (f.fireplace !== 'any' && r.fireplace !== f.fireplace) return false;
    return true;
  }

  function computeExplore(data, f, ybActive) {
    var matched = [];
    data.rows.forEach(function (r) { if (exploreMatches(r, f, ybActive)) matched.push(r); });

    var byCity = new Map();
    matched.forEach(function (r) {
      var g = byCity.get(r.place);
      if (!g) { g = { place: r.place, uni: r.uni, prices: [], doms: [], miles: [], sqfts: [] }; byCity.set(r.place, g); }
      g.prices.push(r.price);
      if (!isNaN(r.dom)) g.doms.push(r.dom);
      if (!isNaN(r.miles)) g.miles.push(r.miles);
      if (r.sqft > 0) g.sqfts.push(r.sqft);
    });

    var rows = [];
    byCity.forEach(function (g) {
      g.prices.sort(byAsc); g.doms.sort(byAsc); g.miles.sort(byAsc); g.sqfts.sort(byAsc);
      rows.push({
        place: g.place, uni: g.uni, count: g.prices.length,
        medianPrice: medianSorted(g.prices),
        medianDom: g.doms.length ? medianSorted(g.doms) : NaN,
        medianMiles: g.miles.length ? medianSorted(g.miles) : NaN,
        medianSqft: g.sqfts.length ? medianSorted(g.sqfts) : NaN
      });
    });

    var prices = matched.map(function (r) { return r.price; }).sort(byAsc);
    var doms = matched.filter(function (r) { return !isNaN(r.dom); }).map(function (r) { return r.dom; }).sort(byAsc);
    var miles = matched.filter(function (r) { return !isNaN(r.miles); }).map(function (r) { return r.miles; }).sort(byAsc);

    return {
      total: matched.length,
      cityCount: rows.length,
      medianPrice: prices.length ? medianSorted(prices) : NaN,
      medianDom: doms.length ? medianSorted(doms) : NaN,
      medianMiles: miles.length ? medianSorted(miles) : NaN,
      rows: rows
    };
  }

  function readFilters() {
    var f = EXPLORE.filters;
    var g = function (id) { var n = document.getElementById(id); return n ? n.value : ''; };
    f.area = g('f-area');
    f.city = g('f-city');
    f.year = g('f-year');
    f.beds = g('f-beds');
    f.garage = g('f-garage') || 'any';
    f.basement = g('f-basement') || 'any';
    f.fireplace = g('f-fireplace') || 'any';
    var pmin = g('f-pmin'), pmax = g('f-pmax');
    f.pmin = pmin === '' ? null : Number(pmin);
    f.pmax = pmax === '' ? null : Number(pmax);
    var ybmin = g('f-ybmin'), ybmax = g('f-ybmax');
    f.ybmin = ybmin === '' ? null : Number(ybmin);
    f.ybmax = ybmax === '' ? null : Number(ybmax);
    var b = DATA.yearBounds;
    EXPLORE.ybActive = (f.ybmin != null && f.ybmin > b.min) || (f.ybmax != null && f.ybmax < b.max);
    var out = document.getElementById('f-yb-out');
    if (out) out.textContent = (f.ybmin == null ? b.min : f.ybmin) + ' to ' + (f.ybmax == null ? b.max : f.ybmax);
    return f;
  }

  function syncURL(f) {
    var parts = [];
    function add(k, v) {
      if (v === '' || v == null || v === 'any') return;
      parts.push(k + '=' + encodeURIComponent(v));
    }
    add('area', f.area); add('city', f.city); add('year', f.year); add('beds', f.beds);
    add('pmin', f.pmin); add('pmax', f.pmax);
    var b = DATA.yearBounds;
    if (f.ybmin != null && f.ybmin > b.min) add('ybmin', f.ybmin);
    if (f.ybmax != null && f.ybmax < b.max) add('ybmax', f.ybmax);
    add('garage', f.garage); add('basement', f.basement); add('fireplace', f.fireplace);
    add('cmpA', EXPLORE.cmpA); add('cmpB', EXPLORE.cmpB);
    var url = location.pathname + (parts.length ? '?' + parts.join('&') : '');
    try { history.replaceState(null, '', url); } catch (e) { /* sandboxed or file URL */ }
  }

  function renderKeynums(res) {
    var host = document.getElementById('keynums');
    if (!host) return;
    clear(host);
    var items = [
      ['Qualifying sales', formatInt(res.total)],
      ['Median sale price', res.total ? formatMoney(res.medianPrice) : 'no sale'],
      ['Median days on market', !isNaN(res.medianDom) ? formatDays(res.medianDom) : 'n/a'],
      ['Median miles to campus', !isNaN(res.medianMiles) ? formatMiles(res.medianMiles) : 'n/a'],
      ['Cities with a sale', formatInt(res.cityCount)]
    ];
    items.forEach(function (it) {
      var d = el('div');
      d.appendChild(el('span', null, it[0]));
      d.appendChild(el('strong', null, it[1]));
      host.appendChild(d);
    });
  }

  function renderMap(data, f) {
    var host = document.getElementById('map');
    if (!host) return;
    clear(host);
    var pts = data.cityPoints;
    if (!pts.length) return;

    var lats = pts.map(function (p) { return p.lat; });
    var lons = pts.map(function (p) { return p.lon; });
    var minLat = Math.min.apply(null, lats), maxLat = Math.max.apply(null, lats);
    var minLon = Math.min.apply(null, lons), maxLon = Math.max.apply(null, lons);
    var padLat = (maxLat - minLat) * 0.12 || 0.5;
    var padLon = (maxLon - minLon) * 0.12 || 0.5;
    var W = 760, H = 420, pad = 34;
    function X(lon) { return pad + ((lon - (minLon - padLon)) / ((maxLon + padLon) - (minLon - padLon))) * (W - pad * 2); }
    function Y(lat) { return H - pad - ((lat - (minLat - padLat)) / ((maxLat + padLat) - (minLat - padLat))) * (H - pad * 2); }

    var svg = svgEl('svg', {
      viewBox: '0 0 ' + W + ' ' + H, class: 'chart', role: 'img',
      'aria-label': 'Map of the eighteen city locations, placed at the median latitude and longitude of their sales'
    });
    svg.appendChild(svgEl('rect', { x: 1, y: 1, width: W - 2, height: H - 2, rx: 6, class: 'frame' }));

    [0.25, 0.5, 0.75].forEach(function (k) {
      svg.appendChild(svgEl('line', { x1: pad + (W - pad * 2) * k, y1: pad, x2: pad + (W - pad * 2) * k, y2: H - pad, class: 'grid' }));
      svg.appendChild(svgEl('line', { x1: pad, y1: pad + (H - pad * 2) * k, x2: W - pad, y2: pad + (H - pad * 2) * k, class: 'grid' }));
    });

    var placed = [];
    pts.forEach(function (p) {
      var on = f.city === p.place;
      var cx = X(p.lon), cy = Y(p.lat);
      var lx = cx + 9;
      var boxW = p.place.length * 4.9 + 4, boxH = 11;
      var offsets = [0, 12, -12, 24, -24, 36, -36, 48, -48, 60, -60, 72];
      var ly = cy + 3;
      for (var k = 0; k < offsets.length; k++) {
        var cand = cy + 3 + offsets[k];
        var box = { x: lx, y: cand - 9, w: boxW, h: boxH };
        var hit = false;
        for (var j = 0; j < placed.length; j++) {
          var b = placed[j];
          if (!(box.x > b.x + b.w || box.x + box.w < b.x || box.y > b.y + b.h || box.y + box.h < b.y)) { hit = true; break; }
        }
        if (!hit) { ly = cand; placed.push(box); break; }
      }

      var g = svgEl('g', { class: 'city-dot' + (on ? ' is-on' : ''), role: 'button', tabindex: '0',
        'aria-pressed': on ? 'true' : 'false', 'aria-label': p.place + (on ? ', selected' : '') });
      if (Math.abs(ly - (cy + 3)) > 0.5) {
        g.appendChild(svgEl('line', { x1: cx + 5, y1: cy, x2: lx - 2, y2: ly - 3,
          stroke: 'var(--muted)', 'stroke-width': 0.9, opacity: 0.75 }));
      }
      g.appendChild(svgEl('circle', { cx: cx, cy: cy, r: 6 }));
      g.appendChild(svgEl('text', { x: lx, y: ly }, p.place));
      g.addEventListener('click', function () { toggleCity(p.place); });
      g.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleCity(p.place); }
      });
      svg.appendChild(g);
    });

    host.appendChild(svg);
    host.appendChild(el('p', 'caption', 'West to east runs left to right, south to north bottom to top. Select a dot to filter this section to that city, and select it again to clear.'));
  }

  function toggleCity(place) {
    EXPLORE.filters.city = EXPLORE.filters.city === place ? '' : place;
    var sel = document.getElementById('f-city');
    if (sel) sel.value = EXPLORE.filters.city;
    renderExplore();
  }

  function renderCompare(data, f) {
    var host = document.getElementById('cmp-out');
    if (!host) return;
    clear(host);
    var a = EXPLORE.cmpA, b = EXPLORE.cmpB;
    if (!a || !b) { host.appendChild(el('p', 'rule', 'Pick two cities to compare.')); return; }

    var ff = {
      area: '', city: '', year: f.year, beds: f.beds, pmin: f.pmin, pmax: f.pmax,
      ybmin: f.ybmin, ybmax: f.ybmax, garage: f.garage, basement: f.basement, fireplace: f.fireplace
    };
    var res = computeExplore(data, ff, EXPLORE.ybActive);
    var ra = null, rb = null;
    res.rows.forEach(function (r) { if (r.place === a) ra = r; if (r.place === b) rb = r; });

    var wrap = el('div', 'cmp');
    [[a, ra], [b, rb]].forEach(function (pair) {
      var card = el('div', 'cmp-card');
      card.appendChild(el('h4', null, pair[0]));
      var dl = el('dl');
      function line(label, value) {
        dl.appendChild(el('dt', null, label));
        dl.appendChild(el('dd', null, value));
      }
      if (pair[1]) {
        line('Sales', formatInt(pair[1].count));
        line('Median sale price', formatMoney(pair[1].medianPrice));
        line('Median days on market', isNaN(pair[1].medianDom) ? 'n/a' : formatDays(pair[1].medianDom));
      } else {
        line('Sales', '0');
        line('Median sale price', 'no sale');
        line('Median days on market', 'n/a');
      }
      card.appendChild(dl);
      wrap.appendChild(card);
    });
    host.appendChild(wrap);

    if (ra && rb) {
      var dp = ra.medianPrice - rb.medianPrice;
      var ds = ra.count - rb.count;
      host.appendChild(el('div', 'cmp-diff',
        ra.place + ' is ' + formatMoney(Math.abs(dp)) + (dp >= 0 ? ' above ' : ' below ') + rb.place +
        ', and has ' + formatInt(Math.abs(ds)) + (ds >= 0 ? ' more' : ' fewer') + ' sales.'));
    }
  }

  function renderExploreTable(res) {
    var host = document.getElementById('explore-table');
    if (!host) return;
    clear(host);
    if (!res.rows.length) {
      noData(host, 'No sale matches these filters. Clear a filter to see results.');
      return;
    }

    var cols = [
      { key: 'place', label: 'City', num: false, fmt: function (v) { return v; } },
      { key: 'uni', label: 'Campus area', num: false, fmt: function (v) { return v; } },
      { key: 'count', label: 'Sales', num: true, fmt: formatInt },
      { key: 'medianPrice', label: 'Median price', num: true, fmt: function (v) { return isNaN(v) ? 'n/a' : formatMoney(v); } },
      { key: 'medianDom', label: 'Median days', num: true, fmt: function (v) { return isNaN(v) ? 'n/a' : formatDays(v); } },
      { key: 'medianMiles', label: 'Median miles', num: true, fmt: function (v) { return isNaN(v) ? 'n/a' : formatMiles(v); } }
    ];

    var rows = res.rows.slice().sort(function (x, y) {
      var k = EXPLORE.sortKey, dir = EXPLORE.sortDir === 'asc' ? 1 : -1;
      var a = x[k], b = y[k];
      var cmp;
      if (typeof a === 'string') cmp = a < b ? -1 : a > b ? 1 : 0;
      else {
        var an = isNaN(a) ? -Infinity : a, bn = isNaN(b) ? -Infinity : b;
        cmp = an === bn ? 0 : (an < bn ? -1 : 1);
      }
      return cmp * dir || (x.place < y.place ? -1 : 1);
    });

    var wrap = el('div', 'table-wrap');
    var t = el('table');
    t.appendChild(el('caption', null, 'Every city matching the filters, ' + formatInt(rows.length) + ' of them'));
    var thead = el('thead'), trh = el('tr');
    cols.forEach(function (c) {
      var th = el('th', (c.num ? 'num ' : '') + 'sortable');
      th.setAttribute('scope', 'col');
      th.setAttribute('tabindex', '0');
      th.setAttribute('title', 'Sort by ' + c.label);
      var active = c.key === EXPLORE.sortKey;
      if (active) th.setAttribute('aria-sort', EXPLORE.sortDir === 'asc' ? 'ascending' : 'descending');

      var inner = el('span', 'th-inner');
      inner.appendChild(el('span', null, c.label));
      inner.appendChild(sortIcon(active ? EXPLORE.sortDir : null));
      th.appendChild(inner);

      function activate() {
        if (EXPLORE.sortKey === c.key) EXPLORE.sortDir = EXPLORE.sortDir === 'asc' ? 'desc' : 'asc';
        else { EXPLORE.sortKey = c.key; EXPLORE.sortDir = c.num ? 'desc' : 'asc'; }
        renderExploreTable(res);
      }
      th.addEventListener('click', activate);
      th.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); activate(); }
      });
      trh.appendChild(th);
    });
    thead.appendChild(trh);
    t.appendChild(thead);

    var tbody = el('tbody');
    rows.forEach(function (r) {
      var tr = el('tr');
      cols.forEach(function (c) { tr.appendChild(el('td', c.num ? 'num' : null, c.fmt(r[c.key]))); });
      tbody.appendChild(tr);
    });
    t.appendChild(tbody);
    wrap.appendChild(t);
    host.appendChild(wrap);
  }

  function renderExplore() {
    if (!DATA) return;
    var f = readFilters();
    syncURL(f);
    var res = computeExplore(DATA, f, EXPLORE.ybActive);
    renderKeynums(res);
    renderMap(DATA, f);
    renderCompare(DATA, f);
    renderExploreTable(res);
  }

  function setupExplore(data) {
    var b = data.yearBounds;

    fillSelect(document.getElementById('f-area'), [''].concat(data.unis),
      function (u) { return u === '' ? 'All campus areas' : u; }, '');
    fillSelect(document.getElementById('f-city'), [''].concat(data.places),
      function (p) { return p === '' ? 'All cities' : p; }, '');
    fillSelect(document.getElementById('f-year'), [''].concat(data.years),
      function (y) { return y === '' ? 'All years' : String(y); }, '');
    fillSelect(document.getElementById('f-beds'), [''].concat(data.bedValues.filter(function (x) { return x >= 1 && x <= 8; })),
      function (v) { return v === '' ? 'All bedrooms' : v + ' bedrooms'; }, '');
    ['f-garage', 'f-basement', 'f-fireplace'].forEach(function (id) {
      fillSelect(document.getElementById(id), ['any', 'yes', 'no', 'unknown'], function (v) {
        return v === 'any' ? 'Any' : v.charAt(0).toUpperCase() + v.slice(1);
      }, 'any');
    });

    var ybMinR = document.getElementById('f-ybmin-range'), ybMaxR = document.getElementById('f-ybmax-range');
    var ybMinN = document.getElementById('f-ybmin'), ybMaxN = document.getElementById('f-ybmax');
    [ybMinR, ybMaxR, ybMinN, ybMaxN].forEach(function (n) { n.min = b.min; n.max = b.max; });
    ybMinR.value = b.min; ybMaxR.value = b.max; ybMinN.value = b.min; ybMaxN.value = b.max;

    var ranked = q1(data).items;
    var a = ranked.length ? ranked[0].place : data.places[0];
    var z = ranked.length ? ranked[ranked.length - 1].place : data.places[data.places.length - 1];
    fillSelect(document.getElementById('cmp-a'), data.places, null, a);
    fillSelect(document.getElementById('cmp-b'), data.places, null, z);
    EXPLORE.cmpA = a;
    EXPLORE.cmpB = z;

    applyURL();

    ['f-area', 'f-city', 'f-year', 'f-beds', 'f-garage', 'f-basement', 'f-fireplace'].forEach(function (id) {
      document.getElementById(id).addEventListener('change', function () { renderExplore(); });
    });
    ['f-pmin', 'f-pmax'].forEach(function (id) {
      document.getElementById(id).addEventListener('input', function () { renderExplore(); });
    });
    ['cmp-a', 'cmp-b'].forEach(function (id) {
      document.getElementById(id).addEventListener('change', function () {
        EXPLORE.cmpA = document.getElementById('cmp-a').value;
        EXPLORE.cmpB = document.getElementById('cmp-b').value;
        renderExplore();
      });
    });

    function clampYear(numberNode, rangeNode) {
      var v = Number(numberNode.value);
      if (isNaN(v)) return;
      v = Math.max(b.min, Math.min(v, b.max));
      rangeNode.value = v;
      return v;
    }
    ybMinR.addEventListener('input', function () {
      var v = Math.min(Number(ybMinR.value), Number(ybMaxR.value));
      ybMinR.value = v; ybMinN.value = v; renderExplore();
    });
    ybMaxR.addEventListener('input', function () {
      var v = Math.max(Number(ybMaxR.value), Number(ybMinR.value));
      ybMaxR.value = v; ybMaxN.value = v; renderExplore();
    });
    ybMinN.addEventListener('input', function () {
      var v = clampYear(ybMinN, ybMinR);
      if (v != null && v > Number(ybMaxN.value)) { ybMaxN.value = v; ybMaxR.value = v; }
      renderExplore();
    });
    ybMaxN.addEventListener('input', function () {
      var v = clampYear(ybMaxN, ybMaxR);
      if (v != null && v < Number(ybMinN.value)) { ybMinN.value = v; ybMinR.value = v; }
      renderExplore();
    });
    ybMinN.addEventListener('change', function () {
      var v = clampYear(ybMinN, ybMinR);
      if (v != null) ybMinN.value = v;
      renderExplore();
    });
    ybMaxN.addEventListener('change', function () {
      var v = clampYear(ybMaxN, ybMaxR);
      if (v != null) ybMaxN.value = v;
      renderExplore();
    });

    renderExplore();
  }

  function applyURL() {
    var params = new URLSearchParams(location.search);
    if (!params.toString()) return;
    function assign(selectId, key) {
      if (!params.has(key)) return;
      var node = document.getElementById(selectId);
      if (node) node.value = params.get(key);
    }
    assign('f-area', 'area');
    assign('f-city', 'city');
    assign('f-year', 'year');
    assign('f-beds', 'beds');
    assign('f-garage', 'garage');
    assign('f-basement', 'basement');
    assign('f-fireplace', 'fireplace');
    assign('cmp-a', 'cmpA');
    assign('cmp-b', 'cmpB');

    var pmin = document.getElementById('f-pmin'), pmax = document.getElementById('f-pmax');
    if (params.has('pmin')) pmin.value = params.get('pmin');
    if (params.has('pmax')) pmax.value = params.get('pmax');

    var ybMinR = document.getElementById('f-ybmin-range'), ybMaxR = document.getElementById('f-ybmax-range');
    var ybMinN = document.getElementById('f-ybmin'), ybMaxN = document.getElementById('f-ybmax');
    if (params.has('ybmin')) { ybMinN.value = params.get('ybmin'); ybMinR.value = params.get('ybmin'); }
    if (params.has('ybmax')) { ybMaxN.value = params.get('ybmax'); ybMaxR.value = params.get('ybmax'); }

    EXPLORE.cmpA = document.getElementById('cmp-a').value;
    EXPLORE.cmpB = document.getElementById('cmp-b').value;
  }

  /* ---------------- theme toggle ---------------- */

  function setupThemeToggle() {
    var button = document.getElementById('theme-toggle');
    if (!button) return;
    function isDark() { return document.documentElement.getAttribute('data-theme') === 'dark'; }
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

  /* ---------------- controls ---------------- */

  function fillSelect(select, values, labelFn, chosen) {
    select.textContent = '';
    values.forEach(function (v) {
      var opt = el('option', null, labelFn ? labelFn(v) : String(v));
      opt.value = String(v);
      if (String(v) === String(chosen)) opt.selected = true;
      select.appendChild(opt);
    });
  }

  var DATA = null;

  function wireControls() {
    fillSelect(document.getElementById('q7-beds'), DATA.bedValues.filter(function (b) { return b >= 1 && b <= 8; }),
      function (b) { return b + ' bedrooms'; }, 3);
    fillSelect(document.getElementById('q9-city'), DATA.places, null, DATA.places.indexOf('Champaign, IL') >= 0 ? 'Champaign, IL' : DATA.places[0]);
    fillSelect(document.getElementById('q9-year'), DATA.years, null, DATA.years.indexOf(2025) >= 0 ? 2025 : DATA.years[DATA.years.length - 1]);
    fillSelect(document.getElementById('q10-uni'), DATA.unis, null,
      DATA.unis.indexOf('University of Illinois Urbana-Champaign') >= 0 ? 'University of Illinois Urbana-Champaign' : DATA.unis[0]);

    var noHighlight = function (u) { return u === '' ? 'No highlight' : u; };
    fillSelect(document.getElementById('q5-highlight'), [''].concat(DATA.unis), noHighlight, '');
    fillSelect(document.getElementById('q6-highlight'), [''].concat(DATA.unis), noHighlight, '');

    var defs = [
      ['q1-sort', 'change', R.q1],
      ['q2-sort', 'change', R.q2],
      ['q4-sort', 'change', R.q4],
      ['q5-highlight', 'change', R.q5],
      ['q6-highlight', 'change', R.q6],
      ['q7-beds', 'change', R.q7],
      ['q8-min', 'input', R.q8], ['q8-max', 'input', R.q8],
      ['q9-city', 'change', R.q9], ['q9-year', 'change', R.q9],
      ['q10-uni', 'change', R.q10], ['q10-budget', 'input', R.q10], ['q10-beds', 'input', R.q10]
    ];
    defs.forEach(function (d) {
      var node = document.getElementById(d[0]);
      if (node) node.addEventListener(d[1], function () { d[2](DATA); });
    });
  }

  /* ---------------- boot ---------------- */

  function renderAll(data) {
    document.getElementById('m-read').textContent = formatInt(data.total);
    document.getElementById('m-skip').textContent = formatInt(data.skipped);
    document.getElementById('m-below').textContent = formatInt(data.below);
    document.getElementById('m-above').textContent = formatInt(data.above);
    document.getElementById('m-valid').textContent = formatInt(data.valid);
    document.getElementById('method').hidden = false;
    document.getElementById('rules').hidden = false;
    document.getElementById('status').textContent =
      'Loaded ' + formatInt(data.total) + ' sales from ' + DATA_PATH + ' and computed every answer below.';

    R.q1(data); R.q2(data); R.q3(data); R.q4(data); R.q5(data); R.q6(data);
    wireControls();
    setupExplore(data);
    R.q7(data); R.q8(data); R.q9(data); R.q10(data);
    R.insights(data);
  }

  function fail(message) {
    var status = document.getElementById('status');
    if (status) status.textContent = '';
    var box = document.getElementById('error');
    if (box) { box.hidden = false; box.textContent = message; }
  }

  function boot() {
    fetch(DATA_PATH)
      .then(function (response) {
        if (!response.ok) throw new Error('could not load ' + DATA_PATH + ' (' + response.status + ')');
        return response.text();
      })
      .then(function (text) {
        DATA = loadDataset(text);
        renderAll(DATA);
      })
      .catch(function (error) {
        fail('The page could not compute its answers: ' + error.message + '.');
      });
  }

  var api = {
    loadDataset: loadDataset, isValid: isValid,
    q1: q1, q2: q2, q3: q3, q4: q4, q5: q5, q6: q6, q7: q7, q8: q8, q9: q9, q10: q10,
    insight: insight,
    computeExplore: computeExplore,
    exploreMatches: exploreMatches,
    PRICE_LOW: PRICE_LOW, PRICE_HIGH: PRICE_HIGH,
    quantileSorted: quantileSorted, medianSorted: medianSorted
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = api;

  if (typeof document !== 'undefined') {
    setupThemeToggle();
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
