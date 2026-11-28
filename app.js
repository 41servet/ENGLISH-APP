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
const blank = () => ({ w:{}, custom:[], extra:{}, read:{}, quiz:{}, days:{}, star:{}, settings:{dir:'en'} });
let S;
try { S = Object.assign(blank(), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch { S = blank(); }
let saveT;
const save = () => { clearTimeout(saveT); saveT = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { toast('Kaydedilemedi: depolama dolu olabilir'); } }, 150); };
const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0'); };
const bump = (k, n = 1) => { const d = S.days[today()] ||= {}; d[k] = (d[k] || 0) + n; save(); streak(); };

/* ---------- veri ---------- */
let VOCAB = [], LESSONS = [], QUIZ = {};
const SETS = {
  set1: { name:'1-İngilizce Eğitim Seti', sub:'A1–C2 görselli dersler', color:'c1' },
  set2: { name:'2-İngilizce Eğitim Seti', sub:'Kelime listeleri, konuşma', color:'c2' },
  quizlet: { name:'Quizlet Voc.', sub:'Konulara göre kelime grupları', color:'c3' },
  mine: { name:'Benim Gruplarım', sub:'Kendi eklediğin kelimeler', color:'c4' },
};
const allGroups = () => VOCAB.concat(S.custom.map(g => ({...g, set:'mine'})));
const groupById = id => allGroups().find(g => g.id === id);
const wordsOf = g => (g.words || []).concat(S.extra[g.id] || []);
const wkey = (gid, w) => gid + '::' + w.en.toLowerCase();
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
const routes = {
  home: Home, set: SetView, level: LevelView, page: PageView, group: GroupView, study: Study,
  list: WordList, quiz: GrammarQuiz, vquiz: VocabQuiz, review: Review, add: AddWord, report: Report, about: About,
};
function route() {
  const h = decodeURIComponent(location.hash.slice(1)) || 'home';
  const [name, ...args] = h.split('/');
  window.scrollTo(0, 0); view.onclick = null; delete view.dataset.lock;
  if ('speechSynthesis' in window) speechSynthesis.cancel();
  (routes[name] || Home)(...args);
}
addEventListener('hashchange', route);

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
    <a class="tile big c3" href="#set/quizlet"><b>Quizlet Voc.</b><span>${VOCAB.filter(g=>g.set==='quizlet').length} kelime grubu</span></a>
    <a class="tile big c4" href="#set/mine"><b>Benim Gruplarım</b><span>${S.custom.length} grup</span></a>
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
    const gs = allGroups().filter(g => g.set === id);
    if (id === 'set2') html += `<p class="mute" style="margin-top:0">"Türkçe Okunuşlarıyla ve Anlamlarıyla 1000 Kelime" listesi türlerine göre gruplandı. Kartlarda okunuşu da görürsün.</p>`;
    if (id === 'mine') html += `<p class="mute" style="margin-top:0">Kendi gruplarını <a href="#add">Kelime Ekle</a> sekmesinden oluşturabilirsin.</p>`;
    html += `<input type="search" class="search" id="q" placeholder="Grup ara…">`;
    html += `<div class="list" id="gl">` + gs.map((g, i) => groupItem(g, i)).join('') + `</div>`;
    if (!gs.length) html += `<div class="empty">Henüz grup yok.</div>`;
    if (id === 'set2') html += `<h3>Yakında</h3><div class="note">Video setleri (46 gramer videosu), shadowing ses kayıtları ve 27 kitap sonraki sürümlerde eklenecek. Videolardaki her yapı için kısa açıklama ve mini quiz hazırlanacak.</div>`;
  }
  view.innerHTML = html;
  const q = $('#q'); if (q) q.oninput = () => { const v = q.value.toLocaleLowerCase('tr'); document.querySelectorAll('#gl .item').forEach(el => el.hidden = !el.dataset.n.includes(v)); };
}
function groupItem(g, i) {
  const s = groupStats(g); const p = pct(s.known, s.total);
  return `<a class="item" href="#group/${encodeURIComponent(g.id)}" data-n="${esc(g.name.toLocaleLowerCase('tr'))}">
    <span class="dot ${TILE_COLORS[i % TILE_COLORS.length]}">${p}%</span>
    <span class="grow"><b>${esc(g.name)}</b><small>${s.total} kelime · ${s.known} biliyorum · ${s.learned} öğrenildi</small>
    <div class="bar" style="margin-top:6px"><i style="width:${p}%"></i></div></span></a>`;
}

/* ---------- Grup ---------- */
function GroupView(gidEnc) {
  const g = groupById(decodeURIComponent(gidEnc)); if (!g) return Home();
  setTitle(g.name, '#set/' + g.set); setTab('home');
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
    <a class="btn ghost" href="#list/${gidEnc}">Kelime listesinin tamamı</a>
  </div>`;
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
  SES = { q, total: q.length, done: 0, ok: 0, bad: 0, wrongSet: new Set(), back };
  renderCard();
}
function renderCard() {
  const s = SES;
  if (!s.q.length) return studyDone();
  const { g, w } = s.q[0];
  const dir = S.settings.dir;
  const front = dir === 'en' ? w.en : w.tr, backT = dir === 'en' ? w.tr : w.en;
  const starred = S.star[wkey(g.id, w)];
  view.innerHTML = `<div class="study">
    <div class="seg" id="dir"><button data-d="en" class="${dir==='en'?'on':''}">İngilizce → Türkçe</button><button data-d="tr" class="${dir==='tr'?'on':''}">Türkçe → İngilizce</button></div>
    <div class="prog"><span>${s.done}/${s.total}</span><div class="bar"><i style="width:${pct(s.done, s.total)}%"></i></div><span style="color:var(--green)">${s.ok}</span>·<span style="color:var(--red)">${s.bad}</span></div>
    <div class="flip" id="card"><div class="inner">
      <div class="face front"><button class="star" id="star" aria-label="Yıldızla">${starred ? '★' : '☆'}</button><button class="say" id="say1" aria-label="Dinle">${ICON_SAY}</button>
        <div class="w">${esc(front)}</div>${dir==='en' && w.say ? `<div class="ipa">${esc(w.ipa || '')} · ${esc(w.say)}</div>` : ''}
        <div class="hint">Türkçesini görmek için dokun</div></div>
      <div class="face back"><button class="say" id="say2" aria-label="Dinle">${ICON_SAY}</button>
        <div class="mute small" style="font-weight:800">${esc(front)}</div><div class="t">${esc(backT)}</div>
        ${w.say ? `<div class="ipa mute">${esc(w.ipa || '')} · okunuş: ${esc(w.say)}</div>` : ''}
        ${w.ex ? `<div class="ex">${esc(w.ex)}</div>` : ''}<div class="mute small" style="margin-top:12px">${esc(g.name)}</div></div>
    </div></div>
    <div class="answer"><button class="btn red" id="no">Bilmiyorum</button><button class="btn green" id="yes">Biliyorum</button></div>
    <p class="mute small" style="text-align:center;margin:0">İpucu: kartı sola kaydır = bilmiyorum, sağa kaydır = biliyorum</p>
  </div>`;
  const card = $('#card');
  card.onclick = e => { if (e.target.closest('button')) return; card.classList.toggle('on'); };
  $('#say1').onclick = $('#say2').onclick = e => { e.stopPropagation(); speak(w.en); };
  $('#star').onclick = e => { e.stopPropagation(); const k = wkey(g.id, w); if (S.star[k]) delete S.star[k]; else S.star[k] = 1; save(); e.target.textContent = S.star[k] ? '★' : '☆'; };
  $('#dir').onclick = e => { const d = e.target.dataset.d; if (!d) return; S.settings.dir = d; save(); renderCard(); };
  $('#yes').onclick = () => answer(true);
  $('#no').onclick = () => answer(false);
  let x0 = null;
  card.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; }, { passive: true });
  card.addEventListener('touchend', e => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 70) answer(dx > 0); }, { passive: true });
  if (dir === 'en' && S.settings.auto) speak(w.en);
}
function answer(ok) {
  const s = SES; const item = s.q.shift(); const card = $('#card');
  grade(item.g.id, item.w, ok);
  if (ok) { s.ok++; s.done++; }
  else { s.bad++; s.wrongSet.add(item); s.q.splice(Math.min(3, s.q.length), 0, item); }
  if (card) { card.classList.add(ok ? 'swipe-r' : 'swipe-l'); setTimeout(renderCard, 230); } else renderCard();
}
function studyDone() {
  const s = SES;
  view.innerHTML = `<div class="card result"><div class="score">${pct(s.ok, s.ok + s.bad)}%</div>
    <h2>Tur bitti!</h2><p class="mute">${s.total} kartın hepsini en az bir kez "biliyorum" dedin.<br>${s.bad} kez "bilmiyorum" dedin.</p>
    ${s.wrongSet.size ? `<h3>Zorlandıkların</h3><table class="words">${[...s.wrongSet].map(x => `<tr class="u"><td>${esc(x.w.en)}</td><td>${esc(x.w.tr)}</td><td></td></tr>`).join('')}</table>` : ''}
    <div class="row" style="margin-top:16px"><button class="btn" id="again">Yeni tur</button><a class="btn ghost" href="${s.back}">Bitir</a></div></div>`;
  $('#again').onclick = () => route();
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
      return `<tr class="${c}" data-en="${esc(w.en)}"><td>${esc(w.en)}${w.say ? `<div class="mute small">${esc(w.say)}</div>` : ''}</td><td>${esc(w.tr)}${w.ex ? `<div class="mute small">${esc(w.ex)}</div>` : ''}</td><td>${s ? (isLearned(s) ? '<span class="pill g">öğrenildi</span>' : isKnown(s) ? '<span class="pill g">biliyor</span>' : '<span class="pill r">bilmiyor</span>') : '<span class="pill">yeni</span>'}</td></tr>`; }).join('') || '<tr><td class="empty" colspan="3">Sonuç yok</td></tr>';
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
      <div class="qtext">${esc(q.q)}</div>${opts.map((o, j) => `<button class="opt" data-j="${j}">${esc(o.t)}</button>`).join('')}`;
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

/* ---------- Kelime ekle ---------- */
function AddWord() {
  setTitle('Kelime Ekle'); setTab('add');
  const gs = allGroups();
  const opt = gs.map(g => `<option value="${esc(g.id)}">${esc((g.set === 'mine' ? 'Benim: ' : g.set === 'quizlet' ? 'Quizlet: ' : '2. Set: ') + g.name)}</option>`).join('');
  view.innerHTML = `<div class="card">
    <h2 style="margin-top:0">Tek kelime</h2>
    <label for="en">İngilizce</label><input type="text" id="en" autocapitalize="none" placeholder="ör. take care of">
    <label for="tr">Türkçe anlamı</label><input type="text" id="tr" placeholder="ör. ilgilenmek, bakmak">
    <label for="ex">Örnek cümle (isteğe bağlı)</label><input type="text" id="ex" placeholder="ör. She takes care of her mother.">
    <label for="grp">Hangi gruba?</label><select id="grp"><option value="__new">+ Yeni grup oluştur</option>${opt}</select>
    <div id="newwrap"><label for="ng">Yeni grup adı</label><input type="text" id="ng" placeholder="ör. Servis kelimeleri"></div>
    <div class="row" style="margin-top:14px"><button class="btn" id="save">Kaydet</button></div></div>
  <div class="card"><h2 style="margin-top:0">Toplu ekle</h2>
    <p class="mute small" style="margin-top:0">Her satıra bir kelime yaz: <b>kelime - anlamı</b> (tire, iki nokta veya sekme ile ayır). Yukarıda seçtiğin gruba eklenir.</p>
    <textarea id="bulk" placeholder="apple - elma&#10;run out of - tükenmek&#10;improve: geliştirmek"></textarea>
    <div class="row" style="margin-top:12px"><button class="btn" id="bsave">Hepsini ekle</button></div></div>
  ${S.custom.length ? `<h3>Benim gruplarım</h3><div class="list">${S.custom.map((g, i) => groupItem({ ...g, set:'mine' }, i)).join('')}</div>` : ''}`;
  if (PENDING_ADD) { $('#en').value = PENDING_ADD.en; $('#tr').value = PENDING_ADD.tr; PENDING_ADD = null; }
  const sel = $('#grp'), nw = $('#newwrap');
  const last = S.settings.lastGroup; if (last && gs.some(g => g.id === last)) sel.value = last;
  const sync = () => nw.hidden = sel.value !== '__new'; sel.onchange = sync; sync();
  const target = () => {
    if (sel.value !== '__new') return sel.value;
    const name = $('#ng').value.trim(); if (!name) { toast('Yeni grup için bir ad yaz'); return null; }
    let g = S.custom.find(x => x.name.toLocaleLowerCase('tr') === name.toLocaleLowerCase('tr'));
    if (!g) { g = { id: 'm-' + Date.now().toString(36), name, words: [] }; S.custom.push(g); }
    return g.id;
  };
  const addTo = (gid, items) => {
    const cg = S.custom.find(x => x.id === gid);
    const g = groupById(gid); const have = new Set(wordsOf(g).map(w => w.en.toLowerCase()));
    let n = 0;
    for (const it of items) { if (!it.en || have.has(it.en.toLowerCase())) continue; have.add(it.en.toLowerCase()); (cg ? cg.words : (S.extra[gid] ||= [])).push(it); n++; }
    S.settings.lastGroup = gid; save(); return n;
  };
  $('#save').onclick = () => {
    const en = $('#en').value.trim(), tr = $('#tr').value.trim(), ex = $('#ex').value.trim();
    if (!en || !tr) return toast('İngilizce ve Türkçe alanlarını doldur');
    const gid = target(); if (!gid) return;
    const n = addTo(gid, [{ en, tr, ...(ex ? { ex } : {}) }]);
    toast(n ? `"${en}" eklendi: ${groupById(gid).name}` : 'Bu kelime o grupta zaten var');
    AddWord(); $('#en').focus();
  };
  $('#bsave').onclick = () => {
    const items = $('#bulk').value.split('\n').map(l => l.trim()).filter(Boolean).map(l => {
      const m = l.split(/\s*(?:\t| - | – | — |:|=)\s*/); return m.length >= 2 ? { en: m[0].trim(), tr: m.slice(1).join(', ').trim() } : null; }).filter(Boolean);
    if (!items.length) return toast('Satırları "kelime - anlamı" şeklinde yaz');
    const gid = target(); if (!gid) return;
    const n = addTo(gid, items); toast(`${n} kelime eklendi: ${groupById(gid).name}`); AddWord();
  };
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
  <div class="card"><b>Yedekleme</b><p class="mute small">İlerlemen bu telefonun tarayıcısında saklanır. Telefon değiştirirsen veya tarayıcı verisini silersen kaybolmasın diye ara ara yedek al.</p>
    <div class="row"><button class="btn ghost" id="exp">Yedeği indir</button><label class="btn ghost" style="margin:0">Yedeği yükle<input type="file" id="imp" accept=".json,application/json" hidden></label></div>
    <label style="display:flex;gap:8px;align-items:center;margin-top:14px"><input type="checkbox" id="auto" ${S.settings.auto ? 'checked' : ''} style="width:22px;height:22px"> Kart açılınca kelimeyi otomatik seslendir</label>
    <p class="small" style="margin-bottom:0"><a href="#about">Uygulama hakkında</a></p></div>`;
  $('#exp').onclick = () => { const b = new Blob([JSON.stringify(S)], { type: 'application/json' }); const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'english-app-yedek-' + today() + '.json'; a.click(); };
  $('#imp').onchange = async e => { const f = e.target.files[0]; if (!f) return; try { const d = JSON.parse(await f.text()); if (!d.w) throw 0; S = Object.assign(blank(), d); save(); toast('Yedek yüklendi'); Report(); } catch { toast('Bu dosya geçerli bir yedek değil'); } };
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
        <button class="btn sm" id="trAdd" style="margin-top:10px;width:100%">Bu kelimeyi gruba ekle</button>`;
      $('#trAdd').onclick = () => { $('#sheet').hidden = true; PENDING_ADD = { en, tr }; if (location.hash === '#add') AddWord(); else location.hash = 'add'; };
    } catch { if (id === trReq && $('#trNet')) $('#trNet').innerHTML = '<span class="mute small">Çeviri servisine ulaşılamadı. Google Translate butonunu kullanabilirsin.</span>'; }
  }, 450);
}
let PENDING_ADD = null;
$('#fab').onclick = () => openTranslate();
$('#trClose').onclick = () => { $('#sheet').hidden = true; };
$('#sheet').onclick = e => { if (e.target.id === 'sheet') $('#sheet').hidden = true; const s = e.target.closest('[data-say]'); if (s) speak(s.dataset.say); };
$('#trIn').oninput = doTranslate;
$('#trDir').onclick = e => { const d = e.target.dataset.d; if (!d) return; trDir = d; document.querySelectorAll('#trDir button').forEach(b => b.classList.toggle('on', b === e.target)); doTranslate(); };

/* ---------- başlat ---------- */
async function boot() {
  view.innerHTML = '<div class="empty">Yükleniyor…</div>';
  try {
    const [v, l, q] = await Promise.all(['data/vocab.json', 'data/lessons.json', 'data/quiz.json'].map(u => fetch(u).then(r => r.json())));
    VOCAB = v; LESSONS = l; QUIZ = q;
  } catch (e) { view.innerHTML = '<div class="empty">Veriler yüklenemedi. İnternet bağlantını kontrol et.</div>'; return; }
  streak(); route();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
}
boot();
})();
