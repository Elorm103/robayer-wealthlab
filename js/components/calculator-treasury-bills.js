/**
 * Robayer WealthLab — Treasury Bill Calculator
 *
 * Progressive enhancement for the form on /calculators/treasury-bills/.
 * The page's own rates table is the single source for the rates: each
 * row carries data-days and data-rate, and the table carries the issue
 * date. To update the rates, edit that table and nothing else.
 *
 * Bank of Ghana quotes the interest rate per year on a 364-day basis
 * (its published discount and interest rates only agree on that basis),
 * so interest = amount x rate x days / 364.
 */

(function () {
  const YEAR_DAYS = 364;
  /** Auctions are weekly, so rates two weeks old have been replaced. */
  const STALE_AFTER_DAYS = 14;

  function treasuryBillInterest(amount, annualRatePercent, days) {
    return (amount * (annualRatePercent / 100) * days) / YEAR_DAYS;
  }

  function isStale(issueDate, now) {
    return (now.getTime() - new Date(issueDate + 'T00:00:00Z').getTime()) / 86400000 > STALE_AFTER_DAYS;
  }

  function init() {
    const form = document.querySelector('[data-calculator="treasury-bills"]:not([data-bound])');
    const table = document.querySelector('[data-treasury-bill-rates]');
    if (!form || !table || !window.RobayerCalc) return;
    form.setAttribute('data-bound', 'true');

    const { formatCurrency, parseNumberInput } = window.RobayerCalc;
    const amountInput = form.querySelector('[name="amount"]');
    const daysInput = form.querySelector('[name="days"]');
    const rateInput = form.querySelector('[name="rate"]');
    const result = form.querySelector('[data-calculator-result]');

    document.querySelector('[data-rates-stale]').hidden = !isStale(table.dataset.issueDate, new Date());

    function publishedRate(days) {
      return Number(table.querySelector('[data-days="' + days + '"]').dataset.rate);
    }

    function useSelectedRate() {
      rateInput.value = publishedRate(daysInput.value).toFixed(2);
    }
    daysInput.addEventListener('change', useSelectedRate);
    useSelectedRate();

    function check(input, valid) {
      const field = input.closest('.field');
      field.classList.toggle('field--error', !valid);
      field.querySelector('.field__error').hidden = valid;
      return valid;
    }

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      const amount = parseNumberInput(amountInput.value);
      const rate = parseNumberInput(rateInput.value);
      const days = Number(daysInput.value);

      const amountOk = check(amountInput, amount > 0);
      const rateOk = check(rateInput, rate >= 0 && rate <= 100);
      if (!amountOk || !rateOk) {
        (amountOk ? rateInput : amountInput).focus();
        result.hidden = true;
        return;
      }

      const interest = treasuryBillInterest(amount, rate, days);
      result.querySelector('[data-result="interest"]').textContent = formatCurrency(interest);
      result.querySelector('[data-result="days"]').textContent = days;
      result.querySelector('[data-result="invested"]').textContent = formatCurrency(amount);
      result.querySelector('[data-result="maturity"]').textContent = formatCurrency(amount + interest);
      result.hidden = false;
      result.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  }

  window.RobayerTreasuryBills = { treasuryBillInterest, isStale };

  document.addEventListener('partials:loaded', init);
  document.addEventListener('DOMContentLoaded', init);
})();
