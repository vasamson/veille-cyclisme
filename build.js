// Génère public/data/*.json (utilisé par GitHub Pages). Les fichiers existants servent de secours.
const fs = require('fs'), path = require('path');
const { TOPICS, news, results } = require('./server.js');
const dir = path.join(__dirname, 'public', 'data');
fs.mkdirSync(dir, { recursive: true });
(async () => {
  const jobs = [
    ...Object.keys(TOPICS).map((t) => [`news-${t}.json`, () => news(t)]),
    ['results-wt.json', () => results('wt')], ['results-ps.json', () => results('ps')], ['results-wwt.json', () => results('wwt')],
  ];
  for (const [file, fn] of jobs) {
    try { fs.writeFileSync(path.join(dir, file), JSON.stringify(await fn())); console.log('ok', file); }
    catch (e) { console.log('ÉCHEC', file, e.message, '(ancienne version conservée)'); }
  }
})();
