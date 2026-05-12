// api.js — Anthropic API call + JSON extraction + validation

async function callAPI(prompt, maxTokens) {
  const key = document.getElementById('apiKey').value.trim();
  if (!key) throw new Error('Please enter your Anthropic API key first.');
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': key,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true'
    },
    body: JSON.stringify({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: maxTokens || 3000,
      messages: [{ role: 'user', content: prompt }]
    })
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.error?.message || 'API error ' + res.status);
  }
  const data = await res.json();
  return data.content?.map(c => c.text || '').join('') || '';
}

function extractJSON(raw) {
  if (!raw || !raw.trim()) throw new Error('Empty response from API');
  // 1. Direct parse
  try { return JSON.parse(raw.trim()); } catch(_) {}
  // 2. Strip markdown fences
  let cleaned = raw
    .replace(/^[\s\S]*?```json\s*/i, '')
    .replace(/^[\s\S]*?```\s*/i, '')
    .replace(/```[\s\S]*$/, '')
    .trim();
  try { return JSON.parse(cleaned); } catch(_) {}
  // 3. Find first [...] block
  const arrStart = raw.indexOf('[');
  const arrEnd = raw.lastIndexOf(']');
  if (arrStart !== -1 && arrEnd !== -1 && arrEnd > arrStart) {
    const slice = raw.slice(arrStart, arrEnd + 1);
    try { return JSON.parse(slice); } catch(_) {}
    // 4. Fix truncated array
    const fixed = fixTruncatedArray(slice);
    if (fixed) try { return JSON.parse(fixed); } catch(_) {}
  }
  // 5. Single object → wrap in array
  const objStart = raw.indexOf('{');
  const objEnd = raw.lastIndexOf('}');
  if (objStart !== -1 && objEnd !== -1 && objEnd > objStart) {
    try { return [JSON.parse(raw.slice(objStart, objEnd + 1))]; } catch(_) {}
  }
  throw new Error('Could not parse JSON. Raw: ' + raw.slice(0, 150));
}

function fixTruncatedArray(str) {
  const lastBrace = str.lastIndexOf('}');
  if (lastBrace === -1) return null;
  return str.slice(0, lastBrace + 1).trimEnd().replace(/,\s*$/, '') + ']';
}

function validateQuestions(arr) {
  if (!Array.isArray(arr)) throw new Error('Response is not an array');
  if (arr.length === 0) throw new Error('Response array is empty');
  return arr.map((q, i) => {
    if (!q || typeof q !== 'object') throw new Error('Item ' + i + ' is not an object');
    return {
      question:   q.question   || q.Question   || 'Question text missing',
      optionA:    q.optionA    || q.OptionA    || q.option_a || q.a || '',
      optionB:    q.optionB    || q.OptionB    || q.option_b || q.b || '',
      optionC:    q.optionC    || q.OptionC    || q.option_c || q.c || '',
      optionD:    q.optionD    || q.OptionD    || q.option_d || q.d || '',
      key:        (q.key || q.Key || q.answer || q.Answer || 'A').toString().trim().toUpperCase().charAt(0),
      explanation:q.explanation|| q.Explanation|| '',
      type:       q.type       || q.Type       || 'MCQ',
      topic:      q.topic      || q.Topic      || '',
      subtopic:   q.subtopic   || q.Subtopic   || '',
      difficulty: q.difficulty || q.Difficulty || ''
    };
  });
}