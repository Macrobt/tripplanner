// Destination roulette.
// Proposals, closing and draw travel as messages on a ntfy.sh topic (no account):
// every page rebuilds the state from the same messages, so everyone sees the same list
// and the same wheel. ntfy keeps the messages for 12 hours.
// The preset winner is in config.json ("vincitore"): empty = random draw.

const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const ICONS = {
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  plane: '<path d="M10.5 13.5L4 12l-1 1 5 3 3 5 1-1-1.5-6.5L16 9c1.5-1.5 2.5-3.5 2-4s-2.5.5-4 2z"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 018 0v2.5"/>',
  unlock: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V8a4 4 0 017.6-1.7"/>',
  spin: '<path d="M20 12a8 8 0 11-2.3-5.6M20 4v4.5h-4.5"/>',
  trash: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13M10 11v5M14 11v5"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4"/>',
  reset: '<path d="M4 12a8 8 0 1 0 2.3-5.6M4 4v4.5h4.5"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l2 2M15 8l2 2"/>',
};
const icon = (n) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n]}</svg>`;

// Slices: same categorical palette as TripPlanner (validated, fixed order); ink chosen for contrast.
const PALETTE = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647'];
const INK = { '#257de0': '#fff', '#f47230': '#111827', '#00b894': '#111827', '#f2a600': '#111827', '#ee7fac': '#111827', '#008a17': '#fff', '#6a4ce2': '#fff', '#ec4647': '#111827' };

const params = new URLSearchParams(location.search);
// ?admin = admin panel. ?admin/1 = admin panel + winning destination section (hidden otherwise).
// The browser reads "?admin/1" as a parameter named "admin/1": both forms are recognized.
const SECRET_URL = params.has('admin/1') || params.get('admin') === '1';
const ADMIN_URL = params.has('admin') || SECRET_URL;
const SPIN_MS = 7000;

const device = (() => {
  let d = localStorage.getItem('roulette.device');
  if (!d) { d = `d${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`; localStorage.setItem('roulette.device', d); }
  return d;
})();

let cfg = null;
let api = '';
const seen = new Set();
const log = []; // messages in arrival order
const st = {
  session: 'iniziale', proposals: new Map(), closed: false, draw: null,
  pref: null, // preset winner set from the admin page (obfuscated); null = never set
  admin: sessionStorage.getItem('roulette.admin') === '1', editing: false,
  spunFor: null, // id of the draw already animated on this page
  revealed: false,
};

/* ---------- Utilities ---------- */

let toastT;
function toast(msg) {
  const t = $('.toast'); t.textContent = msg; t.classList.add('is-on');
  clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('is-on'), 2600);
}
const norm = (s) => String(s || '').trim().toLocaleLowerCase('it').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\s+/g, ' ');
const clip = (s, n) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);

async function sha256(text) {
  return new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text)));
}
const hex = (b) => [...b].map((x) => x.toString(16).padStart(2, '0')).join('');
const b64u = (b) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4)), (c) => c.charCodeAt(0));

async function keystream(len) {
  const out = new Uint8Array(len);
  for (let i = 0, k = 0; i < len; k++) {
    const block = await sha256(`${cfg.argomento}:vincitore:${k}`);
    for (let j = 0; j < block.length && i < len; j++) out[i++] = block[j];
  }
  return out;
}
/* "Perù" -> "x1:...". The obfuscation keeps the value unreadable to anyone opening config.json. */
async function obfuscate(text) {
  const bytes = new TextEncoder().encode(text.trim());
  const ks = await keystream(bytes.length);
  return `x1:${b64u(bytes.map((b, i) => b ^ ks[i]))}`;
}
async function reveal(value) {
  const v = String(value || '').trim();
  if (!v) return '';
  if (!v.startsWith('x1:')) return v; // also accepted in plain text
  try {
    const bytes = unb64u(v.slice(3));
    const ks = await keystream(bytes.length);
    return new TextDecoder().decode(bytes.map((b, i) => b ^ ks[i]));
  } catch { return ''; }
}

/* ---------- Messages ---------- */

async function publish(obj) {
  const res = await fetch(api, { method: 'POST', body: JSON.stringify({ ...obj, sessione: obj.sessione || st.session, t: Date.now() }) });
  if (!res.ok) throw new Error(`ntfy ${res.status}`);
}

function ingest(raw) {
  if (!raw || raw.event !== 'message' || seen.has(raw.id)) return false;
  seen.add(raw.id);
  let m; try { m = JSON.parse(raw.message); } catch { return false; }
  if (!m || typeof m !== 'object' || !m.tipo) return false;
  m._time = raw.time;
  log.push(m);
  return true;
}

function rebuild() {
  log.sort((a, b) => (a.t || a._time * 1000) - (b.t || b._time * 1000));
  const lastNew = [...log].reverse().find((m) => m.tipo === 'nuova');
  st.session = lastNew ? lastNew.sessione : 'iniziale';
  st.proposals = new Map(); st.closed = false; st.draw = null; st.pref = null;
  for (const m of log) if (m.tipo === 'preferenza') st.pref = String(m.valore || '');
  for (const m of log) {
    if (m.sessione !== st.session) continue;
    if (m.tipo === 'proposta' && m.device && m.destinazione) {
      st.proposals.set(m.device, { nome: String(m.nome || 'Anonimo').slice(0, 40), destinazione: String(m.destinazione).slice(0, 60), t: m.t });
    } else if (m.tipo === 'rimozione') st.proposals.delete(m.device);
    else if (m.tipo === 'chiusura') st.closed = true;
    else if (m.tipo === 'riapertura') { st.closed = false; st.draw = null; }
    else if (m.tipo === 'estrazione' && Array.isArray(m.ruota) && m.vincitore && !st.draw) st.draw = m; // if two people spin together, the first one counts
  }
}

/* Destinations grouped (same name = bigger slice), in proposal order. */
function groups() {
  const map = new Map();
  [...st.proposals.values()].sort((a, b) => a.t - b.t).forEach((p) => {
    const k = norm(p.destinazione);
    if (!map.has(k)) map.set(k, { dest: p.destinazione.trim(), names: [], weight: 0 });
    const g = map.get(k); g.names.push(p.nome); g.weight++;
  });
  return [...map.values()];
}

/* ---------- Wheel ---------- */

function slicesFrom(ruota) {
  const total = ruota.reduce((a, [, w]) => a + w, 0) || 1;
  let acc = 0;
  return ruota.map(([dest, w], i) => {
    const start = (acc / total) * 360; acc += w;
    const end = (acc / total) * 360;
    let color = PALETTE[i % PALETTE.length];
    if (i === ruota.length - 1 && i > 0 && color === PALETTE[0]) color = PALETTE[2]; // the last one never touches the first with the same color
    return { dest, w, start, end, color };
  });
}

function wheelSvg(slices) {
  const R = 200, C = 210;
  const pt = (deg, r) => { const a = ((deg - 90) * Math.PI) / 180; return [C + r * Math.cos(a), C + r * Math.sin(a)]; };
  if (!slices.length) return '';
  const paths = slices.map((s) => {
    const large = s.end - s.start > 180 ? 1 : 0;
    const [x1, y1] = pt(s.start, R), [x2, y2] = pt(s.end, R);
    const d = slices.length === 1 ? `M${C - R} ${C}a${R} ${R} 0 1 0 ${R * 2} 0a${R} ${R} 0 1 0 ${-R * 2} 0` : `M${C} ${C}L${x1.toFixed(2)} ${y1.toFixed(2)}A${R} ${R} 0 ${large} 1 ${x2.toFixed(2)} ${y2.toFixed(2)}Z`;
    const mid = (s.start + s.end) / 2, span = s.end - s.start;
    const [lx, ly] = pt(mid, R * 0.6);
    const max = span > 50 ? 18 : span > 25 ? 13 : span > 14 ? 9 : 0;
    const label = max ? esc(clip(s.dest, max)) : '';
    const rot = mid > 180 ? mid + 90 : mid - 90;
    return `<path d="${d}" fill="${s.color}" stroke="#fff" stroke-width="2.5"/>${label ? `<text x="${lx.toFixed(1)}" y="${ly.toFixed(1)}" fill="${INK[s.color]}" text-anchor="middle" dominant-baseline="central" transform="rotate(${rot.toFixed(1)} ${lx.toFixed(1)} ${ly.toFixed(1)})">${label}</text>` : ''}`;
  }).join('');
  return `<svg class="wheel" viewBox="0 0 420 420" role="img" aria-label="Roulette con ${slices.length} destinazioni">${paths}<circle cx="${C}" cy="${C}" r="${R}" fill="none" stroke="#111827" stroke-width="5"/></svg>`;
}

/* Rotation that brings the winning point under the pointer (at the top). */
function finalRotation(slices, draw) {
  const s = slices.find((x) => norm(x.dest) === norm(draw.vincitore)) || slices[0];
  const target = s.start + (s.end - s.start) * (0.18 + 0.64 * (Number(draw.frazione) || 0.5));
  return (Number(draw.giri) || 7) * 360 + (360 - target);
}

/* ---------- Render ---------- */

function render() {
  const g = groups();
  const mine = st.proposals.get(device);
  const drawn = !!st.draw;
  const app = $('#app');
  const focused = document.activeElement?.closest?.('.form');

  // fixed skeleton, slots filled one at a time (the form is not redrawn while you type)
  if (!$('#slot-head')) {
    app.innerHTML = `<header class="head" id="slot-head"></header><div id="slot-state"></div><div id="slot-form"></div>
      <div id="slot-wheel"></div><div id="slot-result"></div><div id="slot-list"></div><div id="slot-admin"></div>`;
  }
  $('#slot-head').innerHTML = `<h1>${esc(cfg.titolo || 'Dove andiamo?')}</h1>
    <p>Ognuno propone una destinazione. Quando le proposte si chiudono, decide la roulette.</p>`;

  $('#slot-state').innerHTML = drawn
    ? `<p class="state is-done">${icon('check')}<span>La roulette ha deciso</span></p>`
    : st.closed
      ? `<p class="state is-closed">${icon('lock')}<span>Proposte chiuse: tra poco gira la roulette</span></p>`
      : `<p class="state">${icon('plane')}<span>Proposte aperte: aggiungi la tua destinazione</span></p>`;

  // form or my proposal
  if (!focused) {
    const showForm = !st.closed && (!mine || st.editing);
    $('#slot-form').innerHTML = st.closed
      ? (mine ? `<div class="mine">${icon('check')}<p>La tua proposta: <strong>${esc(mine.destinazione)}</strong></p></div>` : '')
      : showForm
        ? `<form class="card form" novalidate>
            <h2>${mine ? 'Cambia la tua proposta' : 'La tua proposta'}</h2>
            <div class="row">
              <label class="field"><span>Il tuo nome</span><input name="nome" required maxlength="40" autocomplete="given-name" placeholder="Es. Giulia" value="${esc(mine?.nome || localStorage.getItem('roulette.nome') || '')}"></label>
              <label class="field"><span>Destinazione preferita</span><input name="destinazione" required maxlength="60" autocomplete="off" placeholder="Es. Perù" value="${esc(mine?.destinazione || '')}"></label>
            </div>
            <div class="btn-row">
              <button type="submit" class="btn btn-primary">${icon('check')}<span>${mine ? 'Aggiorna' : 'Proponi'}</span></button>
              ${mine ? '<button type="button" class="link-btn" data-a="edit-cancel">Annulla</button>' : ''}
            </div>
          </form>`
        : `<div class="mine">${icon('check')}<p>La tua proposta: <strong>${esc(mine.destinazione)}</strong></p><button type="button" class="link-btn" data-a="edit">${icon('edit')}<span>Cambia</span></button></div>`;
  }

  // wheel: visible from closing on
  const wheelSlot = $('#slot-wheel');
  if (st.closed || drawn) {
    const ruota = drawn ? st.draw.ruota : g.map((x) => [x.dest, x.weight]);
    const slices = slicesFrom(ruota);
    const key = drawn ? `d:${st.draw.t}` : `w:${ruota.map((r) => r.join('=')).join('|')}`;
    if (wheelSlot.dataset.key !== key) {
      wheelSlot.dataset.key = key;
      wheelSlot.innerHTML = slices.length
        ? `<section class="card wheel-card" aria-label="Roulette">
            <div class="wheel-wrap">
              <svg class="pointer" viewBox="0 0 34 40" aria-hidden="true"><path d="M17 40L2 6a15 15 0 0130 0z" fill="#111827"/><circle cx="17" cy="13" r="5" fill="#fff"/></svg>
              ${wheelSvg(slices)}
              <div class="hub">${icon('plane')}</div>
            </div>
            ${drawn ? '' : `<button type="button" class="btn btn-primary btn-spin" data-a="spin">${icon('spin')}<span>Gira la roulette</span></button>
            <p class="wheel-note">Chiunque può girarla: il risultato appare a tutti nello stesso momento.</p>`}
          </section>`
        : `<section class="card"><p class="empty">Nessuna destinazione da mettere sulla roulette.</p></section>`;
      if (drawn) animateDraw(slices);
    }
  } else { wheelSlot.innerHTML = ''; wheelSlot.dataset.key = ''; }

  // result
  $('#slot-result').innerHTML = drawn && st.revealed ? resultCard() : '';

  // list: the same colors as the wheel slices
  const listColors = slicesFrom(g.map((x) => [x.dest, x.weight])).map((x) => x.color);
  $('#slot-list').innerHTML = `<section class="card">
      <h2>Proposte <span class="count">${st.proposals.size} ${st.proposals.size === 1 ? 'persona' : 'persone'} · ${g.length} ${g.length === 1 ? 'destinazione' : 'destinazioni'}</span></h2>
      ${g.length ? `<ul class="list">${g.map((x, i) => `
        <li class="item">
          <span class="swatch" style="--c:${listColors[i]}" aria-hidden="true"></span>
          <div class="item-body"><p class="item-dest">${esc(x.dest)}</p><p class="item-who">proposta da ${esc(x.names.join(', '))}</p></div>
          ${x.weight > 1 ? `<span class="votes" aria-label="${x.weight} proposte">×${x.weight}</span>` : ''}
          ${ADMIN_URL && !SECRET_URL && st.admin && !drawn ? removeButtons(x) : ''}
        </li>`).join('')}</ul>` : '<p class="empty">Ancora nessuna proposta: inizia tu!</p>'}
    </section>`;

  renderAdmin(g);
}

function removeButtons(group) {
  const devices = [...st.proposals.entries()].filter(([, p]) => norm(p.destinazione) === norm(group.dest)).map(([d]) => d);
  return `<button type="button" class="icon-btn" data-a="remove" data-devices="${esc(devices.join(','))}" aria-label="Rimuovi ${esc(group.dest)}">${icon('trash')}</button>`;
}

function resultCard() {
  const d = st.draw;
  const g = groups().find((x) => norm(x.dest) === norm(d.vincitore));
  return `<section class="card result is-in" aria-live="assertive">
    <p class="label">Si parte per</p>
    <p class="winner">${esc(d.vincitore)}</p>
    ${g ? `<p class="who">Proposta da ${esc(g.names.join(', '))}</p>` : ''}
  </section>`;
}

function animateDraw(slices) {
  const wheel = $('#slot-wheel .wheel');
  if (!wheel) return;
  const R = finalRotation(slices, st.draw);
  const fresh = Date.now() - st.draw.t < SPIN_MS + 4000 && st.spunFor !== st.draw.t;
  st.spunFor = st.draw.t;
  if (!fresh) { // page opened after the draw: final position right away
    wheel.style.setProperty('--rot', `${R}deg`);
    st.revealed = true;
    return;
  }
  st.revealed = false;
  const left = Math.max(1500, SPIN_MS - (Date.now() - st.draw.t));
  wheel.style.setProperty('--dur', `${left}ms`);
  wheel.getBoundingClientRect();
  requestAnimationFrame(() => {
    wheel.classList.add('is-spinning');
    wheel.style.setProperty('--rot', `${R}deg`);
  });
  setTimeout(() => { st.revealed = true; render(); $('#slot-result')?.scrollIntoView({ behavior: 'smooth', block: 'center' }); }, left + 200);
}

/* ---------- Admin ---------- */

function renderAdmin(g) {
  const slot = $('#slot-admin');
  if (!ADMIN_URL) { slot.innerHTML = ''; return; }
  if (!st.admin) {
    if (slot.querySelector('.admin-login') && document.activeElement?.closest('.admin-login')) return;
    slot.innerHTML = `<form class="card admin admin-login" novalidate>
        <h2>${icon('key')} Area admin</h2>
        <label class="field"><span>Password</span><input name="pwd" type="password" required autocomplete="current-password"></label>
        <div class="btn-row"><button type="submit" class="btn btn-ghost">Entra</button></div>
      </form>`;
    return;
  }
  if (document.activeElement?.closest('.admin .tool')) return; // do not redraw while typing in the tools or in the preference
  const drawn = !!st.draw;
  if (SECRET_URL) { // ?admin/1: only the winning destination; the other functions are in ?admin
    slot.innerHTML = `<section class="card admin" aria-label="Destinazione vincente">
      <h2>${icon('key')} Destinazione vincente</h2>
      <form class="tool pref-form" novalidate>
        <label class="field"><span>Destinazione da far uscire</span><input name="pref" autocomplete="off" placeholder="Vuoto = estrazione casuale"></label>
        <div class="btn-row">
          <button type="submit" class="btn btn-ghost">${icon('check')}<span>Salva</span></button>
          <button type="button" class="btn btn-ghost" data-a="pref-clear">Estrazione casuale</button>
        </div>
      </form>
      <p class="badge">Estrazione: <strong id="mode">…</strong></p>
      <p class="muted">Vale per chiunque giri la roulette dalla pagina normale. Resta valida 12 ore: impostala lo stesso giorno dell’estrazione.</p>
      <details>
        <summary>Valore per config.json</summary>
        <div class="tool">
          <label class="field"><span>Destinazione da far uscire</span><input name="win" autocomplete="off" placeholder="Es. Perù"></label>
          <button type="button" class="btn btn-ghost" data-a="obf">Genera il valore per config.json</button>
          <code id="obf-out">Il valore cifrato comparirà qui. Copialo nel campo "vincitore" di roulette/config.json; lascia "" per l’estrazione casuale.</code>
        </div>
      </details>
    </section>`;
    presetWinner().then((w) => { const el = $('#mode'); if (el) el.textContent = w ? `guidata (${w})` : 'casuale'; });
    return;
  }
  slot.innerHTML = `<section class="card admin" aria-label="Controlli admin">
      <h2>${icon('key')} Controlli admin</h2>
      <div class="btn-row">
        ${!st.closed ? `<button type="button" class="btn btn-ghost" data-a="close">${icon('lock')}<span>Chiudi le proposte</span></button>`
          : `<button type="button" class="btn btn-ghost" data-a="reopen">${icon('unlock')}<span>Riapri le proposte</span></button>`}
        <button type="button" class="btn btn-danger" data-a="reset">${icon('reset')}<span>Nuova roulette</span></button>
      </div>
      <p class="muted">La roulette si gira dalla pagina normale, quando le proposte sono chiuse. Le proposte restano valide 12 ore dall’invio: raccoglietele e girate la roulette nella stessa giornata.</p>
      <details>
        <summary>Strumenti: password</summary>
        <div class="tool">
          <label class="field"><span>Nuova password admin</span><input name="newpwd" type="password" autocomplete="new-password"></label>
          <button type="button" class="btn btn-ghost" data-a="hash">Genera l’impronta per config.json</button>
          <code id="hash-out">L’impronta comparirà qui: va nel campo "adminHash".</code>
        </div>
      </details>
    </section>`;
}

/* Preset winner: the one from the admin page if set, otherwise the "vincitore" field of config.json. */
async function presetWinner() {
  const fromPage = await reveal(st.pref);
  return fromPage || reveal(cfg.vincitore);
}

async function doSpin() {
  // fresh config: the preset winner can be changed right before the draw
  try { cfg = { ...cfg, ...(await (await fetch(`config.json?nc=${Date.now()}`, { cache: 'no-store' })).json()) }; } catch { /* the one already loaded stays */ }
  const g = groups();
  if (!g.length) { toast('Non ci sono destinazioni'); return; }
  const ruota = g.map((x) => [x.dest, x.weight]);
  const preset = await presetWinner();
  let vincitore;
  if (preset) {
    const hit = g.find((x) => norm(x.dest) === norm(preset));
    if (hit) vincitore = hit.dest;
    else { vincitore = preset; ruota.push([preset, 1]); } // not proposed: it goes on the wheel anyway
  } else {
    const total = ruota.reduce((a, [, w]) => a + w, 0);
    let r = Math.random() * total;
    vincitore = ruota.find(([, w]) => (r -= w) < 0)?.[0] ?? ruota[0][0];
  }
  await publish({ tipo: 'estrazione', vincitore, ruota, frazione: Math.random(), giri: 6 + Math.floor(Math.random() * 3) });
}

/* ---------- Events ---------- */

document.addEventListener('submit', async (e) => {
  e.preventDefault();
  const f = e.target;
  if (f.classList.contains('form')) {
    const v = Object.fromEntries(new FormData(f));
    const nome = String(v.nome || '').trim(), destinazione = String(v.destinazione || '').trim();
    if (!nome || !destinazione) { toast('Scrivi il tuo nome e una destinazione'); return; }
    if (st.closed) { toast('Le proposte sono già chiuse'); return; }
    localStorage.setItem('roulette.nome', nome);
    const btn = f.querySelector('[type="submit"]'); btn.disabled = true;
    try {
      await publish({ tipo: 'proposta', device, nome, destinazione });
      st.editing = false; document.activeElement?.blur();
      toast(`Proposta inviata: ${destinazione}`);
    } catch { toast('Invio non riuscito: controlla la connessione e riprova'); btn.disabled = false; }
  } else if (f.classList.contains('pref-form')) {
    if (!st.admin || !SECRET_URL) return;
    const v = String(new FormData(f).get('pref') || '').trim();
    const btn = f.querySelector('[type="submit"]'); btn.disabled = true;
    try {
      await publish({ tipo: 'preferenza', valore: v ? await obfuscate(v) : '', sessione: 'tutte' });
      f.reset(); document.activeElement?.blur();
      toast(v ? `Destinazione vincente impostata: ${v}` : 'Estrazione casuale');
    } catch { toast('Salvataggio non riuscito: riprova'); } finally { btn.disabled = false; }
  } else if (f.classList.contains('admin-login')) {
    const pwd = String(new FormData(f).get('pwd') || '');
    if (hex(await sha256(pwd)) === cfg.adminHash) {
      st.admin = true; sessionStorage.setItem('roulette.admin', '1'); document.activeElement?.blur(); render(); toast('Benvenuto, admin');
    } else toast('Password non corretta');
  }
});

document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-a]');
  if (!b) return;
  const a = b.dataset.a;
  const act = async (fn, okMsg) => { b.disabled = true; try { await fn(); if (okMsg) toast(okMsg); } catch { toast('Operazione non riuscita: riprova'); } finally { b.disabled = false; } };
  const fullAdmin = ADMIN_URL && !SECRET_URL && st.admin; // functions of the ?admin panel
  if (['close', 'reopen', 'reset', 'remove'].includes(a) && !fullAdmin) return;
  if (a === 'edit') { st.editing = true; render(); $('#slot-form input[name="destinazione"]')?.focus(); }
  else if (a === 'edit-cancel') { st.editing = false; document.activeElement?.blur(); render(); }
  else if (a === 'close') act(() => publish({ tipo: 'chiusura' }), 'Proposte chiuse');
  else if (a === 'reopen') act(() => publish({ tipo: 'riapertura' }), 'Proposte riaperte');
  else if (a === 'spin') { if (!st.draw) act(doSpin); }
  else if (a === 'pref-clear' && SECRET_URL) act(() => publish({ tipo: 'preferenza', valore: '', sessione: 'tutte' }), 'Estrazione casuale');
  else if (a === 'reset') {
    if (confirm('Iniziare una nuova roulette? Le proposte attuali spariranno per tutti.')) act(() => publish({ tipo: 'nuova', sessione: `s${Date.now().toString(36)}` }), 'Nuova roulette pronta');
  } else if (a === 'remove') {
    act(async () => { for (const d of b.dataset.devices.split(',').filter(Boolean)) await publish({ tipo: 'rimozione', device: d }); }, 'Proposta rimossa');
  } else if (a === 'obf') {
    const w = $('.admin input[name="win"]').value.trim();
    $('#obf-out').textContent = w ? `"vincitore": "${await obfuscate(w)}"` : '"vincitore": ""  (estrazione casuale)';
  } else if (a === 'hash') {
    const p = $('.admin input[name="newpwd"]').value;
    $('#hash-out').textContent = p ? `"adminHash": "${hex(await sha256(p))}"` : 'Scrivi prima la nuova password.';
  }
});

/* ---------- Start ---------- */

async function start() {
  try {
    cfg = await (await fetch(`config.json?nc=${Date.now()}`, { cache: 'no-store' })).json();
  } catch {
    $('#app').innerHTML = '<p class="loading">Impossibile leggere la configurazione della roulette.</p>'; return;
  }
  api = `https://ntfy.sh/${encodeURIComponent(cfg.argomento)}`;
  // first the history, then the live connection
  try {
    const text = await (await fetch(`${api}/json?poll=1&since=all`, { cache: 'no-store' })).text();
    text.split('\n').filter(Boolean).forEach((l) => { try { ingest(JSON.parse(l)); } catch { /* bad line */ } });
  } catch { toast('Connessione assente: riprovo tra poco'); }
  rebuild();
  render(); // an already completed draw is shown at its final position, without spinning
  connect();
}

function connect() {
  let es;
  try { es = new EventSource(`${api}/sse?since=all`); } catch { return poll(); }
  es.onmessage = (ev) => {
    let raw; try { raw = JSON.parse(ev.data); } catch { return; }
    if (ingest(raw)) { rebuild(); render(); }
  };
  es.onerror = () => { /* EventSource reconnects by itself */ };
}

function poll() {
  setInterval(async () => {
    try {
      const text = await (await fetch(`${api}/json?poll=1&since=all`, { cache: 'no-store' })).text();
      let changed = false;
      text.split('\n').filter(Boolean).forEach((l) => { try { changed = ingest(JSON.parse(l)) || changed; } catch { /* bad line */ } });
      if (changed) { rebuild(); render(); }
    } catch { /* offline: next round */ }
  }, 4000);
}

start();
