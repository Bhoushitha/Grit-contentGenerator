// generator.js — Prompt building, question generation, rendering, card actions

let allGenerated = [];
let readSet = new Set();

function buildPrompt(qtype, difficulty, style, count, topicsToUse, subsToUse, existingQs) {
  const styleGuide = {
    varied:     'Mix: definitions, comparisons, output prediction, scenario-based, edge cases',
    definition: '"What is X", correct definition identification',
    comparison: '"X vs Y", "difference between A and B", "when to use X over Y"',
    output:     '"What happens when...", predict behavior or output',
    scenario:   'Engineering/developer scenario — pick best action or solution',
    tricky:     'Misconceptions, edge cases, subtle differences, trap options'
  }[style];

  const typeGuide = qtype === 'Both'
    ? 'Alternate between MCQ (theory) and Situational (scenario) questions'
    : qtype === 'MCQ'
      ? 'All Theory MCQ — definitions, comparisons, output prediction'
      : 'All Situational — real engineering scenarios, pick best action';

  const diffGuide = {
    Easy:     'Easy — straightforward definitions and basic concepts, suitable for beginners',
    Medium:   'Medium — requires understanding, some application of concepts',
    Advanced: 'Advanced (L2) — deep understanding, edge cases, system-level thinking',
    Mixed:    'Mixed — vary difficulty across questions (Easy, Medium, Advanced)'
  }[difficulty];

  return `You are a CS assessment question creator.

Topics to cover: ${topicsToUse.join(', ')}
Subtopics available: ${subsToUse.slice(0, 20).join(', ')}
Type: ${typeGuide}
Difficulty: ${diffGuide}
Style: ${styleGuide}
Count: Generate exactly ${count} questions

Existing questions — DO NOT repeat same framing or concept:
${existingQs.slice(0, 4000)}

Rules:
- Exactly 4 options (A B C D), exactly one correct
- Wrong options must be plausible — never obviously silly
- Explanation: 2 sentences — why correct answer is right
- Spread questions across different subtopics
- "topic" field must be EXACTLY one of: ${topicsToUse.join(' | ')}
- "subtopic" field must be a specific subtopic from the syllabus (not generic)
- "difficulty" field must be exactly one of: Easy, Medium, Advanced
- "type" field must be exactly: MCQ or Situational

CRITICAL OUTPUT RULE:
- Respond with ONLY a JSON array
- Start with [ and end with ]
- No markdown, no backticks, no text before or after the array
- No trailing commas inside objects or arrays
- All strings use double quotes only

Exact format:
[{"question":"...","optionA":"...","optionB":"...","optionC":"...","optionD":"...","key":"A","explanation":"...","type":"MCQ","topic":"DBMS","subtopic":"SQL Triggers","difficulty":"Advanced"}]`;
}

async function generateQuestions() {
  if (!document.getElementById('apiKey').value.trim()) return showError('Enter your API key first.');

  const qtype      = document.getElementById('qtype').value;
  const difficulty = document.getElementById('difficulty').value;
  const style      = document.getElementById('style').value;
  const count      = Math.min(10, Math.max(1, parseInt(document.getElementById('qcount').value) || 5));

  const topicsToUse = selectedTopics.size > 0 ? [...selectedTopics] : Object.keys(syllabusData);
  const subsToUse   = topicsToUse.flatMap(t => syllabusData[t] || []);
  const existingQs  = csvData.map(r => r['Question Content'] || '').filter(Boolean).join(' | ');

  const btn = document.getElementById('genBtn');
  btn.disabled = true;
  document.getElementById('statusBar').classList.remove('hidden');
  document.getElementById('retryBar').classList.add('hidden');
  document.getElementById('statusText').textContent = `Generating ${count} question(s) on: ${topicsToUse.join(', ')}…`;

  const MAX_RETRIES = 3;
  let lastError = null;
  let questions  = null;

  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      if (attempt > 1) {
        document.getElementById('statusBar').classList.add('hidden');
        document.getElementById('retryBar').classList.remove('hidden');
        document.getElementById('retryText').textContent = `Attempt ${attempt}/${MAX_RETRIES} — Retrying…`;
        await new Promise(r => setTimeout(r, 1200));
      }
      const prompt = buildPrompt(qtype, difficulty, style, count, topicsToUse, subsToUse, existingQs);
      const raw    = await callAPI(prompt, 3500);
      const parsed = extractJSON(raw);
      questions    = validateQuestions(parsed);
      lastError    = null;
      break;
    } catch(e) {
      lastError = e;
      console.warn('Attempt ' + attempt + ' failed:', e.message);
    }
  }

  document.getElementById('statusBar').classList.add('hidden');
  document.getElementById('retryBar').classList.add('hidden');
  btn.disabled = false;

  if (!questions || questions.length === 0) {
    showError('Failed after ' + MAX_RETRIES + ' attempts: ' + (lastError?.message || 'Unknown error') + '. Try reducing count or changing topic.');
    return;
  }

  const offset = allGenerated.length;
  allGenerated = [...allGenerated, ...questions];
  renderQuestions(questions, offset);
  document.getElementById('exportRow').classList.remove('hidden');
  document.getElementById('questionsContainer').scrollIntoView({ behavior: 'smooth' });
}

function diffBadge(d) {
  const map = { Easy: 'b-easy', Medium: 'b-medium', Advanced: 'b-advanced', Mixed: 'b-mixed' };
  const cls = map[(d || '').trim()] || 'b-medium';
  return `<span class="badge ${cls}">${d || 'Advanced'}</span>`;
}

function renderQuestions(questions, offset) {
  const container = document.getElementById('questionsContainer');
  if (offset === 0) container.innerHTML = '';

  questions.forEach((q, i) => {
    const idx = offset + i;
    const optsHtml = ['A','B','C','D'].map(l =>
      `<div class="opt ${q.key === l ? 'correct' : ''}"><span class="opt-lbl">${l}.</span><span>${q['option' + l] || ''}</span></div>`
    ).join('');
    const typeBadge = (q.type || '').toLowerCase().includes('sit')
      ? '<span class="badge b-sit">Situational</span>'
      : '<span class="badge b-mcq">MCQ</span>';

    const div = document.createElement('div');
    div.className = 'q-card';
    div.id = 'qcard-' + idx;
    div.innerHTML = `
      <div class="q-meta">
        <span class="q-num">Q${idx + 1}</span>
        ${typeBadge}
        <span class="badge b-topic">${q.topic}</span>
        <span class="badge b-sub">${q.subtopic}</span>
        ${diffBadge(q.difficulty)}
      </div>
      <div class="q-text">${q.question}</div>
      <div class="opts">${optsHtml}</div>
      <div class="expl"><div class="expl-title">Explanation</div>${q.explanation}</div>
      <div class="card-actions">
        <button class="read-btn" id="readbtn-${idx}" onclick="markRead(${idx})">✓ Mark as Read</button>
        <button class="del-btn" onclick="deleteQuestion(${idx})">🗑 Delete</button>
        <span class="read-counter" id="readcounter-${idx}"></span>
      </div>`;
    container.appendChild(div);
  });
  updateReadCounter();
}

function markRead(idx) {
  const card = document.getElementById('qcard-' + idx);
  const btn  = document.getElementById('readbtn-' + idx);
  if (readSet.has(idx)) {
    readSet.delete(idx);
    card.classList.remove('read');
    btn.classList.remove('marked');
    btn.textContent = '✓ Mark as Read';
  } else {
    readSet.add(idx);
    card.classList.add('read');
    btn.classList.add('marked');
    btn.textContent = '✓ Read';
  }
  updateReadCounter();
}

function deleteQuestion(idx) {
  const card = document.getElementById('qcard-' + idx);
  if (!card) return;
  allGenerated[idx] = null;
  readSet.delete(idx);
  card.style.transition = 'opacity 0.2s, transform 0.2s';
  card.style.opacity = '0';
  card.style.transform = 'translateX(20px)';
  setTimeout(() => { card.remove(); updateReadCounter(); }, 220);
}

function updateReadCounter() {
  const total  = allGenerated.filter(Boolean).length;
  const read   = readSet.size;
  document.querySelectorAll('[id^="readcounter-"]').forEach(el => {
    el.textContent = read + ' of ' + total + ' read';
  });
}

function clearQs() {
  if (!allGenerated.filter(Boolean).length) return;
  if (!confirm('Clear all generated questions?')) return;
  allGenerated = [];
  readSet = new Set();
  document.getElementById('questionsContainer').innerHTML = '';
  document.getElementById('exportRow').classList.add('hidden');
}