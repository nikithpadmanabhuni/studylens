(() => {
'use strict';
const $ = (id) => document.getElementById(id);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const todayKey = (d = new Date()) => d.toISOString().slice(0, 10);
const DAY = 86400000;

/* ---------- state ---------- */
const KEY = 'studylens.v2';
const blank = () => ({ profile:null, notes:[], cards:[], history:[], tasks:[], mistakes:[],
  exam:null, goalMinutes:60, progress:{ solved:0, focusSeconds:0, quizzes:0, quizCorrect:0, quizTotal:0 },
  activity:{}, subjectFocus:{}, seeded:false });
let S = blank();
try { const raw = JSON.parse(localStorage.getItem(KEY)); if (raw && typeof raw === 'object') S = Object.assign(blank(), raw); } catch {}
/* migrate v1 data */
try {
  const old = (k, f) => { try { return JSON.parse(localStorage.getItem(k)) ?? f; } catch { return f; } };
  if (!S.notes.length) S.notes = old('studylens.notes', []).map(n => ({ id:n.id || uid(), title:(n.question||'Note').slice(0,60), body:n.answer||'', subject:'General', tags:[], at:n.at || new Date().toISOString() }));
  if (!S.cards.length) S.cards = old('studylens.flashcards', []).map(c => newCard(c.question, c.answer, 'General'));
  if (!S.history.length) S.history = old('studylens.history', []);
  const p = old('studylens.progress', null);
  if (p && !S.progress.solved) { S.progress.solved = p.solved || 0; S.progress.focusSeconds = p.focusSeconds || 0; }
  if (!S.profile) S.profile = old('studylens.profile', null);
} catch {}
function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {} }
function touch() { S.activity[todayKey()] = (S.activity[todayKey()] || 0) + 1; save(); }
function newCard(front, back, subject) {
  return { id:uid(), front:String(front||'').trim(), back:String(back||'').trim(), subject:subject||'General',
    ease:2.5, interval:0, reps:0, lapses:0, due:todayKey(), at:new Date().toISOString() };
}
if (!S.seeded) {
  S.seeded = true;
  if (!S.cards.length) S.cards = [
    newCard('What is the quadratic formula?', 'x = [-b ± √(b² − 4ac)] / 2a', 'Mathematics'),
    newCard('Photosynthesis equation?', '6CO₂ + 6H₂O + sunlight → C₆H₁₂O₆ + 6O₂', 'Science'),
    newCard('What does HTML stand for?', 'HyperText Markup Language — structures web page content', 'Computer Science'),
    newCard('Newton\'s second law?', 'F = ma (force = mass × acceleration)', 'Science'),
    newCard('15% of 240 = ?', '36', 'Mathematics'),
    newCard('What is a primary key?', 'A column that uniquely identifies each row in a database table', 'Computer Science')
  ];
  if (!S.notes.length) S.notes = [{ id:uid(), title:'Welcome to StudyLens', subject:'General', tags:['start'],
    body:'This is a sample note. Edit or delete it anytime.\nTip: lines like “Term: definition” become flashcards with one tap.\nPhotosynthesis: process by which plants make food using sunlight.\nMitochondria: powerhouse of the cell.', at:new Date().toISOString() }];
  save();
}

/* ---------- solvers (preserved + expanded) ---------- */
const cleanNumber = v => Number.isFinite(v) ? String(Math.round(v * 1e6) / 1e6) : String(v);
const normalizeMath = t => t.replace(/²/g,'^2').replace(/³/g,'^3').replace(/[−–—]/g,'-').replace(/×/g,'*').replace(/÷/g,'/').replace(/,/g,'').replace(/\s+/g,' ').trim();
const coef = (v) => v === '' || v === '+' ? 1 : v === '-' ? -1 : Number(v);

function solveQuadratic(q0) {
  const q = normalizeMath(q0).toLowerCase().replace(/\s/g,'');
  const m = q.match(/(?:solve)?([+-]?\d*(?:\.\d+)?)x\^2([+-]\d*(?:\.\d+)?)?x?([+-]\d+(?:\.\d+)?)?=0/);
  if (!m) return null;
  const a = coef(m[1]), b = m[2] === undefined ? 0 : coef(m[2]), c = m[3] === undefined ? 0 : Number(m[3]);
  if (!a) return null;
  const d = b*b - 4*a*c;
  const steps = [`Standard form: ${cleanNumber(a)}x² ${b<0?'-':'+'} ${cleanNumber(Math.abs(b))}x ${c<0?'-':'+'} ${cleanNumber(Math.abs(c))} = 0, so a=${cleanNumber(a)}, b=${cleanNumber(b)}, c=${cleanNumber(c)}.`,
    `Discriminant b²−4ac = ${cleanNumber(b)}² − 4(${cleanNumber(a)})(${cleanNumber(c)}) = ${cleanNumber(d)}.`];
  if (d < 0) { steps.push('Negative discriminant → no real-number roots.'); return { title:'Quadratic equation', result:'No real-number solutions.', steps, confidence:'Calculated' }; }
  const r = Math.sqrt(d), x1 = (-b+r)/(2*a), x2 = (-b-r)/(2*a);
  steps.push('Use x = [-b ± √(b²−4ac)] / 2a.');
  steps.push(d === 0 ? `Both roots equal: x = ${cleanNumber(x1)}.` : `Roots: x = ${cleanNumber(x1)} and x = ${cleanNumber(x2)}. Check by substituting back.`);
  return { title:'Quadratic equation', result: d===0 ? `x = ${cleanNumber(x1)}` : `x = ${cleanNumber(x1)} or x = ${cleanNumber(x2)}`, steps, confidence:'Calculated' };
}
function solveLinear(q0) {
  const q = normalizeMath(q0).toLowerCase().replace(/\s/g,'');
  if (q.includes('x^2')) return null;
  const m = q.match(/(?:solve)?([+-]?\d*(?:\.\d+)?)x([+-]\d+(?:\.\d+)?)?=([+-]?\d+(?:\.\d+)?)/);
  if (!m) return null;
  const a = coef(m[1]), b = m[2] ? Number(m[2]) : 0, c = Number(m[3]);
  if (!a) return null;
  const x = (c-b)/a;
  return { title:'Linear equation', result:`x = ${cleanNumber(x)}`, confidence:'Calculated',
    steps:[`Start: ${cleanNumber(a)}x ${b<0?'-':'+'} ${cleanNumber(Math.abs(b))} = ${cleanNumber(c)}.`,
      `Move the constant: ${cleanNumber(a)}x = ${cleanNumber(c-b)}.`,
      `Divide by ${cleanNumber(a)}: x = ${cleanNumber(x)}. Verify: ${cleanNumber(a)}×${cleanNumber(x)} ${b<0?'-':'+'} ${cleanNumber(Math.abs(b))} = ${cleanNumber(c)}.`] };
}
function solvePercentage(q0) {
  const m = normalizeMath(q0).toLowerCase().match(/(-?\d+(?:\.\d+)?)\s*%\s*of\s*(-?\d+(?:\.\d+)?)/);
  if (!m) return null;
  const p = Number(m[1]), t = Number(m[2]), r = p/100*t;
  return { title:'Percentage calculation', result:cleanNumber(r), confidence:'Calculated',
    steps:[`${cleanNumber(p)}% = ${cleanNumber(p)} ÷ 100 = ${cleanNumber(p/100)}.`, `${cleanNumber(p/100)} × ${cleanNumber(t)} = ${cleanNumber(r)}.`] };
}
function evaluateArithmetic(src0) {
  const src = src0.replace(/\^/g,'**');
  if (!/^[0-9+\-*/().%\s*]+$/.test(src) || !/\d/.test(src)) return null;
  let i = 0;
  const skip = () => { while (/\s/.test(src[i]||'')) i++; };
  function expr(){ let v=term(); for(;;){ skip(); if(src[i]==='+'){i++;v+=term();} else if(src[i]==='-'){i++;v-=term();} else return v; } }
  function term(){ let v=power(); for(;;){ skip(); if(src.startsWith('**',i)) return v;
    if(src[i]==='*'){i++;v*=power();} else if(src[i]==='/'){i++;v/=power();} else if(src[i]==='%'){i++;v%=power();} else return v; } }
  function power(){ const b=unary(); skip(); if(src.startsWith('**',i)){ i+=2; return b**power(); } return b; }
  function unary(){ skip(); if(src[i]==='+'){i++;return unary();} if(src[i]==='-'){i++;return -unary();} return primary(); }
  function primary(){ skip(); if(src[i]==='('){ i++; const v=expr(); skip(); if(src[i]!==')') throw 0; i++; return v; }
    const m = src.slice(i).match(/^\d+(?:\.\d+)?/); if(!m) throw 0; i+=m[0].length; return Number(m[0]); }
  try { const v = expr(); skip(); return i===src.length && Number.isFinite(v) ? v : null; } catch { return null; }
}
function solveArithmetic(q0) {
  const q = normalizeMath(q0).replace(/^(what is|calculate|find|evaluate)\s+/i,'').replace(/[?=]+$/g,'').trim();
  if (!/[+\-*/%^()]/.test(q)) return null;
  const v = evaluateArithmetic(q);
  if (v === null) return null;
  return { title:'Arithmetic calculation', result:cleanNumber(v), confidence:'Calculated',
    steps:['Brackets first.','Then powers, multiplication and division left to right.','Finally addition and subtraction left to right.',`${q} = ${cleanNumber(v)}.`] };
}
const knowledge = [
  ['photosynthesis','Photosynthesis','Photosynthesis is how green plants make food using sunlight, water and carbon dioxide, releasing oxygen.',['Leaves capture sunlight using chlorophyll.','Roots absorb water; leaves take in carbon dioxide.','The plant makes glucose for energy and growth.','Oxygen is released. Equation: 6CO₂ + 6H₂O + sunlight → C₆H₁₂O₆ + 6O₂.']],
  ['html','HTML','HTML is the standard markup language used to structure content on web pages.',['Elements like headings, paragraphs, links, images and forms give structure and meaning.','CSS controls presentation; JavaScript adds interaction.','Semantic HTML helps accessibility and search engines.']],
  ['javascript','JavaScript','JavaScript adds behaviour and interactivity to websites and can also run on servers.',['It responds to clicks and typing.','It updates pages without reloading and fetches API data.','It also powers backend, mobile and desktop apps.']],
  ['newton','Force and Newton\'s laws','Force is a push or pull that can change motion; Newton\'s second law is F = ma.',['Objects keep their motion unless a net force acts.','Acceleration a = F ÷ m.','Every action has an equal opposite reaction. Force is measured in newtons (N).']],
  ['database','Database','A database is an organised collection of data that can be stored, searched, updated and protected efficiently.',['Relational tables use rows and columns.','A primary key uniquely identifies each record.','Queries retrieve data; indexes speed searches; constraints protect quality.']],
  ['seo','SEO','SEO improves a website so search engines can crawl, understand and rank its pages for relevant searches.',['Useful content and clear headings.','Accurate titles, descriptions and structured data.','Fast, mobile-friendly pages and descriptive links.']],
  ['pythagoras','Pythagoras theorem','In a right triangle, a² + b² = c², where c is the hypotenuse.',['Identify the hypotenuse (opposite the right angle).','Square the two shorter sides and add.','Take the square root for the hypotenuse length.']],
  ['gravity','Gravity','Gravity is the attraction between masses; near Earth, objects accelerate at about 9.8 m/s².',['More mass means stronger pull.','Weight = mass × g.','Gravity keeps planets in orbit and objects on the ground.']],
  ['cell','The cell','The cell is the smallest structural and functional unit of life.',['The nucleus controls activities and stores DNA.','Mitochondria release energy.','The cell membrane controls what enters and leaves.']],
  ['democracy','Democracy','Democracy is a system where citizens choose their government through free and fair elections.',['Key features: universal adult franchise, rule of law, fundamental rights.','Power is separated between legislature, executive and judiciary.','Regular elections keep leaders accountable.']]
];
function knowledgeAnswer(q) {
  const lower = ' ' + q.toLowerCase() + ' ';
  const item = knowledge.find(([k]) => lower.includes(k));
  return item ? { title:item[1], result:item[2], steps:item[3], confidence:'Study guide' } : null;
}
function guidedAnswer(q) {
  const terms = [...new Set(q.toLowerCase().match(/[a-z][a-z-]{3,}/g) || [])]
    .filter(w => !['what','when','where','which','explain','describe','write','with','from','this','that'].includes(w)).slice(0,6);
  return { title:$('subject').value + ' study guidance', confidence:'Guided',
    result:'Use this structure to build a reliable answer, then verify details in your textbook or class notes.',
    steps:['Underline the command word (define, explain, compare, calculate) — it tells you the answer shape.',
      terms.length ? `Key terms to cover: ${terms.join(', ')}.` : 'List key terms and given values first.',
      'Write the main definition, formula or principle first.',
      'Apply it step by step with working or evidence.',
      'Finish with a clear conclusion; check units and labels.'] };
}
const buildAnswer = q => solveQuadratic(q) || solvePercentage(q) || solveLinear(q) || solveArithmetic(q) || knowledgeAnswer(q) || guidedAnswer(q);

/* ---------- dashboard / stats ---------- */
function streak() {
  let n = 0; const d = new Date();
  if (!S.activity[todayKey(d)]) d.setTime(d.getTime() - DAY);
  while (S.activity[todayKey(d)]) { n++; d.setTime(d.getTime() - DAY); }
  return n;
}
const dueCards = () => S.cards.filter(c => c.due <= todayKey());
function renderStats() {
  $('statStreak').textContent = streak();
  $('statDue').textContent = dueCards().length;
  $('statSolved').textContent = S.progress.solved;
  $('statNotes').textContent = S.notes.length;
  $('statCards').textContent = S.cards.length;
  $('statFocus').textContent = Math.floor(S.progress.focusSeconds / 60) + 'm';
  $('dueBadge').textContent = dueCards().length + ' due';
}
function renderToday() {
  const items = [];
  const due = dueCards().length;
  items.push(due ? `Review ${due} flashcard${due>1?'s':''} due today` : 'No flashcards due — add new cards or take a quiz');
  const open = S.tasks.filter(t => !t.done);
  open.slice(0,3).forEach(t => items.push('Task: ' + t.text));
  const mins = Math.floor((S.activityFocus?.[todayKey()] || 0) / 60);
  items.push(`Focus goal: ${mins} / ${S.goalMinutes} minutes today`);
  if (S.exam) {
    const days = Math.ceil((new Date(S.exam.date) - new Date(todayKey())) / DAY);
    if (days >= 0) items.push(`${S.exam.name} in ${days} day${days===1?'':'s'} — revise about ${Math.max(1, Math.ceil(S.cards.length / Math.max(1,days)))} cards/day`);
  }
  $('todayPlan').innerHTML = items.map(i => `<div class="item">${esc(i)}</div>`).join('');
  $('examBox').innerHTML = S.exam
    ? `<div class="item"><strong>${esc(S.exam.name)}</strong><small>${esc(S.exam.date)} · ${Math.max(0, Math.ceil((new Date(S.exam.date)-new Date(todayKey()))/DAY))} days left</small><span class="row-actions"><button class="mini-btn" id="clearExam" type="button">Remove</button></span></div>`
    : 'No exam date set yet.';
  const ce = $('clearExam'); if (ce) ce.onclick = () => { S.exam = null; save(); renderToday(); };
  $('goalBox').innerHTML = `<div class="item">Daily goal: <strong>${S.goalMinutes} minutes</strong> of focus. Today: ${mins} minutes ${mins >= S.goalMinutes ? '— goal reached, well done!' : ''}</div>`;
  $('goalMinutes').value = S.goalMinutes;
}
$('examForm').addEventListener('submit', e => { e.preventDefault();
  S.exam = { name:$('examName').value.trim(), date:$('examDate').value }; save(); touch(); renderToday(); });
$('goalForm').addEventListener('submit', e => { e.preventDefault();
  S.goalMinutes = Math.max(5, Number($('goalMinutes').value) || 60); save(); renderToday(); });

/* ---------- camera + OCR ---------- */
let stream = null, currentImage = '';
async function startCamera() {
  if (!navigator.mediaDevices?.getUserMedia) { $('cameraStatus').textContent = 'Camera not supported here. Upload an image instead.'; return; }
  try {
    stopCamera(false);
    stream = await navigator.mediaDevices.getUserMedia({ video:{ facingMode:{ideal:'environment'}, width:{ideal:1600}, height:{ideal:1200} }, audio:false });
    $('cameraVideo').srcObject = stream; $('cameraVideo').hidden = false;
    $('capturedImage').hidden = true; $('cameraPlaceholder').hidden = true;
    $('capturePhoto').disabled = false; $('stopCamera').disabled = false;
    $('cameraStatus').textContent = 'Camera open. Frame one practice question, then capture.';
  } catch (err) {
    $('cameraStatus').textContent = err?.name === 'NotAllowedError'
      ? 'Camera permission denied. Allow camera access or upload an image.' : 'Camera could not open. Upload an image instead.';
  }
}
function stopCamera(update = true) {
  if (stream) stream.getTracks().forEach(t => t.stop());
  stream = null; $('cameraVideo').srcObject = null;
  $('capturePhoto').disabled = true; $('stopCamera').disabled = true;
  if (update) $('cameraStatus').textContent = currentImage ? 'Camera stopped. Image ready for OCR.' : 'Camera is off.';
}
function showImage(src, msg) {
  currentImage = src; $('capturedImage').src = src; $('capturedImage').hidden = false;
  $('cameraVideo').hidden = true; $('cameraPlaceholder').hidden = true;
  $('runOcr').disabled = false; $('cameraStatus').textContent = msg;
}
$('startCamera').onclick = startCamera;
$('stopCamera').onclick = () => stopCamera(true);
$('capturePhoto').onclick = () => {
  const v = $('cameraVideo'); if (!stream || !v.videoWidth) return;
  const c = $('captureCanvas'); c.width = v.videoWidth; c.height = v.videoHeight;
  c.getContext('2d').drawImage(v, 0, 0);
  showImage(c.toDataURL('image/jpeg', .92), 'Photo captured. Now read the text from the image.');
  stopCamera(false);
};
$('imageUpload').addEventListener('change', () => {
  const f = $('imageUpload').files?.[0]; if (!f) return;
  if (!f.type.startsWith('image/')) { $('cameraStatus').textContent = 'Please choose an image file.'; return; }
  const r = new FileReader();
  r.onload = () => showImage(String(r.result), 'Image uploaded. Now read the text from the image.');
  r.onerror = () => { $('cameraStatus').textContent = 'The image could not be read.'; };
  r.readAsDataURL(f);
});
$('runOcr').onclick = async () => {
  if (!currentImage) return;
  if (!window.Tesseract?.recognize) { $('cameraStatus').textContent = 'OCR library unavailable (needs internet first time). Type the question manually.'; return; }
  $('runOcr').disabled = true; $('cameraStatus').textContent = 'Reading text in your browser…';
  try {
    const res = await window.Tesseract.recognize(currentImage, 'eng', { logger: e => {
      if (e.status === 'recognizing text') $('cameraStatus').textContent = `Reading text… ${Math.round((e.progress||0)*100)}%`; } });
    const text = res?.data?.text?.replace(/\n{3,}/g,'\n\n').trim();
    if (!text) throw new Error('empty');
    $('questionText').value = text;
    $('cameraStatus').textContent = 'Text extracted. Correct any OCR mistakes, then explain.';
    $('questionText').focus();
  } catch { $('cameraStatus').textContent = 'OCR could not read this clearly. Try brighter light, straighter text, or type it manually.'; }
  finally { $('runOcr').disabled = false; }
};

/* ---------- explain / hint ladder ---------- */
let currentAnswer = null, hintStep = 0;
function langNote() {
  const l = $('language').value;
  return l === 'Telugu-English' ? '<p><strong>Simple ga:</strong> first concept ardham chesukondi, tarvata step-by-step apply cheyandi.</p>'
    : l === 'Simple English' ? '<p><strong>Simple idea:</strong> understand the concept first, then apply it one step at a time.</p>' : '';
}
function fullHTML(a) {
  return `<h4>${esc(a.title)}</h4><p class="result">${esc(a.result)}</p><ol>${a.steps.map(s=>`<li>${esc(s)}</li>`).join('')}</ol><p><strong>Practice check:</strong> close this and repeat the method once without looking.</p>${langNote()}`;
}
function explain() {
  const q = $('questionText').value.trim();
  if (!q) { $('answerBox').innerHTML = '<p class="muted">Type, upload or scan a practice question first.</p>'; $('questionText').focus(); return; }
  const a = buildAnswer(q);
  currentAnswer = { question:q, title:a.title, answer:a, text:`${a.title}\n${a.result}\n${a.steps.map((s,i)=>`${i+1}. ${s}`).join('\n')}` };
  $('confidence').textContent = a.confidence;
  const mode = $('mode').value;
  $('nextHint').hidden = mode !== 'hint'; $('showAnswer').hidden = mode !== 'hint';
  if (mode === 'hint') {
    hintStep = 1;
    $('answerBox').innerHTML = `<h4>Hint ladder: ${esc(a.title)}</h4><p><strong>Hint 1:</strong> ${esc(a.steps[0])}</p><p class="muted">Try the next step yourself. Reveal another hint only if stuck — struggling a little builds memory.</p>${langNote()}`;
  } else if (mode === 'summary') {
    $('answerBox').innerHTML = `<h4>${esc(a.title)}</h4><p class="result">${esc(a.result)}</p>${langNote()}`;
  } else if (mode === 'quiz') {
    $('answerBox').innerHTML = `<h4>Quiz yourself: ${esc(a.title)}</h4><ol><li>What is the main idea?</li><li>Which step comes first?</li><li>How would you check the answer?</li></ol><details><summary>Show answer key</summary>${fullHTML(a)}</details>`;
  } else $('answerBox').innerHTML = fullHTML(a);
  S.history = S.history.filter(h => h.question !== q);
  S.history.unshift({ question:q, subject:$('subject').value, at:new Date().toISOString() });
  S.history = S.history.slice(0, 40);
  S.progress.solved++; touch(); renderStats(); renderHistory(); renderProgress();
}
$('explainButton').onclick = explain;
$('questionText').addEventListener('keydown', e => { if ((e.ctrlKey||e.metaKey) && e.key === 'Enter') explain(); });
$('nextHint').onclick = () => {
  if (!currentAnswer) return;
  const a = currentAnswer.answer;
  if (hintStep < a.steps.length) {
    hintStep++;
    $('answerBox').innerHTML += `<p><strong>Hint ${hintStep}:</strong> ${esc(a.steps[hintStep-1])}</p>`;
  } else $('answerBox').innerHTML += '<p class="muted">No more hints — show the full answer when ready.</p>';
};
$('showAnswer').onclick = () => { if (currentAnswer) { $('answerBox').innerHTML = fullHTML(currentAnswer.answer); $('nextHint').hidden = true; $('showAnswer').hidden = true; } };
document.querySelectorAll('[data-sample]').forEach(b => b.onclick = () => {
  $('questionText').value = b.dataset.sample;
  if (/photosynthesis/i.test(b.dataset.sample)) $('subject').value = 'Science';
  if (/html/i.test(b.dataset.sample)) $('subject').value = 'Computer Science';
  explain(); $('workspace').scrollIntoView({ behavior:'smooth' });
});
$('demoQuestion').onclick = () => { $('questionText').value = 'Solve x² + 5x + 6 = 0'; $('subject').value = 'Mathematics'; explain(); $('workspace').scrollIntoView({ behavior:'smooth' }); };
function speak(text) {
  if (!('speechSynthesis' in window)) { $('confidence').textContent = 'Speech unavailable'; return; }
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text); u.lang = 'en-IN'; u.rate = .95; speechSynthesis.speak(u);
}
function requireAnswer() { if (currentAnswer) return true; $('answerBox').innerHTML = '<p class="muted">Explain a question first, then use this tool.</p>'; return false; }
$('speakAnswer').onclick = () => { if (requireAnswer()) speak(currentAnswer.text); };
$('copyAnswer').onclick = async () => { if (!requireAnswer()) return;
  try { await navigator.clipboard.writeText(currentAnswer.question + '\n\n' + currentAnswer.text); $('confidence').textContent = 'Copied'; }
  catch { $('confidence').textContent = 'Copy blocked'; } };
$('saveNote').onclick = () => { if (!requireAnswer()) return;
  S.notes.unshift({ id:uid(), title:currentAnswer.question.slice(0,60), body:currentAnswer.text, subject:$('subject').value, tags:[], at:new Date().toISOString() });
  save(); touch(); renderNotes(); renderStats(); $('confidence').textContent = 'Note saved'; };
$('makeFlashcard').onclick = () => { if (!requireAnswer()) return;
  S.cards.unshift(newCard(currentAnswer.question, currentAnswer.answer.result, $('subject').value));
  save(); touch(); renderCards(); renderStats(); renderToday(); $('confidence').textContent = 'Flashcard saved'; };
$('downloadAnswer').onclick = () => { if (!requireAnswer()) return;
  download('studylens-note.txt', `StudyLens practice note\n\nQuestion:\n${currentAnswer.question}\n\nExplanation:\n${currentAnswer.text}\n\nFor practice and homework only.\n`, 'text/plain'); };
function download(name, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const a = document.createElement('a'); a.href = url; a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/* ---------- notes ---------- */
function parseCardsFromText(text, subject) {
  const out = [];
  for (const line of String(text).split(/\n+/)) {
    const l = line.trim(); if (l.length < 4) continue;
    let m = l.match(/^Q[:.)]\s*(.+?)\s+A[:.)]\s*(.+)$/i) || l.match(/^(.{2,80}?)\s*[:\-–]\s+(.{2,})$/);
    if (m) out.push(newCard(m[1], m[2], subject));
  }
  return out;
}
$('noteForm').addEventListener('submit', e => { e.preventDefault();
  S.notes.unshift({ id:uid(), title:$('noteTitle').value.trim(), body:$('noteBody').value.trim(),
    subject:$('noteSubject').value, tags:$('noteTags').value.split(',').map(t=>t.trim()).filter(Boolean), at:new Date().toISOString() });
  e.target.reset(); save(); touch(); renderNotes(); renderStats();
  $('noteStatus').textContent = 'Note saved on this device.'; });
$('noteToCards').onclick = () => {
  const cards = parseCardsFromText($('noteBody').value, $('noteSubject').value);
  if (!cards.length) { $('noteStatus').textContent = 'No “Term: definition” lines found in this note.'; return; }
  S.cards.unshift(...cards); save(); touch(); renderCards(); renderStats(); renderToday();
  $('noteStatus').textContent = `Created ${cards.length} flashcard${cards.length>1?'s':''} from this note.`; };
function renderNotes() {
  const q = ($('noteSearch').value || '').toLowerCase();
  const notes = S.notes.filter(n => !q || (n.title+' '+n.body+' '+(n.tags||[]).join(' ')).toLowerCase().includes(q));
  $('notesBox').innerHTML = notes.length ? notes.map(n =>
    `<div class="item"><strong>${esc(n.title)}</strong><small>${esc(n.subject)}${n.tags?.length ? ' · ' + esc(n.tags.join(', ')) : ''} · ${esc((n.at||'').slice(0,10))}</small>${esc(n.body.slice(0,220))}${n.body.length>220?'…':''}
     <span class="row-actions"><button class="mini-btn" data-note-cards="${n.id}" type="button">Make flashcards</button><button class="mini-btn" data-note-listen="${n.id}" type="button">Listen</button><button class="mini-btn" data-note-del="${n.id}" type="button">Delete</button></span></div>`).join('')
    : 'No saved notes yet.';
  $('notesBox').querySelectorAll('[data-note-del]').forEach(b => b.onclick = () => { S.notes = S.notes.filter(n => n.id !== b.dataset.noteDel); save(); renderNotes(); renderStats(); });
  $('notesBox').querySelectorAll('[data-note-listen]').forEach(b => b.onclick = () => { const n = S.notes.find(x => x.id === b.dataset.noteListen); if (n) speak(n.title + '. ' + n.body); });
  $('notesBox').querySelectorAll('[data-note-cards]').forEach(b => b.onclick = () => {
    const n = S.notes.find(x => x.id === b.dataset.noteCards); if (!n) return;
    const cards = parseCardsFromText(n.body, n.subject);
    if (cards.length) { S.cards.unshift(...cards); save(); touch(); renderCards(); renderStats(); renderToday(); $('noteStatus').textContent = `Created ${cards.length} flashcards.`; }
    else $('noteStatus').textContent = 'No “Term: definition” lines in that note.'; });
}
$('noteSearch').addEventListener('input', renderNotes);
$('clearNotes').onclick = () => { if (confirm('Delete all notes?')) { S.notes = []; save(); renderNotes(); renderStats(); } };
$('printNotes').onclick = () => window.print();
const templates = {
  lecture:['Lecture notes','Subject / topic:\nDate:\nKey ideas:\n- \nExamples:\n- \nQuestions to ask:\n- \nSummary in my words:'],
  chapter:['Chapter revision','Chapter:\nMain concepts:\n- \nImportant formulas / dates:\n- \nCommon mistakes:\n- \nSelf-test questions:\n- '],
  formula:['Formula sheet','Formula: meaning\nQuadratic formula: x = [-b ± √(b²−4ac)] / 2a\nSpeed: distance ÷ time\nSimple interest: P × R × T ÷ 100'],
  exam:['Exam checklist','Exam:\nTopics to finish:\n- \nRevision rounds done:\n- \nMaterials ready (ID, pens, admit card):\n- \nSleep and food plan:']
};
document.querySelectorAll('[data-template]').forEach(b => b.onclick = () => {
  const [title, body] = templates[b.dataset.template];
  S.notes.unshift({ id:uid(), title, body, subject:'General', tags:['template'], at:new Date().toISOString() });
  save(); touch(); renderNotes(); renderStats();
  $('notes').scrollIntoView({ behavior:'smooth' });
});

/* ---------- flashcards + spaced repetition (SM-2 style) ---------- */
let reviewCard = null, cardFlipped = false;
function renderCards() {
  const due = dueCards().sort((a,b) => a.due.localeCompare(b.due));
  reviewCard = due[0] || null; cardFlipped = false;
  $('flashcardBox').innerHTML = reviewCard
    ? `<small>${esc(reviewCard.subject)} · due ${esc(reviewCard.due)}</small><div>${esc(reviewCard.front)}</div><small>Think first, then show the answer.</small>`
    : (S.cards.length ? 'All caught up. Next reviews are scheduled — check back tomorrow, or add new cards.' : 'No flashcards yet. Add your first card.');
  $('flipCard').textContent = 'Show answer';
  $('deckBox').innerHTML = S.cards.length
    ? `<div class="item"><strong>${S.cards.length} cards</strong> · ${due.length} due today · ${S.cards.filter(c=>c.reps>=3).length} well learned</div>` +
      S.cards.slice(0,8).map(c => `<div class="item">${esc(c.front.slice(0,90))}<small>${esc(c.subject)} · next review ${esc(c.due)} · reviewed ${c.reps}×</small>
        <span class="row-actions"><button class="mini-btn" data-card-del="${c.id}" type="button">Delete</button></span></div>`).join('')
    : 'No cards yet.';
  $('deckBox').querySelectorAll('[data-card-del]').forEach(b => b.onclick = () => { S.cards = S.cards.filter(c => c.id !== b.dataset.cardDel); save(); renderCards(); renderStats(); renderToday(); });
}
$('flipCard').onclick = () => {
  if (!reviewCard) return;
  cardFlipped = !cardFlipped;
  $('flashcardBox').innerHTML = `<small>${esc(reviewCard.subject)}</small><div>${esc(cardFlipped ? reviewCard.back : reviewCard.front)}</div><small>${cardFlipped ? 'Rate your recall below.' : 'Think first, then show the answer.'}</small>`;
  $('flipCard').textContent = cardFlipped ? 'Show question' : 'Show answer';
};
$('speakCard').onclick = () => { if (reviewCard) speak(cardFlipped ? reviewCard.back : reviewCard.front); };
document.querySelectorAll('[data-rate]').forEach(b => b.onclick = () => {
  if (!reviewCard) { $('cardStatus').textContent = 'No card due to rate.'; return; }
  const c = reviewCard, grade = { again:1, hard:3, good:4, easy:5 }[b.dataset.rate];
  if (grade < 3) { c.lapses++; c.interval = 0; c.due = todayKey(); c.ease = Math.max(1.3, c.ease - .2); }
  else {
    c.ease = Math.max(1.3, c.ease + (0.1 - (5-grade) * (0.08 + (5-grade) * 0.02)));
    c.interval = c.reps === 0 ? 1 : c.reps === 1 ? (grade === 5 ? 4 : 3) : Math.round(c.interval * c.ease * (grade === 3 ? .8 : grade === 5 ? 1.3 : 1));
    c.due = todayKey(new Date(Date.now() + c.interval * DAY));
  }
  c.reps++; save(); touch();
  $('cardStatus').textContent = grade < 3 ? 'Card will repeat today. Keep going!' : `Next review in ${c.interval} day${c.interval>1?'s':''}.`;
  renderCards(); renderStats(); renderToday(); renderProgress();
});
$('cardForm').addEventListener('submit', e => { e.preventDefault();
  S.cards.unshift(newCard($('cardFront').value, $('cardBack').value, $('cardSubject').value));
  e.target.reset(); save(); touch(); renderCards(); renderStats(); renderToday();
  $('cardStatus').textContent = 'Flashcard added and due today.'; });
$('bulkAdd').onclick = () => {
  const cards = parseCardsFromText($('bulkCards').value, $('cardSubject').value);
  if (!cards.length) { $('cardStatus').textContent = 'No “Term: definition” lines found.'; return; }
  S.cards.unshift(...cards); $('bulkCards').value = ''; save(); touch(); renderCards(); renderStats(); renderToday();
  $('cardStatus').textContent = `Added ${cards.length} flashcards.`; };
$('exportCards').onclick = () => {
  if (!S.cards.length) { $('cardStatus').textContent = 'No cards to export.'; return; }
  const csv = 'front,back,subject\n' + S.cards.map(c => [c.front,c.back,c.subject].map(v => '"' + String(v).replace(/"/g,'""') + '"').join(',')).join('\n');
  download('studylens-flashcards.csv', csv, 'text/csv'); };
$('importCards').addEventListener('change', () => {
  const f = $('importCards').files?.[0]; if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    const lines = String(r.result).split(/\r?\n/).filter(l => l.trim());
    let added = 0;
    for (const line of lines.slice(/front/i.test(lines[0]||'') ? 1 : 0)) {
      const parts = line.includes('\t') ? line.split('\t') : line.match(/("([^"]|"")*"|[^,]*)(,|$)/g)?.map(p => p.replace(/,$/,'').replace(/^"|"$/g,'').replace(/""/g,'"'));
      if (parts && parts[0] && parts[1]) { S.cards.unshift(newCard(parts[0], parts[1], parts[2] || 'General')); added++; }
    }
    save(); touch(); renderCards(); renderStats(); renderToday();
    $('cardStatus').textContent = added ? `Imported ${added} flashcards.` : 'No valid cards found in that file.';
  };
  r.readAsText(f);
});

/* ---------- quiz generator ---------- */
const shuffle = a => a.map(v => [Math.random(), v]).sort((x,y) => x[0]-y[0]).map(v => v[1]);
let quizState = null;
$('startQuiz').onclick = () => {
  const subj = $('quizSubject').value;
  const pool = S.cards.filter(c => !subj || c.subject === subj);
  if (pool.length < 2) { $('quizBox').innerHTML = '<p class="muted">Add at least 2 flashcards first — quizzes are generated from your own cards.</p>'; return; }
  const count = Math.min(Number($('quizCount').value), pool.length);
  const type = $('quizType').value;
  const picked = shuffle([...pool]).slice(0, count);
  quizState = { answered:0, correct:0, total:count };
  $('quizBox').innerHTML = picked.map((card, qi) => {
    const t = type === 'mixed' ? ['mcq','cloze','tf','typed'][qi % 4] : type;
    if (t === 'mcq') {
      const wrong = shuffle(pool.filter(c => c.id !== card.id)).slice(0,3).map(c => c.back);
      const opts = shuffle([card.back, ...wrong]);
      return `<div class="quiz-q" data-q="${qi}"><strong>Q${qi+1}.</strong> ${esc(card.front)}<div class="options">${opts.map(o => `<button type="button" data-opt="${esc(o)}" data-answer="${esc(card.back)}" data-front="${esc(card.front)}">${esc(o)}</button>`).join('')}</div><p class="status"></p></div>`;
    }
    if (t === 'tf') {
      const truth = Math.random() < .5;
      const shown = truth ? card.back : (shuffle(pool.filter(c => c.id !== card.id))[0]?.back || card.back);
      return `<div class="quiz-q" data-q="${qi}"><strong>Q${qi+1}. True or false?</strong> ${esc(card.front)} → ${esc(shown)}<div class="options">
        <button type="button" data-opt="${truth ? 'True' : 'False'}" data-answer="True" data-front="${esc(card.front)}">True</button>
        <button type="button" data-opt="${truth ? 'False' : 'True'}" data-answer="True" data-front="${esc(card.front)}">False</button></div><p class="status"></p></div>`;
    }
    if (t === 'cloze') {
      const words = card.back.split(/\s+/);
      const idx = words.findIndex(w => w.replace(/[^a-z0-9]/gi,'').length > 3);
      const blanked = idx >= 0 ? words.map((w,i) => i === idx ? '_____' : w).join(' ') : card.back;
      const answer = idx >= 0 ? words[idx].replace(/[^a-z0-9]/gi,'') : card.back;
      return `<div class="quiz-q" data-q="${qi}"><strong>Q${qi+1}. Fill in the blank</strong> (${esc(card.front)}): ${esc(blanked)}
        <label>Your answer<input data-typed="${esc(answer)}" data-front="${esc(card.front)}" autocomplete="off"></label>
        <button class="button" type="button" data-check>Check</button><p class="status"></p></div>`;
    }
    return `<div class="quiz-q" data-q="${qi}"><strong>Q${qi+1}.</strong> ${esc(card.front)}
      <label>Your answer<input data-typed="${esc(card.back)}" data-front="${esc(card.front)}" autocomplete="off"></label>
      <button class="button" type="button" data-check>Check</button><p class="status"></p></div>`;
  }).join('') + '<p id="quizScore" class="status" role="status"></p>';
  const finish = (box, ok, front, answer) => {
    quizState.answered++; if (ok) quizState.correct++;
    S.progress.quizTotal++; if (ok) S.progress.quizCorrect++;
    if (!ok) { S.mistakes.unshift({ id:uid(), front, answer, at:new Date().toISOString() }); S.mistakes = S.mistakes.slice(0,50); }
    box.querySelector('.status').textContent = ok ? 'Correct!' : 'Not quite. Correct answer: ' + answer;
    if (quizState.answered === quizState.total) {
      S.progress.quizzes++;
      $('quizScore').textContent = `Quiz complete: ${quizState.correct} / ${quizState.total} correct. Wrong answers saved to your mistake notebook.`;
    }
    save(); touch(); renderProgress();
  };
  $('quizBox').querySelectorAll('[data-opt]').forEach(btn => btn.onclick = () => {
    const box = btn.closest('.quiz-q'); if (box.dataset.done) return; box.dataset.done = 1;
    const ok = btn.dataset.opt === btn.dataset.answer;
    btn.classList.add(ok ? 'correct' : 'wrong');
    box.querySelectorAll('[data-opt]').forEach(b => { if (b.dataset.opt === b.dataset.answer) b.classList.add('correct'); b.disabled = true; });
    finish(box, ok, btn.dataset.front, btn.dataset.answer);
  });
  $('quizBox').querySelectorAll('[data-check]').forEach(btn => btn.onclick = () => {
    const box = btn.closest('.quiz-q'); if (box.dataset.done) return; box.dataset.done = 1;
    const input = box.querySelector('[data-typed]');
    const norm = s => s.toLowerCase().replace(/[^a-z0-9 ]/g,'').trim();
    const ok = norm(input.value).length > 0 && (norm(input.dataset.typed).includes(norm(input.value)) || norm(input.value).includes(norm(input.dataset.typed)));
    btn.disabled = true; input.disabled = true;
    finish(box, ok, input.dataset.front, input.dataset.typed);
  });
};

/* ---------- planner tasks ---------- */
$('taskForm').addEventListener('submit', e => { e.preventDefault();
  S.tasks.unshift({ id:uid(), text:$('taskText').value.trim(), subject:$('taskSubject').value, due:$('taskDue').value, done:false });
  e.target.reset(); save(); touch(); renderTasks(); renderToday(); });
function renderTasks() {
  $('tasksBox').innerHTML = S.tasks.length ? S.tasks.map(t =>
    `<div class="item"><label style="margin:0"><input type="checkbox" data-task="${t.id}" ${t.done?'checked':''} style="width:auto"> ${t.done?'<s>':''}${esc(t.text)}${t.done?'</s>':''}</label>
     <small>${esc(t.subject)}${t.due ? ' · due ' + esc(t.due) : ''}</small>
     <span class="row-actions"><button class="mini-btn" data-task-del="${t.id}" type="button">Delete</button></span></div>`).join('')
    : 'No tasks yet. Add your first study task.';
  $('tasksBox').querySelectorAll('[data-task]').forEach(cb => cb.onchange = () => {
    const t = S.tasks.find(x => x.id === cb.dataset.task); if (t) { t.done = cb.checked; save(); touch(); renderTasks(); renderToday(); } });
  $('tasksBox').querySelectorAll('[data-task-del]').forEach(b => b.onclick = () => { S.tasks = S.tasks.filter(t => t.id !== b.dataset.taskDel); save(); renderTasks(); renderToday(); });
}

/* ---------- focus timer ---------- */
let timerSeconds = 25*60, timerPreset = 25*60, timerId = null, timerStartedAt = null, timerBase = timerSeconds;
function renderTimer() {
  $('timerDisplay').textContent = String(Math.floor(timerSeconds/60)).padStart(2,'0') + ':' + String(timerSeconds%60).padStart(2,'0');
}
function bankFocus() {
  if (!timerStartedAt) return;
  const elapsed = Math.max(0, Math.floor((Date.now() - timerStartedAt)/1000));
  if (elapsed) {
    S.progress.focusSeconds += elapsed;
    S.activityFocus = S.activityFocus || {};
    S.activityFocus[todayKey()] = (S.activityFocus[todayKey()] || 0) + elapsed;
    const subj = $('focusSubject').value;
    S.subjectFocus[subj] = (S.subjectFocus[subj] || 0) + elapsed;
    touch();
  }
  timerStartedAt = null;
}
function pauseTimer() { bankFocus(); clearInterval(timerId); timerId = null; $('timerStart').textContent = timerSeconds > 0 ? 'Resume' : 'Start again'; renderStats(); renderToday(); renderProgress(); }
document.querySelectorAll('[data-preset]').forEach(b => b.onclick = () => {
  pauseTimer(); timerPreset = Number(b.dataset.preset) * 60; timerSeconds = timerPreset;
  $('timerStart').textContent = 'Start'; renderTimer();
  $('timerStatus').textContent = `${b.dataset.preset}-minute round ready.`;
});
$('timerStart').onclick = () => {
  if (timerId) { pauseTimer(); return; }
  if (timerSeconds <= 0) timerSeconds = timerPreset;
  timerBase = timerSeconds; timerStartedAt = Date.now(); $('timerStart').textContent = 'Pause';
  timerId = setInterval(() => {
    timerSeconds = Math.max(0, timerBase - Math.floor((Date.now() - timerStartedAt)/1000));
    renderTimer();
    if (timerSeconds <= 0) { pauseTimer(); $('timerStart').textContent = 'Start again';
      $('timerStatus').textContent = 'Round complete. Take a short break, then review your due cards.';
      speak('Focus round complete. Take a short break.'); }
  }, 250);
};
$('timerReset').onclick = () => { pauseTimer(); timerSeconds = timerPreset; $('timerStart').textContent = 'Start'; renderTimer(); };

/* ---------- tools ---------- */
$('calcButton').onclick = () => {
  const v = evaluateArithmetic(normalizeMath($('calcInput').value));
  $('calcResult').textContent = v === null ? 'Please enter a valid expression like (48/6)+3^2.' : 'Result: ' + cleanNumber(v);
};
$('pctButton').onclick = () => {
  const a = Number($('pctA').value), b = Number($('pctB').value);
  $('pctResult').textContent = Number.isFinite(a) && Number.isFinite(b) ? `${a}% of ${b} = ${cleanNumber(a/100*b)}` : 'Enter both numbers.';
};
const units = { 'metres (m)':1, 'kilometres (km)':1000, 'centimetres (cm)':0.01, 'millimetres (mm)':0.001, 'miles':1609.344, 'feet':0.3048, 'inches':0.0254,
  'kilograms (kg)':1, 'grams (g)':0.001, 'pounds (lb)':0.453592, 'litres (L)':1, 'millilitres (mL)':0.001 };
const lengthUnits = Object.keys(units).slice(0,7), massUnits = Object.keys(units).slice(7,10), volUnits = Object.keys(units).slice(10);
$('unitFrom').innerHTML = $('unitTo').innerHTML = Object.keys(units).map(u => `<option>${u}</option>`).join('');
$('unitTo').selectedIndex = 1;
$('unitButton').onclick = () => {
  const v = Number($('unitValue').value), from = $('unitFrom').value, to = $('unitTo').value;
  const group = u => lengthUnits.includes(u) ? 'length' : massUnits.includes(u) ? 'mass' : 'volume';
  if (!Number.isFinite(v)) { $('unitResult').textContent = 'Enter a value.'; return; }
  if (group(from) !== group(to)) { $('unitResult').textContent = 'Choose units of the same type (length, mass or volume).'; return; }
  $('unitResult').textContent = `${v} ${from} = ${cleanNumber(v * units[from] / units[to])} ${to}`;
};
$('marksButton').onclick = () => {
  const got = Number($('marksGot').value), total = Number($('marksTotal').value);
  if (!total || got < 0) { $('marksResult').textContent = 'Enter valid marks.'; return; }
  const pct = got/total*100;
  const grade = pct>=90?'A+':pct>=80?'A':pct>=70?'B':pct>=60?'C':pct>=50?'D':pct>=40?'E':'Needs improvement';
  $('marksResult').textContent = `${cleanNumber(pct)}% · Grade ${grade} · Approx CGPA (10-point): ${cleanNumber(Math.min(10, pct/9.5))}`;
};
$('formulaToNote').onclick = () => {
  S.notes.unshift({ id:uid(), title:'Formula sheet', subject:'Mathematics', tags:['formula'],
    body:'Quadratic formula: x = [-b ± √(b²−4ac)] / 2a\nSpeed: distance ÷ time\nSimple interest: P × R × T ÷ 100\nArea of circle: πr²\nPythagoras: a² + b² = c²\nForce: F = ma', at:new Date().toISOString() });
  save(); touch(); renderNotes(); renderStats();
};

/* ---------- progress / history / mistakes ---------- */
function renderProgress() {
  const cells = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date(Date.now() - i*DAY), k = todayKey(d);
    cells.push(`<div class="${S.activity[k] ? 'on' : ''} ${i===0?'today':''}" title="${k}${S.activity[k] ? ' · studied' : ''}"></div>`);
  }
  $('heatmap').innerHTML = cells.join('');
  const subj = Object.entries(S.subjectFocus).sort((a,b) => b[1]-a[1]);
  $('subjectBox').innerHTML = subj.length
    ? subj.map(([s,sec]) => `<div class="item">${esc(s)}<small>${Math.floor(sec/60)} focus minutes</small></div>`).join('')
    : '<div class="item">Focus time by subject will appear here.</div>';
  const badges = [
    ['First steps', S.progress.solved >= 1], ['10 questions studied', S.progress.solved >= 10],
    ['Card collector (20 cards)', S.cards.length >= 20], ['Quiz taker', S.progress.quizzes >= 1],
    ['Sharp mind (80% quiz score)', S.progress.quizTotal >= 10 && S.progress.quizCorrect/S.progress.quizTotal >= .8],
    ['3-day streak', streak() >= 3], ['7-day streak', streak() >= 7],
    ['1 hour of focus', S.progress.focusSeconds >= 3600], ['Note maker (5 notes)', S.notes.length >= 5]
  ];
  $('achieveBox').innerHTML = badges.map(([name, got]) =>
    `<div class="item">${got ? '★' : '☆'} ${esc(name)}<small>${got ? 'Unlocked' : 'Locked'}</small></div>`).join('');
  $('mistakeBox').innerHTML = S.mistakes.length
    ? S.mistakes.slice(0,10).map(m => `<div class="item">${esc(m.front)}<small>Correct: ${esc(m.answer)} · ${esc((m.at||'').slice(0,10))}</small></div>`).join('')
    : 'No mistakes recorded. Quiz errors will appear here for review.';
}
$('clearMistakes').onclick = () => { S.mistakes = []; save(); renderProgress(); };
function renderHistory() {
  $('historyBox').innerHTML = S.history.length
    ? S.history.slice(0,10).map((h,i) => `<button type="button" class="item" data-history="${i}">${esc(h.question.slice(0,90))}<small>${esc(h.subject||'')} · ${esc((h.at||'').slice(0,10))}</small></button>`).join('')
    : 'No history yet.';
  $('historyBox').querySelectorAll('[data-history]').forEach(b => b.onclick = () => {
    $('questionText').value = S.history[Number(b.dataset.history)].question;
    $('workspace').scrollIntoView({ behavior:'smooth' }); $('questionText').focus(); });
}
$('clearHistory').onclick = () => { S.history = []; save(); renderHistory(); };

/* ---------- profile / data ---------- */
function loadProfile() {
  if (!S.profile) return;
  $('profileName').value = S.profile.name || ''; $('profileEmail').value = S.profile.email || ''; $('profileMobile').value = S.profile.mobile || '';
  $('profileStatus').textContent = `Welcome back, ${S.profile.name || 'student'}. Profile saved on this device only.`;
}
$('profileForm').addEventListener('submit', e => { e.preventDefault();
  S.profile = { name:$('profileName').value.trim(), email:$('profileEmail').value.trim(), mobile:$('profileMobile').value.trim() };
  save(); $('profileStatus').textContent = 'Profile saved locally. It is never uploaded.'; });
$('backupData').onclick = () => download('studylens-backup.json', JSON.stringify(S, null, 2), 'application/json');
$('restoreData').addEventListener('change', () => {
  const f = $('restoreData').files?.[0]; if (!f) return;
  const r = new FileReader();
  r.onload = () => { try {
      const data = JSON.parse(String(r.result));
      if (!data || typeof data !== 'object' || !Array.isArray(data.cards)) throw new Error('bad');
      S = Object.assign(blank(), data); save(); renderAll();
      $('profileStatus').textContent = 'Backup restored successfully.';
    } catch { $('profileStatus').textContent = 'That file is not a valid StudyLens backup.'; } };
  r.readAsText(f);
});
$('deleteAll').onclick = () => {
  if (!confirm('Delete ALL StudyLens data on this device? This cannot be undone.')) return;
  localStorage.removeItem(KEY);
  ['studylens.profile','studylens.notes','studylens.flashcards','studylens.history','studylens.progress'].forEach(k => localStorage.removeItem(k));
  S = blank(); S.seeded = true; save(); renderAll();
  $('profileStatus').textContent = 'All StudyLens data deleted from this device.';
};

/* ---------- PWA ---------- */
let installPrompt = null;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installPrompt = e; $('installApp').hidden = false; });
$('installApp').onclick = async () => { if (installPrompt) { installPrompt.prompt(); await installPrompt.userChoice; installPrompt = null; $('installApp').hidden = true; } };
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

function renderAll() { renderStats(); renderToday(); renderNotes(); renderCards(); renderTasks(); renderHistory(); renderProgress(); loadProfile(); renderTimer(); }
window.addEventListener('beforeunload', () => { stopCamera(false); bankFocus(); });
renderAll();
})();
