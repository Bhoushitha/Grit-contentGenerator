// syllabus.js — Syllabus parsing and topic chip rendering

let syllabusData = {};
let selectedTopics = new Set();

async function loadSyllabus() {
  const text = document.getElementById('syllabusText').value.trim();
  if (!text) return showError('Please paste the syllabus first.');
  const btn = document.getElementById('loadSyllabusBtn');
  btn.disabled = true;
  btn.textContent = 'Parsing…';

  const prompt = `Parse this syllabus and extract only the main topic names and their subtopics.

IMPORTANT: Return ONLY raw JSON. No markdown. No backticks. No explanation. Start with { end with }

Format exactly:
{"topics":[{"name":"DBMS","subtopics":["SQL Sub-queries","CTE","Triggers","Normalization","Concurrency Control","Deadlocks","B+ Tree Index","Bitmap Index","Query Optimizer","Join Algorithms"]},{"name":"Computer Networks","subtopics":["CDN","Proxy","Reverse Proxy","VPN","SSL/TLS","HTTP versions","WebSockets","CORS"]}]}

Syllabus:
${text}`;

  try {
    const raw = await callAPI(prompt, 1500);
    const parsed = extractJSON(raw);
    syllabusData = {};
    (parsed.topics || []).forEach(t => { syllabusData[t.name] = t.subtopics || []; });
    selectedTopics = new Set();
    renderTopicChips();
    document.getElementById('generateSection').classList.remove('hidden');
    document.getElementById('generateSection').scrollIntoView({ behavior: 'smooth' });
    btn.textContent = '✓ Loaded — Re-load';
  } catch(e) {
    showError('Failed to parse syllabus: ' + e.message);
    btn.textContent = '📖 Load Syllabus Topics';
  }
  btn.disabled = false;
}

function renderTopicChips() {
  const el = document.getElementById('topicChips');
  el.innerHTML = Object.keys(syllabusData).map(t =>
    `<span class="topic-chip ${selectedTopics.has(t) ? 'active' : ''}" onclick="toggleTopic('${t.replace(/'/g, "\\'")}')">${t}</span>`
  ).join('');
  const hint = document.getElementById('topicHint');
  hint.textContent = selectedTopics.size === 0
    ? 'No topic selected — all topics will be used'
    : selectedTopics.size + ' topic(s) selected: ' + [...selectedTopics].join(', ');
}

function toggleTopic(t) {
  if (selectedTopics.has(t)) selectedTopics.delete(t);
  else selectedTopics.add(t);
  renderTopicChips();
}