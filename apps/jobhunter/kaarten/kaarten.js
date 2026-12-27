// Kaartenscherm JobHunter (#446).
import { lees, beslis, ongedaanMaken, filter, STATUSSEN } from './bron.js';

const VACATURES_EL = document.getElementById('k-vacatures');
const TELLER_EL = document.getElementById('k-teller');
const DETAIL_EL = document.getElementById('k-detail');
const DETAIL_TITEL_EL = document.getElementById('k-detail-titel');
const DETAIL_BRIEF_EL = document.getElementById('k-detail-brief');
const DETAIL_LINK_EL = document.getElementById('k-detail-link');
const UNDO_EL = document.getElementById('k-undo');
const OFFLINE_EL = document.getElementById('k-offline');

let jobs = lees();
let selectedId = null;
let undoTimer = null;
let offlineShown = false;

// Online/offline banner
function updateOffline() {
  const isOffline = !navigator.onLine;
  if (isOffline && !offlineShown) { OFFLINE_EL.classList.add('show'); offlineShown = true; }
  if (!isOffline && offlineShown) { OFFLINE_EL.classList.remove('show'); offlineShown = false; }
}
window.addEventListener('online', updateOffline);
window.addEventListener('offline', updateOffline);
updateOffline();

function scoreKlasse(score) {
  if (score >= 75) return 'ok';
  if (score >= 60) return 'm';
  return 'l';
}

function toonKaarten(lijst) {
  VACATURES_EL.innerHTML = '';
  if (!lijst.length) {
    VACATURES_EL.innerHTML = '<div class="k-empty">Geen vacatures die voldoen aan de filters.</div>';
    TELLER_EL.textContent = '0 te bekijken';
    return;
  }
  TELLER_EL.textContent = lijst.length + ' te bekijken';
  for (const j of lijst) {
    const card = document.createElement('article');
    card.className = 'k-card' + (selectedId === j.id ? ' on' : '');
    card.innerHTML = `
      <div class="k-score ${scoreKlasse(j.score)}">${j.score}</div>
      <h2>${escapeHtml(j.titel)}</h2>
      <div class="k-meta">
        <span>📍 ${escapeHtml(j.gemeente)}</span>
        <span>⏱ ${j.reistijdMin} min</span>
        <span>💰 €${j.loonVan}-${j.loonTot}</span>
        <span>📡 ${escapeHtml(j.kanaal)}</span>
        <span>⏰ ${j.deadline}</span>
      </div>
      <div class="k-acts">
        <button class="g" data-a="keuze" data-id="${j.id}" data-k="${STATUSSEN.goedgekeurd}">Goedkeuren</button>
        <button class="o" data-a="keuze" data-id="${j.id}" data-k="${STATUSSEN.afgewezen}">Nee</button>
        <button class="s" data-a="keuze" data-id="${j.id}" data-k="${STATUSSEN.later}" title="Later">⏭</button>
      </div>
      <div class="k-hint">Pijl ←/→ · Z = goedkeuren · X = nee · C = later</div>
    `;
    card.onclick = (e) => {
      const b = e.target.closest('[data-a]');
      if (b) return;
      selectedId = j.id;
      toonKaarten(filter(jobs, getFilters()));
      toonDetail(j);
    };
    VACATURES_EL.appendChild(card);
  }
}

function getFilters() {
  const reistijd = document.getElementById('f-reistijd');
  const loon = document.getElementById('f-loon');
  const kanaal = document.getElementById('f-kanaal');
  return {
    reistijdMax: reistijd.value ? Number(reistijd.value) : null,
    loonMin: loon.value ? Number(loon.value) : null,
    kanaal: kanaal.value || null,
  };
}

function toonDetail(j) {
  if (!j) { DETAIL_EL.classList.remove('open'); return; }
  DETAIL_TITEL_EL.textContent = j.titel;
  DETAIL_BRIEF_EL.textContent = 'Geen beschikbare brieftekst voor dit voorbeeld.';
  DETAIL_LINK_EL.href = '#';
  DETAIL_LINK_EL.textContent = '(geen externe link in voorbeeldgegevens)';
  DETAIL_EL.classList.add('open');
}

function verwerkKeuze(id, keuze) {
  if (undoTimer) { clearTimeout(undoTimer); undoTimer = null; }
  const vorige = jobs.find((x) => x.id === id);
  jobs = beslis(jobs, id, keuze);
  toonKaarten(filter(jobs, getFilters()));
  if (selectedId === id) { selectedId = null; toonDetail(null); }
  toonUndo(vorige, keuze);
}

function toonUndo(vorige, vorigeKeuze) {
  UNDO_EL.textContent = `Ongedaan maken: ${vorige.titel} (${vorigeKeuze})`;
  UNDO_EL.classList.remove('hidden');
  undoTimer = setTimeout(() => {
    UNDO_EL.classList.add('hidden');
    undoTimer = null;
  }, 10000);
}

function doeUndo() {
  if (!undoTimer) return;
  clearTimeout(undoTimer);
  const hersteld = jobs.find((j) => j.beslistOp && j.status !== STATUSSEN.nieuw);
  if (hersteld) {
    jobs = ongedaanMaken(jobs, hersteld.id);
    toonKaarten(filter(jobs, getFilters()));
  }
  UNDO_EL.classList.add('hidden');
  undoTimer = null;
}

// Gebeurtenissen
document.getElementById('k-undo-btn').onclick = doeUndo;
document.getElementById('k-filter-btn').onclick = () => {
  toonKaarten(filter(jobs, getFilters()));
};
document.getElementById('k-reset-btn').onclick = () => {
  document.getElementById('f-reistijd').value = '';
  document.getElementById('f-loon').value = '';
  document.getElementById('f-kanaal').value = '';
  toonKaarten(jobs);
};

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-a="keuze"]');
  if (b) verwerkKeuze(b.dataset.id, b.dataset.k);
});

document.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'INPUT') return;
  if (!selectedId) return;
  const job = jobs.find((j) => j.id === selectedId);
  if (!job) return;
  if (e.key === 'ArrowLeft') { verwerkKeuze(selectedId, STATUSSEN.goedgekeurd); }
  else if (e.key === 'ArrowRight') { verwerkKeuze(selectedId, STATUSSEN.afgewezen); }
  else if (e.key.toLowerCase() === 'z') { verwerkKeuze(selectedId, STATUSSEN.goedgekeurd); }
  else if (e.key.toLowerCase() === 'x') { verwerkKeuze(selectedId, STATUSSEN.afgewezen); }
  else if (e.key.toLowerCase() === 'c') { verwerkKeuze(selectedId, STATUSSEN.later); }
});

function escapeHtml(s) { return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

// Start
toonKaarten(jobs);
