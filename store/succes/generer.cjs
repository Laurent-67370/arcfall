// Construit les icônes et les fichiers d'import des succès Google Play Jeux.
// Usage : node store/succes/generer.cjs   (demande Playwright), puis zip : voir store/PLAY_JEUX.md
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const C = '#4FF0FF', W = '#ffffff', G = '#ffd36b', O = '#FF8A3D', D = '#1a1030', R = '#ff5a6e', V = '#b48cff';
const hex = (r, x = 50, y = 50, a = 0) => [...Array(6)].map((_, i) => `${x + r * Math.cos(a + i * Math.PI / 3)},${y + r * Math.sin(a + i * Math.PI / 3)}`).join(' ');
const star = (r, x = 50, y = 50, q = .42, n = 5) => [...Array(n * 2)].map((_, i) => { const k = i % 2 ? r * q : r, a = -Math.PI / 2 + i * Math.PI / n; return `${x + k * Math.cos(a)},${y + k * Math.sin(a)}`; }).join(' ');
const st = (c, w = 5) => `fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`;
const medal = (x, y, r, c = G) => `<path d="M${x - r * .7},${y - r * 2}L${x},${y - r * .5}L${x + r * .7},${y - r * 2}" ${st(R, r * .5)}/><circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/><polygon points="${star(r * .62, x, y)}" fill="${D}"/>`;
const book = (x, y, s, c) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0,-12C-8,-18 -18,-18 -25,-15V15C-18,12 -8,12 0,18C8,12 18,12 25,15V-15C18,-18 8,-18 0,-12Z" fill="${c}"/><path d="M0,-12V18M-19,-7L-6,-5M-19,1L-6,3M19,-7L6,-5M19,1L6,3" ${st(D, 2.6)}/></g>`;
const shield = c => `<path d="M50,24L72,32V50C72,64 62,73 50,78C38,73 28,64 28,50V32Z" fill="${c}"/>`;
const wall = (y, n, c) => [...Array(n)].map((_, i) => `<rect x="${50 - n * 7 + i * 14 + 1}" y="${y}" width="12" height="9" rx="1" fill="${c}"/>`).join('');
const loop = `<path d="M68,36A23,23 0 1 0 73,52" ${st(C, 6)}/><polygon points="77,28 74,46 59,37" fill="${C}"/>`;
const cal = `<rect x="27" y="30" width="46" height="44" rx="5" fill="${W}"/><path d="M27,42V35A5,5 0 0 1 32,30H68A5,5 0 0 1 73,35V42Z" fill="${O}"/><path d="M38,25V35M62,25V35" ${st(G, 4)}/>`;
const aim = `<circle cx="50" cy="50" r="21" ${st(R, 5)}/><path d="M50,20V36M50,64V80M20,50H36M64,50H80" ${st(R, 5)}/>`;
const bug = (x, y, s = 1, c = V) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-9,4C-9,-10 9,-10 9,4Z" fill="${c}"/><path d="M-6,5V9M0,5V9M6,5V9" ${st(c, 2.4)}/><circle cx="-3" cy="-1" r="1.6" fill="${D}"/><circle cx="3" cy="-1" r="1.6" fill="${D}"/></g>`;
const flag = c => `<path d="M36,78V24" ${st(W, 5)}/><path d="M38,26H72L63,38L72,50H38Z" fill="${c}"/>`;
const A = [ // clé, points, noms et descriptions (sans virgule : le format d'import l'interdit), dessin
  ['s1', 10, 'Premier gardien', 'Libérer le secteur 1', 'First Guardian', 'Free sector 1', flag(O)],
  ['s4', 40, 'Cœur brisé', 'Libérer la Citadelle du Nexus', 'Broken Heart', 'Free the Nexus Citadel', `<polygon points="${hex(26)}" fill="${V}"/><polygon points="${hex(15)}" fill="${W}"/><path d="M54,20L44,42L56,52L45,82" ${st(D, 6)}/>`],
  ['end', 60, 'Arcfall libéré', 'Terminer l\'aventure', 'Arcfall Freed', 'Finish the adventure', `<circle cx="50" cy="50" r="19" fill="${O}"/><path d="M33,44C43,49 56,40 67,45M33,56C44,61 56,52 67,57" ${st('#b8443a', 3.5)}/><ellipse cx="50" cy="50" rx="31" ry="9" transform="rotate(-20 50 50)" ${st(C, 4)}/><path d="M32,45A19,19 0 0 1 67,42L69,50L31,53Z" fill="${O}"/><path d="M36,42C45,46 55,38 64,42" ${st('#b8443a', 3.5)}/>`],
  ['hard', 40, 'Sang-froid', 'Libérer un secteur en Difficile', 'Cold Blood', 'Free a sector on Hard', `<path d="M50,22C62,40 69,48 69,58A19,19 0 0 1 31,58C31,48 38,40 50,22Z" fill="${C}"/><path d="M50,44V72M38,51L62,65M62,51L38,65" ${st(W, 4)}/>`],
  ['alive', 40, 'Increvable', 'Libérer un secteur sans mourir', 'Unbreakable', 'Free a sector without dying', `${shield(C)}<path d="M50,66L38,53A7.5,7.5 0 0 1 50,43A7.5,7.5 0 0 1 62,53Z" fill="${R}"/>`],
  ['fast', 15, 'Éclair', 'Gagner une médaille Temps', 'Lightning', 'Earn a Time medal', `<circle cx="50" cy="53" r="24" ${st(W, 5)}/><path d="M50,28V20M43,20H57" ${st(W, 5)}/><path d="M55,36L41,56H50L46,70L60,49H51Z" fill="${G}"/>`],
  ['shards', 15, 'Glaneur', 'Gagner une médaille Éclats', 'Gatherer', 'Earn a Shards medal', `<path d="M50,22L63,46L50,70L37,46Z" fill="${C}"/><path d="M50,22L56,46L50,70L44,46Z" fill="${W}"/><path d="M31,54L38,66L31,78L24,66Z M69,54L76,66L69,78L62,66Z" fill="${C}"/>`],
  ['med12', 40, 'Médaillé', 'Réunir 12 médailles', 'Decorated', 'Collect 12 medals', medal(50, 58, 18)],
  ['med24', 100, 'Collectionneur', 'Réunir les 24 médailles', 'Collector', 'Collect all 24 medals', `${medal(31, 54, 10, '#c9d3e6')}${medal(69, 54, 10, '#e08a4a')}${medal(50, 62, 14)}`],
  ['arch1', 10, 'Première page', 'Trouver une archive', 'First Page', 'Find an archive', `<path d="M33,24H58L68,34V76H33Z" fill="${W}"/><path d="M58,24V34H68Z" fill="${C}"/><path d="M41,44H60M41,53H60M41,62H53" ${st(D, 3.5)}/>`],
  ['arch24', 75, 'Toute la vérité', 'Trouver les 24 archives', 'The Whole Truth', 'Find all 24 archives', `${book(50, 60, .95, W)}<path d="M50,38V22M35,37L28,26M65,37L72,26" ${st(G, 5)}/>`],
  ['ng1', 60, 'Encore !', 'Terminer la partie +1', 'Once More!', 'Finish new game +1', `${loop}<path d="M50,41V61M40,51H60" ${st(W, 6)}/>`],
  ['ng5', 120, 'Légende', 'Terminer la partie +5', 'Legend', 'Finish new game +5', `<path d="M26,66L22,36L38,48L50,26L62,48L78,36L74,66Z" fill="${G}"/><rect x="26" y="69" width="48" height="7" rx="2" fill="${O}"/><circle cx="50" cy="57" r="5" fill="${C}"/>`],
  ['surv10', 25, 'Rempart', 'Survie : repousser 10 vagues', 'Rampart', 'Survival: clear 10 waves', wall(36, 3, G) + wall(47, 4, O) + wall(58, 3, O) + wall(69, 4, O)],
  ['surv20', 60, 'Forteresse', 'Survie : repousser 20 vagues', 'Fortress', 'Survival: clear 20 waves', `<path d="M24,76V36H31V42H37V36H42V26H47V32H53V26H58V36H63V42H69V36H76V76Z" fill="${O}"/><path d="M43,76V62A7,7 0 0 1 57,62V76Z" fill="${D}"/><path d="M32,52V58M68,52V58M50,42V47" ${st(G, 5)}/>`],
  ['rush', 75, 'Six d\'un coup', 'Enchaîner les six boss', 'Six in a Row', 'Beat all six bosses in a row', `<polygon points="${hex(24)}" ${st(W, 3)}/>${[O, C, R, V, '#7ff0b0', G].map((c, i) => { const a = i * Math.PI / 3; return `<polygon points="${hex(9.5, 50 + 24 * Math.cos(a), 50 + 24 * Math.sin(a))}" fill="${c}"/>`; }).join('')}<polygon points="${star(10)}" fill="${W}"/>`],
  ['day1', 10, 'Au quotidien', 'Réussir un défi du jour', 'Everyday Hero', 'Win a daily challenge', `${cal}<path d="M39,58L47,66L62,50" ${st('#2f9d6a', 6)}/>`],
  ['day7', 30, 'Habitué', 'Réussir 7 défis du jour', 'Regular', 'Win 7 daily challenges', cal + [[37, 50], [46, 50], [55, 50], [64, 50], [41, 62], [50, 62], [59, 62]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.4" fill="#2f9d6a"/>`).join('')],
  ['shop', 50, 'Armurerie', 'Acheter tout l\'atelier', 'Armoury', 'Buy everything in the workshop', `<path d="M34,70L58,46" ${st(W, 9)}/><path d="M70,33A13,13 0 1 0 71,47L60,45L59,35Z" fill="${W}"/><path d="M66,70L48,52" ${st(O, 7)}/><path d="M50,54L36,40L30,42L26,34L34,26L42,30L40,36L54,50Z" fill="${O}"/>`],
  ['arms', 25, 'Arsenal', 'Avoir les 4 armes au niveau 3', 'Arsenal', 'Get all 4 weapons to level 3', [[32, G], [44, C], [56, V], [68, R]].map(([y, c]) => `<rect x="26" y="${y - 3.5}" width="30" height="7" rx="3.5" fill="${c}"/><circle cx="64" cy="${y}" r="3" fill="${c}"/><circle cx="73" cy="${y}" r="2" fill="${c}"/>`).join('')],
  ['kills', 30, 'Exterminateur', 'Détruire 1000 ennemis', 'Exterminator', 'Destroy 1000 enemies', bug(50, 50, 1.25) + aim],
  ['nova', 15, 'Grand nettoyage', '5 ennemis avec une seule nova', 'Spring Cleaning', '5 enemies with a single nova', `<circle cx="50" cy="50" r="27" ${st(C, 3)}/><polygon points="${star(25, 50, 50, .45, 8)}" fill="${G}"/><circle cx="50" cy="50" r="8" fill="${W}"/>${[0, 1, 2, 3, 4].map(i => { const a = -Math.PI / 2 + i * Math.PI * .4; return `<circle cx="${50 + 27 * Math.cos(a)}" cy="${50 + 27 * Math.sin(a)}" r="5" fill="${R}"/>`; }).join('')}`],
  ['mini0', 20, 'Danseur', 'Mini-boss vaincu sans être touché', 'Dancer', 'Beat a mini-boss without being hit', `<circle cx="60" cy="27" r="7" fill="${W}"/><path d="M56,38L46,54L58,62L52,77M46,54L30,62M56,40L70,48M54,40L40,36" ${st(W, 6)}/><path d="M22,40H33M20,49H34M24,72H38" ${st(C, 4)}/>`],
  ['boss0', 35, 'Intouchable', 'Boss vaincu sans être touché', 'Untouchable', 'Beat a boss without being hit', `<circle cx="50" cy="50" r="28" ${st(C, 3)}/>${shield(W).replace('<path', '<path transform="translate(9 9) scale(.82)"')}<polygon points="${star(14, 50, 49)}" fill="${O}"/>`],
];
const svg = d => `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 100 100"><defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0B0820"/><stop offset=".55" stop-color="#2B1446"/><stop offset="1" stop-color="#8a3a4a"/></linearGradient></defs><rect width="100" height="100" fill="url(#g)"/><circle cx="50" cy="50" r="42" fill="#0b0820" fill-opacity=".35" stroke="${O}" stroke-width="3"/>${d}</svg>`;
(async () => {
  const bad = A.filter(a => a.slice(2, 6).some(t => /[,"\n]/.test(t)) || a[1] % 5 || a[1] < 5 || a[1] > 200), names = new Set(A.map(a => a[4]));
  if (A.length !== 24 || bad.length || names.size !== 24) throw Error('données invalides : ' + bad.map(a => a[0]));
  const w = (f, rows) => fs.writeFileSync(path.join(__dirname, f), rows.map(r => r.join(',')).join('\n') + '\n');
  w('AchievementsMetadata.csv', A.map((a, i) => [a[4], a[5], 'False', '', 'Revealed', a[1], i + 1]));
  // L'anglais est la langue par défaut du projet Play Jeux : le français est la traduction.
  w('AchievementsLocalizations.csv', A.map(a => [a[4], a[2], a[3], 'fr-FR']));
  w('AchievementsIconsMappings.csv', A.map(a => [a[4], `succes-${a[0]}.png`]));
  const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 512, height: 512 } });
  for (const a of A) { await p.setContent(`<body style="margin:0">${svg(a[6])}`); await p.screenshot({ path: path.join(__dirname, 'icones', `succes-${a[0]}.png`) }); }
  await b.close(); console.log(A.length, 'succès,', A.reduce((n, a) => n + a[1], 0), 'points');
})();
