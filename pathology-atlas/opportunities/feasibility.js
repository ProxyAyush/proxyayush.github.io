'use strict';

// Start in the nearer tail, where successive Poisson masses decrease.
function atLeast(target, mean) {
  if (mean === 0) return 0;
  const lowerTail = target <= mean;
  const start = lowerTail ? target - 1 : target;
  let logMass;
  if (start < 30) {
    let logFactorial = 0;
    for (let j = 2; j <= start; j++) logFactorial += Math.log(j);
    logMass = -mean + start * Math.log(mean) - logFactorial;
  } else {
    // Stirling's expansion, grouped to avoid cancellation near a large mean.
    logMass = start * Math.log(mean / start) + (start - mean)
      - Math.log(2 * Math.PI * start) / 2 - 1 / (12 * start) + 1 / (360 * start ** 3);
  }
  let term = Math.exp(logMass);
  let sum = term;
  let index = start;
  while (term > sum * Number.EPSILON) {
    if (lowerTail) {
      term *= index / mean;
      index--;
    } else {
      index++;
      term *= mean / index;
    }
    sum += term;
  }
  return Math.max(0, Math.min(1, lowerTail ? 1 - sum : sum));
}

const format = new Intl.NumberFormat('en', {maximumFractionDigits: 1});
function percentage(p) {
  if (p === 0) return '0%';
  if (p < 0.001) return '<0.1%';
  if (p > 0.999) return '>99.9%';
  return format.format(p * 100) + '%';
}

function setCandidate() {
  const params = new URLSearchParams(location.hash.slice(1));
  const disease = params.get('d');
  const marker = params.get('m');
  if (!/^\d+$/.test(disease) || !/^\d+$/.test(marker)) return;
  const label = window.OPP?.diseases[disease]?.[0];
  const symbol = window.OPP?.markers[marker];
  if (!label || !symbol) return;
  document.getElementById('candidate').textContent = label + ' · ' + symbol;
  document.getElementById('return-link').href = '../opportunities.html#d=' + disease + '&m=' + marker;
}

function renderGroup(group) {
  const row = document.createElement('div');
  row.className = 'metric';
  const label = document.createElement('span');
  label.textContent = group.label;
  const value = document.createElement('strong');
  value.textContent = percentage(group.chance);
  const bar = document.createElement('progress');
  bar.max = 1;
  bar.value = group.chance;
  bar.setAttribute('aria-label', group.label + ' probability of reaching target');
  const sample = document.createElement('small');
  sample.textContent = format.format(group.mean) + ' evaluable patients expected · target ' + format.format(group.target);
  row.append(label, value, bar, sample);
  return row;
}

const form = document.getElementById('inputs');
function calculate() {
  const number = id => document.getElementById(id).valueAsNumber;
  const months = number('months');
  const groups = ['case', 'control'].map((id, i) => {
    const mean = number(id + '-count') * (number(id + '-yield') / 100) * (months / number('audit'));
    const target = number(id + '-target');
    return {label: i === 0 ? 'Cases' : 'Comparators', mean, target, chance: atLeast(target, mean)};
  });
  if (groups.some(group => !Number.isFinite(group.mean))) {
    clearResults('Enter a smaller recruitment rate or time window.');
    return;
  }
  document.getElementById('joint').textContent = percentage(groups[0].chance * groups[1].chance);
  document.getElementById('summary').textContent = 'Estimated chance of recruiting at least ' + format.format(groups[0].target)
    + ' evaluable cases and ' + format.format(groups[1].target) + ' evaluable comparators in ' + format.format(months) + ' months.';
  const parts = document.getElementById('parts');
  parts.replaceChildren(...groups.map(renderGroup));
  parts.hidden = false;
}
function clearResults(message) {
  document.getElementById('joint').textContent = '—';
  document.getElementById('summary').textContent = message;
  document.getElementById('parts').hidden = true;
}
form.addEventListener('submit', event => {
  event.preventDefault();
  calculate();
});
form.addEventListener('input', () => {
  if (form.checkValidity()) calculate();
  else clearResults('Complete the audit figures and both target sizes.');
});
setCandidate();
window.addEventListener('hashchange', setCandidate);
