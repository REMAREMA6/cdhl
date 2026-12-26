// Clone frontend behaviour — mirrors the reference tracking widget contract.
// DOM structure and class names follow the captured reference DOM.

const input = document.getElementById('duil320-dhl-action-bar-1gikq5o-input');
const button = document.getElementById('duil320-dhl-action-bar-1gikq5o-button');
const form = document.getElementById('tracking-form');
const results = document.getElementById('tt-results');

const SEPARATORS = /[\t,; ]+/;

function parseTrackingNumbers(value) {
  return String(value || '')
    .split(SEPARATORS)
    .map((s) => s.trim())
    .filter(Boolean);
}

function setValidity(valid, message) {
  input.setAttribute('aria-invalid', valid ? 'false' : 'true');
  const bar = document.getElementById('duil320-dhl-action-bar-1gikq5o-container');
  bar.classList.toggle('is-invalid', !valid);
  let feedback = document.querySelector('.tt-validation-feedback');
  if (!valid) {
    if (!feedback) {
      feedback = document.createElement('div');
      feedback.className = 'tt-validation-feedback';
      feedback.setAttribute('role', 'alert');
      document.querySelector('.tt-tracking-bar').appendChild(feedback);
    }
    feedback.textContent = message || '';
  } else if (feedback) {
    feedback.remove();
  }
}

function fmtDate(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function fmtTime(iso) {
  const d = new Date(iso);
  return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

function renderError(message) {
  results.innerHTML = `<div class="tt-error" role="alert">${message}</div>`;
}

async function track() {
  const numbers = parseTrackingNumbers(input.value);
  if (numbers.length === 0) {
    setValidity(false, 'Please enter a tracking number.');
    return;
  }
  if (numbers.some((n) => n.length < 5)) {
    setValidity(false, 'Tracking numbers must be at least 5 characters.');
    return;
  }
  setValidity(true);

  results.innerHTML = '<div class="tt-loading">Tracking…</div>';
  try {
    const all = [];
    for (const n of numbers) {
      const res = await fetch(`/utapi?trackingNumber=${encodeURIComponent(n)}&language=en&offset=0&limit=20`);
      const body = await res.json();
      if (!res.ok) {
        renderError(body.message || 'No shipment found for this tracking number.');
        return;
      }
      const shipment = body.shipment || (Array.isArray(body.shipments) ? body.shipments[0] : null);
      if (!shipment) {
        renderError('No shipment found for this tracking number.');
        return;
      }
      all.push(shipment);
    }
    results.innerHTML = '';
    for (const s of all) {
      const holder = document.createElement('div');
      holder.className = 'tt-shipment-wrap';
      results.appendChild(holder);
      renderShipmentInto(holder, s);
    }
  } catch (err) {
    renderError('Something went wrong. Please try again.');
  }
}

function renderShipmentInto(holder, shipment) {
  const events = shipment.events
    .map(
      (e) => `
      <li class="tt-event">
        <div class="tt-event--time">${fmtDate(e.timestamp)} ${fmtTime(e.timestamp)}</div>
        <div class="tt-event--status">${e.status}</div>
        <div class="tt-event--location">${e.location.facility}, ${e.location.city}, ${e.location.countryCode}</div>
      </li>`
    )
    .join('');

  holder.innerHTML = `
    <section class="tt-shipment" data-tracking="${shipment.trackingNumber}">
      <header class="tt-shipment--header">
        <div class="tt-shipment--number">${shipment.trackingNumber}</div>
        <div class="tt-shipment--status">${shipment.statusLabel}</div>
      </header>
      <div class="tt-shipment--route">
        <span>${shipment.origin.city}, ${shipment.origin.code}</span>
        <span class="tt-shipment--arrow">→</span>
        <span>${shipment.destination.city}, ${shipment.destination.code}</span>
      </div>
      <div class="tt-shipment--eta">Estimated delivery: ${fmtDate(shipment.estimatedDelivery)}</div>
      <ol class="tt-events">${events}</ol>
    </section>`;
}

button.addEventListener('click', track);
form.addEventListener('submit', (e) => {
  e.preventDefault();
  track();
});
input.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    track();
  }
});

// FAQ accordion
document.querySelectorAll('.c-accordion--hitbox button').forEach((btn) => {
  btn.addEventListener('click', () => {
    const item = btn.closest('.c-accordion--item');
    const open = item.classList.toggle('is-open');
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
});
