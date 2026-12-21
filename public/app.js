const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const app = $('#app');

const PAGES = [
  { id: '', label: 'Accueil' }, { id: 'worldtour', label: 'World Tour' }, { id: 'proteams', label: 'ProTeams' },
  { id: 'amateur', label: 'Amateurs' }, { id: 'feminin', label: 'Féminin' }, { id: 'classements', label: 'Classements' },
];
$('#nav').innerHTML = PAGES.map((p) => `<a href="#/${p.id}" data-p="${p.id}">${p.label}</a>`).join('');

// ---------- données ----------
const STATIC = !/^(localhost|127\.|\[::1\])/.test(location.hostname);
const staticUrl = (url) => { const u = new URL(url, location.href), p = u.searchParams; return u.pathname === '/api/news' ? `data/news-${p.get('topic')}.json` : `data/results-${p.get('circuit')}.json`; };
const cache = {};
async function api(url, force) {
  if (STATIC) url = staticUrl(url);
  if (!force && cache[url] && Date.now() - cache[url].t < 120000) return cache[url].v;
  const r = await fetch(url); const v = await r.json();
  if (!r.ok) throw new Error(v.error || r.status);
  cache[url] = { t: Date.now(), v }; return v;
}
const news = (t, f) => api('/api/news?topic=' + t, f);
const res = (c, f) => api('/api/results?circuit=' + c, f).catch(() => null);
let FB = { all: [], men: [], women: [], amateur: [] };
const fbReady = fetch('fallbacks.json').then((r) => r.json()).then((j) => (FB = j)).catch(() => {});
function stamp(d) {
  const t = new Date(d.updated).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' });
  $('#dot').className = 'dot ' + (d.offline ? 'warn' : 'ok');
  $('#stamp').textContent = d.offline ? `Hors ligne · dernières données de ${t}` : `Mis à jour à ${t}`;
}

// ---------- helpers ----------
const hash = (s) => [...String(s)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7);
function fallback(a, set = 'men') { const l = FB[set] && FB[set].length ? FB[set] : FB.all; return l.length ? l[Math.abs(hash(a.title || a)) % l.length] : ''; }
function ago(ts) {
  const m = Math.round((Date.now() - ts) / 60000);
  if (m < 2) return "à l'instant"; if (m < 60) return `il y a ${m} min`;
  const h = Math.round(m / 60); if (h < 24) return `il y a ${h} h`;
  const d = Math.round(h / 24);
  return d < 8 ? `il y a ${d} j` : new Date(ts).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}
const fresh = (a) => Date.now() - a.date < 6 * 3600 * 1000;
let CUR_SET = 'men';
const photo = (a, set) => {
  const fb = fallback(a, set || CUR_SET);
  return `<img src="${esc(a.image || fb)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="if(this.dataset.f!=='1'){this.dataset.f='1';this.src='${esc(fb)}'}">`;
};
const badge = (a) => `<span class="badge">${esc(a.cat || a.source)}</span>${fresh(a) ? '<span class="badge hot">Nouveau</span>' : ''}`;
const card = (a, set) => `<a class="card" href="${esc(a.link)}" target="_blank" rel="noopener"><div class="ph">${photo(a, set)}<div class="bd">${badge(a)}</div></div><h3>${esc(a.title)}</h3><div class="meta"><b>${esc(a.source)}</b> · ${ago(a.date)}${a.lang !== 'fr' && !a.fr ? ' · ' + a.lang.toUpperCase() : ''}</div></a>`;
const skeleton = (n = 4) => `<div class="grid">${'<div class="skel"></div>'.repeat(n)}</div>`;
const fail = (e) => `<div class="err">Impossible de charger les données (${esc(e.message)}).<br>Vérifie ta connexion puis clique sur ↻.</div>`;
const empty = (t) => `<div class="empty">${t}</div>`;

// drapeaux
const ISO = { SLO: 'SI', BEL: 'BE', NED: 'NL', FRA: 'FR', ITA: 'IT', ESP: 'ES', GBR: 'GB', DEN: 'DK', NOR: 'NO', SUI: 'CH', GER: 'DE', USA: 'US', AUS: 'AU', COL: 'CO', MEX: 'MX', POL: 'PL', POR: 'PT', AUT: 'AT', CAN: 'CA', ECU: 'EC', NZL: 'NZ', IRL: 'IE', LUX: 'LU', SWE: 'SE', CZE: 'CZ', KAZ: 'KZ', ERI: 'ER', RSA: 'ZA', JPN: 'JP', LAT: 'LV', SVK: 'SK', UKR: 'UA', EST: 'EE', CHN: 'CN', HUN: 'HU', SLO2: 'SI', RUS: 'RU', ETH: 'ET', VEN: 'VE', ARG: 'AR', BRA: 'BR', CRO: 'HR', FIN: 'FI', UAE: 'AE', KSA: 'SA' };
const flagEmoji = (cc) => { const i = ISO[cc]; return i ? String.fromCodePoint(...[...i].map((c) => 127397 + c.charCodeAt(0))) : ''; };
const NATION = { SLO: 'Slovénie', BEL: 'Belgique', NED: 'Pays-Bas', FRA: 'France', ITA: 'Italie', ESP: 'Espagne', GBR: 'Royaume-Uni', DEN: 'Danemark', NOR: 'Norvège', SUI: 'Suisse', GER: 'Allemagne', USA: 'États-Unis', AUS: 'Australie', COL: 'Colombie', MEX: 'Mexique', POL: 'Pologne', POR: 'Portugal', AUT: 'Autriche', CAN: 'Canada', ECU: 'Équateur', NZL: 'Nouvelle-Zélande', IRL: 'Irlande', LUX: 'Luxembourg', SWE: 'Suède', CZE: 'Tchéquie', KAZ: 'Kazakhstan', ERI: 'Érythrée', RSA: 'Afrique du Sud', JPN: 'Japon', LAT: 'Lettonie', SVK: 'Slovaquie', ETH: 'Éthiopie' };
const flag = (cc) => (cc ? `<span class="fl" title="${esc(NATION[cc] || cc)}">${flagEmoji(cc)} ${esc(cc)}</span>` : '');

// noms de courses en français
const FR_RACE = { 'Tour Down Under': 'Tour Down Under', 'Cadel Evans Great Ocean Road Race': 'Cadel Evans Great Ocean Road Race', 'Tour of Bruges': 'Tour de Bruges', 'Gent–Wevelgem': 'Gand-Wevelgem', 'Tour of Flanders': 'Tour des Flandres', 'Tour of the Basque Country': 'Tour du Pays basque', "Giro d'Italia": "Tour d'Italie", 'Giro d’Italia': "Tour d'Italie", 'Vuelta a España': "Tour d'Espagne", 'La Vuelta Femenina': "Tour d'Espagne féminin", 'Il Lombardia': 'Tour de Lombardie', 'Tour of Guangxi': 'Tour du Guangxi', 'Tour of Britain Women': 'Tour de Grande-Bretagne féminin', 'Tour de Pologne': 'Tour de Pologne', 'Volta a Catalunya': 'Tour de Catalogne', 'Tour de Suisse Women': 'Tour de Suisse féminin', 'Tour of Chongming Island': "Tour de l'île de Chongming", 'Grand Prix Cycliste de Québec': 'Grand Prix cycliste de Québec', 'Grand Prix Cycliste de Montréal': 'Grand Prix cycliste de Montréal', 'Giro d\'Italia Women': "Tour d'Italie féminin", 'Tour de France Femmes': 'Tour de France Femmes', 'Milan–San Remo Women': 'Milan-Sanremo Femmes', 'Milan–San Remo': 'Milan-Sanremo', 'Liège–Bastogne–Liège Femmes': 'Liège-Bastogne-Liège Femmes', 'Liège–Bastogne–Liège': 'Liège-Bastogne-Liège', 'Strade Bianche Donne': 'Strade Bianche Femmes', 'Copenhagen Sprint': 'Copenhagen Sprint', 'Renewi Tour': 'Renewi Tour', 'Bretagne Classic': 'Bretagne Classic' };
const raceName = (n) => FR_RACE[n] || n;
const MONTHS = { January: 'janvier', February: 'février', March: 'mars', April: 'avril', May: 'mai', June: 'juin', July: 'juillet', August: 'août', September: 'septembre', October: 'octobre', November: 'novembre', December: 'décembre' };
const dateFr = (d) => String(d).replace(/[A-Z][a-z]+/g, (m) => MONTHS[m] || m);

// ---------- composants résultats ----------
const avatar = (p, big) => `<span class="av${big ? ' big' : ''}">${p && p.img ? `<img src="${esc(p.img)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.remove()">` : ''}<i>${esc((p ? p.name : '?').split(/\s+/).map((w) => w[0]).slice(0, 2).join(''))}</i></span>`;
function resultsList(races) {
  if (!races || !races.length) return empty('Aucun résultat disponible.');
  return `<div class="rlist">${[...races].reverse().map((r) => `<div class="rrow"><div class="rd"><span>${esc(dateFr(r.date))}</span></div><div class="rn"><b>${esc(raceName(r.race))}</b><small>${r.cc ? flag(r.cc) : ''}</small></div><div class="rw">${avatar(r.winner)}<div><b>${esc(r.winner.name)}</b> ${flag(r.winner.cc)}${r.second ? `<small>2. ${esc(r.second.name)} · 3. ${esc(r.third ? r.third.name : '—')}</small>` : ''}</div></div></div>`).join('')}</div>`;
}
function tally(races) {
  const m = {};
  races.forEach((r) => {
    [[r.winner, 'w'], [r.second, 'p'], [r.third, 'p']].forEach(([p, k]) => {
      if (!p) return; const o = (m[p.name] ||= { name: p.name, cc: p.cc, img: p.img, w: [], p: 0 });
      if (k === 'w') { o.w.push(r.race); o.p++; } else o.p++;
      if (p.img) o.img = p.img;
    });
  });
  return Object.values(m).filter((x) => x.w.length).sort((a, b) => b.w.length - a.w.length || b.p - a.p || a.name.localeCompare(b.name));
}
function winsBoard(races, n = 12) {
  const list = tally(races).slice(0, n);
  if (!list.length) return empty('Aucune victoire à afficher.');
  const top = list.slice(0, 3), rest = list.slice(3);
  return `<div class="podium">${top.map((r, i) => `<div class="pcard p${i + 1}"><div class="pimg">${avatar(r, true)}<em>${i + 1}</em></div><h3>${esc(r.name)}</h3><div class="meta">${flag(r.cc)}</div><div class="big">${r.w.length}<small> victoire${r.w.length > 1 ? 's' : ''}</small></div><p>${esc(r.w.slice(0, 4).map(raceName).join(' · '))}${r.w.length > 4 ? '…' : ''}</p></div>`).join('')}</div>
  <div class="rlist" style="margin-top:20px">${rest.map((r, i) => `<div class="rrow"><div class="rd"><b>${i + 4}</b></div><div class="rn" style="flex:1">${avatar(r)}<div><b>${esc(r.name)}</b> ${flag(r.cc)}<small>${esc(r.w.slice(0, 3).map(raceName).join(' · '))}</small></div></div><div class="rw"><b>${r.w.length}</b>&nbsp;<small style="display:inline">vict.</small></div></div>`).join('')}</div>`;
}

// ---------- gabarit de page à onglets ----------
function pageShell({ title, lead, set, tabs, tab, base }) {
  const bg = fallback(title, set);
  return `<section class="banner" style="--bg:url('${esc(bg)}')"><div class="bnr"><h1>${title}</h1><p>${lead}</p></div></section>
  <div class="tabs" role="tablist">${tabs.map(([id, l]) => `<a role="tab" class="${id === tab ? 'on' : ''}" href="#/${base}${id ? '/' + id : ''}">${l}</a>`).join('')}</div>
  <div id="tab">${skeleton(8)}</div>`;
}
function newsView(items) {
  return `<div class="tools"><input id="q" type="search" placeholder="Rechercher un coureur, une équipe, une course…" aria-label="Rechercher"></div><div id="g" class="grid"></div>`;
}
function wireNews(items, set) {
  let q = '';
  const draw = () => {
    const f = items.filter((a) => !q || (a.title + a.source + (a.cat || '')).toLowerCase().includes(q));
    $('#g').innerHTML = f.length ? f.slice(0, 40).map((a) => card(a, set)).join('') : empty('Aucun article.');
  };
  $('#q').oninput = (e) => { q = e.target.value.toLowerCase().trim(); draw(); };
  draw();
}

async function sectionPage(cfg, tab, force) {
  CUR_SET = cfg.set; await fbReady;
  const tabs = cfg.tabs;
  tab = tabs.some(([id]) => id === tab) ? tab : tabs[0][0];
  app.innerHTML = pageShell({ ...cfg, tab });
  const box = $('#tab');
  const n = await news(cfg.topic, force); stamp(n);
  if (tab === 'actu') { box.innerHTML = newsView(n.items); wireNews(n.items, cfg.set); return; }
  if (cfg.custom && cfg.custom[tab]) { box.innerHTML = cfg.custom[tab](n.items); if (cfg.after && cfg.after[tab]) cfg.after[tab](n.items); return; }
  const r = await res(cfg.circuit, force);
  if (!r) { box.innerHTML = empty('Résultats indisponibles pour le moment.'); return; }
  if (tab === 'resultats') box.innerHTML = `<div class="sec" style="margin-top:0"><h2>Résultats ${r.season}</h2><span class="meta">${r.races.length} épreuves</span></div>${resultsList(r.races)}`;
  if (tab === 'victoires') box.innerHTML = `<div class="sec" style="margin-top:0"><h2>Victoires sur la saison ${r.season}</h2></div>${winsBoard(r.races)}<p class="note">Classement calculé sur les ${r.races.length} épreuves de l'onglet Résultats. Pour les points UCI officiels, voir la page Classements.</p>`;
}

const SECTIONS = {
  worldtour: { topic: 'worldtour', circuit: 'wt', set: 'men', title: 'World Tour', lead: 'Les plus grandes équipes et les plus grandes courses du monde.', tabs: [['actu', 'Actualités'], ['resultats', 'Résultats'], ['victoires', 'Victoires']] },
  proteams: { topic: 'proteams', circuit: 'ps', set: 'men', title: 'ProTeams', lead: 'Le deuxième échelon : ProTeams et circuit UCI ProSeries.', tabs: [['actu', 'Actualités'], ['resultats', 'Résultats'], ['victoires', 'Victoires']] },
  feminin: { topic: 'feminin', circuit: 'wwt', set: 'women', title: 'Cyclisme féminin', lead: "Women's WorldTour : courses, équipes et championnes.", tabs: [['actu', 'Actualités'], ['resultats', 'Résultats'], ['victoires', 'Victoires']] },
  amateur: {
    topic: 'amateur', set: 'amateur', title: 'Amateurs & jeunes', lead: 'Divisions nationales, Continental, espoirs, juniors et cyclo-cross.',
    tabs: [['actu', 'Actualités'], ['resultats', 'Résultats'], ['transferts', 'Équipes & transferts']],
    custom: {
      resultats: () => '<div id="g" class="grid"></div>', transferts: () => '<div id="g" class="grid"></div>',
    },
    after: {},
  },
};
const AM_RES = /\b(1er|1ère|1re|s'impose|vainqueur|victoire|résultats?|classement|remporte)\b/i;
const AM_TR = /(transfert|maillot|équipe|recrue|recrut|signe|rejoint|effectif|staff|contrat|rejoindra|saison 2027)/i;
SECTIONS.amateur.after.resultats = (items) => { $('#g').innerHTML = (items.filter((a) => AM_RES.test(a.title)).slice(0, 40).map((a) => card(a, 'amateur')).join('')) || empty('Aucun résultat récent.'); };
SECTIONS.amateur.after.transferts = (items) => { $('#g').innerHTML = (items.filter((a) => AM_TR.test(a.title + ' ' + (a.cat || ''))).slice(0, 40).map((a) => card(a, 'amateur')).join('')) || empty('Rien de neuf.'); };

// ---------- accueil ----------
let slideTimer;
async function pageHome(force) {
  CUR_SET = 'men'; await fbReady;
  app.innerHTML = skeleton(4);
  const [u, am, fe, wt] = await Promise.all([news('une', force), news('amateur', force), news('feminin', force), res('wt', force)]);
  stamp(u);
  const withImg = u.items.filter((a) => a.image);
  const slides = (withImg.length >= 3 ? withImg : u.items).slice(0, 5);
  const used = new Set(slides);
  const rest = u.items.filter((a) => !used.has(a));
  const last = wt ? wt.races.slice(-8).reverse() : [];
  const rail = (items, set, id) => `<div class="railw"><button class="arr l" data-r="${id}" aria-label="Précédent">‹</button><div class="rail" id="${id}">${items.map((a) => card(a, set)).join('')}</div><button class="arr r" data-r="${id}" aria-label="Suivant">›</button></div>`;
  const sec = (t, link, inner) => `<div class="sec"><h2>${t}</h2>${link ? `<a href="#/${link}">Tout voir ›</a>` : ''}</div>${inner}`;
  const pick = (items) => { const w = items.filter((a) => a.image); return (w.length >= 5 ? w : items).slice(0, 10); };
  app.innerHTML = `
  <section class="hero" id="hero">${slides.map((a, i) => `<a class="slide${i ? '' : ' on'}" href="${esc(a.link)}" target="_blank" rel="noopener">${photo(a)}<div class="tx"><span class="badge solid">${esc(a.cat || a.source)}</span><h2>${esc(a.title)}</h2><div class="meta">${esc(a.source)} · ${ago(a.date)}</div></div></a>`).join('')}
    <button class="arr l" id="hp" aria-label="Précédent">‹</button><button class="arr r" id="hn" aria-label="Suivant">›</button>
    <div class="dots">${slides.map((_, i) => `<i class="${i ? '' : 'on'}"></i>`).join('')}</div></section>
  ${sec("L'actualité", '', rail(rest.slice(0, 12), 'men', 'r1'))}
  ${last.length ? sec('Derniers résultats World Tour', 'worldtour/resultats', `<div class="railw"><button class="arr l" data-r="r2">‹</button><div class="rail" id="r2">${last.map((r) => `<a class="rcard" href="#/worldtour/resultats">${avatar(r.winner, true)}<div><span class="kick">${esc(dateFr(r.date))}</span><h3>${esc(raceName(r.race))}</h3><p><b>${esc(r.winner.name)}</b> ${flag(r.winner.cc)}</p></div></a>`).join('')}</div><button class="arr r" data-r="r2">›</button></div>`) : ''}
  ${sec('Amateurs & jeunes', 'amateur', rail(pick(am.items), 'amateur', 'r3'))}
  ${sec('Cyclisme féminin', 'feminin', rail(pick(fe.items), 'women', 'r4'))}`;
  // carrousel
  const sl = $$('.slide'), dots = $$('.dots i'); let cur = 0;
  const go = (i) => { cur = (i + sl.length) % sl.length; sl.forEach((s, k) => s.classList.toggle('on', k === cur)); dots.forEach((d, k) => d.classList.toggle('on', k === cur)); };
  $('#hp').onclick = (e) => { e.preventDefault(); go(cur - 1); }; $('#hn').onclick = (e) => { e.preventDefault(); go(cur + 1); };
  dots.forEach((d, k) => (d.onclick = () => go(k)));
  clearInterval(slideTimer); slideTimer = setInterval(() => go(cur + 1), 6500);
  $$('.railw .arr').forEach((b) => (b.onclick = () => { const r = document.getElementById(b.dataset.r); r.scrollBy({ left: (b.classList.contains('l') ? -1 : 1) * r.clientWidth * 0.85, behavior: 'smooth' }); }));
}

// ---------- classements ----------
const MONUMENTS = [
  ['Milan–San Remo', 'Milan-Sanremo', 'Monument'], ['Tour of Flanders', 'Tour des Flandres', 'Monument'], ['Paris–Roubaix', 'Paris-Roubaix', 'Monument'],
  ['Liège–Bastogne–Liège', 'Liège-Bastogne-Liège', 'Monument'], ['Il Lombardia', 'Tour de Lombardie', 'Monument'],
  ["Giro d'Italia", "Tour d'Italie", 'Grand Tour'], ['Tour de France', 'Tour de France', 'Grand Tour'], ['Vuelta a España', "Tour d'Espagne", 'Grand Tour'],
];
async function pageClassements(tab, force) {
  CUR_SET = 'men'; await fbReady;
  const tabs = [['hommes', 'Hommes'], ['femmes', 'Femmes'], ['nations', 'Nations'], ['monuments', 'Monuments & Grands Tours'], ['officiel', 'Classements officiels']];
  tab = tabs.some(([id]) => id === tab) ? tab : 'hommes';
  app.innerHTML = pageShell({ title: 'Classements', lead: 'Les meilleurs de la saison 2026 : victoires, podiums, nations et grandes courses.', set: 'men', tabs, tab, base: 'classements' });
  const box = $('#tab');
  const [wt, ps, wwt] = await Promise.all([res('wt', force), res('ps', force), res('wwt', force)]);
  if (wt) stamp(wt);
  const men = [...(wt ? wt.races : []), ...(ps ? ps.races : [])];
  const kpi = (races) => `<div class="kpis"><div><b>${races.length}</b><span>courses analysées</span></div><div><b>${tally(races).length}</b><span>vainqueurs différents</span></div><div><b>${new Set(races.map((r) => r.winner.cc).filter(Boolean)).size}</b><span>nations victorieuses</span></div></div>`;
  if (tab === 'hommes') box.innerHTML = men.length ? `${kpi(men)}<div class="sec" style="margin-top:28px"><h2>Les plus victorieux — World Tour et ProSeries</h2></div>${winsBoard(men, 15)}<p class="note">Victoires comptées sur ${wt ? wt.races.length : 0} courses World Tour et ${ps ? ps.races.length : 0} courses ProSeries (source : Wikipédia). Ce n'est pas le classement UCI à points : voir l'onglet « Classements officiels ».</p>` : empty('Données indisponibles.');
  if (tab === 'femmes') box.innerHTML = wwt ? `${kpi(wwt.races)}<div class="sec" style="margin-top:28px"><h2>Les plus victorieuses — Women's WorldTour</h2></div>${winsBoard(wwt.races, 15)}<p class="note">Victoires comptées sur ${wwt.races.length} courses du Women's WorldTour (source : Wikipédia).</p>` : empty('Données indisponibles.');
  if (tab === 'nations') {
    const cnt = (races) => { const m = {}; races.forEach((r) => { const c = r.winner.cc; if (c) m[c] = (m[c] || 0) + 1; }); return Object.entries(m).sort((a, b) => b[1] - a[1]); };
    const bars = (arr, t) => { const max = arr.length ? arr[0][1] : 1; return `<div><h2 style="font-size:20px;margin-bottom:14px">${t}</h2><div class="bars">${arr.map(([c, n]) => `<div class="bar"><span class="bl">${flagEmoji(c)} ${esc(NATION[c] || c)}</span><span class="bt"><span style="width:${(n / max) * 100}%"></span></span><b>${n}</b></div>`).join('')}</div></div>`; };
    box.innerHTML = `<div class="two2">${bars(cnt(men), 'Victoires par nation — hommes')}${bars(cnt(wwt ? wwt.races : []), 'Victoires par nation — femmes')}</div>`;
  }
  if (tab === 'monuments') {
    const find = (races, n) => races.find((r) => r.race === n || r.race.replace(/’/g, "'") === n);
    box.innerHTML = `<div class="mgrid">${MONUMENTS.map(([en, fr, kind]) => { const r = wt && find(wt.races, en); return `<div class="mcard">${r ? avatar(r.winner, true) : ''}<div><span class="kick">${kind}</span><h3>${esc(fr)}</h3>${r ? `<p><b>${esc(r.winner.name)}</b> ${flag(r.winner.cc)}</p><small>${esc(dateFr(r.date))}${r.second ? ` · 2. ${esc(r.second.name)} · 3. ${esc(r.third ? r.third.name : '—')}` : ''}</small>` : '<p>Pas encore couru</p>'}</div></div>`; }).join('')}</div>`;
  }
  if (tab === 'officiel') {
    const S = [
      ['UCI', 'Les classements officiels : individuel, par équipes et par nations. Ils décident des promotions et relégations entre World Tour et ProTeams.', FB.men[2], [['Classement individuel', 'https://dataride.uci.ch/iframe/RankingDetails/1'], ['Site de l\'UCI', 'https://www.uci.org/']]],
      ['ProCyclingStats', "La référence des passionnés : classements en direct, fiches coureurs, calendriers, résultats détaillés.", FB.men[7], [['Classements', 'https://www.procyclingstats.com/rankings.php'], ['Calendrier', 'https://www.procyclingstats.com/races.php'], ['Équipes', 'https://www.procyclingstats.com/teams.php']]],
      ['DirectVelo', "Le cyclisme amateur en France : résultats, engagés, interviews, classements nationaux.", FB.amateur[1], [['Actualités', 'https://www.directvelo.com/actualites'], ['Résultats', 'https://www.directvelo.com/actualites/categorie/1/resultats'], ['Interviews', 'https://www.directvelo.com/actualites/categorie/34/interview']]],
    ];
    box.innerHTML = `<div class="ogrid">${S.map(([t, d, im, l]) => `<div class="ocard"><div class="oimg" style="background-image:url('${esc(im || '')}')"><h3>${t}</h3></div><div class="ob"><p>${d}</p><div class="links">${l.map(([a, u]) => `<a href="${u}" target="_blank" rel="noopener">${a} ↗</a>`).join('')}</div></div></div>`).join('')}</div><p class="note">ProCyclingStats et l'UCI n'autorisent pas la lecture automatique de leurs classements : ils s'ouvrent donc sur leur site.</p>`;
  }
}

// ---------- routeur ----------
async function route(force) {
  clearInterval(slideTimer);
  const [id = '', tab = ''] = (location.hash.replace(/^#\/?/, '') || '').split('/');
  $$('nav a').forEach((a) => a.classList.toggle('on', a.dataset.p === id));
  $('#nav').classList.remove('open'); $('#burger').setAttribute('aria-expanded', 'false');
  window.scrollTo(0, 0);
  try {
    if (id === '') await pageHome(force);
    else if (id === 'classements') await pageClassements(tab, force);
    else if (SECTIONS[id]) await sectionPage(SECTIONS[id], tab, force);
    else location.hash = '#/';
  } catch (e) { app.innerHTML = fail(e); $('#dot').className = 'dot warn'; $('#stamp').textContent = 'Connexion impossible'; }
}
window.addEventListener('hashchange', () => route());
$('#refresh').onclick = () => { Object.keys(cache).forEach((k) => delete cache[k]); route(true); };
$('#burger').onclick = () => { const o = $('#nav').classList.toggle('open'); $('#burger').setAttribute('aria-expanded', o); };
setInterval(() => { Object.keys(cache).forEach((k) => delete cache[k]); route(); }, 10 * 60 * 1000);
route();
