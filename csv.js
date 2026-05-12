// csv.js — CSV upload, parsing, and export

let csvData = [];

function handleCSV(e) {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = ev => {
    const lines = ev.target.result.split('\n').filter(l => l.trim());
    const headers = parseCSVLine(lines[0]);
    csvData = lines.slice(1).map(l => {
      const vals = parseCSVLine(l);
      const obj = {};
      headers.forEach((h, i) => obj[h.trim()] = (vals[i] || '').trim());
      return obj;
    }).filter(r => Object.values(r).some(v => v));

    const topics = new Set(csvData.map(r => r['Question Topic']).filter(Boolean));
    const subs   = new Set(csvData.map(r => r['Question Subtopic']).filter(Boolean));

    document.getElementById('statTotal').textContent  = csvData.length;
    document.getElementById('statTopics').textContent = topics.size;
    document.getElementById('statSubs').textContent   = subs.size;
    document.getElementById('statsRow').style.display = 'grid';
    document.getElementById('csvDoneText').textContent = '✓ ' + file.name + ' (' + csvData.length + ' questions loaded)';
    document.getElementById('csvDoneText').classList.remove('hidden');
    document.getElementById('csvDrop').classList.add('done');
  };
  reader.readAsText(file);
}

function parseCSVLine(line) {
  const result = [];
  let cur = '', inQ = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"') {
      if (inQ && line[i + 1] === '"') { cur += '"'; i++; }
      else { inQ = !inQ; }
    } else if (c === ',' && !inQ) { result.push(cur); cur = ''; }
    else { cur += c; }
  }
  result.push(cur);
  return result;
}

function exportCSV() {
  const active = allGenerated.filter(Boolean);
  if (!active.length) return alert('No questions to export.');
  const headers = ['Question','OptionA','OptionB','OptionC','OptionD','Key','Explanation','Type','Topic','Subtopic','Difficulty'];
  const rows = active.map(q =>
    ['question','optionA','optionB','optionC','optionD','key','explanation','type','topic','subtopic','difficulty']
      .map(k => `"${(q[k] || '').replace(/"/g, '""')}"`)
      .join(',')
  );
  const blob = new Blob([[headers.join(','), ...rows].join('\n')], { type: 'text/csv' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'questions_' + new Date().toISOString().slice(0, 10) + '.csv';
  a.click();
}

function copyAll() {
  const active = allGenerated.filter(Boolean);
  if (!active.length) return alert('No questions to copy.');
  const text = active.map((q, i) =>
    `Q${i + 1} [${q.type}] [${q.difficulty}] ${q.topic} > ${q.subtopic}\n${q.question}\nA. ${q.optionA}\nB. ${q.optionB}\nC. ${q.optionC}\nD. ${q.optionD}\nAnswer: ${q.key}\nExplanation: ${q.explanation}`
  ).join('\n\n---\n\n');
  navigator.clipboard.writeText(text)
    .then(() => alert('Copied ' + active.length + ' questions!'))
    .catch(() => alert('Copy failed — use Export CSV instead.'));
}