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
  activity:{}, subjectFocus:{}, seeded:false, theme:'light', packsAdded:[], interviewPractised:{}, interviewTotal:0 });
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
    body:'Welcome to StudyLens notes. Edit or delete this note anytime.\nTip: lines like “Term: definition” become flashcards with one tap.\nPhotosynthesis: process by which plants make food using sunlight.\nMitochondria: powerhouse of the cell.', at:new Date().toISOString() }];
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
document.querySelectorAll('[data-practice]').forEach(b => b.onclick = () => {
  $('questionText').value = b.dataset.practice;
  if (/photosynthesis/i.test(b.dataset.practice)) $('subject').value = 'Science';
  if (/html/i.test(b.dataset.practice)) $('subject').value = 'Computer Science';
  explain(); $('workspace').scrollIntoView({ behavior:'smooth' });
});
$('practiceQuestion').onclick = () => { $('questionText').value = 'Solve x² + 5x + 6 = 0'; $('subject').value = 'Mathematics'; explain(); $('workspace').scrollIntoView({ behavior:'smooth' }); };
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
    let m = l.match(/^Q[:.)]\s*(.+?)\s+A[:.)]\s*(.+)$/i) || l.match(/^\*\*(.+?)\*\*\s*[:\-–=]\s*(.+)$/) || l.match(/^#{1,3}\s+(.+?)\s*[:\-–]\s*(.+)$/) || l.match(/^(.{2,80}?)\s*[:\-–=]\s+(.{2,})$/);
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
    ['1 hour of focus', S.progress.focusSeconds >= 3600], ['Note maker (5 notes)', S.notes.length >= 5], ['Semester pack starter', (S.packsAdded||[]).length >= 1], ['All 4 semester packs', (S.packsAdded||[]).length >= 4], ['Interview practice (5 answers)', (S.interviewTotal||0) >= 5], ['Interview pro (25 answers)', (S.interviewTotal||0) >= 25]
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


/* ---------- v3 upgrade: semester packs, interview, search, theme, share ---------- */
S.packsAdded = Array.isArray(S.packsAdded) ? S.packsAdded : [];
S.interviewPractised = S.interviewPractised && typeof S.interviewPractised === 'object' ? S.interviewPractised : {};
S.interviewTotal = Number(S.interviewTotal) || 0;
const PACKS = {
 'Machine Learning': { icon:'ML', desc:'Types, regression, classification, overfitting and evaluation.', cards:[
  ['What is machine learning?','Machine learning lets computers learn patterns from data and make predictions without explicit rules for every case.'],
  ['Supervised vs unsupervised learning?','Supervised learning uses labelled data (input + correct output). Unsupervised learning finds patterns in unlabelled data, like clustering.'],
  ['Regression vs classification?','Regression predicts a continuous number (price, marks). Classification predicts a category (spam / not spam).'],
  ['What is overfitting?','Overfitting is when a model memorises training data and performs poorly on new data. Fix with more data, simpler models, regularisation and cross-validation.'],
  ['Train / test split — why?','Training data teaches the model; separate test data checks how well it generalises to unseen examples.'],
  ['What is a confusion matrix?','A table of true/false positives and negatives used to evaluate classification: TP, FP, TN, FN.'],
  ['Precision vs recall?','Precision = TP/(TP+FP): of predicted positives, how many were right. Recall = TP/(TP+FN): of real positives, how many were found.'],
  ['What is clustering?','Grouping similar data points together without labels, e.g. K-Means groups customers by behaviour.'],
  ['Decision tree — basic idea?','A decision tree asks yes/no questions on features, splitting data until leaves give a prediction. Easy to explain, can overfit.'],
  ['What is cross-validation?','Splitting data into k folds, training on k-1 and testing on the remaining fold in rotation, to get a reliable performance estimate.']]},
 'ISS': { icon:'ISS', desc:'CIA triad, threats, cryptography, authentication and web security.', cards:[
  ['What is the CIA triad?','Confidentiality (only authorised access), Integrity (data unchanged), Availability (systems accessible when needed).'],
  ['Authentication vs authorisation?','Authentication proves who you are (login). Authorisation decides what you are allowed to do (permissions).'],
  ['What is phishing?','A fake message or website that tricks users into revealing passwords or money details. Check sender, URL and urgency.'],
  ['Symmetric vs asymmetric encryption?','Symmetric uses one shared key (fast, e.g. AES). Asymmetric uses public + private keys (e.g. RSA), good for key exchange and signatures.'],
  ['Hashing vs encryption?','Hashing is one-way (password storage, integrity). Encryption is reversible with a key (confidentiality).'],
  ['What is SQL injection?','Attacker inserts SQL through input fields to read or change the database. Prevent with parameterised queries.'],
  ['What is XSS?','Cross-site scripting: attacker injects JavaScript into a page viewed by others. Prevent by escaping output and using CSP.'],
  ['What does HTTPS give you?','TLS encryption, server authentication via certificate, and integrity — data cannot be read or changed in transit.'],
  ['What is a firewall?','A security barrier that filters network traffic by rules, allowing trusted traffic and blocking the rest.'],
  ['Why use MFA / 2FA?','Multi-factor authentication needs two proofs (password + OTP/app), so a stolen password alone is not enough.']]},
 'Cloud Computing': { icon:'Cloud', desc:'IaaS/PaaS/SaaS, deployment models, virtualisation and scaling.', cards:[
  ['What is cloud computing?','Delivering computing services — servers, storage, databases, software — over the internet, on demand and pay-as-you-go.'],
  ['IaaS vs PaaS vs SaaS?','IaaS rents infrastructure (VMs). PaaS gives a platform to deploy apps. SaaS is ready software used in the browser, like Gmail.'],
  ['Public vs private vs hybrid cloud?','Public cloud is shared (AWS, Azure). Private cloud is for one organisation. Hybrid combines both.'],
  ['What is virtualisation?','Running multiple virtual machines on one physical server using a hypervisor, sharing CPU, memory and storage.'],
  ['Scaling up vs scaling out?','Scale up = bigger machine (vertical). Scale out = more machines (horizontal), better for large traffic.'],
  ['What is elasticity?','Automatically adding resources when demand rises and removing them when it falls, so you pay only for what you use.'],
  ['What is a load balancer?','It distributes incoming traffic across multiple servers so no single server is overloaded.'],
  ['Object storage vs block storage?','Object storage stores files as objects with metadata (S3). Block storage is disk-like volumes attached to VMs.'],
  ['What is serverless?','You deploy functions; the cloud runs and scales them per request (e.g. AWS Lambda). No server management.'],
  ['Shared responsibility model?','Cloud provider secures the infrastructure; the customer secures their data, access and configuration.']]},
 'Big Data Analytics': { icon:'BDA', desc:'5 Vs, Hadoop, Spark, MapReduce and the analytics lifecycle.', cards:[
  ['What are the 5 Vs of Big Data?','Volume (size), Velocity (speed), Variety (types), Veracity (trust/quality), Value (useful insight).'],
  ['What is Hadoop?','An open-source framework for storing and processing huge data across clusters: HDFS for storage, MapReduce/YARN for processing.'],
  ['What is HDFS?','Hadoop Distributed File System: splits files into blocks, replicates them across nodes for fault tolerance.'],
  ['MapReduce in simple words?','Map processes data in parallel into key-value pairs; Reduce combines them into the final result, e.g. word count.'],
  ['Hadoop vs Spark?','Spark processes data in memory, so it is much faster for iterative work; Hadoop MapReduce writes to disk between steps.'],
  ['Structured vs unstructured data?','Structured fits tables (SQL). Unstructured is text, images, video. Semi-structured is JSON/XML.'],
  ['What is data cleaning?','Fixing missing values, duplicates, wrong formats and outliers before analysis, so results are trustworthy.'],
  ['Batch vs stream processing?','Batch processes stored data in chunks (daily reports). Stream processes data live as it arrives (fraud alerts).'],
  ['What is NoSQL?','Databases for flexible, large-scale data: document (MongoDB), key-value, column-family and graph stores.'],
  ['Big Data analytics lifecycle?','Discovery, data preparation, model planning, model building, communicate results, operationalise.']]}
};
function renderPacks() {
  $('packGrid').innerHTML = Object.entries(PACKS).map(([name, pack]) => {
    const added = S.packsAdded.includes(name);
    return `<section class="panel" aria-label="${esc(name)} pack"><div class="panel-head"><h3>${esc(name)}</h3><span class="badge ${added ? '' : 'neutral'}">${added ? 'Added' : '10 cards'}</span></div>
      <p class="muted">${esc(pack.desc)}</p>
      <div class="button-row wrap"><button class="button ${added ? '' : 'primary'}" data-pack="${esc(name)}" type="button">${added ? 'Add again (no duplicates)' : 'Add pack'}</button>
      <button class="button" data-pack-listen="${esc(name)}" type="button">Listen</button></div></section>`;
  }).join('');
  $('packGrid').querySelectorAll('[data-pack]').forEach(b => b.onclick = () => addPack(b.dataset.pack));
  $('packGrid').querySelectorAll('[data-pack-listen]').forEach(b => b.onclick = () => {
    const pack = PACKS[b.dataset.packListen];
    speak(b.dataset.packListen + '. ' + pack.cards.map(c => c[0] + ' ' + c[1]).join(' '));
  });
}
function addPack(name) {
  const pack = PACKS[name]; if (!pack) return 0;
  const have = new Set(S.cards.map(c => c.front.toLowerCase()));
  const fresh = pack.cards.filter(c => !have.has(c[0].toLowerCase())).map(c => newCard(c[0], c[1], name));
  S.cards.unshift(...fresh);
  if (!S.notes.some(n => n.title === name + ' revision pack')) {
    S.notes.unshift({ id:uid(), title:name + ' revision pack', subject:name, tags:['semester','revision'],
      body:pack.cards.map(c => c[0] + ': ' + c[1]).join('\n'), at:new Date().toISOString() });
  }
  if (!S.packsAdded.includes(name)) S.packsAdded.push(name);
  save(); touch(); renderPacks(); renderCards(); renderNotes(); renderStats(); renderToday(); renderProgress();
  $('packStatus').textContent = fresh.length ? `${name}: added ${fresh.length} flashcards + revision note. Quiz subject: ${name}.` : `${name} pack already in your deck — no duplicates added.`;
  return fresh.length;
}
$('addAllPacks').onclick = () => { let n = 0; Object.keys(PACKS).forEach(k => { n += addPack(k); });
  $('packStatus').textContent = `All 4 semester packs ready. ${n} new flashcards added. Now take a quiz or review due cards.`; };
$('printPacks').onclick = () => { $('noteSearch').value = 'revision pack'; renderNotes(); window.print(); };

const INTERVIEW = [
 ['What is HTTP?','HTTP is the protocol browsers and servers use to exchange web pages and data. The client sends a request, the server sends a response with a status code like 200 or 404.'],
 ['What is a REST API?','A REST API lets apps communicate over HTTP using resources and methods: GET to read, POST to create, PUT/PATCH to update, DELETE to remove.'],
 ['What is JSX?','JSX is a syntax extension in React that lets you write HTML-like code inside JavaScript. It compiles to JavaScript function calls.'],
 ['HTML vs CSS vs JavaScript?','HTML gives structure, CSS gives style and layout, JavaScript gives behaviour and interactivity.'],
 ['What is state in React?','State is data inside a component that can change over time. When state changes, React re-renders the UI to match.'],
 ['Props vs state?','Props are passed from a parent and are read-only. State is owned by the component and can be updated with its setter.'],
 ['What is Flutter?','Flutter is Google UI toolkit to build Android, iOS and web apps from one Dart codebase with fast, native-looking widgets.'],
 ['Stateless vs Stateful widget?','Stateless widgets never change after build. Stateful widgets hold mutable state and rebuild when setState is called.'],
 ['What is Firebase?','Firebase is Google backend platform: authentication, Firestore database, hosting and storage, so apps need no custom server to start.'],
 ['SQL vs NoSQL?','SQL stores structured tables with relations and strict schema. NoSQL stores flexible documents or key-values and scales horizontally easily.'],
 ['What is a primary key?','A primary key uniquely identifies each row in a table. It cannot be null or duplicate.'],
 ['GET vs POST?','GET reads data and shows parameters in the URL. POST sends data in the request body, usually to create or submit.'],
 ['What is Git?','Git is version control: it tracks code changes, branches for features, and merges work safely. GitHub hosts repositories online.'],
 ['What are the four pillars of OOP?','Encapsulation, Abstraction, Inheritance and Polymorphism.'],
 ['Class vs object?','A class is a blueprint. An object is a real instance created from that class with its own data.'],
 ['Array vs linked list?','Arrays give fast index access but fixed size and costly middle inserts. Linked lists grow dynamically but access is sequential.'],
 ['Stack vs queue?','Stack is LIFO — last in, first out. Queue is FIFO — first in, first out.'],
 ['What is an API key and how do you protect it?','An API key identifies your app to a service. Keep secret keys on the server, never in frontend code or public GitHub repos.'],
 ['How do you secure a website?','HTTPS, strong passwords with hashing, input validation, parameterised queries, security headers, 2FA and regular updates.'],
 ['What is responsive design?','Design that adapts to phone, tablet and desktop using flexible layouts and media queries, with no horizontal scrolling.'],
 ['What is SEO?','SEO helps search engines crawl, understand and rank pages: good content, titles, meta descriptions, sitemap and fast mobile pages.'],
 ['Tell me about yourself.','I am Nikith Padmanabhuni, B.Tech CSE student at PACE Ongole, graduating 2028. I build websites and Flutter apps with AI, with 12 live websites including 10K+ AI Models and RepoMitra, and 15 certifications including HP LIFE AI, Tata (Forage) and IIT Bombay.'],
 ['Tell me about your best project.','StudyLens is my free all-in-one study app: camera OCR, flashcards with spaced repetition, quizzes, planner and focus timer, working offline as a PWA.'],
 ['Why should we hire you?','I ship complete working products, learn fast, and I am available evenings and weekends with college. My live websites prove my work.'],
 ['What is async / await?','Async-await writes asynchronous code in a clean, sequential style. Await pauses that function until a promise resolves, without blocking the page.'],
 ['localStorage vs database?','localStorage stores small data in the browser on one device. A database stores shared, structured data on a server for all users.'],
 ['What is a component?','A component is a reusable piece of UI with its own logic and styling, like a button, card or navbar.'],
 ['How does login work in your apps?','User signs up, password is hashed or handled by Firebase Auth, a session token is issued, and protected pages check that token.'],
 ['What is debugging?','Finding and fixing errors step by step: reproduce, read the error, check inputs, isolate the code, fix, then re-test.'],
 ['What is cloud hosting?','Deploying a website on cloud servers like Vercel or Firebase so anyone can open it from a public URL, with scaling handled for you.']
];
let interviewSet = [], interviewOffset = 0;
function dailyInterview() {
  const day = Math.floor(Date.now() / DAY);
  const start = ((day * 5 + interviewOffset) % INTERVIEW.length + INTERVIEW.length) % INTERVIEW.length;
  interviewSet = Array.from({ length:5 }, (_, i) => INTERVIEW[(start + i) % INTERVIEW.length]);
  const done = S.interviewPractised[todayKey()] || [];
  $('interviewBadge').textContent = `${done.length} / 5 practised today`;
  $('interviewBox').innerHTML = interviewSet.map(([q, a], i) => {
    const practised = done.includes(q);
    return `<div class="item"><strong>Q${i+1}. ${esc(q)}</strong>
      <div class="answer-slot" hidden><small>Simple answer</small>${esc(a)}</div>
      <span class="row-actions"><button class="mini-btn" data-int-show="${i}" type="button">Show answer</button>
      <button class="mini-btn" data-int-listen="${i}" type="button">Listen</button>
      <button class="mini-btn" data-int-done="${i}" type="button">${practised ? 'Practised ✓' : 'I practised aloud'}</button></span></div>`;
  }).join('');
  $('interviewBox').querySelectorAll('[data-int-show]').forEach(b => b.onclick = () => {
    const slot = b.closest('.item').querySelector('.answer-slot');
    slot.hidden = !slot.hidden; b.textContent = slot.hidden ? 'Show answer' : 'Hide answer';
  });
  $('interviewBox').querySelectorAll('[data-int-listen]').forEach(b => b.onclick = () => {
    const [q, a] = interviewSet[Number(b.dataset.intListen)]; speak(q + ' ' + a);
  });
  $('interviewBox').querySelectorAll('[data-int-done]').forEach(b => b.onclick = () => {
    const q = interviewSet[Number(b.dataset.intDone)][0];
    const list = S.interviewPractised[todayKey()] || (S.interviewPractised[todayKey()] = []);
    if (!list.includes(q)) { list.push(q); S.interviewTotal++; save(); touch(); renderProgress(); }
    dailyInterview();
    $('interviewStatus').textContent = list.length >= 5 ? 'All 5 done today. Great consistency, Sir!' : `${list.length} of 5 practised. Keep speaking aloud.`;
  });
}
$('interviewShuffle').onclick = () => { interviewOffset += 5; dailyInterview(); $('interviewStatus').textContent = 'New 5 questions ready.'; };
$('interviewListen').onclick = () => speak(interviewSet.map(([q,a]) => q + ' ' + a).join(' '));
$('interviewToCards').onclick = () => {
  const have = new Set(S.cards.map(c => c.front.toLowerCase()));
  const fresh = interviewSet.filter(([q]) => !have.has(q.toLowerCase())).map(([q,a]) => newCard(q, a, 'Interview'));
  S.cards.unshift(...fresh); save(); touch(); renderCards(); renderStats(); renderToday();
  $('interviewStatus').textContent = fresh.length ? `Saved ${fresh.length} interview flashcards.` : 'These 5 are already in your flashcards.';
};

/* global search */
$('globalSearch').addEventListener('input', () => {
  const q = $('globalSearch').value.trim().toLowerCase();
  if (q.length < 2) { $('globalResults').innerHTML = '<div class="item">Type at least 2 letters to search notes, cards, tasks and history.</div>'; return; }
  const hits = [];
  S.notes.forEach(n => { if ((n.title+' '+n.body).toLowerCase().includes(q)) hits.push(['Note', n.title, '#notes']); });
  S.cards.forEach(c => { if ((c.front+' '+c.back).toLowerCase().includes(q)) hits.push(['Flashcard · '+c.subject, c.front, '#flashcards']); });
  S.tasks.forEach(t => { if (t.text.toLowerCase().includes(q)) hits.push(['Task', t.text, '#planner']); });
  S.history.forEach(hx => { if ((hx.question||'').toLowerCase().includes(q)) hits.push(['History', hx.question, '#workspace']); });
  Object.entries(PACKS).forEach(([name, pack]) => pack.cards.forEach(c => {
    if ((c[0]+' '+c[1]).toLowerCase().includes(q)) hits.push(['Pack · '+name, c[0], '#packs']); }));
  INTERVIEW.forEach(([qq]) => { if (qq.toLowerCase().includes(q)) hits.push(['Interview', qq, '#interview']); });
  $('globalResults').innerHTML = hits.length
    ? hits.slice(0,12).map(([kind, text, href]) => `<a class="item" href="${href}"><strong>${esc(kind)}</strong><small>${esc(String(text).slice(0,120))}</small></a>`).join('')
    : '<div class="item">No matches in your material yet. Try another word, or add a semester pack.</div>';
});

/* theme */
function applyTheme() {
  const dark = S.theme === 'dark';
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  $('themeToggle').textContent = dark ? 'Light mode' : 'Dark mode';
  $('themeToggle').setAttribute('aria-pressed', String(dark));
}
$('themeToggle').onclick = () => { S.theme = S.theme === 'dark' ? 'light' : 'dark'; save(); applyTheme(); };

/* share progress */
function progressText() {
  return `My StudyLens progress: ${streak()} day streak, ${S.cards.length} flashcards, ${S.notes.length} notes, ${Math.floor(S.progress.focusSeconds/60)} focus minutes, ${S.progress.quizzes} quizzes. Free study app by Nikith Padmanabhuni: https://study-lens-nikith.vercel.app/`;
}
$('shareProgress').onclick = async () => {
  const text = progressText();
  try {
    if (navigator.share) { await navigator.share({ title:'My StudyLens progress', text }); $('shareStatus').textContent = 'Shared.'; }
    else { await navigator.clipboard.writeText(text); $('shareStatus').textContent = 'Progress copied — paste it anywhere to share.'; }
  } catch { $('shareStatus').textContent = 'Sharing cancelled.'; }
};
$('downloadProgressCard').onclick = () => {
  const cv = document.createElement('canvas'); cv.width = 1080; cv.height = 1080;
  const x = cv.getContext('2d');
  x.fillStyle = '#10243e'; x.fillRect(0,0,1080,1080);
  x.fillStyle = '#ffb454'; x.fillRect(0,980,1080,100);
  x.fillStyle = '#ffffff'; x.font = 'bold 72px system-ui'; x.fillText('StudyLens', 70, 150);
  x.font = '40px system-ui'; x.fillStyle = '#2dd4bf'; x.fillText('My study progress', 70, 220);
  x.fillStyle = '#ffffff'; x.font = 'bold 54px system-ui';
  const rows = [[streak()+' day','streak'],[S.cards.length+'','flashcards'],[S.notes.length+'','notes'],
    [Math.floor(S.progress.focusSeconds/60)+' min','focus time'],[S.progress.quizzes+'','quizzes done'],[(S.interviewTotal||0)+'','interview answers']];
  rows.forEach((r,i) => { const y = 340 + i*105; x.fillText(r[0], 70, y); x.font = '40px system-ui'; x.fillStyle = '#c9d8ea'; x.fillText(r[1], 430, y); x.font = 'bold 54px system-ui'; x.fillStyle = '#ffffff'; });
  x.fillStyle = '#10243e'; x.font = 'bold 38px system-ui'; x.fillText('made by nikith padmanabhuni', 70, 1045);
  cv.toBlob(b => { const url = URL.createObjectURL(b); const a = document.createElement('a');
    a.href = url; a.download = 'studylens-progress.png'; a.click(); setTimeout(() => URL.revokeObjectURL(url), 2000); });
  $('shareStatus').textContent = 'Progress card downloaded.';
};

function renderAll() { renderStats(); renderToday(); renderNotes(); renderCards(); renderTasks(); renderHistory(); renderProgress(); loadProfile(); renderTimer(); renderPacks(); dailyInterview(); applyTheme(); }
window.addEventListener('beforeunload', () => { stopCamera(false); bankFocus(); });
renderAll();
})();
