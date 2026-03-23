const API = 'https://restcountries.com/v3.1';
const FIELDS = 'fields=name,flags,capital,population,area,currencies,languages,region,subregion,borders,cca2,cca3,translations';

let allCountries = [];

const searchInput  = document.getElementById('searchInput');
const randomBtn    = document.getElementById('randomBtn');
const loader       = document.getElementById('loader');
const errorDiv     = document.getElementById('error');
const resultsGrid  = document.getElementById('resultsGrid');
const detailCard   = document.getElementById('detailCard');

// ── Helpers ──────────────────────────────────────────────────────
function showLoader(on) {
  loader.hidden = !on;
  randomBtn.disabled = on;
}
function showError(msg) { errorDiv.textContent = msg; errorDiv.hidden = false; }
function clearError()   { errorDiv.hidden = true; }

function formatNumber(n) {
  if (n >= 1_000_000_000) return (n / 1_000_000_000).toFixed(1) + 'B';
  if (n >= 1_000_000)     return (n / 1_000_000).toFixed(1) + 'M';
  if (n >= 1_000)         return (n / 1_000).toFixed(1) + 'K';
  return n.toLocaleString();
}

function formatArea(km2) {
  return km2 ? km2.toLocaleString() + ' km²' : '—';
}

function getCurrencies(country) {
  if (!country.currencies) return '—';
  return Object.values(country.currencies)
    .map(c => `${c.name} (${c.symbol || '?'})`)
    .join(', ');
}

function getLanguages(country) {
  if (!country.languages) return '—';
  return Object.values(country.languages).join(', ');
}

function getNativeName(country) {
  if (!country.name.nativeName) return '';
  const first = Object.values(country.name.nativeName)[0];
  return first?.common || '';
}

function getCapital(country) {
  return country.capital?.join(', ') || '—';
}

// ── Load all countries (cached) ──────────────────────────────────
async function loadAllCountries() {
  if (allCountries.length) return;
  const res  = await fetch(`${API}/all?${FIELDS}`);
  if (!res.ok) throw new Error('Failed to load country list.');
  allCountries = await res.json();
  allCountries.sort((a, b) => a.name.common.localeCompare(b.name.common));
}

// ── Render detail ─────────────────────────────────────────────────
async function showCountry(cca3) {
  clearError();
  resultsGrid.hidden = true;
  detailCard.hidden  = true;
  showLoader(true);

  try {
    await loadAllCountries();
    const country = allCountries.find(c => c.cca3 === cca3);
    if (!country) throw new Error('Country not found.');
    renderDetail(country);
  } catch (err) {
    showError(err.message);
  } finally {
    showLoader(false);
  }
}

function renderDetail(country) {
  document.getElementById('detailFlag').src = country.flags?.svg || country.flags?.png || '';
  document.getElementById('detailFlag').alt = `Flag of ${country.name.common}`;
  document.getElementById('detailName').textContent = country.name.common;
  document.getElementById('detailNative').textContent = getNativeName(country);
  document.getElementById('detailEmoji').textContent = country.flags?.alt ? '' : getFlagEmoji(country.cca2);
  document.getElementById('detailRegion').textContent = [country.region, country.subregion].filter(Boolean).join(' · ');
  document.getElementById('detailCapital').textContent = getCapital(country);
  document.getElementById('detailPopulation').textContent = formatNumber(country.population);
  document.getElementById('detailArea').textContent = formatArea(country.area);
  document.getElementById('detailSubregion').textContent = country.subregion || '—';
  document.getElementById('detailCurrency').textContent = getCurrencies(country);
  document.getElementById('detailLanguages').textContent = getLanguages(country);

  // Borders
  const bordersWrap = document.getElementById('bordersWrap');
  const bordersDiv  = document.getElementById('borders');
  bordersDiv.innerHTML = '';

  if (country.borders?.length) {
    country.borders.forEach(code => {
      const neighbor = allCountries.find(c => c.cca3 === code);
      const btn = document.createElement('span');
      btn.className = 'border-tag';
      btn.textContent = neighbor ? neighbor.name.common : code;
      btn.addEventListener('click', () => renderDetail(neighbor || { cca3: code }));
      bordersDiv.appendChild(btn);
    });
    bordersWrap.hidden = false;
  } else {
    bordersWrap.hidden = true;
  }

  detailCard.hidden = false;
  detailCard.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function getFlagEmoji(cca2) {
  if (!cca2) return '';
  return cca2.toUpperCase().replace(/./g, ch =>
    String.fromCodePoint(0x1F1E6 - 65 + ch.charCodeAt(0))
  );
}

// ── Search ───────────────────────────────────────────────────────
function renderGrid(countries) {
  resultsGrid.innerHTML = '';
  if (!countries.length) {
    resultsGrid.hidden = true;
    detailCard.hidden  = true;
    showError('No countries found. Try a different search.');
    return;
  }

  // Single result → go straight to detail
  if (countries.length === 1) {
    resultsGrid.hidden = true;
    renderDetail(countries[0]);
    return;
  }

  countries.forEach(country => {
    const card = document.createElement('div');
    card.className = 'result-card';
    card.innerHTML = `
      <img class="result-flag" src="${country.flags?.png || country.flags?.svg || ''}" alt="${country.name.common}" loading="lazy" />
      <div class="result-info">
        <div class="result-name">${country.name.common}</div>
        <div class="result-region">${country.region || ''}</div>
      </div>
    `;
    card.addEventListener('click', () => {
      resultsGrid.hidden = true;
      renderDetail(country);
    });
    resultsGrid.appendChild(card);
  });

  detailCard.hidden  = true;
  resultsGrid.hidden = false;
}

let searchTimer;
searchInput.addEventListener('input', () => {
  clearError();
  clearTimeout(searchTimer);
  const q = searchInput.value.trim().toLowerCase();
  if (!q) {
    resultsGrid.hidden = true;
    return;
  }
  searchTimer = setTimeout(async () => {
    try {
      await loadAllCountries();
      const matches = allCountries.filter(c =>
        c.name.common.toLowerCase().includes(q) ||
        c.name.official.toLowerCase().includes(q) ||
        (c.capital || []).some(cap => cap.toLowerCase().includes(q))
      );
      renderGrid(matches);
    } catch (err) {
      showError(err.message);
    }
  }, 280);
});

// ── Random country ───────────────────────────────────────────────
async function randomCountry() {
  clearError();
  detailCard.hidden  = true;
  resultsGrid.hidden = true;
  showLoader(true);
  try {
    await loadAllCountries();
    const pick = allCountries[Math.floor(Math.random() * allCountries.length)];
    renderDetail(pick);
  } catch (err) {
    showError(err.message);
  } finally {
    showLoader(false);
  }
}

randomBtn.addEventListener('click', randomCountry);

// ── Init ─────────────────────────────────────────────────────────
randomCountry();
