const $ = (s, r = document) => r.querySelector(s);
const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const app = $('#app');

const PAGES = [
  { id: '', label: 'Accueil' },
  { id: 'worldtour', label: 'World Tour' },
  { id: 'proteams', label: 'ProTeams' },
  { id: 'amateur', label: 'Amateurs' },
  { id: 'feminin', label: 'Féminin' },
  { id: 'classements', label: 'Classements' },
];
$('#nav').innerHTML = PAGES.map((p) => `<a href="#/${p.id}" data-p="${p.id}">${p.label}</a>`).join('');

const cache = {};
const STATIC = !/^(localhost|127\.|\[::1\])/.test(location.hostname);
function staticUrl(url) {
  const u = new URL(url, location.href), p = u.searchParams;
  return u.pathname === '/api/news' ? `data/news-${p.get('topic')}.json` : `data/results-${p.get('circuit')}.json`;
}
async function api(url, force) {
  if (STATIC) url = staticUrl(url);
  if (!force && cache[url] && Date.now() - cache[url].t < 120000) return cache[url].v;
  const r = await fetch(url);
  const v = await r.json();
  if (!r.ok) throw new Error(v.error || r.status);
  cache[url] = { t: Date.now(), v };
  return v;
}
function stamp(d) {
  const t = new Date(d.updated).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  $('#dot').className = 'dot ' + (d.offline ? 'warn' : 'ok');
  $('#stamp').textContent = d.offline ? `Hors ligne · dernières données de ${t}` : `Mis à jour à ${t}`;
}

function ago(ts) {
  const m = Math.round((Date.now() - ts) / 60000);
  if (m < 2) return "à l'instant";
  if (m < 60) return `il y a ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `il y a ${h} h`;
  const d = Math.round(h / 24);
  return d < 8 ? `il y a ${d} j` : new Date(ts).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}
const fresh = (a) => Date.now() - a.date < 6 * 3600 * 1000;
const initials = (s) => (s || '?').split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toUpperCase();
const img = (a) => (a.image ? `<img src="${esc(a.image)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : '');
const when = (a) => `${fresh(a) ? '<span class="new">● </span>' : ''}${ago(a.date)}`;

const card = (a) => `<a class="card" href="${esc(a.link)}" target="_blank" rel="noopener"><div class="ph">${esc(initials(a.source))}${img(a)}</div><h3>${esc(a.title)}</h3><div class="meta"><b>${esc(a.source)}</b> · ${when(a)}</div></a>`;
const tile = (a, cls) => `<a class="tile ${cls}" href="${esc(a.link)}" target="_blank" rel="noopener">${img(a)}<div class="tx"><div class="kick">${esc(a.cat || a.source)}</div><h3>${esc(a.title)}</h3><div class="meta" style="color:#ddd;margin-top:6px">${esc(a.source)} · ${when(a)}</div></div></a>`;
const skeleton = (n = 4) => `<div class="grid">${'<div class="skel"></div>'.repeat(n)}</div>`;
const fail = (e) => `<div class="err">Impossible de charger les données (${esc(e.message)}).<br>Vérifie ta connexion puis clique sur ↻.</div>`;
const rail = (items, n = 8) => {
  const withImg = items.filter((a) => a.image);
  const pick = withImg.length >= 4 ? withImg : items;
  return `<div class="rail">${pick.slice(0, n).map(card).join('')}</div>`;
};
const section = (title, link, inner) => `<div class="sec"><h2>${title}</h2>${link ? `<a href="#/${link}">Tout voir →</a>` : ''}</div>${inner}`;

function wireFilter(items) {
  let lang = 'all', q = '';
  const draw = () => {
    const f = items.filter((a) => (lang === 'all' || a.lang === 'fr') && (!q || (a.title + a.source + (a.cat || '')).toLowerCase().includes(q)));
    $('#g').innerHTML = f.length ? f.slice(0, 40).map(card).join('') : '<div class="empty" style="grid-column:1/-1">Aucun article.</div>';
  };
  $('#q').oninput = (e) => { q = e.target.value.toLowerCase().trim(); draw(); };
  document.querySelectorAll('.chip').forEach((c) => (c.onclick = () => { lang = c.dataset.l; document.querySelectorAll('.chip').forEach((x) => x.classList.toggle('on', x === c)); draw(); }));
  draw();
}

// ----- résultats -----
const flag = (cc) => (cc ? `<span class="cc">${esc(cc)}</span>` : '');
function winsBoard(races, n = 10) {
  const m = {};
  races.forEach((r) => { const k = r.winner.name; (m[k] ||= { name: k, cc: r.winner.cc, w: [] }).w.push(r.race); });
  return Object.values(m).sort((a, b) => b.w.length - a.w.length || a.name.localeCompare(b.name)).slice(0, n);
}
const board = (list) => `<div class="tbl">${list.map((r, i) => `<div class="rk"><i>${i + 1}</i><div><b>${esc(r.name)}</b>${flag(r.cc)}<small>${esc(r.w.slice(0, 3).join(' · '))}${r.w.length > 3 ? '…' : ''}</small></div><b>${r.w.length}</b></div>`).join('')}</div>`;
function resultsTable(races) {
  const p = (x) => (x ? esc(x.name) : '—');
  return `<div class="tbl"><table><thead><tr><th>Course</th><th>Date</th><th>Vainqueur</th></tr></thead><tbody>${[...races].reverse().map((r) => `<tr><td><b>${esc(r.race)}</b></td><td class="r">${esc(r.date)}</td><td><div class="pod"><b>${p(r.winner)}${flag(r.winner.cc)}</b>${r.second ? `<span>2. ${p(r.second)} · 3. ${p(r.third)}</span>` : ''}</div></td></tr>`).join('')}</tbody></table></div>`;
}

// ----- pages -----
async function pageHome(force) {
  app.innerHTML = skeleton(4);
  const [u, am, fe, wt] = await Promise.all([
    api('/api/news?topic=une', force), api('/api/news?topic=amateur', force), api('/api/news?topic=feminin', force),
    api('/api/results?circuit=wt', force).catch(() => null)]);
  stamp(u);
  const pool = u.items.filter((a) => a.image);
  const hero = pool.slice(0, 3);
  const used = new Set(hero);
  const rest = u.items.filter((a) => !used.has(a));
  const last = wt ? wt.races.slice(-6).reverse() : [];
  app.innerHTML = `
  <section class="hero">${tile(hero[0] || u.items[0], 'big')}<div class="col">${hero.slice(1, 3).map((a) => tile(a, 'sm')).join('')}</div></section>
  ${section("L'actualité", '', rail(rest, 10))}
  ${last.length ? section('Derniers résultats World Tour', 'worldtour', `<div class="rail">${last.map((r) => `<a class="srcc" href="#/worldtour" style="background:var(--soft)"><span class="kick" style="color:var(--mut)">${esc(r.date)}</span><h3>${esc(r.race)}</h3><p style="flex:none"><b style="color:var(--ink)">${esc(r.winner.name)}</b>${flag(r.winner.cc)}</p></a>`).join('')}</div>`) : ''}
  ${section('Amateurs & jeunes', 'amateur', rail(am.items, 8))}
  ${section('Cyclisme féminin', 'feminin', rail(fe.items, 8))}`;
}

async function pageNews(topic, title, lead, force, circuit) {
  app.innerHTML = `<h1>${title}</h1><p class="lead">${lead}</p>${skeleton(8)}`;
  const jobs = [api('/api/news?topic=' + topic, force)];
  if (circuit) jobs.push(api('/api/results?circuit=' + circuit, force).catch(() => null));
  const [n, res] = await Promise.all(jobs);
  stamp(n);
  app.innerHTML = `<h1>${title}</h1><p class="lead">${lead}</p>
  <div class="tools"><input id="q" type="search" placeholder="Rechercher un coureur, une équipe, une course…" aria-label="Rechercher"><button class="chip on" data-l="all">Tout</button><button class="chip" data-l="fr">Français</button></div>
  <div id="g" class="grid"></div>
  ${res ? section(`Résultats ${circuit === 'ps' ? 'ProSeries' : 'World Tour'} ${res.season}`, '', `<div class="two"><div>${resultsTable(res.races)}</div><div><h2 style="font-size:18px;margin-bottom:12px">Victoires sur la saison</h2>${board(winsBoard(res.races))}<p class="note">Calculé sur les ${res.races.length} épreuves du tableau (source : Wikipédia). Points UCI officiels : onglet Classements.</p></div></div>`) : ''}`;
  wireFilter(n.items);
}

function pageClassements() {
  $('#dot').className = 'dot ok'; $('#stamp').textContent = 'Liens vers les classements officiels';
  const S = [
    ['UCI', 'Classements officiels : individuel, équipes, nations.', [['Classement individuel', 'https://dataride.uci.ch/iframe/RankingDetails/1'], ['Site UCI', 'https://www.uci.org/']]],
    ['ProCyclingStats', 'Classements en direct, fiches coureurs, calendriers.', [['Classements', 'https://www.procyclingstats.com/rankings.php'], ['Calendrier', 'https://www.procyclingstats.com/races.php'], ['Équipes', 'https://www.procyclingstats.com/teams.php']]],
    ['DirectVelo', 'Cyclisme amateur : résultats, engagés, interviews.', [['Actualités', 'https://www.directvelo.com/actualites'], ['Résultats', 'https://www.directvelo.com/actualites/categorie/1/resultats'], ['Interviews', 'https://www.directvelo.com/actualites/categorie/34/interview']]],
    ['Presse', 'Agrégée automatiquement : presse FR (Google Actualités), Cyclingnews, inrng, VeloNews, Sports.fr.', [['Cyclingnews', 'https://www.cyclingnews.com/'], ['inrng', 'https://inrng.com/']]],
  ];
  app.innerHTML = `<h1>Classements</h1><p class="lead">ProCyclingStats et l'UCI n'autorisent pas la lecture automatique : leurs classements sont à un clic.</p>
  <div class="src-grid">${S.map(([t, d, l]) => `<div class="srcc"><h3>${t}</h3><p>${d}</p><div class="links">${l.map(([a, u]) => `<a href="${u}" target="_blank" rel="noopener">${a} ↗</a>`).join('')}</div></div>`).join('')}</div>`;
}

async function route(force) {
  const id = (location.hash.replace(/^#\/?/, '') || '').split('/')[0];
  document.querySelectorAll('nav a').forEach((a) => a.classList.toggle('on', a.dataset.p === id));
  $('#nav').classList.remove('open'); $('#burger').setAttribute('aria-expanded', 'false');
  window.scrollTo(0, 0);
  try {
    if (id === '') await pageHome(force);
    else if (id === 'worldtour') await pageNews('worldtour', 'World Tour', 'Les équipes WorldTour, leurs courses et leurs résultats.', force, 'wt');
    else if (id === 'proteams') await pageNews('proteams', 'ProTeams', 'Équipes ProTeam et circuit UCI ProSeries.', force, 'ps');
    else if (id === 'amateur') await pageNews('amateur', 'Amateurs & jeunes', 'Divisions nationales, Continental, espoirs et juniors.', force);
    else if (id === 'feminin') await pageNews('feminin', 'Cyclisme féminin', "Women's WorldTour et peloton féminin.", force);
    else if (id === 'classements') pageClassements();
    else location.hash = '#/';
  } catch (e) { app.innerHTML = fail(e); $('#dot').className = 'dot warn'; $('#stamp').textContent = 'Connexion impossible'; }
}
window.addEventListener('hashchange', () => route());
$('#refresh').onclick = () => { Object.keys(cache).forEach((k) => delete cache[k]); route(true); };
$('#burger').onclick = () => { const o = $('#nav').classList.toggle('open'); $('#burger').setAttribute('aria-expanded', o); };
setInterval(() => { Object.keys(cache).forEach((k) => delete cache[k]); route(); }, 10 * 60 * 1000);
route();
