/* ENGLISH APP — kelime kartları, PDF ders okuyucu, quiz ve rapor.
   Tüm ilerleme bu cihazın tarayıcısında (localStorage) saklanır; Rapor > Yedekle ile dışa aktarılabilir. */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const view = $('#view');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const DAY = 864e5;
const INTERVALS = [0, 1, 3, 7, 16, 35]; // kutu -> gün
const SESSION = 20;
const LEVEL_COLORS = {A1:'lvA1',A2:'lvA2',B1:'lvB1',B2:'lvB2',C1:'lvC1',C2:'lvC2'};
const TILE_COLORS = ['c1','c2','c3','c4','c5','c6','c7','c8'];

/* ---------- durum ---------- */
const KEY = 'englishapp.v1';
const blank = () => ({ w:{}, custom:[], extra:{}, read:{}, quiz:{}, days:{}, star:{}, docs:{}, settings:{dir:'en'} });
let S;
try { S = Object.assign(blank(), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { S = blank(); }
if (S.exc && !S.excV) { for (const k in S.exc) if (k.trim().split(/\s+/).length < 4) delete S.exc[k]; S.excV = 2; }
let saveT;
const save = () => { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('Kaydedilemedi: depolama dolu olabilir'); } }, 150); };
const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0'); };
const bump = (k, n = 1) => { const d = S.days[today()] ||= {}; d[k] = (d[k] || 0) + n; save(); streak(); };

/* ---------- veri ---------- */
let VOCAB = [], LESSONS = [], QUIZ = {}, DOCS = [], SHADOW = [];
const SETS = {
  set1: { name:'1-İngilizce Eğitim Seti', sub:'A1–C2 görselli dersler', color:'c1' },
  set2: { name:'2-İngilizce Eğitim Seti', sub:'Kelime listeleri, konuşma', color:'c2' },
  quizlet: { name:'4-Quizlet Voc.', sub:'Konulara göre kelime grupları', color:'c3' },
  hayat: { name:'3-Hayat Kimya', sub:'İş dokümanları ve iş İngilizcesi', color:'c5' },
  mine: { name:'Benim Gruplarım', sub:'Kendi eklediğin kelimeler', color:'c4' },
};
const allGroups = () => VOCAB.concat(S.custom.map(g => ({...g, set: g.job ? 'jobs' : 'mine'})));
const groupById = id => allGroups().find(g => g.id === id);
const wordsOf = g => (g.words || []).concat(S.extra[g.id] || []);
const wkey = (gid, w) => (w.src || gid) + '::' + w.en.toLowerCase();
const st = (gid, w) => S.w[wkey(gid, w)];
const isKnown = s => s && s.b >= 1;
const isLearned = s => s && s.b >= 3;

/* ---------- yardımcılar ---------- */
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2200); }
function setTitle(t, back) { $('#title').textContent = t; $('#backBtn').hidden = !back; $('#backBtn').onclick = () => { if (typeof back === 'string') location.hash = back; else history.back(); }; }
function setTab(tab) { document.querySelectorAll('.tabs a').forEach(a => a.classList.toggle('on', a.dataset.tab === tab)); }
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function pct(a, b) { return b ? Math.round(a * 100 / b) : 0; }
function streak() {
  let n = 0; const d = new Date();
  if (!S.days[ymd(d)]) d.setDate(d.getDate() - 1);
  while (S.days[ymd(d)]) { n++; d.setDate(d.getDate() - 1); }
  $('#streak').textContent = n ? n + ' gün seri' : '';
}
const ymd = d => d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
let voices = [];
const loadVoices = () => { voices = (speechSynthesis.getVoices() || []).filter(v => /^en/i.test(v.lang)); };
if ('speechSynthesis' in window) { loadVoices(); speechSynthesis.onvoiceschanged = loadVoices; }
function speak(text) {
  if (!('speechSynthesis' in window)) return toast('Bu cihazda sesli okuma yok');
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text.replace(/\(.*?\)/g, ''));
  u.lang = 'en-US'; u.rate = 0.9;
  const v = voices.find(v => /en-US/i.test(v.lang)) || voices[0]; if (v) u.voice = v;
  speechSynthesis.speak(u);
}
const ICON_SAY = '<svg viewBox="0 0 24 24"><path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/></svg>';
function groupStats(g) {
  const ws = wordsOf(g); let k = 0, l = 0, seen = 0, tries = 0;
  for (const w of ws) { const s = st(g.id, w); if (s) { seen++; tries += (s.k||0) + (s.u||0); if (isKnown(s)) k++; if (isLearned(s)) l++; } }
  return { total: ws.length, known: k, learned: l, seen, tries };
}
function grade(gid, w, ok) {
  const k = wkey(gid, w); const s = S.w[k] || { b:0, k:0, u:0 };
  if (ok) { s.b = Math.min(5, (s.b||0) + 1); s.k++; } else { s.b = 0; s.u++; }
  s.t = Date.now(); s.d = Date.now() + INTERVALS[s.b] * DAY;
  S.w[k] = s; bump('cards');
}

/* ---------- yönlendirme ---------- */
const TEACHER_URL = 'https://claude.ai/artifact/8qHd2Ja1tpJXDdQxeSCabL';
let puzKeys = null; // bulmaca açıkken bilgisayar klavyesi
const routes = {
  home: Home, set: SetView, level: LevelView, page: PageView, group: GroupView, study: Study,
  list: WordList, quiz: GrammarQuiz, vquiz: VocabQuiz, review: Review, add: AddWord, report: Report, about: About, jobs: Jobs, job: JobView, doc: DocReader, folder: FolderView, shadow: ShadowView, puzzle: Puzzle, puzzles: PuzzleHome, qfile: QFile,
};
function route() {
  const h = decodeURIComponent(location.hash.slice(1)) || 'home';
  const [name, ...args] = h.split('/');
  window.scrollTo(0, 0); view.onclick = null; delete view.dataset.lock;
  puzKeys = null; document.body.classList.remove('puzmode');
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  (routes[name] || Home)(...args);
}
addEventListener('hashchange', route);
addEventListener('keydown', e => { if (!puzKeys || e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA|SELECT/.test((document.activeElement || {}).tagName || '')) return; puzKeys(e); });

/* ---------- Ana sayfa ---------- */
function lastRead() {
  let best = null;
  for (const [L, r] of Object.entries(S.read)) if (r.last && (!best || r.at > best.at)) best = { L, ...r };
  return best;
}
function dueWords() {
  const now = Date.now(), out = [];
  for (const g of allGroups()) for (const w of wordsOf(g)) { const s = st(g.id, w); if (s && s.b >= 1 && s.d <= now) out.push({ g, w }); }
  return out;
}
function Home() {
  setTitle('ENGLISH APP'); setTab('home');
  const lr = lastRead(); const due = dueWords().length;
  const t = S.days[today()] || {};
  let html = '';
  if (lr) {
    const lv = LESSONS.find(x => x.id === lr.L); const p = lv && lv.pages[lr.last - 1];
    if (p) html += `<a class="card resume" href="#page/${lr.L}/${lr.last}" style="text-decoration:none">
      <img src="pages/${lr.L}/t${String(lr.last).padStart(3,'0')}.webp" alt="">
      <div><span class="pill v">Kaldığın yer</span><b style="display:block;font-size:18px;margin-top:4px">${esc(lr.L)} · ${esc(p.title)}</b><small class="mute">Sayfa ${lr.last} / ${lv.pages.length} · devam etmek için dokun</small></div></a>`;
  }
  html += `<div class="grid" style="margin-bottom:12px">
    <a class="tile big c1" href="#set/set1"><b>1-İngilizce Eğitim Seti</b><span>A1–C2 görselli dersler + quiz</span></a>
    <a class="tile big c2" href="#set/set2"><b>2-İngilizce Eğitim Seti</b><span>1000 kelime · konuşma</span></a>
    <a class="tile big c5" href="#set/hayat"><b>3-Hayat Kimya</b><span>İş dokümanları · iş kelimeleri</span></a>
    <a class="tile big c3" href="#set/quizlet"><b>4-Quizlet Voc.</b><span>${new Set(VOCAB.filter(g=>g.set==='quizlet').map(g=>g.file||g.id)).size} kelime grubu</span></a>
    <a class="tile big" href="#jobs" style="grid-column:1/-1;background:linear-gradient(135deg,#1c7ed6,#5b3df5)"><b>💼 İş İlanları Analiz</b><span>${jobs().length} ilan · ilanı oku, Türkçesini gör, kelimelerini çalış</span></a>
    <a class="tile big c4" href="#set/mine"><b>Benim Gruplarım</b><span>${S.custom.length} grup</span></a>
    <a class="tile big" href="#puzzles" style="background:linear-gradient(135deg,#ff9f1c,#ff4f8b)"><b>🧩 Bulmaca</b><span>Kelime gruplarıyla çapraz bulmaca</span></a>
    <a class="tile big" href="${TEACHER_URL}" target="_blank" rel="noopener" style="grid-column:1/-1;background:linear-gradient(135deg,#0f9b8e,#3a7bd5)"><b>🎓 Öğretmen</b><span>50 yıllık C2 öğretmenine danış, soru sor, yol haritası al</span></a>
  </div>
  <a class="card" href="#review" style="display:flex;align-items:center;gap:14px;text-decoration:none">
    <div class="ring" style="--p:${Math.min(100, pct(t.cards||0, 50))};width:74px;height:74px"><div style="width:54px;height:54px;font-size:16px">${t.cards||0}</div></div>
    <div><b style="font-size:18px">Bugün ${t.cards||0} kart çalıştın</b><br><span class="mute small">${due ? `<span class="pill o">${due} kelime</span> tekrar zamanı geldi` : 'Bekleyen tekrar yok. Bildiklerini ara ara tazelemek için Tekrar sekmesine bak.'}</span></div></a>`;
  view.innerHTML = html;
}

/* ---------- Set görünümü ---------- */
function SetView(id) {
  const set = SETS[id]; if (!set) return Home();
  setTitle(set.name, '#home'); setTab('home');
  let html = '';
  if (id === 'set1') {
    html += `<p class="mute" style="margin-top:0">Her seviye, PDF'teki sayfaların orijinal görselleriyle. Kaldığın yeri işaretle, konuyu bitirince kısa quiz çöz.</p><div class="grid">`;
    for (const lv of LESSONS) {
      const r = S.read[lv.id] || {}; const done = (r.done || []).length;
      html += `<a class="tile ${LEVEL_COLORS[lv.id]}" href="#level/${lv.id}"><b>${lv.id}</b><span>${lv.pages.length} konu · ${done} bitti${r.last ? ` · s.${r.last}` : ''}</span></a>`;
    }
    html += `</div><h3>Bu setin kelimeleri</h3><p class="mute small">A1 ve A2'deki kelime sayfaları (renkler, aile, meslekler…) Quizlet Voc. içindeki aynı konulu gruplarla çalışılabilir. Seviyelere özel kelime listeleri sonraki sürümde eklenecek.</p>`;
  } else {
    if (id === 'set2') { view.innerHTML = set2Html(); return; }
    const gs = allGroups().filter(g => g.set === id); if (id === 'quizlet') gs.sort((a, b) => a.name.localeCompare(b.name, 'tr', { numeric: true }));
    if (id === 'hayat') html += hayatDocsHtml() + `<h3>İş kelimeleri</h3><p class="mute small" style="margin-top:0">Dokümanlardan çıkarılan teknik kelimeler. Kart kart çalış, örnek cümleler dokümanlardan.</p>`;
    if (id === 'mine') html += `<p class="mute" style="margin-top:0">Kendi gruplarını <a href="#add">Kelime Ekle</a> sekmesinden oluşturabilirsin. Kart çalışırken ☆ yıldıza basarak favori listeleri (★) de oluşturabilirsin.</p>`;
    html += `<input type="search" class="search" id="q" placeholder="Grup ara…">`;
    const seenF = new Set(); const items = gs.filter(g => !g.file || (!seenF.has(g.file) && seenF.add(g.file)));
    if (id === 'quizlet') items.sort((a, b) => (a.file || a.name).localeCompare(b.file || b.name, 'tr', { numeric: true }));
    html += `<div class="list" id="gl">` + items.map((g, i) => g.file ? fileItem(g.file, gs.filter(x => x.file === g.file), i) : groupItem(g, i)).join('') + `</div>`;
    if (!gs.length) html += `<div class="empty">Henüz grup yok.</div>`;
  }
  view.innerHTML = html;
  if (id === 'hayat') bindHayat();
  const q = $('#q'); if (q) q.oninput = () => { const v = q.value.toLocaleLowerCase('tr'); document.querySelectorAll('#gl .item').forEach(el => el.hidden = !el.dataset.n.includes(v)); };
}
function fileItem(f, parts, i) {
  let total = 0, known = 0; parts.forEach(g => { const s = groupStats(g); total += s.total; known += s.known; }); const p = pct(known, total);
  return `<a class="item" href="#qfile/${encodeURIComponent(f)}" data-n="${esc(f.toLocaleLowerCase('tr'))}">
    <span class="dot ${TILE_COLORS[i % TILE_COLORS.length]}">${p}%</span>
    <span class="grow"><b>📂 ${esc(f)}</b><small>${parts.length} bölüm · ${total} kelime · ${known} biliyorum</small>
    <div class="bar" style="margin-top:6px"><i style="width:${p}%"></i></div></span></a>`;
}
function QFile(fEnc) {
  const f = decodeURIComponent(fEnc); const gs = VOCAB.filter(g => g.file === f);
  setTitle(f, '#set/quizlet'); setTab('home');
  view.innerHTML = `<p class="mute" style="margin-top:0">Bu dosya büyük olduğu için alfabetik bölümlere ayrıldı. Bir bölüm seç.</p><div class="list">` + gs.map((g, i) => groupItem(g, i)).join('') + `</div>`;
}
function groupItem(g, i) {
  const s = groupStats(g); const p = pct(s.known, s.total);
  return `<a class="item" href="#group/${encodeURIComponent(g.id)}" data-n="${esc(g.name.toLocaleLowerCase('tr'))}">
    <span class="dot ${TILE_COLORS[i % TILE_COLORS.length]}">${p}%</span>
    <span class="grow"><b>${g.fav ? '★ ' : ''}${esc(g.name)}</b><small>${s.total} kelime · ${s.known} biliyorum · ${s.learned} öğrenildi</small>
    <div class="bar" style="margin-top:6px"><i style="width:${p}%"></i></div></span></a>`;
}

/* ---------- Grup ---------- */
function GroupView(gidEnc) {
  const g = groupById(decodeURIComponent(gidEnc)); if (!g) return Home();
  const gdoc = g.doc && DOCS.find(d => d.id === g.doc);
  setTitle(g.name, g.job ? '#job/' + g.job : gdoc ? '#folder/' + gdoc.fk : g.file ? '#qfile/' + encodeURIComponent(g.file) : g.set === 'set2' ? '#folder/k1000' : g.set === 'hayat' ? '#set/hayat' : '#set/' + g.set); setTab('home');
  const s = groupStats(g); const ws = wordsOf(g);
  const unknown = ws.filter(w => { const x = st(g.id, w); return x && !isKnown(x); }).length;
  const unseen = s.total - s.seen;
  view.innerHTML = `
  <div class="card"><div class="row" style="flex-wrap:nowrap">
    <div class="ring" style="--p:${pct(s.known, s.total)}"><div>${pct(s.known, s.total)}%</div></div>
    <div><b style="font-size:20px">${s.known} / ${s.total}</b><div class="mute small">kelimeyi biliyorsun</div>
      <div class="small" style="margin-top:6px"><span class="pill g">${s.learned} öğrenildi</span> <span class="pill r">${unknown} bilmiyorum</span> <span class="pill">${unseen} yeni</span></div></div></div></div>
  <div class="list">
    <a class="btn" href="#study/${gidEnc}/smart">Çalış (akıllı sıra, ${Math.min(SESSION, s.total)} kart)</a>
    <div class="row"><a class="btn red" href="#study/${gidEnc}/unknown">Bilmediklerim (${unknown})</a><a class="btn green" href="#study/${gidEnc}/known">Bildiklerimi tekrar</a></div>
    <div class="row"><a class="btn ghost" href="#study/${gidEnc}/all">Tümü (karışık)</a><a class="btn ghost" href="#vquiz/${gidEnc}">Mini quiz</a></div>
    <a class="btn" style="background:linear-gradient(135deg,#ff9f1c,#ff4f8b)" href="#puzzle/${gidEnc}">🧩 Bulmaca çöz</a>
    <a class="btn ghost" href="#list/${gidEnc}">Kelime listesinin tamamı</a>
    ${gdoc ? `<a class="btn ghost" href="#doc/${gdoc.id}">📄 PDF'in aslını aç (${gdoc.pages} sayfa)</a>` : ''}
  </div>`;
}


/* ---------- Bulmaca (çapraz bulmaca) ---------- */
const puzKey = s => s.toLocaleUpperCase('en').replace(/[^A-Z]/g, '');
function puzWords(g) {
  const seen = new Set(), out = [];
  for (const w of wordsOf(g)) {
    if (!w.tr || /\s/.test(w.en.trim().replace(/^to\s+/i, ''))) continue;
    const a = puzKey(w.en.trim().replace(/^to\s+/i, '')); if (a.length < 3 || a.length > 11 || seen.has(a)) continue;
    seen.add(a); const x = st(g.id, w); out.push({ a, w, pr: !x ? 1 : isKnown(x) ? 0 : 2 });
  }
  return out;
}
function buildCross(cands, want = 10) {
  let best = null;
  for (let t = 0; t < 25; t++) {
    const pool = shuffle(cands.slice()).sort((x, y) => (y.pr - x.pr) || 0).slice(0, 40).sort((x, y) => y.a.length - x.a.length + (Math.random() - .5) * 3);
    const grid = new Map(), placed = [];
    const at = (r, c) => grid.get(r + ',' + c);
    const fits = (a, r, c, d) => {
      const dr = d ? 1 : 0, dc = d ? 0 : 1; let cross = 0;
      if (at(r - dr, c - dc) || at(r + dr * a.length, c + dc * a.length)) return -1;
      for (let i = 0; i < a.length; i++) {
        const rr = r + dr * i, cc = c + dc * i, ch = at(rr, cc);
        if (ch) { if (ch !== a[i]) return -1; cross++; }
        else if (at(rr + dc, cc + dr) || at(rr - dc, cc - dr)) return -1;
      }
      return cross;
    };
    const put = (it, r, c, d) => { for (let i = 0; i < it.a.length; i++) grid.set((r + (d ? i : 0)) + ',' + (c + (d ? 0 : i)), it.a[i]); placed.push({ ...it, r, c, d }); };
    put(pool[0], 0, 0, 0);
    for (const it of pool.slice(1)) {
      if (placed.length >= want) break;
      let opt = null;
      for (const p of placed) for (let i = 0; i < p.a.length; i++) for (let k = 0; k < it.a.length; k++) {
        if (p.a[i] !== it.a[k]) continue;
        const d = p.d ? 0 : 1, pr = p.r + (p.d ? i : 0), pc = p.c + (p.d ? 0 : i);
        const r = pr - (d ? k : 0), c = pc - (d ? 0 : k), x = fits(it.a, r, c, d);
        if (x > 0 && (!opt || x > opt.x || (x === opt.x && Math.random() < .3))) opt = { r, c, d, x };
      }
      if (opt) put(it, opt.r, opt.c, opt.d);
    }
    let r0 = 1e9, c0 = 1e9, r1 = -1e9, c1 = -1e9;
    for (const k of grid.keys()) { const [r, c] = k.split(',').map(Number); r0 = Math.min(r0, r); c0 = Math.min(c0, c); r1 = Math.max(r1, r); c1 = Math.max(c1, c); }
    const H = r1 - r0 + 1, W = c1 - c0 + 1, score = placed.length * 100 - Math.max(H, W) * 3 - (W > 13 ? 200 : 0);
    if (!best || score > best.score) best = { score, H, W, placed: placed.map(p => ({ ...p, r: p.r - r0, c: p.c - c0 })) };
  }
  // numaralandır
  const starts = new Map(); let n = 0;
  best.placed.sort((a, b) => a.r - b.r || a.c - b.c).forEach(p => { const k = p.r + ',' + p.c; if (!starts.has(k)) starts.set(k, ++n); p.n = starts.get(k); });
  return best;
}
function PuzzleHome() {
  setTitle('Bulmaca', '#home'); setTab('home');
  const sets = [['set2', '2-İngilizce Eğitim Seti'], ['hayat', '3-Hayat Kimya'], ['quizlet', '4-Quizlet Voc.'], ['pdfcards', 'PDF kelime listeleri'], ['mine', 'Benim Gruplarım']];
  const all = allGroups();
  view.innerHTML = `<div class="card"><b>🧩 Kelime bulmacası</b><p class="mute small" style="margin:6px 0 0">Bir kelime grubu seç. İpuçları Türkçe, sen İngilizcesini yazıyorsun. Bilmediğin ve yeni kelimeler öncelikli gelir.</p></div>` +
    sets.map(([k, nm]) => { const gs = all.filter(g => (g.set || 'mine') === k && puzWords(g).length >= 6); if (!gs.length) return '';
      return `<h3 class="sec">${esc(nm)}</h3><div class="list">${gs.map(g => `<a class="item" href="#puzzle/${encodeURIComponent(g.id)}"><span>🧩</span><div><b>${esc(g.name)}</b><div class="mute small">${puzWords(g).length} kelime</div></div></a>`).join('')}</div>`; }).join('');
}
function Puzzle(gidEnc) {
  const g = groupById(decodeURIComponent(gidEnc)); if (!g) return Home();
  setTitle('🧩 ' + g.name, '#group/' + gidEnc); setTab('home');
  const cands = puzWords(g);
  if (cands.length < 4) { view.innerHTML = '<div class="empty">Bu grupta bulmaca için yeterli tek kelime yok.</div>'; return; }
  const P = buildCross(cands, Math.min(12, cands.length));
  // kare boyu: hem ekran genişliğine hem de (alt panel hariç) yüksekliğe sığsın, bulmacanın tamamı tek ekranda görünsün
  const fitW = Math.floor((Math.min(innerWidth, 560) - 40 - 2 * (P.W - 1)) / P.W), fitH = Math.floor((innerHeight - 64 - 270 - 20 - 2 * (P.H - 1)) / P.H);
  const cell = Math.max(24, Math.min(40, fitW, Math.max(fitH, 24)));
  const cells = new Map(); P.placed.forEach((p, wi) => { for (let i = 0; i < p.a.length; i++) { const k = (p.r + (p.d ? i : 0)) + ',' + (p.c + (p.d ? 0 : i)); const o = cells.get(k) || { a: p.a[i], ws: [] }; o.ws.push(wi); cells.set(k, o); } });
  let html = `<div class="puz-wrap"><div class="puz" style="grid-template-columns:repeat(${P.W},${cell}px);grid-auto-rows:${cell}px;font-size:${Math.round(cell * .55)}px">`;
  for (let r = 0; r < P.H; r++) for (let c = 0; c < P.W; c++) {
    const o = cells.get(r + ',' + c); if (!o) { html += '<i></i>'; continue; }
    const num = P.placed.find(p => p.r === r && p.c === c);
    html += `<div class="pc" data-k="${r},${c}">${num ? `<sup>${num.n}</sup>` : ''}<span></span></div>`;
  }
  html += `</div></div>`;
  const list = d => P.placed.map((p, i) => [p, i]).filter(([p]) => p.d === d).map(([p, i]) => `<div class="pzc" data-w="${i}"><b>${p.n}.</b> ${esc(p.w.tr)} <span class="mute small">(${p.a.length})</span></div>`).join('');
  html += `<div class="card"><h3 class="sec" style="margin-top:0">➡ Soldan sağa</h3>${list(0)}<h3 class="sec">⬇ Yukarıdan aşağı</h3>${list(1)}</div><div class="row" style="margin:12px 0"><button class="btn ghost" id="pzNew">🔄 Yeni bulmaca</button></div>`;
  // Alt panel: ipucu satırı + İpucu/Göster/Kontrol + harf klavyesi. Hep ekranda durur, sayfayı kaydırmak gerekmez.
  const KB = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM'];
  html += `<div class="puz-dock" id="pzDock"><div class="puz-clue" id="pzClue"></div>
    <div class="puz-act"><button id="pzPrev" aria-label="Önceki kelime">◀</button><button id="pzHint">💡 İpucu</button><button id="pzShow">👁 Göster</button><button id="pzCheck">✔ Kontrol</button><button id="pzNext" aria-label="Sonraki kelime">▶</button></div>
    <div class="puz-kb">${KB.map((row, i) => `<div>${[...row].map(ch => `<button data-ch="${ch}">${ch}</button>`).join('')}${i === 2 ? '<button data-ch="BS" class="wide" aria-label="Sil">⌫</button>' : ''}</div>`).join('')}</div></div>`;
  view.innerHTML = html;
  document.body.classList.add('puzmode');
  const dock = $('#pzDock'), clue = $('#pzClue');
  const setDock = () => document.documentElement.style.setProperty('--dock', dock.offsetHeight + 'px'); setDock();
  const el = new Map(), val = new Map();
  view.querySelectorAll('.pc').forEach(e => el.set(e.dataset.k, e));
  let cur = 0, pos = 0, done = false;
  const W = wi => P.placed[wi];
  const keyOf = (p, i) => (p.r + (p.d ? i : 0)) + ',' + (p.c + (p.d ? 0 : i));
  const idxIn = (wi, k) => { const p = W(wi); for (let i = 0; i < p.a.length; i++) if (keyOf(p, i) === k) return i; return 0; };
  const filled = wi => { const p = W(wi); for (let i = 0; i < p.a.length; i++) if (!val.get(keyOf(p, i))) return false; return true; };
  const right = wi => { const p = W(wi); for (let i = 0; i < p.a.length; i++) if (val.get(keyOf(p, i)) !== p.a[i]) return false; return true; };
  const firstEmpty = wi => { const p = W(wi); for (let i = 0; i < p.a.length; i++) if (!val.get(keyOf(p, i))) return i; return 0; };
  const nextOpen = (step = 1) => { const n = P.placed.length; for (let s = 1; s <= n; s++) { const wi = ((cur + s * step) % n + n) % n; if (!filled(wi)) return wi; } return -1; };
  const setV = (k, ch, hint) => {
    if (ch) val.set(k, ch); else val.delete(k);
    const e = el.get(k); e.querySelector('span').textContent = ch || ''; e.classList.remove('bad', 'ok'); e.classList.toggle('hint', !!(ch && hint));
  };
  const paint = () => {
    const p = W(cur);
    el.forEach(e => e.classList.remove('hl', 'cur'));
    if (!done) { for (let i = 0; i < p.a.length; i++) el.get(keyOf(p, i)).classList.add('hl'); el.get(keyOf(p, pos)).classList.add('cur'); }
    view.querySelectorAll('.pzc').forEach(e => e.classList.toggle('on', +e.dataset.w === cur));
    if (!done) clue.innerHTML = `<b>${p.n} ${p.d ? '⬇' : '➡'}</b> ${esc(p.w.tr)} <span class="mute">(${p.a.length} harf)</span>`;
    const ce = el.get(keyOf(p, pos)); if (ce) ce.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  };
  const sel = (wi, i) => { cur = wi; pos = i == null ? firstEmpty(wi) : i; paint(); };
  const finish = () => {
    for (const [k, o] of cells) if (val.get(k) !== o.a) return false;
    done = true; el.forEach(e => { e.classList.add('ok'); e.classList.remove('bad'); });
    S.puz = (S.puz || 0) + 1; save(); paint();
    clue.innerHTML = '🎉 <b>Tebrikler! Bulmacayı çözdün.</b> <button class="btn sm" id="pzAgain" style="margin-left:6px">🔄 Yeni</button>'; $('#pzAgain').onclick = () => Puzzle(gidEnc);
    toast('🎉 Harika! ' + P.placed.length + ' kelime');
    return true;
  };
  // kelime doğru tamamlandıysa yeşil yap, anlamını göster ve sıradaki boş kelimeye geç
  const wordDone = (said) => {
    const p = W(cur);
    if (right(cur)) { for (let i = 0; i < p.a.length; i++) el.get(keyOf(p, i)).classList.add('ok'); if (!said) toast('✔ ' + p.w.en + ' = ' + p.w.tr); }
    if (finish()) return;
    const nx = nextOpen(); if (nx >= 0) sel(nx); else { paint(); toast('Bazı harfler yanlış, ✔ Kontrol ile bak'); }
  };
  const type = ch => {
    if (done) return; const p = W(cur);
    setV(keyOf(p, pos), ch);
    if (filled(cur) && (pos === p.a.length - 1 || right(cur))) return wordDone();
    if (pos < p.a.length - 1) pos++; else pos = firstEmpty(cur);
    paint();
  };
  const back = () => {
    if (done) return; const p = W(cur), k = keyOf(p, pos);
    if (val.get(k)) setV(k, ''); else if (pos > 0) { pos--; setV(keyOf(p, pos), ''); }
    paint();
  };
  const hint = () => {
    if (done) return; const p = W(cur);
    let i = val.get(keyOf(p, pos)) !== p.a[pos] ? pos : -1;
    if (i < 0) for (let j = 0; j < p.a.length; j++) if (val.get(keyOf(p, j)) !== p.a[j]) { i = j; break; }
    if (i < 0) return wordDone();
    setV(keyOf(p, i), p.a[i], true);
    if (right(cur)) return wordDone();
    pos = i < p.a.length - 1 ? i + 1 : firstEmpty(cur); paint();
  };
  const show = () => {
    if (done) return; const p = W(cur);
    for (let i = 0; i < p.a.length; i++) if (val.get(keyOf(p, i)) !== p.a[i]) setV(keyOf(p, i), p.a[i], true);
    speak(p.w.en); toast('👁 ' + p.w.en + ' = ' + p.w.tr); wordDone(true);
  };
  const check = () => {
    let bad = 0, empty = 0;
    for (const [k, o] of cells) { const v = val.get(k), e = el.get(k); if (!v) { empty++; continue; } const ok = v === o.a; e.classList.toggle('bad', !ok); e.classList.toggle('ok', ok); if (!ok) bad++; }
    toast(bad ? `${bad} harf yanlış (kırmızı)` : empty ? 'Şimdiye kadar hepsi doğru 👍' : 'Hepsi doğru 👍');
  };
  const move = (dr, dc) => { // ok tuşları (bilgisayar klavyesi)
    const p = W(cur); const [r, c] = keyOf(p, pos).split(',').map(Number);
    for (let s = 1; s < Math.max(P.W, P.H); s++) { const k = (r + dr * s) + ',' + (c + dc * s); const o = cells.get(k); if (!o) continue;
      const wi = o.ws.find(x => W(x).d === (dr ? 1 : 0)) ?? o.ws[0]; return sel(wi, idxIn(wi, k)); }
  };
  view.querySelector('.puz').addEventListener('click', e => {
    const c = e.target.closest('.pc'); if (!c || done) return; const k = c.dataset.k, o = cells.get(k);
    if (o.ws.includes(cur)) { const i = idxIn(cur, k); if (i === pos && o.ws.length > 1) { const wi = o.ws.find(x => x !== cur); return sel(wi, idxIn(wi, k)); } pos = i; return paint(); }
    const wi = o.ws.find(x => W(x).d === W(cur).d) ?? o.ws[0]; sel(wi, idxIn(wi, k));
  });
  view.querySelectorAll('.pzc').forEach(e => e.onclick = () => sel(+e.dataset.w));
  dock.addEventListener('pointerdown', e => { if (e.target.closest('button')) e.preventDefault(); });
  dock.querySelector('.puz-kb').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; b.dataset.ch === 'BS' ? back() : type(b.dataset.ch); });
  $('#pzHint').onclick = hint; $('#pzShow').onclick = show; $('#pzCheck').onclick = check;
  $('#pzPrev').onclick = () => { if (!done) sel((cur - 1 + P.placed.length) % P.placed.length); };
  $('#pzNext').onclick = () => { if (!done) sel((cur + 1) % P.placed.length); };
  $('#pzNew').onclick = () => Puzzle(gidEnc);
  puzKeys = e => {
    if (/^[a-z]$/i.test(e.key)) type(e.key.toUpperCase());
    else if (e.key === 'Backspace') back();
    else if (e.key === 'ArrowRight') move(0, 1); else if (e.key === 'ArrowLeft') move(0, -1);
    else if (e.key === 'ArrowDown') move(1, 0); else if (e.key === 'ArrowUp') move(-1, 0);
    else if (e.key === 'Enter' || e.key === 'Tab') { if (!done) sel(e.shiftKey ? (cur - 1 + P.placed.length) % P.placed.length : (cur + 1) % P.placed.length); }
    else return;
    e.preventDefault();
  };
  sel(0, 0);
}

/* ---------- Kart çalışması ---------- */
let SES = null;
function buildQueue(g, mode) {
  const ws = wordsOf(g).map(w => ({ g, w }));
  const s = x => st(g.id, x.w);
  if (mode === 'unknown') return shuffle(ws.filter(x => s(x) && !isKnown(s(x))));
  if (mode === 'known') return shuffle(ws.filter(x => isKnown(s(x)))).slice(0, SESSION);
  if (mode === 'all') return shuffle(ws);
  // akıllı: önce bilinmeyen, sonra vadesi gelen, sonra yeni (sıralı), en az bilinen
  const now = Date.now();
  const unk = ws.filter(x => s(x) && !isKnown(s(x)));
  const due = ws.filter(x => isKnown(s(x)) && s(x).d <= now);
  const neu = ws.filter(x => !s(x));
  const rest = ws.filter(x => isKnown(s(x)) && s(x).d > now).sort((a, b) => s(a).b - s(b).b);
  return shuffle(unk).concat(shuffle(due), neu, rest).slice(0, SESSION);
}
function Study(gidEnc, mode) {
  let q, back, name;
  if (gidEnc === 'review') {
    q = REVIEW_Q.slice(); back = '#review'; name = 'Tekrar';
  } else {
    const g = groupById(decodeURIComponent(gidEnc)); if (!g) return Home();
    q = buildQueue(g, mode); back = '#group/' + gidEnc; name = g.name;
  }
  setTitle(name, back); setTab(gidEnc === 'review' ? 'review' : 'home');
  if (!q.length) { view.innerHTML = `<div class="empty">Bu modda çalışılacak kart yok.<br><br><a class="btn" href="${back}">Geri dön</a></div>`; return; }
  SES = { q, i: 0, res: new Map(), back, round: 1 };
  renderCard();
}
/* Deste: kart kart ilerler. Sola sürükle = Biliyorum, sağa sürükle = Bilmiyorum. Oklarla geri/ileri. */
function hiWord(s, word) {
  const h = word.toLowerCase().replace(/^(to|a|an|the)\s+/, '').split(/[\s,;/(]+/)[0].replace(/[^a-z'-]/g, '');
  const e = esc(s); if (h.length < 2) return e;
  const stem = h.length > 4 ? h.replace(/(e|y|ing|ed|es|s)$/, '') : h;
  return e.replace(new RegExp(`\\b(${stem.replace(/[-']/g, '.')}[a-z]*)`, 'i'), '<b>$1</b>');
}
function renderCard() {
  const s = SES;
  if (s.i >= s.q.length) return studyDone();
  const item = s.q[s.i]; const { g, w } = item;
  const dir = S.settings.dir;
  if (!w.tr && S.trc && S.trc[w.en.toLowerCase()]) w.tr = S.trc[w.en.toLowerCase()];
  if (!w.tr && !w._tq && navigator.onLine) { w._tq = 1; netTranslate(w.en).then(t => { if (!t) return; w.tr = t; (S.trc ||= {})[w.en.toLowerCase()] = t; save(); if (SES === s && s.q[s.i] === item) renderCard(); }); }
  let EX = exLocal(w); const sent = !EX && isSentence(w.en);
  if (!sent && w.ex && (!EX || !EX[1]) && !w._eq && navigator.onLine) { w._eq = 1; netExample(w).then(r => { if (r && SES === s && s.q[s.i] === item) renderCard(); }); }
  const exEn = EX && EX[0], exTr = EX && EX[1];
  const exFront = dir === 'en' ? (exEn ? `<div class="exf tw">${hiWord(exEn, w.en)}</div>` : '') : (exTr ? `<div class="exf trs">${esc(exTr)}</div>` : '');
  const exBack = exEn ? `<div class="exb"><div class="exen tw">${hiWord(exEn, w.en)}</div>${exTr ? `<div class="extr">${esc(exTr)}</div>` : navigator.onLine ? '<div class="extr mute">Cümlenin Türkçesi aranıyor…</div>' : ''}</div>` : '';
  const front = dir === 'en' ? w.en : (w.tr || w.en), backT = dir === 'en' ? (w.tr || 'Anlamı aranıyor… (internet gerekir)') : w.en;
  const nK = [...s.res.values()].filter(v => v).length, nU = [...s.res.values()].filter(v => v === false).length;
  const prev = s.res.get(item);
  const fav = isFav(g.id, w);
  view.innerHTML = `<div class="study">
    <div class="seg" id="dir"><button data-d="en" class="${dir==='en'?'on':''}">İngilizce → Türkçe</button><button data-d="tr" class="${dir==='tr'?'on':''}">Türkçe → İngilizce</button></div>
    <div class="boxes"><div class="box k" id="boxK"><b>${nK}</b><span>Biliyorum</span></div>
      <div class="cnt"><b>${s.i + 1}</b> / ${s.q.length}${s.round > 1 ? `<small>${s.round}. tur</small>` : ''}</div>
      <div class="box u" id="boxU"><b>${nU}</b><span>Bilmiyorum</span></div></div>
    <div class="deck">
      ${s.i + 2 < s.q.length ? '<div class="ghost-card g2"></div>' : ''}${s.i + 1 < s.q.length ? '<div class="ghost-card g1"></div>' : ''}
      <div class="flip" id="card"><div class="inner">
        <div class="face front"><button class="star ${fav ? 'on' : ''}" id="star" aria-label="Favorilere ekle">${fav ? '★' : '☆'}</button><button class="say" id="say1" aria-label="Dinle">${ICON_SAY}</button>
          ${prev === true ? '<span class="tag k">Biliyorum</span>' : prev === false ? '<span class="tag u">Bilmiyorum</span>' : ''}
          <div class="w">${esc(front)}</div>${dir==='en' && w.say ? `<div class="ipa">${esc(w.ipa || '')} · ${esc(w.say)}</div>` : ''}
          ${exFront}<div class="hint">Çevirmek için dokun</div></div>
        <div class="face bk"><button class="say" id="say2" aria-label="Dinle">${ICON_SAY}</button>
          <div class="mute small" style="font-weight:800">${esc(front)}</div><div class="t">${esc(backT)}</div>
          ${w.say ? `<div class="ipa mute">${esc(w.ipa || '')} · okunuş: ${esc(w.say)}</div>` : ''}
          ${exBack}<div class="mute small" style="margin-top:10px">${esc(g.name)}</div></div>
      </div><div class="stamp k">BİLİYORUM</div><div class="stamp u">BİLMİYORUM</div></div>
    </div>
    <div class="ctrl">
      <button class="round-btn" id="prev" aria-label="Önceki kart" ${s.i === 0 ? 'disabled' : ''}><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button>
      <button class="btn green" id="yes">Biliyorum</button>
      <button class="btn red" id="no">Bilmiyorum</button>
      <button class="round-btn" id="next" aria-label="Sonraki kart"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button>
    </div>
    <p class="mute small" style="text-align:center;margin:0">Kartı <b style="color:var(--green)">sola</b> sürükle: biliyorum · <b style="color:var(--red)">sağa</b> sürükle: bilmiyorum</p>
  </div>`;
  const card = $('#card');
  $('#say1').onclick = $('#say2').onclick = e => { e.stopPropagation(); speak(w.en); };
  $('#star').onclick = e => { e.stopPropagation(); favPicker(g, w, () => { const f = isFav(g.id, w); const b = $('#star'); if (b) { b.textContent = f ? '★' : '☆'; b.classList.toggle('on', f); } }); };
  $('#dir').onclick = e => { const d = e.target.dataset.d; if (!d) return; S.settings.dir = d; save(); renderCard(); };
  $('#yes').onclick = () => answer(true);
  $('#no').onclick = () => answer(false);
  $('#prev').onclick = () => { if (s.i > 0) { s.i--; slideIn('l'); } };
  $('#next').onclick = () => { s.i++; slideIn('r'); };
  // sürükleme
  let sx = 0, sy = 0, dx = 0, drag = false, moved = false;
  const boxK = $('#boxK'), boxU = $('#boxU');
  card.addEventListener('pointerdown', e => { if (e.target.closest('button, .tw')) return; drag = true; moved = false; sx = e.clientX; sy = e.clientY; dx = 0; card.setPointerCapture(e.pointerId); card.style.transition = 'none'; });
  card.addEventListener('pointermove', e => {
    if (!drag) return; dx = e.clientX - sx; const dy = e.clientY - sy;
    if (!moved && Math.abs(dx) < 8) return; if (!moved && Math.abs(dy) > Math.abs(dx)) { drag = false; return; }
    moved = true;
    card.style.transform = `translateX(${dx}px) rotate(${dx / 18}deg)`;
    const p = Math.min(1, Math.abs(dx) / 110);
    card.querySelector('.stamp.k').style.opacity = dx < 0 ? p : 0;
    card.querySelector('.stamp.u').style.opacity = dx > 0 ? p : 0;
    boxK.classList.toggle('hot', dx < -60); boxU.classList.toggle('hot', dx > 60);
  });
  const end = () => {
    if (!drag) return; drag = false; card.style.transition = '';
    if (!moved) { card.style.transform = ''; card.classList.toggle('on'); return; }
    if (Math.abs(dx) > 100) answer(dx < 0);
    else { card.style.transform = ''; card.querySelectorAll('.stamp').forEach(x => x.style.opacity = 0); boxK.classList.remove('hot'); boxU.classList.remove('hot'); }
  };
  card.addEventListener('pointerup', end); card.addEventListener('pointercancel', end);
  card.addEventListener('keydown', e => { if (e.key === ' ') card.classList.toggle('on'); });
  if (dir === 'en' && S.settings.auto) speak(w.en);
}
function slideIn(from) { renderCard(); const c = $('#card'); if (c) { c.classList.add(from === 'l' ? 'in-l' : 'in-r'); } }
function answer(ok) {
  const s = SES; const item = s.q[s.i]; const card = $('#card');
  grade(item.g.id, item.w, ok); s.res.set(item, ok);
  const box = $(ok ? '#boxK' : '#boxU'); if (box) { box.classList.add('pop'); }
  if (card) { card.style.transition = 'transform .3s ease, opacity .3s ease'; card.style.transform = `translateX(${ok ? -130 : 130}%) rotate(${ok ? -18 : 18}deg)`; card.style.opacity = 0; }
  setTimeout(() => { s.i++; renderCard(); const c = $('#card'); if (c) c.classList.add('in-up'); }, 260);
}
function studyDone() {
  const s = SES;
  const items = [...s.res.entries()]; const known = items.filter(([, v]) => v).length; const unk = items.filter(([, v]) => v === false);
  view.innerHTML = `<div class="card result"><div class="score">${known}/${s.q.length}</div>
    <h2>${unk.length ? 'Tur bitti!' : 'Hepsini biliyorsun!'}</h2>
    <div class="boxes" style="margin:12px 0"><div class="box k"><b>${known}</b><span>Biliyorum</span></div><div></div><div class="box u"><b>${unk.length}</b><span>Bilmiyorum</span></div></div>
    ${unk.length ? `<table class="words">${unk.map(([x]) => `<tr class="u"><td>${esc(x.w.en)}</td><td>${esc(x.w.tr)}</td><td></td></tr>`).join('')}</table>` : ''}
    <div class="list" style="margin-top:16px">
      ${unk.length ? `<button class="btn red" id="redo">Bilmediklerimi tekrar çalış (${unk.length})</button>` : ''}
      <div class="row"><button class="btn" id="again">Yeni tur</button><a class="btn ghost" href="${s.back}">Bitir</a></div></div></div>`;
  const r = $('#redo'); if (r) r.onclick = () => { SES = { q: shuffle(unk.map(([x]) => x)), i: 0, res: new Map(), back: s.back, round: s.round + 1 }; renderCard(); };
  $('#again').onclick = () => route();
}

/* ---------- Favori listeleri ---------- */
function favLists() { return S.custom.filter(g => g.fav); }
function isFav(gid, w) { const k = (w.src || gid) + '::' + w.en.toLowerCase(); return favLists().some(f => f.words.some(x => (x.src + '::' + x.en.toLowerCase()) === k)); }
function favPicker(g, w, done) {
  const src = w.src || g.id; const k = src + '::' + w.en.toLowerCase();
  const draw = () => {
    const fl = favLists();
    $('#sheetFav').innerHTML = `<div class="sheet-box"><div class="row" style="justify-content:space-between;flex-wrap:nowrap"><b style="font-size:18px">Favorilere ekle: ${esc(w.en)}</b><button class="btn ghost sm" data-x>Kapat</button></div>
      <p class="mute small">Kelimeyi bir veya birkaç favori listene ekle. Listelerin "Benim Gruplarım" altında çıkar.</p>
      <div class="list">${fl.map(f => { const on = f.words.some(x => (x.src + '::' + x.en.toLowerCase()) === k); return `<button class="item fav-it ${on ? 'on' : ''}" data-f="${esc(f.id)}"><span class="dot c4">${on ? '★' : '☆'}</span><span class="grow"><b>${esc(f.name)}</b><small>${f.words.length} kelime</small></span></button>`; }).join('') || '<div class="empty" style="padding:10px">Henüz favori listen yok.</div>'}</div>
      <div class="row" style="margin-top:12px;flex-wrap:nowrap"><input type="text" id="newFav" placeholder="Yeni liste adı (ör. Zor fiiller)"><button class="btn" id="mkFav" style="flex:none">Oluştur</button></div></div>`;
  };
  let sh = $('#sheetFav');
  if (!sh) { sh = document.createElement('div'); sh.id = 'sheetFav'; sh.className = 'sheet'; document.body.appendChild(sh); }
  sh.hidden = false; draw();
  sh.onclick = e => {
    if (e.target === sh || e.target.closest('[data-x]')) { sh.hidden = true; done && done(); return; }
    const it = e.target.closest('[data-f]');
    if (it) { const f = S.custom.find(x => x.id === it.dataset.f); const idx = f.words.findIndex(x => (x.src + '::' + x.en.toLowerCase()) === k);
      if (idx >= 0) f.words.splice(idx, 1); else { f.words.push({ en: w.en, tr: w.tr, ...(w.ex ? { ex: w.ex } : {}), ...(w.say ? { say: w.say, ipa: w.ipa } : {}), src }); toast('Eklendi: ' + f.name); }
      save(); draw(); return; }
    if (e.target.id === 'mkFav') { const n = $('#newFav').value.trim(); if (!n) return toast('Liste adı yaz');
      const f = { id: 'f-' + Date.now().toString(36), name: n, fav: true, words: [{ en: w.en, tr: w.tr, ...(w.ex ? { ex: w.ex } : {}), src }] }; S.custom.push(f); save(); toast('"' + n + '" oluşturuldu ve kelime eklendi'); draw(); }
  };
}

/* ---------- Kelime listesi ---------- */
function WordList(gidEnc) {
  const g = groupById(decodeURIComponent(gidEnc)); if (!g) return Home();
  setTitle(g.name + ' · Liste', '#group/' + gidEnc); setTab('home');
  const ws = wordsOf(g);
  view.innerHTML = `<input type="search" class="search" id="q" placeholder="Kelime ara (İngilizce veya Türkçe)…">
  <div class="seg" id="f" style="margin-bottom:12px"><button data-f="all" class="on">Tümü (${ws.length})</button><button data-f="k">Biliyorum</button><button data-f="u">Bilmiyorum</button><button data-f="s">★</button></div>
  <div class="card" style="padding:6px 12px"><table class="words" id="t"></table></div>`;
  let f = 'all';
  const draw = () => {
    const v = $('#q').value.toLocaleLowerCase('tr');
    $('#t').innerHTML = ws.filter(w => {
      const s = st(g.id, w);
      if (f === 'k' && !isKnown(s)) return false; if (f === 'u' && !(s && !isKnown(s))) return false;
      if (f === 's' && !S.star[wkey(g.id, w)]) return false;
      return !v || w.en.toLocaleLowerCase('tr').includes(v) || (w.tr || '').toLocaleLowerCase('tr').includes(v);
    }).map(w => { const s = st(g.id, w); const c = !s ? '' : isKnown(s) ? 'k' : 'u';
      return `<tr class="${c}" data-en="${esc(w.en)}"><td class="tw">${esc(w.en)}${w.say ? `<div class="mute small">${esc(w.say)}</div>` : ''}</td><td>${esc(w.tr)}${w.ex ? `<div class="mute small tw">${esc(w.ex)}</div>` : ''}</td><td>${s ? (isLearned(s) ? '<span class="pill g">öğrenildi</span>' : isKnown(s) ? '<span class="pill g">biliyor</span>' : '<span class="pill r">bilmiyor</span>') : '<span class="pill">yeni</span>'}</td></tr>`; }).join('') || '<tr><td class="empty" colspan="3">Sonuç yok</td></tr>';
  };
  $('#q').oninput = draw;
  $('#f').onclick = e => { if (!e.target.dataset.f) return; f = e.target.dataset.f; document.querySelectorAll('#f button').forEach(b => b.classList.toggle('on', b === e.target)); draw(); };
  $('#t').onclick = e => { const tr = e.target.closest('tr[data-en]'); if (tr) speak(tr.dataset.en); };
  draw();
}

/* ---------- Kelime quiz ---------- */
function VocabQuiz(gidEnc) {
  const g = groupById(decodeURIComponent(gidEnc)); if (!g) return Home();
  setTitle(g.name + ' · Quiz', '#group/' + gidEnc); setTab('home');
  const ws = wordsOf(g).filter(w => w.tr);
  if (ws.length < 4) { view.innerHTML = '<div class="empty">Quiz için en az 4 kelime gerekiyor.</div>'; return; }
  const qs = shuffle(ws).slice(0, 10).map(w => {
    const wrong = shuffle(ws.filter(x => x.tr !== w.tr)).slice(0, 3).map(x => x.tr);
    return { q: `"${w.en}" ne demek?`, o: [w.tr, ...wrong], w };
  });
  runQuiz(qs, '#group/' + gidEnc, res => {
    res.forEach(r => grade(g.id, r.w, r.ok));
  });
}
function runQuiz(qs, back, onDone, key) {
  let i = 0, score = 0; const res = [];
  const draw = () => {
    if (i >= qs.length) {
      onDone && onDone(res);
      if (key) { const r = S.quiz[key] || { best:0, tries:0 }; r.last = pct(score, qs.length); r.best = Math.max(r.best, r.last); r.tries++; r.at = Date.now(); S.quiz[key] = r; }
      bump('quiz');
      view.innerHTML = `<div class="card result"><div class="score">${score}/${qs.length}</div><h2>${score === qs.length ? 'Harika, hepsi doğru!' : score >= qs.length * .6 ? 'Güzel iş!' : 'Biraz daha tekrar iyi olur'}</h2>
        <div class="row" style="margin-top:16px"><button class="btn" id="again">Tekrar çöz</button><a class="btn ghost" href="${back}">Bitir</a></div></div>`;
      $('#again').onclick = () => route(); return;
    }
    const q = qs[i]; const opts = shuffle(q.o.map((t, j) => ({ t, ok: j === 0 })));
    view.innerHTML = `<div class="prog"><span>Soru ${i + 1}/${qs.length}</span><div class="bar"><i style="width:${pct(i, qs.length)}%"></i></div><span>${score} doğru</span></div>
      <div class="qtext tw">${esc(q.q)}</div>${opts.map((o, j) => `<button class="opt" data-j="${j}">${esc(o.t)}</button>`).join('')}`;
    view.onclick = e => {
      const b = e.target.closest('.opt'); if (!b || view.dataset.lock) return;
      view.dataset.lock = 1; const o = opts[+b.dataset.j];
      if (o.ok) score++;
      res.push({ ok: o.ok, w: q.w });
      document.querySelectorAll('.opt').forEach((el, j) => { if (opts[j].ok) el.classList.add('ok'); else if (el === b) el.classList.add('no'); });
      setTimeout(() => { delete view.dataset.lock; i++; view.onclick = null; draw(); }, o.ok ? 650 : 1500);
    };
  };
  draw();
}

/* ---------- Ders okuyucu ---------- */
function LevelView(L) {
  const lv = LESSONS.find(x => x.id === L); if (!lv) return Home();
  setTitle(L + ' Seviyesi', '#set/set1'); setTab('home');
  const r = S.read[L] || {}; const done = new Set(r.done || []); const marks = new Set(r.marks || []);
  const quizN = QUIZ[L] ? Object.keys(QUIZ[L]).length : 0;
  view.innerHTML = `
  <div class="card"><div class="row" style="justify-content:space-between"><div><b style="font-size:18px">${done.size} / ${lv.pages.length} konu bitti</b><div class="mute small">${quizN ? quizN + ' konunun quizi var' : 'Bu seviyenin quizleri hazırlanıyor'}</div></div>
    ${r.last ? `<a class="btn sm" href="#page/${L}/${r.last}">Devam et · s.${r.last}</a>` : `<a class="btn sm" href="#page/${L}/1">Başla</a>`}</div>
    <div class="bar" style="margin-top:10px"><i style="width:${pct(done.size, lv.pages.length)}%"></i></div>
    <div class="row" style="margin-top:12px"><button class="btn ghost sm" id="dl">İnternetsiz kullanım için indir</button></div></div>
  <input type="search" class="search" id="q" placeholder="Konu ara…">
  <div class="pages" id="pl">${lv.pages.map(p => `<a class="pg" href="#page/${L}/${p.n}" data-n="${esc(p.title.toLocaleLowerCase('tr'))}">
    <img loading="lazy" src="pages/${L}/t${String(p.n).padStart(3,'0')}.webp" alt=""><span class="n">${p.n}</span>
    ${marks.has(p.n) ? '<span class="bm">İşaretli</span>' : done.has(p.n) ? '<span class="ok">Bitti</span>' : ''}<div>${esc(p.title)}</div></a>`).join('')}</div>`;
  $('#q').oninput = e => { const v = e.target.value.toLocaleLowerCase('tr'); document.querySelectorAll('#pl .pg').forEach(el => el.hidden = !el.dataset.n.includes(v)); };
  $('#dl').onclick = async () => {
    if (!('caches' in window)) return toast('Bu tarayıcı indirmeyi desteklemiyor');
    const c = await caches.open('english-app-pages'); let n = 0;
    $('#dl').disabled = true;
    for (const p of lv.pages) { const u = `pages/${L}/${String(p.n).padStart(3,'0')}.webp`; try { if (!(await c.match(u))) await c.add(u); } catch {} n++; $('#dl').textContent = `İndiriliyor… ${n}/${lv.pages.length}`; }
    $('#dl').textContent = 'İndirildi, internetsiz açılır'; toast(L + ' indirildi');
  };
}
function PageView(L, nStr) {
  const lv = LESSONS.find(x => x.id === L); if (!lv) return Home();
  const n = Math.max(1, Math.min(lv.pages.length, +nStr || 1)); const p = lv.pages[n - 1];
  setTitle(`${L} · ${p.title}`, '#level/' + L); setTab('home');
  const r = S.read[L] ||= { done: [], marks: [] };
  r.last = n; r.at = Date.now(); r.seen = r.seen || {}; if (!r.seen[n]) { r.seen[n] = 1; bump('pages'); } save();
  const isDone = r.done.includes(n), isMark = r.marks.includes(n);
  const hasQuiz = QUIZ[L] && QUIZ[L][n];
  const qr = S.quiz[L + '-' + n];
  view.innerHTML = `<div class="viewer" id="vw"><div class="imgwrap"><img id="pimg" src="pages/${L}/${String(n).padStart(3,'0')}.webp" alt="${esc(p.title)}"></div>
    <div class="vtools">
      <button class="btn ${isMark ? 'orange' : 'ghost'}" id="mark">${isMark ? 'İşaretli (kaldırmak için dokun)' : 'Burada kaldım'}</button>
      <button class="btn ${isDone ? 'green' : 'ghost'}" id="done">${isDone ? 'Tamamlandı' : 'Bitirdim'}</button>
      <button class="btn ghost" id="zoom">Büyüt / Küçült</button>
      ${hasQuiz ? `<a class="btn" href="#quiz/${L}/${n}">Quiz${qr ? ' · en iyi %' + qr.best : ''}</a>` : `<button class="btn ghost" disabled style="opacity:.5">Quiz yakında</button>`}
    </div>
    <div class="pager"><a class="btn ghost" href="#page/${L}/${n - 1}" ${n === 1 ? 'style="visibility:hidden"' : ''}>Önceki</a><span class="num">${n} / ${lv.pages.length}</span><a class="btn ghost" href="#page/${L}/${n + 1}" ${n === lv.pages.length ? 'style="visibility:hidden"' : ''}>Sonraki</a></div>
    <p class="mute small" style="padding:8px 14px 0">Yazılar küçük gelirse "Büyüt"e bas ve sayfayı parmağınla kaydır, ya da telefonu yan çevir. Sayfanın altındaki "Mini alıştırma"yı aklından çöz, sonra Quiz'e geç.</p></div>`;
  $('#mark').onclick = () => { const i = r.marks.indexOf(n); if (i >= 0) r.marks.splice(i, 1); else { r.marks.push(n); toast('İşaretlendi: kaldığın yer s.' + n); } save(); PageView(L, n); };
  $('#done').onclick = () => { const i = r.done.indexOf(n); if (i >= 0) r.done.splice(i, 1); else { r.done.push(n); toast('Konu tamamlandı'); } save(); PageView(L, n); };
  $('#zoom').onclick = () => $('#vw').classList.toggle('zoom');
  let x0 = null; const img = $('.imgwrap');
  img.addEventListener('touchstart', e => { x0 = e.touches.length === 1 && !$('#vw').classList.contains('zoom') ? e.touches[0].clientX : null; }, { passive: true });
  img.addEventListener('touchend', e => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 80) { const m = n + (dx < 0 ? 1 : -1); if (m >= 1 && m <= lv.pages.length) location.hash = `page/${L}/${m}`; } }, { passive: true });
  // sonraki sayfayı önceden yükle
  if (n < lv.pages.length) { const pre = new Image(); pre.src = `pages/${L}/${String(n + 1).padStart(3,'0')}.webp`; }
}
function GrammarQuiz(L, nStr) {
  const n = +nStr; const qs = QUIZ[L] && QUIZ[L][n]; const lv = LESSONS.find(x => x.id === L);
  if (!qs || !lv) return Home();
  setTitle(`Quiz · ${lv.pages[n - 1].title}`, `#page/${L}/${n}`); setTab('home');
  runQuiz(shuffle(qs), `#page/${L}/${n}`, null, L + '-' + n);
}

/* ---------- Tekrar ---------- */
let REVIEW_Q = [];
function Review() {
  setTitle('Tekrar'); setTab('review');
  const due = dueWords();
  const all = []; for (const g of allGroups()) for (const w of wordsOf(g)) all.push({ g, w, s: st(g.id, w) });
  const known = all.filter(x => isKnown(x.s));
  const hard = all.filter(x => x.s && (x.s.u || 0) > 0).sort((a, b) => ((b.s.u - b.s.k) - (a.s.u - a.s.k))).slice(0, 30);
  const unknown = all.filter(x => x.s && !isKnown(x.s));
  const starred = all.filter(x => S.star[wkey(x.g.id, x.w)]);
  const opts = [
    { id:'due', name:'Tekrar zamanı gelenler', sub:'Bildiğin kelimeler, unutmadan önce aralıklı tekrar', n: due.length, c:'c1', list: due },
    { id:'unknown', name:'Bütün bilmediklerim', sub:'Tüm gruplardan "bilmiyorum" dediklerin', n: unknown.length, c:'c8', list: unknown },
    { id:'hard', name:'En çok zorlandıklarım', sub:'En sık "bilmiyorum" dediğin 30 kelime', n: hard.length, c:'c2', list: hard },
    { id:'known', name:'Bildiklerimi yokla', sub:'Bildiklerinden rastgele 20 kelime, unuttun mu?', n: known.length, c:'c3', list: shuffle(known).slice(0, SESSION) },
    { id:'star', name:'Yıldızladıklarım', sub:'Kartta ☆ ile işaretlediklerin', n: starred.length, c:'c4', list: starred },
  ];
  view.innerHTML = `<p class="mute" style="margin-top:0">Bildiğin kelimeler 1, 3, 7, 16 ve 35 gün sonra yeniden karşına gelir. "Bilmiyorum" dediğin kelime en başa döner.</p>
  <div class="list">${opts.map(o => `<button class="item" data-id="${o.id}" ${o.n ? '' : 'disabled style="opacity:.55"'}><span class="dot ${o.c}">${o.n}</span><span class="grow"><b>${o.name}</b><small>${o.sub}</small></span></button>`).join('')}</div>`;
  view.onclick = e => { const b = e.target.closest('.item'); if (!b || b.disabled) return; view.onclick = null;
    const o = opts.find(x => x.id === b.dataset.id); REVIEW_Q = shuffle(o.list).slice(0, o.id === 'unknown' || o.id === 'due' ? 30 : SESSION).map(x => ({ g: x.g, w: x.w }));
    location.hash = 'study/review/' + o.id; };
}


function groupOptions() {
  const gs = allGroups();
  const lab = g => (g.fav ? '★ ' : g.set === 'mine' ? 'Benim: ' : g.set === 'quizlet' ? 'Quizlet: ' : g.set === 'set2' ? '2. Set: ' : '') + g.name;
  const mine = gs.filter(g => g.set === 'mine'), other = gs.filter(g => g.set !== 'mine');
  return `<option value="__new">+ Yeni liste oluştur</option>` + mine.concat(other).map(g => `<option value="${esc(g.id)}">${esc(lab(g))}</option>`).join('');
}
function addWords(gid, items) {
  const cg = S.custom.find(x => x.id === gid);
  const g = groupById(gid); const have = new Set(wordsOf(g).map(w => w.en.toLowerCase()));
  let n = 0;
  for (const it of items) { if (!it.en || have.has(it.en.toLowerCase())) continue; have.add(it.en.toLowerCase()); (cg ? cg.words : (S.extra[gid] ||= [])).push(it); n++; }
  S.settings.lastGroup = gid; save(); return n;
}

/* ---------- Kelime ekle ---------- */
function AddWord() {
  setTitle('Kelime Ekle'); setTab('add');
  view.innerHTML = `
  <div class="card pdfcard"><h2 style="margin-top:0">PDF'ten kelime ekle</h2>
    <p class="mute small" style="margin-top:0">Kelime listesi olan bir PDF seç. İçindeki "kelime – anlam" satırlarını bulurum, sen işaretleyip istediğin listeye eklersin.</p>
    <label class="btn" style="margin:0;width:100%">PDF seç<input type="file" id="pdfIn" accept="application/pdf,.pdf" hidden></label>
    <div id="pdfOut"></div></div>
  <div class="card">
    <h2 style="margin-top:0">Tek kelime</h2>
    <label for="en">İngilizce</label><input type="text" id="en" autocapitalize="none" placeholder="ör. take care of">
    <label for="tr">Türkçe anlamı</label><input type="text" id="tr" placeholder="ör. ilgilenmek, bakmak">
    <label for="ex">Örnek cümle (isteğe bağlı)</label><input type="text" id="ex" placeholder="ör. She takes care of her mother.">
    <label for="grp">Hangi listeye?</label><select id="grp">${groupOptions()}</select>
    <div id="newwrap"><label for="ng">Yeni liste adı</label><input type="text" id="ng" placeholder="ör. Servis kelimeleri"></div>
    <div class="row" style="margin-top:14px"><button class="btn" id="save">Kaydet</button></div></div>
  <div class="card"><h2 style="margin-top:0">Toplu ekle</h2>
    <p class="mute small" style="margin-top:0">Her satıra bir kelime yaz: <b>kelime - anlamı</b> (tire, iki nokta veya sekme ile ayır). Yukarıda seçtiğin listeye eklenir.</p>
    <textarea id="bulk" placeholder="apple - elma&#10;run out of - tükenmek&#10;improve: geliştirmek"></textarea>
    <div class="row" style="margin-top:12px"><button class="btn" id="bsave">Hepsini ekle</button></div></div>
  ${S.custom.length ? `<h3>Benim listelerim</h3><div class="list">${S.custom.map((g, i) => groupItem({ ...g, set:'mine' }, i)).join('')}</div>` : ''}`;
  if (PENDING_ADD) { $('#en').value = PENDING_ADD.en; $('#tr').value = PENDING_ADD.tr; PENDING_ADD = null; }
  const sel = $('#grp'), nw = $('#newwrap');
  const last = S.settings.lastGroup; if (last && groupById(last)) sel.value = last;
  const sync = () => nw.hidden = sel.value !== '__new'; sel.onchange = sync; sync();
  const target = (selEl = sel, nameEl = $('#ng')) => {
    if (selEl.value !== '__new') return selEl.value;
    const name = nameEl.value.trim(); if (!name) { toast('Yeni liste için bir ad yaz'); return null; }
    let g = S.custom.find(x => !x.fav && x.name.toLocaleLowerCase('tr') === name.toLocaleLowerCase('tr'));
    if (!g) { g = { id: 'm-' + Date.now().toString(36), name, words: [] }; S.custom.push(g); }
    return g.id;
  };
  $('#save').onclick = () => {
    const en = $('#en').value.trim(), tr = $('#tr').value.trim(), ex = $('#ex').value.trim();
    if (!en || !tr) return toast('İngilizce ve Türkçe alanlarını doldur');
    const gid = target(); if (!gid) return;
    const n = addWords(gid, [{ en, tr, ...(ex ? { ex } : {}) }]);
    toast(n ? `"${en}" eklendi: ${groupById(gid).name}` : 'Bu kelime o listede zaten var');
    AddWord(); $('#en').focus();
  };
  $('#bsave').onclick = () => {
    const items = $('#bulk').value.split('\n').map(l => splitPair(l.trim())).filter(Boolean);
    if (!items.length) return toast('Satırları "kelime - anlamı" şeklinde yaz');
    const gid = target(); if (!gid) return;
    const n = addWords(gid, items); toast(`${n} kelime eklendi: ${groupById(gid).name}`); AddWord();
  };
  $('#pdfIn').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    const out = $('#pdfOut'); out.innerHTML = '<p class="mute">PDF okunuyor…</p>';
    let pairs;
    try { pairs = await pdfPairs(f, (p, n) => out.innerHTML = `<p class="mute">PDF okunuyor… sayfa ${p}/${n}</p>`); }
    catch (err) { out.innerHTML = '<div class="note" style="margin-top:12px">PDF okunamadı. İnternet bağlantını kontrol et ya da PDF\'i bana gönder.</div>'; return; }
    if (!pairs.length) { out.innerHTML = '<div class="note" style="margin-top:12px">Bu PDF\'te okunabilir yazı bulamadım (büyük ihtimalle resim olarak kaydedilmiş). Bana gönderirsen ben ekleyebilirim.</div>'; return; }
    const base = f.name.replace(/\.pdf$/i, '');
    out.innerHTML = `<p style="margin:12px 0 6px"><b>${pairs.length} kelime bulundu.</b> <span class="mute small">Eklemek istemediklerinin işaretini kaldır.</span></p>
      <div class="row" style="margin-bottom:8px"><button class="btn ghost sm" id="pAll">Hepsini seç</button><button class="btn ghost sm" id="pNone">Hiçbirini seçme</button></div>
      <div class="pdflist">${pairs.map((p, i) => `<label class="pchk"><input type="checkbox" data-i="${i}" checked><span><b>${esc(p.en)}</b> ${p.tr ? esc(p.tr) : '<em class="mute">(anlamı yok, internetten bulunacak)</em>'}</span></label>`).join('')}</div>
      <label for="pGrp">Hangi listeye?</label><select id="pGrp">${groupOptions()}</select>
      <input type="text" id="pNew" placeholder="Yeni liste adı" value="${esc(base)}" style="margin-top:8px">
      <button class="btn" id="pAdd" style="width:100%;margin-top:12px">Seçilenleri ekle</button>`;
    const ps = $('#pGrp'); const syncP = () => $('#pNew').hidden = ps.value !== '__new'; ps.onchange = syncP; syncP();
    $('#pAll').onclick = () => out.querySelectorAll('.pchk input').forEach(c => c.checked = true);
    $('#pNone').onclick = () => out.querySelectorAll('.pchk input').forEach(c => c.checked = false);
    $('#pAdd').onclick = async () => {
      const chosen = [...out.querySelectorAll('.pchk input:checked')].map(c => ({ ...pairs[+c.dataset.i] }));
      if (!chosen.length) return toast('En az bir kelime seç');
      const gid = target(ps, $('#pNew')); if (!gid) return;
      const miss = chosen.filter(p => !p.tr);
      if (miss.length) {
        $('#pAdd').disabled = true;
        for (let k = 0; k < miss.length && k < 80; k++) { $('#pAdd').textContent = `Anlamlar bulunuyor… ${k + 1}/${Math.min(miss.length, 80)}`; miss[k].tr = await netTranslate(miss[k].en) || ''; }
      }
      const n = addWords(gid, chosen.filter(p => p.tr)); toast(`${n} kelime eklendi: ${groupById(gid).name}`);
      location.hash = 'group/' + encodeURIComponent(gid);
    };
  };
}
function splitPair(l) {
  if (!l) return null;
  l = l.replace(/^[\s✅•\-–*]*\d*[.)]?\s*/, '');
  const m = l.split(/\s*(?:\t| - | – | — |→|:|=)\s*/).filter(Boolean);
  if (m.length >= 2) return { en: m[0].trim(), tr: m.slice(1).filter(x => !/^\/.*\/$/.test(x)).join(', ').trim() };
  return null;
}
async function gTranslate(q, sl = 'en', tl = 'tr') {
  try { const r = await fetch(`https://translate.googleapis.com/translate_a/single?client=gtx&sl=${sl}&tl=${tl}&dt=t&q=${encodeURIComponent(q)}`); const d = await r.json(); return (d[0] || []).map(x => x[0]).join('').trim(); } catch { return ''; }
}
let EXDB = null;
function exLocal(w) {
  const k = w.en.toLowerCase().trim();
  // aynı kelime farklı gruplarda farklı anlamda olabilir: önce "kelime|anlam" anahtarına bak
  if (w.jx && w.ex) return [w.ex, w.exTr || (S.exc && S.exc[w.ex] && S.exc[w.ex][1]) || ''];
  const kt = w.tr ? k + '|' + w.tr.toLowerCase().trim() : '';
  if (EXDB && kt && EXDB[kt]) return EXDB[kt];
  if (EXDB && EXDB[k]) return EXDB[k];
  if (w.ex) return [w.ex, w.exTr || (S.exc && S.exc[w.ex] && S.exc[w.ex][1]) || ''];
  return null;
}
async function netExample(w) {
  // Sadece kaynaktaki (PDF/Quizlet) örnek cümlenin Türkçesi çevrilir; otomatik cümle uydurulmaz.
  const ex = w.ex || ''; if (!ex) return null;
  const tr = await netTranslate(ex);
  const r = [ex, tr]; (S.exc ||= {})[ex] = r; save(); return r;
}
const isSentence = s => s.trim().split(/\s+/).length >= 4;
async function netTranslate(q) {
  const g = await gTranslate(q); if (g) return g;
  try { const r = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(q)}&langpair=en|tr`); const d = await r.json(); const t = d.responseData && d.responseData.translatedText; return t && !/MYMEMORY/i.test(t) ? t : ''; } catch { return ''; }
}
let pdfjsP = null;
function loadPdfjs() {
  if (window.pdfjsLib) return Promise.resolve(window.pdfjsLib);
  return pdfjsP ||= new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = 'lib/pdf.min.js';
    sc.onload = () => { window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'lib/pdf.worker.min.js'; res(window.pdfjsLib); }; sc.onerror = rej; document.head.appendChild(sc); });
}
async function pdfPairs(file, prog) {
  const lib = await loadPdfjs();
  const pdf = await lib.getDocument({ data: await file.arrayBuffer() }).promise;
  const out = [], seen = new Set();
  const isTr = t => /[çğıöşüÇĞİÖŞÜ]/.test(t);
  for (let p = 1; p <= pdf.numPages; p++) {
    prog && prog(p, pdf.numPages);
    const page = await pdf.getPage(p); const tc = await page.getTextContent();
    const items = tc.items.filter(it => it.str.trim()).map(it => ({ s: it.str.trim(), x: it.transform[4], y: it.transform[5], w: it.width }));
    // satırlara grupla
    items.sort((a, b) => b.y - a.y || a.x - b.x);
    const lines = [];
    for (const it of items) { const L = lines.find(l => Math.abs(l.y - it.y) < 3); if (L) L.items.push(it); else lines.push({ y: it.y, items: [it] }); }
    for (const L of lines) {
      L.items.sort((a, b) => a.x - b.x);
      // parçalara böl (büyük boşluklar)
      const segs = []; let cur = null;
      for (const it of L.items) { if (cur && it.x - (cur.x2) < 12) { cur.s += ' ' + it.s; cur.x2 = it.x + it.w; } else { cur = { s: it.s, x2: it.x + it.w }; segs.push(cur); } }
      const text = segs.map(s => s.s).join('\t');
      // önce ayraçlı satırları dene (bir satırda iki sütun olabilir: numaraya göre böl)
      const chunks = text.split(/\t(?=\d+[.)]\s*\S)/);
      for (let c of chunks) {
        let pr = splitPair(c.replace(/\t/g, ' \t '));
        if (pr) { pr.en = pr.en.replace(/\s+/g, ' '); pr.tr = pr.tr.replace(/\s+/g, ' ');
          if (!/[a-z]/i.test(pr.en) || pr.en.length > 60 || pr.tr.length > 120) continue;
          if (isTr(pr.en) && !isTr(pr.tr)) [pr.en, pr.tr] = [pr.tr, pr.en];
          const k = pr.en.toLowerCase(); if (seen.has(k)) continue; seen.add(k); out.push(pr); }
      }
    }
  }
  return out;
}

/* ---------- Rapor ---------- */
function Report() {
  setTitle('Rapor'); setTab('report');
  const gs = allGroups(); let total = 0, known = 0, learned = 0, seen = 0;
  const rows = gs.map(g => { const s = groupStats(g); total += s.total; known += s.known; learned += s.learned; seen += s.seen; return { g, s }; });
  const days = []; const d = new Date(); d.setDate(d.getDate() - 13);
  for (let i = 0; i < 14; i++) { const k = ymd(d); const v = S.days[k] || {}; days.push({ k, d: d.getDate(), c: (v.cards || 0) + (v.quiz || 0) * 5 + (v.pages || 0) * 2, raw: v }); d.setDate(d.getDate() + 1); }
  const mx = Math.max(1, ...days.map(x => x.c));
  const totalCards = Object.values(S.days).reduce((a, v) => a + (v.cards || 0), 0);
  const studied = rows.filter(r => r.s.tries).sort((a, b) => b.s.tries - a.s.tries);
  const hard = []; for (const g of gs) for (const w of wordsOf(g)) { const s = st(g.id, w); if (s && s.u) hard.push({ g, w, s }); }
  hard.sort((a, b) => (b.s.u - b.s.k) - (a.s.u - a.s.k));
  const lvRows = LESSONS.map(lv => { const r = S.read[lv.id] || {}; const qk = Object.entries(S.quiz).filter(([k]) => k.startsWith(lv.id + '-')).map(([, v]) => v.best);
    return { lv, done: (r.done || []).length, qavg: qk.length ? Math.round(qk.reduce((a, b) => a + b, 0) / qk.length) : null, qn: qk.length }; });
  view.innerHTML = `
  <div class="card"><div class="row" style="flex-wrap:nowrap;gap:16px">
    <div class="ring" style="--p:${pct(known, total)}"><div>${pct(known, total)}%</div></div>
    <div><b style="font-size:20px">${known} kelime biliyorsun</b><div class="mute small">Toplam ${total} kelimeden. ${learned} kelime kalıcı öğrenildi (3+ kez bilindi).</div></div></div></div>
  <div class="kpis">
    <div class="kpi"><b>${learned}</b><span>Öğrenilen kelime</span></div>
    <div class="kpi"><b>${seen}</b><span>Çalışılan kelime</span></div>
    <div class="kpi"><b>${totalCards}</b><span>Toplam kart cevabı</span></div>
    <div class="kpi"><b>${lvRows.reduce((a, r) => a + r.done, 0)}</b><span>Biten ders sayfası</span></div>
  </div>
  <div class="card" style="margin-top:12px"><b>Son 14 gün</b><div class="days">${days.map(x => `<div title="${x.k}: ${x.raw.cards || 0} kart, ${x.raw.quiz || 0} quiz, ${x.raw.pages || 0} sayfa"><i style="height:${Math.round(x.c * 100 / mx)}%"></i><small>${x.d}</small></div>`).join('')}</div></div>
  <div class="card"><b>Ders ilerlemesi</b>${lvRows.map(r => `<div class="grow-row"><b>${r.lv.id} · ${r.done}/${r.lv.pages.length} konu${r.qn ? ` · quiz ort. %${r.qavg}` : ''}</b><div class="bar"><i style="width:${pct(r.done, r.lv.pages.length)}%"></i></div><span>${pct(r.done, r.lv.pages.length)}%</span></div>`).join('')}</div>
  <div class="card"><b>En yoğun çalıştığın gruplar</b>${studied.length ? studied.slice(0, 12).map(r => `<div class="grow-row"><b>${esc(r.g.name)}</b><div class="bar"><i style="width:${pct(r.s.known, r.s.total)}%"></i></div><span>${pct(r.s.known, r.s.total)}%</span></div><div class="mute small" style="margin:-4px 0 4px">${r.s.tries} cevap · ${r.s.known}/${r.s.total} biliyor</div>`).join('') : '<div class="empty">Henüz kart çalışmadın.</div>'}</div>
  <div class="card"><b>Zorlandığın kelimeler</b>${hard.length ? `<table class="words">${hard.slice(0, 15).map(x => `<tr class="u"><td>${esc(x.w.en)}</td><td>${esc(x.w.tr)}</td><td><span class="pill r">${x.s.u} kez bilmedin</span></td></tr>`).join('')}</table>` : '<div class="empty">Henüz yok.</div>'}</div>
  <div class="card"><b>Tüm gruplar</b>${rows.map(r => `<div class="grow-row"><b>${esc(r.g.name)}</b><div class="bar"><i style="width:${pct(r.s.known, r.s.total)}%"></i></div><span>${pct(r.s.known, r.s.total)}%</span></div>`).join('')}</div>
  <div class="card"><b>Hatırlatıcı</b><p class="mute small" style="margin:4px 0 8px">Unutmak istemediğin notlar (ör. PDF şifresi). Sadece bu telefonda saklanır, internete gönderilmez.</p>
    <textarea id="notes" rows="4" placeholder="Buraya yaz…">${esc(S.notes || '')}</textarea><button class="btn sm" id="notesSave" style="margin-top:8px">Kaydet</button></div>
  <div class="card"><b>Yedekleme</b><p class="mute small">İlerlemen bu telefonun tarayıcısında saklanır. Telefon değiştirirsen veya tarayıcı verisini silersen kaybolmasın diye ara ara yedek al.</p>
    <div class="row"><button class="btn ghost" id="exp">Yedeği indir</button><label class="btn ghost" style="margin:0">Yedeği yükle<input type="file" id="imp" accept=".json,application/json" hidden></label></div>
    <label style="display:flex;gap:8px;align-items:center;margin-top:14px"><input type="checkbox" id="auto" ${S.settings.auto ? 'checked' : ''} style="width:22px;height:22px"> Kart açılınca kelimeyi otomatik seslendir</label>
    <p class="small" style="margin-bottom:0"><a href="#about">Uygulama hakkında</a></p></div>`;
  $('#exp').onclick = () => { const b = new Blob([JSON.stringify(S)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'english-app-yedek-' + today() + '.json'; a.click(); };
  $('#notesSave').onclick = () => { S.notes = $('#notes').value; save(); toast('Hatırlatıcı kaydedildi'); };
  $('#imp').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const d = JSON.parse(await f.text()); if (!d.w && !d.jobs) throw 0; mergeBackup(d); toast('Yedek bu cihazdakilerle birleştirildi'); Report(); } catch { toast('Bu dosya geçerli bir yedek değil'); } };
  $('#auto').onchange = e => { S.settings.auto = e.target.checked; save(); };
}
function About() {
  setTitle('Hakkında', '#report'); setTab('report');
  view.innerHTML = `<div class="card"><h2 style="margin-top:0">ENGLISH APP</h2><p>Servis yolunda İngilizce çalışmak için hazırlandı.</p>
  <ul><li>1-İngilizce Eğitim Seti: A1–C2 PDF sayfaları, orijinal görselleriyle.</li><li>2-İngilizce Eğitim Seti: 1000 Kelime listesi (okunuşlarıyla).</li><li>Quizlet Voc.: konu gruplarına göre kelimeler.</li></ul>
  <p class="mute small">Ana ekrana eklemek için: tarayıcı menüsü → "Ana ekrana ekle". Böylece uygulama gibi açılır ve açtığın içerik internetsiz de çalışır.</p></div>`;
}

/* ---------- Hızlı çeviri ---------- */
const norm = s => s.toLocaleLowerCase('tr').replace(/[.,!?;:"'’()]/g, '').trim();
let trDir = 'en', trT = null, trReq = 0;
function openTranslate(pre) {
  $('#sheet').hidden = false; const i = $('#trIn'); if (pre) i.value = pre; i.focus(); i.select(); doTranslate();
}
function localHits(q) {
  const n = norm(q); if (!n) return [];
  const hits = [];
  for (const g of allGroups()) for (const w of wordsOf(g)) {
    const a = norm(trDir === 'en' ? w.en : (w.tr || ''));
    if (!a) continue;
    const score = a === n ? 0 : a.startsWith(n) ? 1 : (trDir === 'tr' && a.split(/[ ,]+/).includes(n)) ? 1 : a.includes(n) ? 2 : 9;
    if (score < 9) hits.push({ g, w, score });
  }
  const seen = new Set();
  return hits.sort((a, b) => a.score - b.score || a.w.en.length - b.w.en.length).filter(h => { const k = h.w.en.toLowerCase() + '|' + h.w.tr; if (seen.has(k)) return false; seen.add(k); return true; }).slice(0, 8);
}
function doTranslate() {
  const q = $('#trIn').value.trim(); const out = $('#trOut');
  clearTimeout(trT);
  if (!q) { out.innerHTML = '<p class="mute small">Uygulamadaki kelimelerde arar; internet varsa çeviri sonucunu da gösterir.</p>'; return; }
  const hits = localHits(q);
  const gt = `https://translate.google.com/?sl=${trDir === 'en' ? 'en' : 'tr'}&tl=${trDir === 'en' ? 'tr' : 'en'}&text=${encodeURIComponent(q)}&op=translate`;
  out.innerHTML = `<div class="tr-res" id="trNet"><span class="mute small">Çeviri aranıyor…</span></div>
    ${hits.length ? `<div class="tr-res"><b class="small mute">Uygulamadaki kelimelerde</b>${hits.map((h, i) => `<div class="tr-hit"><div><b>${esc(h.w.en)}</b>${esc(h.w.tr)}<div class="mute small">${esc(h.g.name)}</div></div><button class="btn ghost sm" data-say="${esc(h.w.en)}" aria-label="Dinle">${ICON_SAY.replace('<svg', '<svg width="20" height="20" style="fill:none;stroke:currentColor;stroke-width:2.2"')}</button></div>`).join('')}</div>` : ''}
    <div class="row" style="margin-top:12px"><a class="btn ghost sm" href="${gt}" target="_blank" rel="noopener">Google Translate'te aç</a></div>`;
  const id = ++trReq;
  trT = setTimeout(async () => {
    const box = $('#trNet'); if (!box) return;
    if (!navigator.onLine) { box.innerHTML = '<span class="mute small">İnternet yok. Yukarıdaki sonuçlar uygulamanın kendi kelimelerinden.</span>'; return; }
    try {
      const r = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(q)}&langpair=${trDir === 'en' ? 'en|tr' : 'tr|en'}`);
      const d = await r.json(); if (id !== trReq) return;
      const t = d && d.responseData && d.responseData.translatedText;
      if (!t || /MYMEMORY WARNING|QUERY LENGTH/i.test(t)) throw 0;
      const alts = [...new Set((d.matches || []).map(m => m.translation).filter(x => x && x.toLowerCase() !== t.toLowerCase() && x.length < 60))].slice(0, 3);
      const en = trDir === 'en' ? q : t, tr = trDir === 'en' ? t : q;
      box.innerHTML = `<div class="row" style="justify-content:space-between;flex-wrap:nowrap"><div><div class="big">${esc(t)}</div>${alts.length ? `<div class="mute small">Diğer: ${alts.map(esc).join(', ')}</div>` : ''}</div>
        <button class="btn ghost sm" data-say="${esc(en)}">${ICON_SAY.replace('<svg', '<svg width="20" height="20" style="fill:none;stroke:currentColor;stroke-width:2.2"')}</button></div>
        <label for="trGrp" style="margin-top:12px">Listeme ekle</label>
        <div class="row" style="flex-wrap:nowrap"><select id="trGrp">${groupOptions()}</select><button class="btn sm" id="trAdd" style="flex:none">Ekle</button></div>
        <input type="text" id="trNew" placeholder="Yeni liste adı" style="margin-top:8px" hidden>`;
      const sel = $('#trGrp'); const last = S.settings.lastGroup; if (last && groupById(last)) sel.value = last;
      const syncN = () => $('#trNew').hidden = sel.value !== '__new'; sel.onchange = syncN; syncN();
      $('#trAdd').onclick = () => {
        let gid = sel.value;
        if (gid === '__new') { const n = $('#trNew').value.trim(); if (!n) return toast('Yeni liste adı yaz'); const g = { id: 'm-' + Date.now().toString(36), name: n, words: [] }; S.custom.push(g); gid = g.id; }
        const n = addWords(gid, [{ en, tr }]); toast(n ? `"${en}" eklendi: ${groupById(gid).name}` : 'Bu kelime o listede zaten var');
      };
    } catch { if (id === trReq && $('#trNet')) $('#trNet').innerHTML = '<span class="mute small">Çeviri servisine ulaşılamadı. Google Translate butonunu kullanabilirsin.</span>'; }
  }, 450);
}
let PENDING_ADD = null;
$('#fab').onclick = () => openTranslate();
// Uygulamanın her yerinde: .tw işaretli İngilizce yazıdaki kelimeye dokununca anlamı çıkar
document.addEventListener('click', e => { const t = e.target.closest('.tw'); if (!t) return; const hit = wordAt(e.clientX, e.clientY); if (hit && /[A-Za-z]/.test(hit.w)) { e.stopPropagation(); e.preventDefault(); wordSheet(hit); } }, true);
$('#trClose').onclick = () => { $('#sheet').hidden = true; };
$('#sheet').onclick = e => { if (e.target.id === 'sheet') $('#sheet').hidden = true; const s = e.target.closest('[data-say]'); if (s) speak(s.dataset.say); };
$('#trIn').oninput = doTranslate;
$('#trDir').onclick = e => { const d = e.target.dataset.d; if (!d) return; trDir = d; document.querySelectorAll('#trDir button').forEach(b => b.classList.toggle('on', b === e.target)); doTranslate(); };

/* ---------- Doküman okuyucu (Hayat Kimya) ---------- */
// Telefondan açılan PDF'ler internete gönderilmez; bu cihazda (IndexedDB) saklanır.
const IDB = {
  db: null,
  open() { return this.db ||= new Promise((res, rej) => { const r = indexedDB.open('englishapp-docs', 1); r.onupgradeneeded = () => r.result.createObjectStore('docs', { keyPath: 'id' }); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); },
  async tx(mode, fn) { const db = await this.open(); return new Promise((res, rej) => { const t = db.transaction('docs', mode); const st = t.objectStore('docs'); const out = fn(st); t.oncomplete = () => res(out && out.result); t.onerror = () => rej(t.error); }); },
  put(d) { return this.tx('readwrite', s => s.put(d)); },
  get(id) { return this.tx('readonly', s => s.get(id)); },
  del(id) { return this.tx('readwrite', s => s.delete(id)); },
  all() { return this.tx('readonly', s => s.getAll()); },
};
function hayatDocsHtml() {
  const HD = DOCS.filter(d => d.set !== 'set2'); const folders = [...new Set(HD.map(d => d.folder))];
  let h = `<p class="mute" style="margin-top:0">Dokümanı aç, anlamını merak ettiğin kelimeye dokun: Türkçesi çıkar, istersen favorilerine eklersin. Her sayfanın altında "Sayfanın Türkçesi" butonu var.</p>
    <div class="card" style="margin-bottom:12px"><b>Yeni doküman aç</b><p class="mute small" style="margin:4px 0 10px">Listede olmayan bir PDF'i telefonundan (ör. OneDrive) seçip aynı şekilde okuyabilirsin. Dosya sadece bu telefonda saklanır.</p>
    <label class="btn" style="margin:0;width:100%">PDF seç<input type="file" id="docIn" accept="application/pdf,.pdf" hidden></label><div class="list" id="myDocs" style="margin-top:10px"></div></div>`;
  for (const f of folders) {
    h += `<h3>${esc(f)}</h3><div class="list">` + HD.filter(d => d.folder === f).map((d, i) => { const r = (S.docs || {})[d.id];
      return `<a class="item" href="#doc/${d.id}"><span class="dot ${TILE_COLORS[(i + 4) % 8]}">PDF</span><span class="grow"><b>${esc(d.title)}</b><small>${d.pages} sayfa${r && r.last ? ` · kaldığın yer s.${r.last}` : ''}</small></span></a>`; }).join('') + `</div>`;
  }
  return h;
}
async function bindHayat() {
  const box = $('#myDocs'); const inp = $('#docIn'); if (!inp) return;
  const draw = async () => { let ds = []; try { ds = await IDB.all(); } catch {}
    box.innerHTML = ds.sort((a, b) => b.at - a.at).map(d => { const r = (S.docs || {})[d.id];
      return `<div class="item"><a class="grow" href="#doc/${d.id}" style="text-decoration:none;color:inherit"><b>${esc(d.name)}</b><small>Telefonunda · ${d.pages || '?'} sayfa${r && r.last ? ` · s.${r.last}` : ''}</small></a><button class="btn ghost sm" data-del="${d.id}" style="flex:none">Sil</button></div>`; }).join(''); };
  draw();
  box.onclick = async e => { const b = e.target.closest('[data-del]'); if (!b) return; await IDB.del(b.dataset.del); toast('Telefondan silindi'); draw(); };
  inp.onchange = async e => { const f = e.target.files[0]; if (!f) return;
    const id = 'local-' + Date.now().toString(36); toast('Kaydediliyor…');
    try { await IDB.put({ id, name: f.name.replace(/\.pdf$/i, ''), data: await f.arrayBuffer(), at: Date.now() }); location.hash = 'doc/' + id; }
    catch { toast('Dosya kaydedilemedi (telefonda yer az olabilir)'); } };
}
let DICT = null;
function dict() {
  if (DICT) return DICT;
  DICT = new Map();
  // sık kullanılan küçük kelimeler (ay adı "May" gibi karışmaları önler)
  const BASE = { may:'-abilir, -ebilir (olasılık/izin); Mayıs', can:'-abilmek, yapabilmek', could:'-abilirdi, yapabilirdi', will:'-ecek (gelecek zaman)', would:'-erdi, -ecekti (koşul)', should:'-meli, -malı (tavsiye)', must:'-meli, zorunda olmak', might:'belki, -abilir', shall:'-elim mi?, -ecek', have:'sahip olmak; (yardımcı fiil)', has:'sahip olmak (o)', had:'sahipti; (geçmiş yardımcı fiil)', do:'yapmak; (soru/olumsuz yardımcısı)', does:'yapar; (soru/olumsuz yardımcısı)', did:'yaptı; (geçmiş soru/olumsuz)', be:'olmak', is:'-dir, -dır (o)', are:'-dir, -dır (biz/siz/onlar)', am:'-im, -ım (ben)', was:'idi, -di (tekil)', were:'idi, -di (çoğul)', been:'olmuş', the:'belirli tanımlık (bu, o)', a:'bir', an:'bir', of:'-in, -ın; -den', to:'-e, -a; -mek için', in:'içinde, -de', on:'üzerinde, -de', at:'-de, -da (yer/zaman)', for:'için; süresince', with:'ile, birlikte', by:'tarafından; yanında', from:'-den, -dan', about:'hakkında; yaklaşık', and:'ve', or:'veya', but:'ama, fakat', if:'eğer', so:'bu yüzden; çok', that:'şu, o; ki', this:'bu', these:'bunlar', those:'şunlar', it:'o (cansız)', he:'o (erkek)', she:'o (kadın)', they:'onlar', we:'biz', you:'sen, siz', i:'ben', me:'beni, bana', my:'benim', your:'senin, sizin', his:'onun (erkek)', her:'onun (kadın)', their:'onların', our:'bizim', not:'değil', no:'hayır; hiç', yes:'evet', there:'orada; (there is: var)', here:'burada', what:'ne', who:'kim', where:'nerede', when:'ne zaman', why:'neden', how:'nasıl', which:'hangi; ki o', than:'-den daha', as:'olarak; gibi; -dığı için', up:'yukarı', down:'aşağı', out:'dışarı', off:'kapalı; -den uzak', over:'üzerinde; bitti', into:'içine', any:'herhangi; hiç', some:'biraz, bazı', all:'hepsi, tüm', just:'sadece; az önce', also:'ayrıca, de/da', very:'çok', too:'de/da; fazla', get:'almak; olmak; varmak', got:'aldı; oldu', make:'yapmak, yaptırmak', take:'almak, götürmek' };
  for (const [k, v] of Object.entries(BASE)) DICT.set(k, v);
  const add = (en, tr) => { const k = en.toLowerCase().trim(); if (k && tr && !DICT.has(k)) DICT.set(k, tr); };
  for (const g of allGroups()) if (g.set === 'hayat') for (const w of wordsOf(g)) add(w.en, w.tr);
  for (const g of allGroups()) for (const w of wordsOf(g)) add(w.en.replace(/^(to|a|an|the) /i, ''), w.tr);
  return DICT;
}
function lookup(word) {
  const d = dict(); const w = word.toLowerCase().replace(/’/g, "'").replace(/'s$/, '');
  const tries = [w, w.replace(/ies$/, 'y'), w.replace(/es$/, ''), w.replace(/s$/, ''), w.replace(/ed$/, ''), w.replace(/ed$/, 'e'), w.replace(/d$/, ''), w.replace(/ing$/, ''), w.replace(/ing$/, 'e'), w.replace(/ly$/, ''), w.replace(/(.)\1(ed|ing)$/, '$1')];
  for (const t of tries) if (t.length > 1 && d.has(t)) return { en: t, tr: d.get(t) };
  return null;
}
const WCH = /[A-Za-zÀ-ɏ'’\-]/;
function wordAt(x, y) {
  let node, off;
  if (document.caretRangeFromPoint) { const r = document.caretRangeFromPoint(x, y); if (!r) return null; node = r.startContainer; off = r.startOffset; }
  else if (document.caretPositionFromPoint) { const p = document.caretPositionFromPoint(x, y); if (!p) return null; node = p.offsetNode; off = p.offset; }
  if (!node || node.nodeType !== 3) return null;
  const t = node.textContent; let a = off, b = off;
  if (a > 0 && !WCH.test(t[a] || '') && WCH.test(t[a - 1])) a--;
  while (a > 0 && WCH.test(t[a - 1])) a--;
  while (b < t.length && WCH.test(t[b])) b++;
  let w = t.slice(a, b).replace(/^[-'’]+|[-'’]+$/g, '');
  if (!/[A-Za-z]/.test(w) || w.length < 2) return null;
  const rest = t.slice(b).match(/^\s+([A-Za-z\-]+)/); // iki kelimelik terimler: "gear pump"
  const rg = document.createRange(); rg.setStart(node, a); rg.setEnd(node, Math.min(b, t.length));
  return { w, next: rest && rest[1], rect: rg.getBoundingClientRect() };
}
function wordSheet(hit) {
  let sh = $('#sheetWord');
  if (!sh) { sh = document.createElement('div'); sh.id = 'sheetWord'; sh.className = 'sheet wsheet'; document.body.appendChild(sh); }
  let en = hit.w, loc = null;
  if (hit.next) { const two = lookup(hit.w + ' ' + hit.next); if (two) { loc = two; en = hit.w + ' ' + hit.next; } }
  if (!loc) loc = lookup(hit.w);
  const word = { en: loc ? loc.en : en.toLowerCase(), tr: loc ? loc.tr : '' };
  const say = ICON_SAY.replace('<svg', '<svg width="22" height="22" style="fill:none;stroke:currentColor;stroke-width:2.2"');
  const draw = () => {
    sh.innerHTML = `<div class="sheet-box"><div class="row" style="justify-content:space-between;flex-wrap:nowrap;align-items:flex-start">
      <div><div style="font-size:26px;font-weight:900">${esc(word.en)}</div><div id="wTr" style="font-size:20px;font-weight:800;color:var(--v,#5b3df5);margin-top:4px">${word.tr ? esc(word.tr) : '<span class="mute small">Anlamı aranıyor…</span>'}</div>
      <div class="mute small" id="wSrc">${loc ? 'Uygulamanın sözlüğünden' : ''}</div></div>
      <button class="btn ghost sm" data-say style="flex:none">${say}</button></div>
      <div class="row" style="margin-top:14px;flex-wrap:nowrap"><button class="btn" id="wFav" style="flex:1">☆ Favorilere ekle</button><button class="btn ghost" id="wMore" style="flex:none">Çeviri</button><button class="btn ghost" data-x style="flex:none">Kapat</button></div></div>`;
  };
  draw(); sh.hidden = false; speakIf(word.en);
  if (!word.tr) (async () => {
    const t = navigator.onLine ? await netTranslate(word.en) : '';
    word.tr = t; const el = $('#wTr'); if (!el) return;
    el.innerHTML = t ? esc(t) : '<span class="mute small">Bulunamadı. İnternet yoksa "Çeviri" butonundaki Google Translate linkini sonra deneyebilirsin.</span>';
    if (t) $('#wSrc').textContent = 'İnternetten çeviri';
  })();
  sh.onclick = e => {
    if (e.target === sh || e.target.closest('[data-x]')) { sh.hidden = true; return; }
    if (e.target.closest('[data-say]')) return speak(word.en);
    if (e.target.id === 'wMore') { sh.hidden = true; return openTranslate(word.en); }
    if (e.target.id === 'wFav') { if (!word.tr) return toast('Anlamı bulunmadan eklenemez'); sh.hidden = true; favPicker({ id: 'doc' }, { en: word.en, tr: word.tr }); }
  };
}
function speakIf(t) { if (S.settings.auto) speak(t); }
async function DocReader(id) {
  const meta = DOCS.find(d => d.id === id);
  const backTo = meta && meta.set === 'set2' ? '#folder/' + meta.fk : '#set/hayat'; setTitle(meta ? meta.title : 'Doküman', backTo); setTab('home');
  view.innerHTML = '<div class="empty">Doküman açılıyor…</div>';
  let src, name;
  try {
    const lib = await loadPdfjs();
    if (meta) { src = { url: meta.file, disableRange: true, disableStream: true }; name = meta.title; setTitle(name, backTo); }
    else { const d = await IDB.get(id); if (!d) { view.innerHTML = '<div class="empty">Bu doküman telefonda bulunamadı. Tekrar seçmen gerekiyor.</div>'; return; } src = { data: d.data.slice(0) }; name = d.name; setTitle(name, '#set/hayat'); }
    const pdf = await lib.getDocument(src).promise;
    if (!meta) IDB.get(id).then(d => { if (d && !d.pages) { d.pages = pdf.numPages; IDB.put(d); } });
    if (location.hash !== '#doc/' + id) return;
    S.docs ||= {}; const R = S.docs[id] ||= {}; R.name = name;
    view.innerHTML = `<div class="doctools"><span class="mute small">${meta && meta.cards ? `<a class="btn sm" href="#group/${encodeURIComponent(meta.cards)}" style="margin-right:6px">🃏 Kartlarla çalış</a>` : ''}Kelimeye dokun: Türkçesi çıkar · ${pdf.numPages} s.</span><span class="zoom"><button class="btn ghost sm" data-z="-1" aria-label="Küçült">−</button><b id="zv"></b><button class="btn ghost sm" data-z="1" aria-label="Büyüt">+</button></span></div><div id="pages"></div>`;
    const wrap = $('#pages'); const W0 = wrap.clientWidth; const ZS = [1, 1.5, 2, 2.5];
    let zi = Math.max(0, ZS.indexOf(S.settings.zoom || 1)); let W = W0 * ZS[zi];
    const p1 = await pdf.getPage(1); const ratio = p1.getViewport({ scale: 1 }).height / p1.getViewport({ scale: 1 }).width;
    for (let n = 1; n <= pdf.numPages; n++) {
      const d = document.createElement('div'); d.className = 'docpage'; d.dataset.n = n;
      d.innerHTML = `<div class="pgscroll"><div class="pgwrap" style="width:${W}px;height:${Math.round(W * ratio)}px"></div></div><div class="row pgbar"><span class="mute small">Sayfa ${n} / ${pdf.numPages}</span><button class="btn ghost sm" data-tr="${n}">Sayfanın Türkçesi</button><button class="btn ghost sm" data-mark="${n}">${R.last === n ? '🔖 Burada kaldım' : 'Burada kaldım'}</button></div><div class="pgtr" hidden></div>`;
      wrap.appendChild(d);
    }
    const texts = {}; const live = new Set();
    const unload = d => { const pw = d.querySelector('.pgwrap'); pw.querySelectorAll('canvas').forEach(c => { c.width = c.height = 0; c.remove(); }); pw.querySelectorAll('.textLayer').forEach(t => t.remove()); delete d.dataset.done; live.delete(d); };
    const render = async (n) => {
      const d = wrap.querySelector(`.docpage[data-n="${n}"]`); if (!d || d.dataset.done) return; d.dataset.done = 1; live.add(d);
      const myW = W;
      const page = await pdf.getPage(n); const vp0 = page.getViewport({ scale: 1 }); const scale = myW / vp0.width; const vp = page.getViewport({ scale });
      if (!d.dataset.done || myW !== W) return;
      const pw = d.querySelector('.pgwrap'); pw.style.width = vp.width + 'px'; pw.style.height = vp.height + 'px'; pw.style.setProperty('--scale-factor', scale);
      // telefonun gerçek piksel yoğunluğunda çiz (net görüntü), çok büyük tuvalleri sınırla
      let dpr = Math.min(window.devicePixelRatio || 1, 3); const maxPx = 12e6;
      if (vp.width * vp.height * dpr * dpr > maxPx) dpr = Math.sqrt(maxPx / (vp.width * vp.height));
      const cv = document.createElement('canvas');
      cv.width = Math.floor(vp.width * dpr); cv.height = Math.floor(vp.height * dpr); cv.style.width = vp.width + 'px'; cv.style.height = vp.height + 'px';
      try { await page.render({ canvasContext: cv.getContext('2d'), viewport: vp, transform: dpr !== 1 ? [dpr, 0, 0, dpr, 0, 0] : null }).promise; } catch { return; }
      if (!d.dataset.done || myW !== W) return;
      pw.querySelectorAll('canvas,.textLayer').forEach(x => x.remove()); pw.appendChild(cv);
      const tc = texts[n] || await page.getTextContent(); texts[n] = tc;
      const tl = document.createElement('div'); tl.className = 'textLayer'; pw.appendChild(tl);
      try { await lib.renderTextLayer({ textContentSource: tc, container: tl, viewport: vp, textDivs: [] }).promise; } catch {}
      page.cleanup();
    };
    // ekrana yakın sayfaları çiz, uzaklaşanları bellekten at (uzun kitaplarda telefon yorulmasın)
    const io = new IntersectionObserver(es => es.forEach(e => { const n = +e.target.dataset.n; if (e.isIntersecting) { render(n); render(n + 1); } else if (e.target.dataset.done) unload(e.target); }), { rootMargin: '1200px 0px' });
    wrap.querySelectorAll('.docpage').forEach(d => io.observe(d));
    view.querySelector('.doctools').style.top = (document.querySelector('header.top').offsetHeight) + 'px';
    const zv = $('#zv'); zv.textContent = Math.round(ZS[zi] * 100) + '%';
    view.querySelector('.zoom').onclick = e => { const b = e.target.closest('[data-z]'); if (!b) return; const nz = Math.min(ZS.length - 1, Math.max(0, zi + +b.dataset.z)); if (nz === zi) return;
      const top = [...wrap.children].find(d => d.getBoundingClientRect().bottom > 80);
      zi = nz; W = W0 * ZS[zi]; S.settings.zoom = ZS[zi]; save(); zv.textContent = Math.round(ZS[zi] * 100) + '%';
      wrap.querySelectorAll('.docpage').forEach(d => { unload(d); const pw = d.querySelector('.pgwrap'); pw.style.width = W + 'px'; pw.style.height = Math.round(W * ratio) + 'px'; });
      if (top) { top.scrollIntoView(); render(+top.dataset.n); } };
    if (R.last > 1) { wrap.querySelector(`.docpage[data-n="${R.last}"]`).scrollIntoView(); render(R.last); }
    wrap.onclick = async e => {
      const m = e.target.closest('[data-mark]');
      if (m) { const n = +m.dataset.mark; R.last = n; R.at = Date.now(); save(); wrap.querySelectorAll('[data-mark]').forEach(b => b.textContent = +b.dataset.mark === n ? '🔖 Burada kaldım' : 'Burada kaldım'); toast(`Sayfa ${n} işaretlendi`); return; }
      const t = e.target.closest('[data-tr]');
      if (t) { const n = +t.dataset.tr; const box = t.closest('.docpage').querySelector('.pgtr');
        if (!box.hidden) { box.hidden = true; return; } box.hidden = false;
        if (box.dataset.ok) return;
        if (!navigator.onLine) { box.innerHTML = '<span class="mute small">Sayfa çevirisi için internet gerekiyor. Tek tek kelimelere dokunarak uygulamanın sözlüğünü kullanabilirsin.</span>'; return; }
        await render(n); const tc = texts[n];
        const txt = (tc ? tc.items.map(i => i.str + (i.hasEOL ? '\n' : ' ')).join('') : '').replace(/[ \t]+/g, ' ').trim();
        if (!txt) { box.innerHTML = '<span class="mute small">Bu sayfada okunabilir yazı yok (resim olabilir).</span>'; return; }
        const paras = txt.split(/\n\s*\n|\n(?=[A-Z•\-])/).map(p => p.replace(/\s*\n\s*/g, ' ').trim()).filter(p => /[a-z]{3}/i.test(p));
        box.innerHTML = '<span class="mute small">Çevriliyor…</span>';
        const chunks = []; let cur = '';
        for (const p of paras) { if ((cur + ' ' + p).length > 450 && cur) { chunks.push(cur); cur = ''; } cur = cur ? cur + ' ' + p : p; if (cur.length > 450) { chunks.push(...cur.match(/[\s\S]{1,450}(?:\s|$)/g)); cur = ''; } }
        if (cur) chunks.push(cur);
        let html = '';
        for (let k = 0; k < chunks.length && k < 12; k++) { const tr = await netTranslate(chunks[k]); html += `<div class="pgpair"><p class="en">${esc(chunks[k])}</p><p class="tr">${tr ? esc(tr) : '<span class="mute">(çevrilemedi)</span>'}</p></div>`; box.innerHTML = html + (k + 1 < chunks.length ? '<span class="mute small">Çevriliyor…</span>' : ''); }
        if (chunks.length > 12) html += '<p class="mute small">Sayfa çok uzun; ilk kısmı çevrildi.</p>';
        box.innerHTML = html; box.dataset.ok = 1; return; }
      if (e.target.closest('.pgwrap')) { const hit = wordAt(e.clientX, e.clientY); if (hit) wordSheet(hit); }
    };
    bump('pages');
  } catch (err) { console.error(err); view.innerHTML = '<div class="empty">Doküman açılamadı. İnternet bağlantını kontrol et.</div>'; }
}


/* ---------- 2-İngilizce Eğitim Seti klasörleri ---------- */
const FOLDERS = { yeni: 'Yeni Eklenenler📩', kitap: '27 Kitap 📚' };
const natSort = (a, b) => a.title.localeCompare(b.title, 'tr', { numeric: true, sensitivity: 'base' });
function set2Html() {
  const n = k => DOCS.filter(d => d.fk === k).length;
  const k1000 = VOCAB.filter(g => g.set === 'set2');
  return `<p class="mute" style="margin-top:0">Klasördeki düzenle aynı. Bir PDF'e gir, kelimeye dokununca Türkçesi çıkar.</p>
  <div class="list">
    <a class="item" href="#folder/yeni"><span class="dot c2">📩</span><span class="grow"><b>Yeni Eklenenler📩</b><small>${n('yeni')} PDF</small></span></a>
    <a class="item" href="#folder/kitap"><span class="dot c5">📚</span><span class="grow"><b>27 Kitap 📚</b><small>${n('kitap')} kitap</small></span></a>
    <a class="item" href="#shadow"><span class="dot c6">🗣️</span><span class="grow"><b>Konuşturan Seslendirmeler🗣️ (Shadowing tekniği ile)</b><small>${SHADOW.reduce((a, c) => a + c.items.length, 0) || ''} ses kaydı · dinle ve tekrar et</small></span></a>
    <a class="item" href="#folder/k1000"><span class="dot c3">🃏</span><span class="grow"><b>Türkçe Okunuşlarıyla 1000 Kelime – kartlar</b><small>${k1000.length} grup · Yeni Eklenenler'deki PDF'ten</small></span></a>
  </div>`;
}
function FolderView(k) {
  setTab('home');
  if (k === 'k1000') {
    setTitle('1000 Kelime kartları', '#set/set2');
    const gs = VOCAB.filter(g => g.set === 'set2');
    const pdf = DOCS.find(d => d.fk === 'yeni' && /Anlamlarıyla 1000 Kelime/.test(d.title));
    view.innerHTML = `<p class="mute" style="margin-top:0">"Türkçe Okunuşlarıyla ve Anlamlarıyla 1000 Kelime" listesindeki kelimeler türlerine göre kart gruplarına ayrıldı. Kartlarda okunuşu da görürsün.${pdf ? ` <a href="#doc/${pdf.id}">PDF'in aslını aç</a>` : ''}</p><div class="list">` + gs.map((g, i) => groupItem(g, i)).join('') + `</div>`;
    return;
  }
  const name = FOLDERS[k]; if (!name) return Home();
  setTitle(name, '#set/set2');
  const ds = DOCS.filter(d => d.fk === k).sort(natSort);
  view.innerHTML = `<p class="mute small" style="margin-top:0">🃏 Kelime/ifade listesi olan PDF'ler kart olarak açılır (aslı da içinde). 📖 Konu anlatanlar kendi tasarımıyla okunur; kelimeye dokununca anlamı çıkar.</p><input type="search" class="search" id="q" placeholder="${ds.length} dosyada ara…"><div class="list" id="gl">` + ds.map((d, i) => { const r = (S.docs || {})[d.id];
    const g = d.cards && groupById(d.cards); const gs = g && groupStats(g);
    const tag = d.list ? `<span class="pill g">🃏 ${g ? wordsOf(g).length : ''} kart${gs && gs.known ? ` · ${pct(gs.known, gs.total)}%` : ''}</span>` : d.cards ? '<span class="pill v">📖 okuma + 🃏 kart</span>' : '<span class="pill">📖 okuma</span>';
    return `<a class="item" href="${d.list ? '#group/' + encodeURIComponent(d.cards) : '#doc/' + d.id}" data-n="${esc(d.title.toLocaleLowerCase('tr'))}"><span class="dot ${TILE_COLORS[i % 8]}" style="font-size:12px">${i + 1}</span><span class="grow"><b>${esc(d.title)}</b><small>${tag} ${d.pages} sayfa${r && r.last ? ` · kaldığın yer s.${r.last}` : ''}</small></span></a>`; }).join('') + `</div>`;
  const q = $('#q'); q.oninput = () => { const v = q.value.toLocaleLowerCase('tr'); document.querySelectorAll('#gl .item').forEach(el => el.hidden = !el.dataset.n.includes(v)); };
}
/* ---------- Shadowing ---------- */
let SH_AUDIO = null;
function ShadowView(ci) {
  setTab('home');
  if (ci === undefined) {
    setTitle('Shadowing', '#set/set2');
    view.innerHTML = `<div class="note" style="margin-bottom:12px">Shadowing: cümleyi dinle, hemen ardından aynı tonla sesli tekrar et. "Sırayla çal" her cümleden sonra tekrar etmen için boşluk bırakır.</div><div class="list">` +
      SHADOW.map((c, i) => `<a class="item" href="#shadow/${i}"><span class="dot ${TILE_COLORS[i % 8]}">${c.items.length}</span><span class="grow"><b>${esc(c.cat)}</b><small>${c.items.length} cümle</small></span></a>`).join('') + `</div>`;
    return;
  }
  const c = SHADOW[+ci]; if (!c) return ShadowView();
  setTitle(c.cat, '#shadow');
  const say = ICON_SAY.replace('<svg', '<svg width="22" height="22" style="fill:none;stroke:currentColor;stroke-width:2.2"');
  view.innerHTML = `<div class="row" style="margin-bottom:12px"><button class="btn" id="shAll">▶ Sırayla çal (tekrar boşluklu)</button><button class="btn ghost" id="shStop">Durdur</button></div>
    <div class="list" id="shl">` + c.items.map((it, i) => `<div class="item sh-it" data-i="${i}"><button class="btn ghost sm" data-play="${i}" style="flex:none">${say}</button><span class="grow"><b class="tw">${esc(it.t)}</b><small class="trl" data-tr="${i}">Türkçesi için dokun</small></span></div>`).join('') + `</div>`;
  const stop = () => { if (SH_AUDIO) { SH_AUDIO.pause(); SH_AUDIO.onended = null; } clearTimeout(ShadowView.t); document.querySelectorAll('.sh-it').forEach(x => x.classList.remove('on')); };
  const play = (i, chain) => { stop(); const it = c.items[i]; if (!it) return; const el = document.querySelector(`.sh-it[data-i="${i}"]`); el.classList.add('on'); el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    SH_AUDIO = SH_AUDIO || new Audio(); SH_AUDIO.src = it.f; SH_AUDIO.play().catch(() => toast('Ses çalınamadı'));
    SH_AUDIO.onended = () => { if (!chain) { el.classList.remove('on'); return; } const gap = Math.max(1500, (SH_AUDIO.duration || 2) * 1300); ShadowView.t = setTimeout(() => play(i + 1, true), gap); }; };
  $('#shAll').onclick = () => play(0, true); $('#shStop').onclick = stop;
  $('#shl').onclick = async e => {
    const p = e.target.closest('[data-play]'); if (p) return play(+p.dataset.play, false);
    const t = e.target.closest('[data-tr]'); if (t && !t.dataset.ok) { t.textContent = '…'; const r = navigator.onLine ? await netTranslate(c.items[+t.dataset.tr].t) : ''; t.textContent = r || 'Çeviri için internet gerekiyor'; if (r) t.dataset.ok = 1; }
  };
}
/* ---------- İş ilanları analiz ---------- */
// İlan metni cümle cümle okunur: cümleye dokun → Türkçesi + dokunduğun kelimenin anlamı; tüm metni Türkçe göster;
// yıldızla / klasöre ekle; her ilan için ilandaki başlıca kelimelerden kart destesi (örnek cümle ilanın kendisinden).
const JOB_STOP = new Set((`a about above after again against all also am an and any are as at be because been before being below between both but by can cannot could did do does doing down during each etc few for from further had has have having he her here hers him his how i if in into is it its itself just me more most my no nor not now of off on once only or other our ours out over own same she should so some such than that the their them then there these they this those through to too under until up us very was we were what when where which while who whom why will with would you your yours yourself within without per via upon may might must shall also e.g i.e ie eg one two three four five six seven eight nine ten years year well new good great high strong able including include includes include across along around among based new make making makes made get gets use used using way want like need needs needed take give work works working job jobs role roles position company team teams looking look join apply applying click see show more less linkedin http https www com html seniority level employment type full-time part-time time referrals increase chances interviewing sign log email password forgot report back similar people also viewed save share hiring talent candidate candidates us our we're you'll you're it's we'll they're don't can't will be ability day days within least plus etc. please related responsible responsibilities requirements required preferred qualifications experience minimum maximum years`).split(/\s+/));
const jobs = () => (S.jobs ||= []);
const jobById = id => jobs().find(j => j.id === id);
const jobGid = id => 'job-' + id;
const jobGroup = id => S.custom.find(g => g.id === jobGid(id));
const JOB_STAR = 'f-jobstar';
function jobStarList() { let f = S.custom.find(g => g.id === JOB_STAR); if (!f) { f = { id: JOB_STAR, name: '⭐ İş ilanlarından yıldızlılar', fav: true, words: [] }; S.custom.push(f); } return f; }
function linkedinUrl(u) { const m = /linkedin\./i.test(u) && (u.match(/currentJobId=(\d+)/) || u.match(/jobs\/view\/(?:[^/?#]*?-)?(\d{6,})/)); return m ? 'https://www.linkedin.com/jobs/view/' + m[1] : u; }
function cleanFetched(s) {
  const i = s.indexOf('Markdown Content:'); if (i >= 0) s = s.slice(i + 17);
  return s.replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/^#+\s*/gm, '## ').replace(/^\s*[*\-+]\s+/gm, '• ')
    .replace(/[_`]/g, '').replace(/(^|[^*])\*(?!\*)/g, '$1').replace(/^[=\-]{3,}$/gm, '').replace(/https?:\/\/\S+/g, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
}
async function fetchJobText(url) {
  const u = linkedinUrl(url.trim());
  try { const r = await fetch('https://r.jina.ai/' + u, { headers: { Accept: 'text/plain' } }); if (r.ok) { const s = cleanFetched(await r.text()); if (s.split(/\s+/).length > 60) return s; } } catch {}
  return '';
}
// Kopyalanan sayfanın biçimini (başlık, kalın yazı, madde) sade bir metne çevirir: ## başlık, • madde, **kalın**
function htmlToMd(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const md = n => {
    if (n.nodeType === 3) return n.textContent.replace(/\s+/g, ' ');
    if (n.nodeType !== 1) return '';
    const t = n.tagName.toLowerCase(); if (/^(script|style|svg|button|noscript|img|head|title|meta)$/.test(t)) return '';
    const c = [...n.childNodes].map(md).join('');
    if (/^h[1-6]$/.test(t)) return '\n\n## ' + c.replace(/\*\*/g, '').trim() + '\n\n';
    if (t === 'li') return '\n• ' + c.trim() + '\n';
    if (t === 'strong' || t === 'b') { const x = c.replace(/\*\*/g, '').trim(); return x ? ' **' + x + '** ' : ''; }
    if (t === 'br') return '\n';
    if (/^(p|div|section|article|ul|ol|tr|header|footer|main|aside)$/.test(t)) return '\n' + c + '\n';
    return c;
  };
  return md(doc.body).replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').replace(/\*\* +\*\*/g, ' ').replace(/\*\* +([.,;:!?)])/g, '**$1').replace(/([(]) \*\*/g, '$1**').replace(/\n{3,}/g, '\n\n').trim();
}
// Her satır: tür (h başlık, li madde, p paragraf), cümleler ve kalın ifadeler
function parseJob(text) {
  const p = [], k = [], b = [];
  for (let line of text.replace(/\r/g, '').split(/\n+/)) {
    line = line.trim(); if (!/[A-Za-z]{2}/.test(line)) continue;
    let kind = 'p';
    if (/^#{1,6}\s*/.test(line)) { kind = 'h'; line = line.replace(/^#{1,6}\s*/, ''); }
    else if (/^[•*\-–·]\s+/.test(line)) { kind = 'li'; line = line.replace(/^[•*\-–·]\s+/, ''); }
    const bolds = [...line.matchAll(/\*\*(.+?)\*\*/g)].map(m => m[1].trim()).filter(Boolean);
    const plain = line.replace(/\*\*/g, '').replace(/\s+/g, ' ').trim(); if (!plain) continue;
    if (kind === 'p' && ((bolds.length === 1 && bolds[0] === plain) || (plain.split(' ').length <= 5 && !/[.!?,;]$/.test(plain)))) kind = 'h';
    p.push(plain.split(/(?<=[.!?;])\s+(?=["“(•A-Z0-9])/).map(x => x.trim()).filter(Boolean)); k.push(kind); b.push(kind === 'h' ? [] : bolds);
  }
  return { p, k, b };
}
const splitJob = text => parseJob(text).p;
// gtx'e satır satır toplu çeviri (az istek); satır sayısı tutmazsa tek tek
async function trLines(lines) {
  const out = []; let i = 0;
  while (i < lines.length) {
    let j = i, len = 0; while (j < lines.length && (j === i || len + lines[j].length < 1400)) { len += lines[j].length + 1; j++; }
    const part = lines.slice(i, j); const t = await gTranslate(part.join('\n'));
    const sp = t ? t.split('\n').map(x => x.trim()) : [];
    if (sp.length === part.length) out.push(...sp); else for (const l of part) out.push(await netTranslate(l));
    i = j;
  }
  return out;
}
function extractTerms(j, max = 40) {
  const cnt = new Map(), ex = new Map(), bi = new Map(), biEx = new Map();
  for (const s of j.p.flat()) {
    for (const seg of s.split(/[,;:()\/•.!?"“”]+/)) {
    const toks = (seg.match(/[A-Za-z][A-Za-z'’\-]*[A-Za-z]/g) || []).map(t => t.toLowerCase().replace(/['’]s$/, ''));
    toks.forEach((t, k) => {
      const ok = x => x && x.length >= 3 && !JOB_STOP.has(x);
      if (ok(t)) { cnt.set(t, (cnt.get(t) || 0) + 1); if (!ex.has(t)) ex.set(t, s); }
      const n = toks[k + 1]; if (ok(t) && ok(n)) { const b = t + ' ' + n; bi.set(b, (bi.get(b) || 0) + 1); if (!biEx.has(b)) biEx.set(b, s); }
    });
    }
  }
  for (const [t, c] of [...cnt]) { const sg = t.endsWith('ies') ? t.slice(0, -3) + 'y' : t.endsWith('s') && !t.endsWith('ss') ? t.slice(0, -1) : null; if (sg && cnt.has(sg)) { cnt.set(sg, cnt.get(sg) + c); cnt.delete(t); } }
  const items = [];
  for (const [b, c] of bi) if (c >= 2) { items.push({ en: b, sc: c * 3, ex: biEx.get(b) }); for (const t of b.split(' ')) if ((cnt.get(t) || 0) <= c) cnt.delete(t); }
  for (const [t, c] of cnt) items.push({ en: t, sc: c * (t.length >= 8 ? 1.7 : t.length >= 6 ? 1.3 : 1) + (lookup(t) ? 0 : 0.3), ex: ex.get(t) });
  items.sort((a, b) => b.sc - a.sc);
  const pick = []; for (const it of items) { if (pick.length >= max) break; if (pick.some(p => p.en === it.en)) continue; pick.push(it); }
  return pick;
}
async function buildJobWords(j, prog) {
  const pick = extractTerms(j);
  const need = pick.filter(p => !lookup(p.en) || p.en.includes(' '));
  prog && prog('Kelimelerin anlamları bulunuyor…');
  const trs = navigator.onLine ? await trLines(need.map(p => p.en)) : [];
  need.forEach((p, k) => p.tr = trs[k] || '');
  const sents = [...new Set(pick.map(p => p.ex))].filter(s => !(j.tr && j.tr[j.p.flat().indexOf(s)]));
  prog && prog('Örnek cümleler çevriliyor…');
  const st = navigator.onLine ? await trLines(sents) : [];
  const flat = j.p.flat(); sents.forEach((s, k) => { if (st[k]) (j.tr ||= {})[flat.indexOf(s)] = st[k]; });
  const words = pick.map(p => { const loc = lookup(p.en); const tr = p.tr || (loc && loc.tr) || ''; const exTr = (j.tr || {})[flat.indexOf(p.ex)] || ''; if (exTr) (S.exc ||= {})[p.ex] = [p.ex, exTr]; return { en: p.en, tr, ex: p.ex, exTr, jx: 1 }; }).filter(w => w.tr);
  let g = jobGroup(j.id); if (!g) { g = { id: jobGid(j.id), name: '💼 ' + j.title, job: j.id, words: [] }; S.custom.push(g); }
  g.words = words.concat(g.words.filter(w => w.mine)); save();
}

function Jobs() {
  setTitle('İş İlanları Analiz', '#home'); setTab('jobs');
  const js = jobs().slice().sort((a, b) => b.at - a.at);
  view.innerHTML = `
  <div class="card"><b style="font-size:18px">➕ Yeni ilan ekle</b>
    <p class="mute small" style="margin:6px 0 10px">İlanın linkini yapıştır ve "Linkten getir"e bas ya da ilan metnini kopyalayıp aşağıya yapıştır. LinkedIn gibi siteler bazen giriş ister; o zaman metni kopyalayıp yapıştırman yeterli.</p>
    <input type="text" id="jTitle" placeholder="Başlık (ör. Tüpraş – Makine Mühendisi)">
    <div class="row" style="margin-top:8px;flex-wrap:nowrap"><input type="url" id="jUrl" placeholder="İlan linki (isteğe bağlı)"><button class="btn ghost" id="jFetch" style="flex:none">Linkten getir</button></div>
    <textarea id="jText" rows="7" placeholder="İlan metnini buraya yapıştır…" style="margin-top:8px;width:100%"></textarea>
    <div id="jMsg" class="mute small" style="margin:6px 0"></div>
    <button class="btn" id="jSave" style="width:100%">Kaydet ve analiz et</button></div>
  <details class="card"><summary><b>📲 İlanları başka cihaza aktar</b></summary>
    <p class="mute small">Bilgisayarda "Kopyala"ya bas, çıkan metni kendine (ör. WhatsApp ile) gönder. Telefonda o metni aşağıdaki kutuya yapıştırıp "İçeri al"a bas. İlanlar, kelime listeleri ve yıldızlıların gelir; telefondakiler silinmez.</p>
    <button class="btn ghost sm" id="jCopy">📋 İlanlarımı kopyala</button>
    <textarea id="jPaste" rows="3" placeholder="Aktarım metnini buraya yapıştır…" style="margin-top:8px;width:100%"></textarea>
    <button class="btn sm" id="jImp" style="margin-top:6px">İçeri al</button></details>
  <h3>İlanlarım (${js.length})</h3>
  <div class="list">${js.map((j, i) => { const g = jobGroup(j.id); const s = g ? groupStats({ ...g, set: 'jobs' }) : { total: 0, known: 0 };
    return `<a class="item" href="#job/${j.id}"><span class="dot ${TILE_COLORS[i % TILE_COLORS.length]}">💼</span><span class="grow"><b>${esc(j.title)}</b><small>${new Date(j.at).toLocaleDateString('tr-TR')} · ${j.p.flat().length} cümle · ${s.total} kelime · ${s.known} biliyorum</small></span></a>`; }).join('') || '<div class="empty">Henüz ilan eklemedin. İlk ilanını yukarıdan ekle.</div>'}</div>`;
  const msg = t => $('#jMsg').textContent = t;
  $('#jText').addEventListener('paste', e => { const h = e.clipboardData && e.clipboardData.getData('text/html'); if (!h) return;
    const md = htmlToMd(h); if (!md || md.split(/\s+/).length < 5) return; e.preventDefault();
    const ta = e.target; ta.setRangeText(md, ta.selectionStart, ta.selectionEnd, 'end'); msg('Biçim korundu: ## başlık, • madde, **kalın** olarak görünür; ilanda aynı şekilde gösterilir.'); });
  $('#jCopy').onclick = async () => { if (!jobs().length) return toast('Aktarılacak ilan yok');
    const ids = new Set(jobs().map(j => jobGid(j.id)));
    const pack = 'ENGLISHAPP-ILAN:' + JSON.stringify({ jobs: jobs(), custom: S.custom.filter(g => ids.has(g.id) || g.id === JOB_STAR || g.fav) });
    try { await navigator.clipboard.writeText(pack); toast('Kopyalandı. Şimdi telefona gönder.'); } catch { $('#jPaste').value = pack; $('#jPaste').select(); toast('Kutudaki metni seçip kopyala'); } };
  $('#jImp').onclick = () => { const t = $('#jPaste').value.trim(); const i = t.indexOf('{');
    try { const d = JSON.parse(t.slice(i)); if (!d.jobs) throw 0; const n0 = jobs().length; mergeBackup(d); toast((jobs().length - n0) + ' ilan eklendi'); Jobs(); } catch { toast('Metin tam yapıştırılmamış olabilir'); } };
  $('#jFetch').onclick = async () => {
    const u = $('#jUrl').value.trim(); if (!/^https?:\/\//i.test(u)) return toast('Önce ilanın linkini yapıştır');
    if (!navigator.onLine) return msg('Linkten getirmek için internet gerekiyor.');
    msg('İlan getiriliyor…'); const t = await fetchJobText(u);
    if (!t) return msg('Bu linkten metin alınamadı (site giriş istiyor olabilir). İlan sayfasındaki metni kopyalayıp yukarıdaki kutuya yapıştır.');
    $('#jText').value = t; msg('Metin geldi. İlanla ilgisi olmayan kısımlar (menü, benzer ilanlar vb.) varsa silip kaydedebilirsin.');
    if (!$('#jTitle').value.trim()) $('#jTitle').value = (t.split('\n').find(l => l.trim().length > 4) || '').slice(0, 70);
  };
  $('#jSave').onclick = async () => {
    const text = $('#jText').value.trim(); if (text.split(/\s+/).length < 15) return toast('İlan metnini yapıştır (en az birkaç cümle)');
    const title = $('#jTitle').value.trim() || (text.split('\n').find(l => l.trim().length > 4) || 'İş ilanı').trim().slice(0, 70);
    const j = { id: Date.now().toString(36), title, url: $('#jUrl').value.trim(), at: Date.now(), ...parseJob(text), tr: {} };
    jobs().push(j); save(); $('#jSave').disabled = true;
    try { await buildJobWords(j, msg); } catch (e) { console.error(e); }
    location.hash = 'job/' + j.id;
  };
}

function JobView(id) {
  const j = jobById(id); if (!j) return Jobs();
  setTitle(j.title, '#jobs'); setTab('jobs');
  const flat = j.p.flat(); const g = jobGroup(j.id); const showTr = !!S.settings.jobTr;
  let k = 0;
  const bold = (s, bs) => { let h = esc(s); for (const x of (bs || []).slice().sort((a, c) => c.length - a.length)) { const e = esc(x); if (e.length > 1) h = h.split(e).join('<b>' + e + '</b>'); } return h; };
  const body = j.p.map((par, pi) => { const kind = (j.k && j.k[pi]) || 'p', bs = j.b && j.b[pi]; const cls = 'jpar j' + kind;
    return showTr
    ? `<div class="${cls}">${par.map(s => { const i = k++; return `<div class="jpair"><span class="js" data-i="${i}">${bold(s, bs)}</span><div class="jtr">${j.tr[i] ? esc(j.tr[i]) : '<span class="mute">çevriliyor…</span>'}</div></div>`; }).join('')}</div>`
    : `<div class="${cls}">${par.map(s => `<span class="js" data-i="${k++}">${bold(s, bs)}</span>`).join(' ')}</div>`; }).join('');
  const ws = g ? wordsOf(g) : [];
  view.innerHTML = `
  <div class="card">
    <div class="row" style="flex-wrap:wrap;gap:8px">
      <button class="btn ${showTr ? '' : 'ghost'} sm" id="jTrAll">🇹🇷 ${showTr ? 'Türkçeyi gizle' : 'Tümünü Türkçe göster'}</button>
      ${g && ws.length ? `<a class="btn sm" href="#group/${encodeURIComponent(g.id)}">📚 Kelimeleri çalış (${ws.length})</a>` : `<button class="btn sm" id="jMk">📚 Kelime listesi çıkar</button>`}
      ${j.url ? `<a class="btn ghost sm" href="${esc(j.url)}" target="_blank" rel="noopener">🔗 İlanın aslı</a>` : ''}
    </div>
    <p class="mute small" style="margin:8px 0 0">Anlamadığın cümleye dokun: Türkçesi ve dokunduğun kelimenin anlamı açılır. Oradan yıldızlayabilir, klasöre ya da bu ilanın kelime listesine ekleyebilirsin.</p></div>
  <div class="card jobtext">${body}</div>
  ${g ? `<h3>Bu ilanın kelime listesi (${ws.length})</h3><div class="list" id="jWords">${ws.map((w, i) => `<div class="item"><span class="grow"><b>${esc(w.en)}</b><small>${esc(w.tr)}</small></span><button class="btn ghost sm" data-del="${i}" aria-label="Listeden çıkar" style="flex:none">✕</button></div>`).join('')}</div>
    <div class="row" style="margin-top:10px"><button class="btn ghost sm" id="jRe">↻ Listeyi yeniden çıkar</button></div>` : ''}
  <div class="row" style="margin-top:18px"><button class="btn ghost sm" id="jDel" style="color:var(--red)">🗑 İlanı sil</button></div>`;
  if (showTr) (async () => {
    const miss = flat.map((s, i) => i).filter(i => !j.tr[i]); if (!miss.length || !navigator.onLine) return;
    for (let a = 0; a < miss.length; a += 12) {
      const part = miss.slice(a, a + 12); const t = await trLines(part.map(i => flat[i]));
      part.forEach((i, n) => { if (t[n]) j.tr[i] = t[n]; const el = view.querySelector(`.js[data-i="${i}"]`); if (el && t[n]) el.nextElementSibling.textContent = t[n]; });
      save(); if (location.hash !== '#job/' + id) return;
    }
  })();
  $('#jTrAll').onclick = () => { S.settings.jobTr = !showTr; save(); if (!showTr && !navigator.onLine && Object.keys(j.tr).length < flat.length) toast('Çeviri için internet gerekiyor'); JobView(id); };
  const mk = $('#jMk') || $('#jRe');
  if (mk) mk.onclick = async () => { if (!navigator.onLine) return toast('Kelime listesi için internet gerekiyor'); mk.disabled = true; mk.textContent = 'Hazırlanıyor…'; await buildJobWords(j, t => mk.textContent = t); JobView(id); };
  $('#jDel').onclick = () => { if (!confirm('Bu ilan ve kelime listesi silinsin mi?')) return; S.jobs = jobs().filter(x => x.id !== id); S.custom = S.custom.filter(x => x.id !== jobGid(id)); save(); location.hash = 'jobs'; };
  const wl = $('#jWords'); if (wl) wl.onclick = e => { const b = e.target.closest('[data-del]'); if (!b) return; g.words.splice(+b.dataset.del, 1); save(); JobView(id); };
  view.querySelector('.jobtext').onclick = e => {
    const sEl = e.target.closest('.js'); if (!sEl) return;
    view.querySelectorAll('.js.on').forEach(x => x.classList.remove('on')); sEl.classList.add('on');
    jobSheet(j, +sEl.dataset.i, wordAt(e.clientX, e.clientY));
  };
}

function jobSheet(j, i, hit) {
  const s = j.p.flat()[i];
  let sh = $('#sheetJob'); if (!sh) { sh = document.createElement('div'); sh.id = 'sheetJob'; sh.className = 'sheet'; document.body.appendChild(sh); }
  let word = null;
  if (hit) { let loc = null, en = hit.w; if (hit.next) { const two = lookup(hit.w + ' ' + hit.next); if (two) { loc = two; en = hit.w + ' ' + hit.next; } } if (!loc) loc = lookup(hit.w); word = { en: loc ? loc.en : en.toLowerCase(), tr: loc ? loc.tr : '' }; }
  const say = ICON_SAY.replace('<svg', '<svg width="20" height="20" style="fill:none;stroke:currentColor;stroke-width:2.2"');
  const star = jobStarList();
  const starred = en => star.words.some(x => x.en.toLowerCase() === en.toLowerCase());
  const inList = en => { const g = jobGroup(j.id); return g && g.words.some(x => x.en.toLowerCase() === en.toLowerCase()); };
  const draw = () => {
    const tr = j.tr[i];
    sh.innerHTML = `<div class="sheet-box">
      <div class="row" style="justify-content:space-between;flex-wrap:nowrap;align-items:flex-start"><b class="mute small">CÜMLE</b><button class="btn ghost sm" data-x>Kapat</button></div>
      <div style="font-size:18px;font-weight:800;margin:6px 0">${esc(s)}</div>
      <div style="font-size:17px;font-weight:700;color:var(--violet)">${tr ? esc(tr) : navigator.onLine ? '<span class="mute small">Türkçesi getiriliyor…</span>' : '<span class="mute small">Çeviri için internet gerekiyor.</span>'}</div>
      <div class="row" style="margin-top:10px;gap:8px;flex-wrap:wrap"><button class="btn ghost sm" data-say="s">${say}</button><button class="btn ${starred(s) ? '' : 'ghost'} sm" data-star="s">${starred(s) ? '★ Yıldızlı' : '☆ Cümleyi yıldızla'}</button><button class="btn ghost sm" data-fold="s">📁 Klasöre ekle</button></div>
      ${word ? `<hr style="border:0;border-top:1px solid var(--line);margin:14px 0">
      <b class="mute small">DOKUNDUĞUN KELİME</b>
      <div class="row" style="justify-content:space-between;flex-wrap:nowrap;margin-top:4px"><div><div style="font-size:24px;font-weight:900">${esc(word.en)}</div><div style="font-size:19px;font-weight:800;color:var(--violet)">${word.tr ? esc(word.tr) : '<span class="mute small">Anlamı aranıyor…</span>'}</div></div><button class="btn ghost sm" data-say="w" style="flex:none">${say}</button></div>
      <div class="row" style="margin-top:10px;gap:8px;flex-wrap:wrap"><button class="btn ${starred(word.en) ? '' : 'ghost'} sm" data-star="w">${starred(word.en) ? '★ Yıldızlı' : '☆ Yıldızla'}</button><button class="btn ghost sm" data-fold="w">📁 Klasöre ekle</button><button class="btn ${inList(word.en) ? '' : 'ghost'} sm" data-add>${inList(word.en) ? '✔ İlanın listesinde' : '➕ İlanın listesine ekle'}</button></div>` : ''}</div>`;
  };
  draw(); sh.hidden = false;
  if (!j.tr[i] && navigator.onLine) netTranslate(s).then(t => { if (t) { j.tr[i] = t; (S.exc ||= {})[s] = [s, t]; save(); } if (!sh.hidden) draw(); });
  if (word && !word.tr && navigator.onLine) netTranslate(word.en).then(t => { word.tr = t || '(bulunamadı)'; if (!sh.hidden) draw(); });
  const card = which => which === 's' ? { en: s, tr: j.tr[i] || '' } : { en: word.en, tr: word.tr, ex: s, exTr: j.tr[i] || '' };
  sh.onclick = e => {
    if (e.target === sh || e.target.closest('[data-x]')) { sh.hidden = true; view.querySelectorAll('.js.on').forEach(x => x.classList.remove('on')); return; }
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.say) return speak(b.dataset.say === 's' ? s : word.en);
    const c = b.dataset.star || b.dataset.fold ? card(b.dataset.star || b.dataset.fold) : null;
    if (c && (!c.tr || c.tr === '(bulunamadı)')) return toast('Türkçesi gelmeden eklenemez');
    if (b.dataset.star) { const k = star.words.findIndex(x => x.en.toLowerCase() === c.en.toLowerCase()); if (k >= 0) star.words.splice(k, 1); else { star.words.push({ ...c, src: jobGid(j.id) }); toast('Yıldızlandı ⭐'); } save(); return draw(); }
    if (b.dataset.fold) { sh.hidden = true; return favPicker({ id: jobGid(j.id) }, c); }
    if (b.hasAttribute('data-add')) { if (!word.tr || word.tr === '(bulunamadı)') return toast('Anlamı gelmeden eklenemez');
      let g = jobGroup(j.id); if (!g) { g = { id: jobGid(j.id), name: '💼 ' + j.title, job: j.id, words: [] }; S.custom.push(g); }
      const k = g.words.findIndex(x => x.en.toLowerCase() === word.en.toLowerCase()); if (k >= 0) g.words.splice(k, 1); else { g.words.unshift({ ...card('w'), jx: 1, mine: 1 }); toast('Kelime listesine eklendi'); }
      save(); draw(); }
  };
}

/* Yedek birleştirme: bu cihazdaki hiçbir şey silinmez; ilanlar, klasörler, yıldızlılar ve ilerleme eklenir. */
function mergeBackup(d) {
  const lk = w => (w.src || '') + '::' + String(w.en).toLowerCase();
  for (const k of ['read', 'quiz', 'days', 'star', 'docs', 'exc', 'trc', 'extra']) if (d[k] && typeof d[k] === 'object') S[k] = Object.assign({}, d[k], S[k] || {});
  for (const [k, v] of Object.entries(d.w || {})) { const c = S.w[k]; if (!c || (v && (v.d || 0) > (c.d || 0))) S.w[k] = v; }
  for (const g of d.custom || []) { const c = S.custom.find(x => x.id === g.id); if (!c) { S.custom.push(g); continue; } const have = new Set(c.words.map(lk)); for (const w of g.words || []) if (!have.has(lk(w))) c.words.push(w); }
  for (const j of d.jobs || []) if (!jobs().some(x => x.id === j.id)) jobs().push(j);
  save();
}
/* ---------- başlat ---------- */
function registerSW() {
  if (!('serviceWorker' in navigator)) return;
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => r.update()).catch(() => {});
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (had) { if (!window.__rl) { window.__rl = 1; location.reload(); } }
    else toast('✔ Uygulama telefona kaydedildi, artık internetsiz de açılır');
  });
}
async function boot() {
  view.innerHTML = '<div class="empty">Yükleniyor…</div>';
  try {
    const [v, l, q, d] = await Promise.all(['data/vocab.json', 'data/lessons.json', 'data/quiz.json', 'data/docs.json'].map(u => fetch(u, { cache: 'no-cache' }).then(r => r.json()).catch(() => u.includes('docs') ? [] : Promise.reject())));
    VOCAB = v; LESSONS = l; QUIZ = q; DOCS = d; EXDB = await fetch('data/examples.json', { cache: 'no-cache' }).then(r => r.json()).catch(() => null); fetch('data/shadow.json', { cache: 'no-cache' }).then(r => r.json()).then(x => SHADOW = x).catch(() => {});
  } catch (e) { view.innerHTML = '<div class="empty">Veriler yüklenemedi. İnternet bağlantını kontrol et.<br><br><button class="btn" id="retryBoot">Tekrar dene</button></div>'; $('#retryBoot').onclick = boot; return; }
  streak(); route();
}
registerSW();
boot();
})();
