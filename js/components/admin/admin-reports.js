/**
 * Robayer WealthLab — Business Report (admin/reports/index.html).
 *
 * One request, GET /api/admin/reports/business, fills the whole page.
 * Colours follow the shared stage colours in css/admin.css: gold for
 * checkouts started, green for sales, red for money spent.
 */

const REPORT_API = '/api/admin/reports';
const GROUP_HEADINGS = { day: 'Day', week: 'Week starting', month: 'Month' };

/**
 * Reads a CSV file into rows of cells. Handles quoted cells, doubled
 * quotes, and commas or line breaks inside quotes.
 */
function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  const source = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    if (quoted) {
      if (ch === '"' && source[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && source[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

/** Turns an Ads Manager export into the rows the server expects, or throws an Error saying what to fix. */
function readAdsManagerFile(text) {
  const [header, ...lines] = parseCsv(text);
  if (!header) throw new Error('This file is empty.');
  const names = header.map((h) => h.trim().toLowerCase());
  const column = (...wanted) => names.findIndex((n) => wanted.includes(n));

  const campaign = column('campaign name');
  const campaignId = column('campaign id');
  const day = column('day');
  const starts = column('reporting starts');
  const ends = column('reporting ends');
  const spent = names.findIndex((n) => /^amount spent \([a-z]{3}\)$/.test(n));
  const impressions = column('impressions');
  const clicks = column('link clicks');
  const purchases = column('purchases', 'website purchases');

  if (campaign === -1 || spent === -1) throw new Error('This file needs the columns "Campaign name" and "Amount spent". Nothing was saved.');
  const currency = names[spent].match(/\(([a-z]{3})\)/)[1].toUpperCase();

  const number = (line, index) => {
    const raw = index === -1 ? '' : (line[index] || '').replace(/,/g, '').trim();
    const value = raw === '' ? 0 : Number(raw);
    if (!Number.isFinite(value) || value < 0) throw new Error(`"${raw}" is not a number this report can read. Nothing was saved.`);
    return value;
  };

  const rows = [];
  lines.forEach((line) => {
    const name = (line[campaign] || '').trim();
    if (!name) return; // the totals line has no campaign name
    const date = day !== -1 ? line[day] : starts !== -1 && line[starts] === line[ends] ? line[starts] : '';
    if (!/^\d{4}-\d{2}-\d{2}$/.test((date || '').trim())) {
      throw new Error('This file is not split by day. In Ads Manager choose Breakdown, By time, Day, then export again. Nothing was saved.');
    }
    rows.push({
      entryDate: date.trim(),
      campaignId: campaignId === -1 ? '' : (line[campaignId] || '').replace(/\D/g, ''),
      campaignName: name.slice(0, 200),
      amountMinorUnits: Math.round(number(line, spent) * 100),
      currency,
      impressions: Math.round(number(line, impressions)),
      linkClicks: Math.round(number(line, clicks)),
      reportedPurchases: Math.round(number(line, purchases)),
    });
  });
  if (rows.length === 0) throw new Error('No campaigns were found in this file. Nothing was saved.');
  return rows;
}

function initAdminReports() {
  const root = document.querySelector('[data-report-root]');
  if (!root || root.hasAttribute('data-bound')) return;
  root.setAttribute('data-bound', 'true');

  const $ = (name) => root.querySelector(`[data-report-${name}]`);
  const from = $('from');
  const to = $('to');
  const group = $('group');
  const presets = Array.from(root.querySelectorAll('[data-report-preset]'));
  let requestNumber = 0;

  // ---------- Formatting ----------
  const count = (n) => Number(n || 0).toLocaleString('en-GB');
  const money = (minor, currency) => {
    if (minor === null || minor === undefined) return '-';
    const amount = (Math.abs(minor) / 100).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    return `${minor < 0 ? '−' : ''}${currency === 'USD' ? '$' : currency ? `${currency} ` : 'GH₵'}${amount}`;
  };
  const day = (iso, options) => new Date(`${iso}T00:00:00Z`).toLocaleDateString('en-GB', { timeZone: 'UTC', ...options });
  const longDay = (iso) => day(iso, { day: 'numeric', month: 'short', year: 'numeric' });
  const periodLabel = (iso, by) => (by === 'month' ? day(iso, { month: 'short', year: 'numeric' }) : day(iso, { weekday: by === 'day' ? 'short' : undefined, day: 'numeric', month: 'short' }));
  const el = (tag, className, text) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  };

  function show(name, message) {
    const node = $(name);
    node.textContent = message || '';
    node.hidden = !message;
  }

  // ---------- Period ----------
  function applyPreset(name) {
    const now = new Date();
    const iso = (y, m, d) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);
    const y = now.getUTCFullYear();
    const m = now.getUTCMonth();
    const d = now.getUTCDate();
    const ranges = {
      week: [iso(y, m, d - ((now.getUTCDay() + 6) % 7)), iso(y, m, d), 'day'],
      month: [iso(y, m, 1), iso(y, m, d), 'day'],
      lastMonth: [iso(y, m - 1, 1), iso(y, m, 0), 'day'],
      year: [iso(y, 0, 1), iso(y, m, d), 'month'],
    };
    [from.value, to.value, group.value] = ranges[name];
    presets.forEach((chip) => chip.setAttribute('aria-pressed', String(chip.dataset.reportPreset === name)));
  }

  function query(extra) {
    return new URLSearchParams({ from: from.value, to: to.value, group: group.value, ...extra }).toString();
  }

  // ---------- Loading ----------
  async function refresh() {
    const current = ++requestNumber;
    root.setAttribute('aria-busy', 'true');
    show('error', '');
    try {
      const report = await window.AdminAuth.adminFetch(`${REPORT_API}/business?${query()}`);
      if (current === requestNumber) render(report);
    } catch (err) {
      if (current === requestNumber) show('error', err.message);
    } finally {
      if (current === requestNumber) root.removeAttribute('aria-busy');
    }
  }

  function render(report) {
    const { totals, previous, usdRate } = report;
    $('range-label').textContent = `${longDay(report.range.from)} to ${longDay(report.range.to)}. Compared with ${longDay(report.previousRange.from)} to ${longDay(report.previousRange.to)}.`;

    const stat = (key, value, meta) => {
      root.querySelector(`[data-report-stat="${key}"]`).textContent = value;
      const node = root.querySelector(`[data-report-meta="${key}"]`);
      node.textContent = '';
      (Array.isArray(meta) ? meta : [meta]).forEach((part) => part && node.append(part));
    };
    // moreIsGood null: the change is stated without calling it good or bad.
    const change = (now, before, moreIsGood) => {
      if (now === null || before === null) return null;
      if (!before) return now ? 'None in the period before' : 'Same as the period before';
      const percent = Math.round(((now - before) / Math.abs(before)) * 100);
      if (percent === 0) return 'Same as the period before';
      const node = el('span', 'stat-card__change', `${percent > 0 ? 'Up' : 'Down'} ${Math.abs(percent)}%`);
      if (moreIsGood !== null) node.dataset.tone = percent > 0 === moreIsGood ? 'good' : 'bad';
      return node;
    };

    stat('revenue', money(totals.revenuePesewas), change(totals.revenuePesewas, previous.revenuePesewas, true));
    stat('purchases', count(totals.purchases), [change(totals.purchases, previous.purchases, true), totals.refunds ? ` · ${count(totals.refunds)} refunded` : null]);
    stat('checkouts', count(totals.checkouts), change(totals.checkouts, previous.checkouts, true));
    stat('visitors', count(totals.visitors), `${count(totals.bookViews)} book page views`);
    stat('fees', money(totals.feesPesewas), 'Taken by Paystack from each sale');

    const charged = totals.adSpendByCurrency.filter((s) => s.amountMinorUnits > 0);
    const foreign = charged.filter((s) => s.currency !== 'GHS').map((s) => money(s.amountMinorUnits, s.currency)).join(' + ');
    renderProfit(report);
    stat('adSpend', totals.adSpendPesewas === null ? foreign : money(totals.adSpendPesewas), charged.length === 0 ? 'None recorded' : totals.adSpendPesewas === null ? 'Not yet in cedis' : [foreign ? `${foreign} before tax. ` : null, change(totals.adSpendPesewas, previous.adSpendPesewas, null)]);
    stat('costPerSale', money(totals.costPerAdSalePesewas), `${count(totals.adPurchases)} sold through ads`);

    show('rate-notice', totals.adSpendPesewas === null ? (charged.some((s) => s.currency !== 'GHS' && s.currency !== 'USD') ? 'Some ad spend is in a currency other than cedis or dollars, so the cedi totals are left blank.' : 'Your ads are charged in dollars. Save your dollar rate under Advertising to see your profit or loss.') : '');
    show('fee-notice', totals.salesWithoutFee ? `${count(totals.salesWithoutFee)} ${totals.salesWithoutFee === 1 ? 'sale has' : 'sales have'} no Paystack fee recorded, so the real fees are a little higher than shown.` : '');

    renderFunnel(totals);
    renderPeriods(report);
    renderAdvertising(report, usdRate);
    Object.entries(report.breakdowns).forEach(([key, items]) => renderBreakdown(key, items));
  }

  /** The headline answer, then the sum behind it, line by line. */
  function renderProfit(report) {
    const { totals, previous } = report;
    // Sales from ads with no ad cost beside them would look like pure profit.
    const missingAds = (f) => f.adPurchases > 0 && f.adSpendPesewas === 0;
    const noAdCost = missingAds(totals);
    const profit = totals.profitPesewas;
    const result = $('pl-result');
    const known = profit !== null && !noAdCost;
    result.textContent = !known ? 'Not known yet' : profit === 0 ? 'You broke even' : `${profit > 0 ? 'Profit' : 'Loss'} of ${money(Math.abs(profit))}`;
    result.dataset.tone = !known || profit === 0 ? 'none' : profit > 0 ? 'good' : 'bad';

    $('pl-note').textContent = known && totals.adSpendPesewas > 0
      ? `For every GH₵1.00 spent on ads, tax included, GH₵${(totals.revenuePesewas / totals.adSpendPesewas).toFixed(2)} came in from all sales.`
      : '';
    show('pl-warning', noAdCost
      ? `${count(totals.adPurchases)} ${totals.adPurchases === 1 ? 'sale' : 'sales'} came from ads, but no ad spend is recorded for these dates. Connect Meta or upload an Ads Manager file under Advertising to see the real result.`
      : profit === null
        ? 'Your ads are charged in another currency. Save your dollar rate under Advertising to see the result.'
        : totals.adPurchasesWithoutSpend > 0
          ? `${count(totals.adPurchasesWithoutSpend)} of the ad sales were on days with no ad spend recorded. If your ads ran on those days, some cost is missing and the real result is lower.`
          : '');

    const cost = (value) => (value === null ? null : -value);
    const costs = (f) => (f.adSpendPesewas === null || missingAds(f) ? null : -(f.feesPesewas + f.adSpendPesewas));
    const ads = (f) => (f.adSpendPesewas === null || missingAds(f) ? null : -(f.adSpendPesewas - f.adTaxPesewas));
    const tax = (f) => (missingAds(f) ? null : cost(f.adTaxPesewas));
    const finalFigure = (f) => (missingAds(f) ? null : f.profitPesewas);
    const rows = [
      ['in', `Sales (${count(totals.purchases)} ${totals.purchases === 1 ? 'book' : 'books'})`, totals.revenuePesewas, previous.revenuePesewas],
      ['out', 'Paystack fees', cost(totals.feesPesewas), cost(previous.feesPesewas)],
      ['out', 'Ads', ads(totals), ads(previous)],
      ['out', `Tax Meta adds to ads (${report.adTaxPercent}%)`, tax(totals), tax(previous)],
      ['total', 'Total costs', costs(totals), costs(previous)],
      ['result', 'Profit or loss', finalFigure(totals), finalFigure(previous)],
    ];
    const body = $('pl');
    body.textContent = '';
    rows.forEach(([kind, label, now, before]) => {
      const row = el('tr');
      row.dataset.kind = kind;
      const head = el('th', '', label);
      head.scope = 'row';
      row.append(head, amountCell(now, kind === 'result'), amountCell(before, kind === 'result'));
      body.append(row);
    });
  }

  /** Adding 0 turns a minus zero into a plain zero. */
  function amountCell(value, coloured) {
    const cell = el('td', 'numeric nowrap', money(value === null ? null : value + 0));
    if (coloured && value) cell.dataset.tone = value > 0 ? 'good' : 'bad';
    return cell;
  }

  function renderFunnel(totals) {
    const steps = [
      ['visitors', 'Visitors', totals.visitors],
      ['views', 'Book page views', totals.bookViews],
      ['checkout', 'Checkouts started', totals.checkouts],
      ['sale', 'Books sold', totals.purchases],
    ];
    const chain = $('funnel');
    chain.textContent = '';
    steps.forEach(([stage, label, value], i) => {
      if (i > 0) {
        const before = steps[i - 1][2];
        const connector = el('div', 'funnel-connector');
        connector.append(el('span', 'text-secondary text-small', before ? `${Math.round((value / before) * 1000) / 10}%` : '-'));
        chain.append(connector);
      }
      const row = el('div', 'funnel-stage');
      const bar = el('div', 'funnel-stage__bar');
      bar.dataset.stage = stage;
      bar.style.width = `${100 - i * 18}%`;
      bar.append(el('span', 'funnel-stage__value', count(value)), el('span', 'funnel-stage__label', label));
      row.append(bar);
      chain.append(row);
    });
  }

  function renderPeriods(report) {
    const chart = $('chart');
    chart.textContent = '';
    const highest = Math.max(1, ...report.periods.map((p) => Math.max(p.checkouts, p.purchases)));
    const labelEvery = Math.ceil(report.periods.length / 10);
    chart.setAttribute('aria-label', `Checkouts and sales over time. The highest is ${highest}. Exact figures are in the table below.`);
    report.periods.forEach((p, i) => {
      const column = el('div', 'column-chart__period');
      column.title = `${periodLabel(p.start, report.group)}: ${count(p.checkouts)} checkouts, ${count(p.purchases)} sold`;
      const bars = el('div', 'column-chart__bars');
      [['checkout', p.checkouts], ['sale', p.purchases]].forEach(([stage, value]) => {
        const bar = el('div', 'column-chart__bar');
        bar.dataset.stage = stage;
        bar.style.height = `${(value / highest) * 100}%`;
        bars.append(bar);
      });
      const label = report.group === 'month' ? day(p.start, { month: 'short' }) : day(p.start, { day: 'numeric', month: 'short' });
      column.append(bars, el('span', 'column-chart__label', i % labelEvery === 0 ? label : ''));
      chart.append(column);
    });

    $('period-heading').textContent = GROUP_HEADINGS[report.group];
    const body = $('periods');
    body.textContent = '';
    const addRow = (label, p, tag) => {
      const row = el('tr');
      const head = el('th', 'nowrap', label);
      head.scope = 'row';
      const result = amountCell(p.profitPesewas, true);
      if (tag) result.style.fontWeight = 'var(--weight-semibold)';
      row.append(head, result);
      [count(p.visitors), count(p.checkouts), count(p.purchases), money(p.revenuePesewas), money(p.feesPesewas), money(p.adSpendPesewas)].forEach((text) => {
        const cell = el('td', 'numeric nowrap');
        cell.append(tag ? el(tag, '', text) : text);
        row.append(cell);
      });
      body.append(row);
    };
    // Newest first: today is what people open the page for.
    [...report.periods].reverse().forEach((p) => addRow(periodLabel(p.start, report.group), p));
    addRow('Total', report.totals, 'strong');
  }

  function renderAdvertising(report, usdRate) {
    const { metaSync, campaigns } = report;
    const updated = metaSync.lastUpdatedAt ? new Date(metaSync.lastUpdatedAt.replace(' ', 'T') + 'Z').toLocaleString('en-GB', { timeZone: 'Africa/Accra', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true }) : null;
    $('sync-status').textContent = metaSync.lastError
      ? `The last update from Meta failed, so these figures may be old. Meta said: ${metaSync.lastError}`
      : metaSync.connected
        ? `Connected to Meta. Updates by itself every morning${updated ? `; last updated ${updated} GMT` : ''}.`
        : `Meta is not connected yet, so spend does not update by itself.${updated ? ` Last file uploaded ${updated} GMT.` : ''}`;
    $('sync').hidden = !metaSync.connected;

    $('campaigns-wrap').hidden = campaigns.length === 0;
    $('campaigns-note').hidden = campaigns.length === 0;
    const body = $('campaigns');
    body.textContent = '';
    campaigns.forEach((c) => {
      const row = el('tr');
      row.append(el('td', '', c.campaignName));
      [money(c.amountMinorUnits, c.currency), count(c.impressions), count(c.linkClicks), count(c.purchases), money(c.revenuePesewas), count(c.reportedPurchases)].forEach((text) => row.append(el('td', 'numeric nowrap', text)));
      body.append(row);
    });

    const input = root.querySelector('#report-rate');
    if (document.activeElement !== input) input.value = usdRate.value === null ? '' : usdRate.value;
    const tax = root.querySelector('#report-ad-tax');
    if (document.activeElement !== tax) tax.value = report.adTaxPercent;
    $('rate-note').textContent = usdRate.value === null ? 'Use the rate your bank or card really charged you.' : `Saved ${longDay(usdRate.updatedAt.slice(0, 10))}. All dollar ad spend on this page uses this one rate. Meta shows spend before tax, so the tax is added here.`;
  }

  function renderBreakdown(key, items) {
    const list = root.querySelector(`[data-report-breakdown="${key}"]`);
    if (!list) return;
    list.textContent = '';
    const paidOnly = key === 'payments';
    // An hour with no activity says nothing; the rest stay in clock order.
    const shown = key === 'hours' ? items.filter((i) => i.checkouts || i.purchases) : items;
    if (shown.length === 0) {
      list.append(el('li', 'text-secondary text-small', 'Nothing in these dates.'));
      return;
    }
    const highest = Math.max(1, ...shown.map((i) => Math.max(i.checkouts, i.purchases)));
    shown.forEach((item) => {
      const row = el('li');
      const head = el('div', 'breakdown__head');
      head.append(
        el('span', 'breakdown__label', item.label),
        el('span', 'breakdown__figures', `${paidOnly ? '' : `${count(item.checkouts)} started · `}${count(item.purchases)} sold · ${money(item.revenuePesewas)}`)
      );
      row.append(head);
      [['checkout', item.checkouts], ['sale', item.purchases]].forEach(([stage, value]) => {
        if (!value) return;
        const bar = el('div', 'breakdown__bar');
        bar.dataset.stage = stage;
        bar.style.width = `${(value / highest) * 100}%`;
        row.append(bar);
      });
      list.append(row);
    });
  }

  // ---------- Changes ----------
  /** Runs one change, then reloads the page's figures. The button is off meanwhile so it cannot be sent twice. */
  async function change(button, work) {
    show('error', '');
    show('success', '');
    button.disabled = true;
    try {
      const message = await work();
      await refresh();
      show('success', message);
    } catch (err) {
      show('error', err.message);
      $('error').scrollIntoView({ block: 'center' });
    } finally {
      button.disabled = false;
    }
  }

  const send = (path, method, body) => window.AdminAuth.adminFetch(`${REPORT_API}${path}`, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

  $('sync').addEventListener('click', () => change($('sync'), async () => {
    const result = await send('/ad-spend/sync', 'POST', { from: from.value, to: to.value });
    return `Updated from Meta: ${count(result.rows)} daily campaign ${result.rows === 1 ? 'figure' : 'figures'}.`;
  }));

  $('import').addEventListener('click', () => $('import-file').click());
  $('import-file').addEventListener('change', (event) => {
    const file = event.target.files[0];
    if (!file) return;
    change($('import'), async () => {
      const result = await send('/ad-spend/import', 'POST', { rows: readAdsManagerFile(await file.text()) });
      return `Saved ad spend for ${count(result.days)} ${result.days === 1 ? 'day' : 'days'}.`;
    });
    event.target.value = ''; // lets the same file be chosen again
  });

  $('rate-form').addEventListener('submit', (event) => {
    event.preventDefault();
    change(event.target.querySelector('button'), async () => {
      await send('/exchange-rate', 'PUT', { rate: Number(root.querySelector('#report-rate').value), adTaxPercent: Number(root.querySelector('#report-ad-tax').value) });
      return 'Dollar rate and tax saved.';
    });
  });

  // ---------- Downloads ----------
  root.querySelectorAll('[data-report-download]').forEach((button) => {
    button.addEventListener('click', () => {
      const type = button.dataset.reportDownload;
      window.location.href = type === 'orders'
        ? `/api/admin/orders/export?${new URLSearchParams({ dateFrom: from.value, dateTo: to.value })}`
        : `${REPORT_API}/business/export?${query({ type })}`;
    });
  });
  $('print').addEventListener('click', () => window.print());

  // ---------- Controls ----------
  presets.forEach((chip) => chip.addEventListener('click', () => { applyPreset(chip.dataset.reportPreset); refresh(); }));
  [from, to].forEach((input) => input.addEventListener('change', () => {
    presets.forEach((chip) => chip.setAttribute('aria-pressed', 'false'));
    if (from.value && to.value) refresh();
  }));
  group.addEventListener('change', refresh);

  window.AdminAuth.adminFetch('/api/admin/auth/session').then((session) => {
    const canEdit = session.role === 'super_admin' || session.role === 'editor';
    $('manage').hidden = !canEdit;
    root.querySelectorAll('[data-report-download]').forEach((button) => { button.hidden = !canEdit; });
  }).catch(() => {});

  applyPreset('month');
  refresh();
}

document.addEventListener('partials:loaded', initAdminReports);
