// Veille Cyclisme — serveur local sans dépendance (Node 18+)
// Lancer :  node server.js   puis ouvrir http://localhost:3000
const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
const PUBLIC = path.join(__dirname, 'public');
const CACHE_FILE = path.join(__dirname, 'cache.json');
const TTL = 10 * 60 * 1000; // 10 min
const UA = 'Mozilla/5.0 (veille-cyclisme; usage personnel)';

const DV = { name: 'DirectVelo', lang: 'fr', url: 'https://www.directvelo.com/rss/actualites' };
const gnews = (q) => ({
  name: 'Google Actualités', lang: 'fr', kind: 'gnews',
  url: `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=fr&gl=FR&ceid=FR:fr`,
});

// Rubriques -> flux
const TOPICS = {
  une: [
    DV, gnews('cyclisme when:2d'), gnews('Tour de France 2027'), gnews('site:procyclingstats.com'),
    { name: 'Cyclingnews', lang: 'en', url: 'https://www.cyclingnews.com/rss/' },
    { name: 'inrng', lang: 'en', url: 'https://inrng.com/feed/' },
    { name: 'Sports.fr', lang: 'fr', url: 'https://www.sports.fr/cyclisme/feed' },
  ],
  worldtour: [
    gnews('site:procyclingstats.com'), gnews('site:uci.org cycling'), gnews('cyclisme WorldTour'), gnews('UCI WorldTour équipes 2027 transferts'),
    { name: 'Cyclingnews', lang: 'en', url: 'https://www.cyclingnews.com/rss/' },
    { name: 'VeloNews', lang: 'en', url: 'https://www.velonews.com/feed/' },
    { name: 'inrng', lang: 'en', url: 'https://inrng.com/feed/' },
  ],
  proteams: [
    DV, gnews('cyclisme ProTeam'), gnews('UCI ProSeries cyclisme'), gnews('équipe ProTeam 2027 Tour de France invitations'),
    { name: 'Wielerflits', lang: 'nl', url: 'https://www.wielerflits.nl/feed/' },
  ],
  amateur: [
    DV,
    gnews('cyclisme amateur DN1 Coupe de France'), gnews('cyclisme Continental équipe jeunes espoirs'),
    gnews('cyclisme juniors espoirs course amateur'),
  ],
  feminin: [
    { ...DV, match: /f[ée]minin|femmes?|dames|women|\bW\b|Elite F/i },
    { name: 'Cyclingnews', lang: 'en', url: 'https://www.cyclingnews.com/rss/', match: /women|femin|vollering|longo|kopecky/i },
    { name: 'VeloNews', lang: 'en', url: 'https://www.velonews.com/feed/', match: /women/i },
    gnews('cyclisme féminin Women\'s WorldTour'), gnews('cyclisme féminin équipe 2027'),
  ],
};

// ---------- utilitaires ----------
const decode = (s = '') => s
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
  .replace(/&#0?39;|&apos;/g, "'").replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&')
  .replace(/&([a-zA-Z]+);/g, (m, n) => ({eacute:'é',egrave:'è',ecirc:'ê',euml:'ë',agrave:'à',acirc:'â',ccedil:'ç',icirc:'î',iuml:'ï',ocirc:'ô',ucirc:'û',ugrave:'ù',uuml:'ü',Eacute:'É',Egrave:'È',Agrave:'À',Ccedil:'Ç',rsquo:'’',lsquo:'‘',laquo:'«',raquo:'»',hellip:'…',ndash:'–',mdash:'—',oelig:'œ'})[n] || m)
  .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)));
const strip = (s = '') => decode(s).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const tag = (x, t) => { const m = x.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`, 'i')); return m ? m[1] : ''; };

async function get(url, ms = 9000) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: '*/*' }, signal: ctl.signal, redirect: 'follow' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.text();
  } finally { clearTimeout(t); }
}

function parseRss(xml, src) {
  const items = xml.match(/<item[\s>][\s\S]*?<\/item>|<entry[\s>][\s\S]*?<\/entry>/gi) || [];
  return items.map((it) => {
    let title = strip(tag(it, 'title'));
    let link = strip(tag(it, 'link')) || (it.match(/<link[^>]+href="([^"]+)"/i) || [])[1] || '';
    const date = new Date(strip(tag(it, 'pubDate')) || strip(tag(it, 'updated')) || strip(tag(it, 'published')) || Date.now());
    const descRaw = tag(it, 'description') || tag(it, 'summary') || tag(it, 'content:encoded');
    let source = src.name;
    if (src.kind === 'gnews') {
      const s = strip(tag(it, 'source'));
      if (s) { source = s; title = title.replace(new RegExp('\\s[-–]\\s' + s.replace(/[.*+?^${}()|[\]\\]/g, '\\.') + '$'), ''); }
    }
    const img = (it.match(/<media:content[^>]+url="([^"]+)"/i) || it.match(/<media:thumbnail[^>]+url="([^"]+)"/i)
      || it.match(/<enclosure[^>]+url="([^"]+)"[^>]*type="image/i) || decode(descRaw).match(/<img[^>]+src="([^"]+)"/i) || [])[1] || null;
    let summary = src.kind === 'gnews' ? '' : strip(descRaw).slice(0, 220);
    const cat = strip(tag(it, 'category')); return { title, cat, link: decode(link), date: isNaN(date) ? Date.now() : +date, source, lang: src.lang, image: img, summary };
  }).filter((a) => a.title && a.link);
}


// ---------- traduction (MyMemory, gratuit) avec cache sur disque ----------
const TR_FILE = path.join(__dirname, 'translations.json');
let TR = {}; try { TR = JSON.parse(fs.readFileSync(TR_FILE, 'utf8')); } catch {}
let trDirty = false, trBlocked = false;
const saveTr = () => { if (trDirty) { fs.writeFileSync(TR_FILE, JSON.stringify(TR)); trDirty = false; } };
async function translate(text, from) {
  const k = from + '|' + text;
  if (TR[k]) return TR[k];
  if (trBlocked) return null;
  try {
    const r = JSON.parse(await get(`https://api.mymemory.translated.net/get?langpair=${from}|fr&q=${encodeURIComponent(text)}`, 8000));
    const t = r && r.responseData && r.responseData.translatedText;
    if (!t || /MYMEMORY WARNING|QUERY LENGTH|INVALID/i.test(t) || r.quotaFinished) { trBlocked = true; return null; }
    TR[k] = t; trDirty = true; return t;
  } catch { return null; }
}
async function translateItems(items) {
  const todo = items.filter((a) => a.lang !== 'fr' && a.title);
  let i = 0;
  await Promise.all(Array(4).fill(0).map(async () => {
    while (i < todo.length) {
      const a = todo[i++];
      const t = await translate(a.title, a.lang);
      if (t) { a.orig = a.title; a.title = t; a.fr = true; }
    }
  }));
  saveTr();
}

// ---------- photos des coureurs (Wikipédia) ----------
const TH_FILE = path.join(__dirname, 'thumbs.json');
let TH = {}; try { TH = JSON.parse(fs.readFileSync(TH_FILE, 'utf8')); } catch {}
async function addThumbs(races) {
  const people = races.flatMap((r) => [r.winner, r.second, r.third]).filter(Boolean);
  const need = [...new Set(people.map((p) => p.wiki).filter((w) => w && !(w in TH)))];
  for (let i = 0; i < need.length; i += 40) {
    const batch = need.slice(i, i + 40);
    try {
      const j = JSON.parse(await get(`https://en.wikipedia.org/w/api.php?action=query&prop=pageimages&piprop=thumbnail&pithumbsize=320&format=json&redirects=1&titles=${encodeURIComponent(batch.join('|'))}`, 12000));
      const q = j.query || {};
      const back = {}; (q.normalized || []).forEach((n) => (back[n.to] = n.from)); (q.redirects || []).forEach((n) => (back[n.to] = n.from));
      batch.forEach((b) => (TH[b] = null));
      Object.values(q.pages || {}).forEach((p) => {
        let t = p.title; const names = [t]; while (back[t]) { t = back[t]; names.push(t); }
        names.forEach((n) => { if (batch.includes(n)) TH[n] = (p.thumbnail && p.thumbnail.source) || null; });
      });
    } catch {}
  }
  fs.writeFileSync(TH_FILE, JSON.stringify(TH));
  people.forEach((p) => { if (TH[p.wiki]) p.img = TH[p.wiki]; });
}

// ---------- cache mémoire + disque ----------
let disk = {};
try { disk = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8')); } catch {}
const mem = {};
let savePending = false;
function persist() {
  if (savePending) return; savePending = true;
  setTimeout(() => { savePending = false; fs.writeFile(CACHE_FILE, JSON.stringify(disk), () => {}); }, 500);
}
async function cached(key, producer) {
  const m = mem[key];
  if (m && Date.now() - m.t < TTL) return m.v;
  try {
    const v = await producer();
    mem[key] = { t: Date.now(), v };
    disk[key] = { t: Date.now(), v }; persist();
    return v;
  } catch (e) {
    if (m) return { ...m.v, stale: true };
    if (disk[key]) return { ...disk[key].v, stale: true, offline: true };
    throw e;
  }
}

async function news(topic) {
  const feeds = TOPICS[topic];
  const res = await Promise.allSettled(feeds.map(async (f) => parseRss(await get(f.url), f).filter((a) => !f.match || f.match.test(a.title + ' ' + (a.cat || '') + ' ' + a.summary))));
  const ok = res.filter((r) => r.status === 'fulfilled').length;
  if (!ok) throw new Error('aucun flux disponible');
  const seen = new Set(); const out = [];
  const FEM = /f[ée]minin|femmes?|dames|women|femenin|donne\b|vollering|kopecky|longo borghini|wiebes|casasola|ferrand|pieterse|niewiadoma|balsamo|labous|cavalli|brand\b|uijen|vos\b/i;
  res.flatMap((r) => (r.status === 'fulfilled' ? r.value : []))
    .filter((a) => topic !== 'feminin' || FEM.test(a.title + ' ' + (a.cat || '')))
    .sort((a, b) => b.date - a.date)
    .forEach((a) => {
      const k = a.title.toLowerCase().replace(/[^a-z0-9àâçéèêëîïôûùüÿœ]/g, '').slice(0, 60);
      if (seen.has(k)) return; seen.add(k); out.push(a);
    });
  const items = out.slice(0, 60);
  await translateItems(items);
  return { updated: Date.now(), feedsOk: ok, feedsTotal: feeds.length, items };
}

// ---------- résultats via Wikipédia ----------
const wlink = (s) => { const m = s.match(/\[\[([^\]|]+)(?:\|([^\]]+))?\]\]/); return m ? (m[2] || m[1]).replace(/\s*\(.*?\)\s*$/, '') : strip(s.replace(/\[\[|\]\]/g, '')); };
function person(cell) {
  if (!cell) return null;
  cell = cell.replace(/<ref[\s\S]*?(<\/ref>|\/>)/g, '').replace(/\{\{\s*cite[\s\S]*?\}\}/gi, '');
  if (!/\[\[/.test(cell)) return null;
  const name = wlink(cell);
  const wiki = ((cell.match(/\[\[([^\]|]+)/) || [])[1] || '').trim();
  const cc = (cell.match(/\|\s*([A-Z]{3})\s*\}\}/) || [])[1] || '';
  return name ? { name, cc, wiki } : null;
}
function parseRaces(wt) {
  const races = [];
  for (const row of wt.split(/\n\|-/)) {
    if (!/!\s*scope="row"/.test(row)) continue;
    const lines = row.split('\n').map((l) => l.trim()).filter(Boolean);
    const head = lines.find((l) => /^!/.test(l) && /scope="row"/.test(l)) || '';
    const cc = (head.match(/\{\{\s*flagicon\s*\|\s*([A-Z]{3})/i) || [])[1] || '';
    const race = wlink(head.replace(/^!.*?\|/, '').replace(/\{\{[^}]*\}\}/g, ''));
    const cells = lines.filter((l) => /^\|(?![-}+])/.test(l) && !/^\|\s*(bgcolor|colspan|rowspan)/.test(l)).map((l) => l.replace(/^\|\s*/, ''));
    const [date, w, s, t] = cells;
    if (!race || !date) continue;
    const winner = person(w); if (!winner) continue; // course annulée ou sans résultat
    races.push({ race, cc, date: strip(date.replace(/\[\[|\]\]/g, '')), winner, second: person(s), third: person(t) });
  }
  return races;
}
async function results(circuit) {
  const page = { ps: '2026_UCI_ProSeries', wwt: '2026_UCI_Women%27s_World_Tour' }[circuit] || '2026_UCI_World_Tour';
  const j = JSON.parse(await get(`https://en.wikipedia.org/w/api.php?action=parse&page=${page}&prop=wikitext&format=json&formatversion=2`, 15000));
  const races = parseRaces(j.parse.wikitext);
  if (!races.length) throw new Error('tableau introuvable');
  await addThumbs(races);
  return { updated: Date.now(), season: 2026, races };
}

// ---------- serveur ----------
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.png': 'image/png', '.json': 'application/json', '.ico': 'image/x-icon' };
const json = (res, code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' }); res.end(JSON.stringify(obj)); };

if (require.main === module) http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x');
  try {
    if (u.pathname === '/api/news') {
      const topic = u.searchParams.get('topic') || 'une';
      if (!TOPICS[topic]) return json(res, 404, { error: 'rubrique inconnue' });
      return json(res, 200, await cached('news:' + topic, () => news(topic)));
    }
    if (u.pathname === '/api/results') {
      const c = ['ps', 'wwt'].includes(u.searchParams.get('circuit')) ? u.searchParams.get('circuit') : 'wt';
      return json(res, 200, await cached('results:' + c, () => results(c)));
    }
    let p = decodeURIComponent(u.pathname); if (p === '/') p = '/index.html';
    const f = path.normalize(path.join(PUBLIC, p));
    if (!f.startsWith(PUBLIC) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end('404'); }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(res);
  } catch (e) { json(res, 502, { error: String(e.message || e) }); }
}).listen(PORT, () => console.log(`Veille Cyclisme → http://localhost:${PORT}`));

module.exports = { TOPICS, news, results };
