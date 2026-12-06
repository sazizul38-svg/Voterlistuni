import type { VoterRecord } from '../types/voter';

/**
 * Generates a 100% self-contained single HTML file with the voter JSON embedded inside,
 * supporting offline search (Bengali + English digits), filter modes, highlighting, and Copy.
 */
export function buildStandaloneOfflineHtml(voters: VoterRecord[]): string {
  const safeJson = JSON.stringify(voters)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');

  return `<!doctype html>
<html lang="bn">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Voter list by Naem (অফলাইন সংস্করণ)</title>
<style>
  :root { color-scheme: light; }
  * { box-sizing: border-box; }
  body {
    margin: 0;
    font-family: "Noto Sans Bengali", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
    background: #f8fafc;
    color: #0f172a;
    line-height: 1.5;
  }
  header {
    position: sticky;
    top: 0;
    z-index: 20;
    background: rgba(255, 255, 255, 0.96);
    border-bottom: 1px solid #e2e8f0;
    padding: 12px 16px;
  }
  .header-inner { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
  .container { max-width: 1120px; margin: 0 auto; }
  .brand { font-size: 18px; font-weight: 700; color: #0f172a; }
  .theme-btn {
    min-height: 38px;
    padding: 6px 12px;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    background: #ffffff;
    color: #334155;
    font-family: inherit;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    white-space: nowrap;
  }
  main { padding: 20px 16px 48px; }
  h1 { margin: 0 0 6px; font-size: 24px; line-height: 1.3; }
  .subtitle { margin: 0 0 16px; font-size: 14px; color: #475569; }
  .search-wrap { position: relative; margin-bottom: 12px; }
  input[type="search"] {
    width: 100%;
    min-height: 50px;
    padding: 12px 44px 12px 16px;
    font-size: 16px;
    font-family: inherit;
    border: 1px solid #cbd5e1;
    border-radius: 12px;
    background: #fff;
    color: #0f172a;
    outline: none;
  }
  input[type="search"]:focus {
    border-color: #0f766e;
    box-shadow: 0 0 0 3px rgba(15, 118, 110, 0.18);
  }
  .clear-btn {
    position: absolute;
    right: 6px;
    top: 50%;
    transform: translateY(-50%);
    min-width: 40px;
    min-height: 40px;
    border: none;
    background: transparent;
    color: #64748b;
    font-size: 18px;
    cursor: pointer;
    display: none;
  }
  .filters {
    display: inline-flex;
    flex-wrap: wrap;
    gap: 4px;
    padding: 4px;
    background: #e2e8f0;
    border-radius: 12px;
    margin-bottom: 14px;
  }
  .filter-btn {
    min-height: 40px;
    padding: 8px 14px;
    border: none;
    border-radius: 8px;
    background: transparent;
    color: #334155;
    font-family: inherit;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
  }
  .filter-btn.active {
    background: #fff;
    color: #0f766e;
    box-shadow: 0 1px 2px rgba(15, 23, 42, 0.08);
  }
  .count-bar { font-size: 13px; color: #475569; margin-bottom: 16px; font-weight: 500; }
  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
    gap: 16px;
  }
  .card {
    background: #fff;
    border: 1px solid #e2e8f0;
    border-radius: 16px;
    padding: 16px;
  }
  .card-top {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 12px;
  }
  .meta { font-size: 12px; color: #64748b; font-weight: 500; }
  .name { margin: 4px 0 0; font-size: 18px; font-weight: 700; color: #0f172a; }
  .migrated-name { color: #92400e; }
  .copy-btn {
    min-height: 40px;
    padding: 6px 12px;
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    background: #f8fafc;
    color: #334155;
    font-family: inherit;
    font-size: 12px;
    font-weight: 600;
    cursor: pointer;
    white-space: nowrap;
  }
  .copy-btn.copied { background: #0f766e; border-color: #0f766e; color: #fff; }
  .voter-no-row {
    margin-top: 10px;
    padding-top: 10px;
    border-top: 1px solid #f1f5f9;
    display: flex;
    justify-content: space-between;
    gap: 8px;
    font-size: 14px;
  }
  .voter-no-label { color: #64748b; }
  .voter-no-val { font-weight: 700; color: #115e59; font-variant-numeric: tabular-nums; }
  .details {
    margin: 12px 0 0;
    padding-top: 12px;
    border-top: 1px solid #f1f5f9;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px 14px;
    font-size: 13px;
  }
  .details .full { grid-column: 1 / -1; border-top: 1px solid #f8fafc; padding-top: 6px; }
  .label { font-size: 11px; color: #64748b; display: block; }
  .val { font-weight: 500; color: #1e293b; word-break: break-word; }
  .muted { color: #94a3b8; }
  mark { background: #fde68a; color: #0f172a; border-radius: 2px; padding: 0 2px; font-weight: 600; }
  .empty {
    background: #fff;
    border: 1px solid #e2e8f0;
    border-radius: 16px;
    padding: 32px 16px;
    text-align: center;
    color: #475569;
  }
  .more-wrap {
    margin-top: 20px;
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
    gap: 10px;
  }
  .more-btn {
    min-height: 44px;
    padding: 10px 18px;
    border-radius: 12px;
    border: 1px solid #0f766e;
    background: #0f766e;
    color: #fff;
    font-family: inherit;
    font-size: 13px;
    font-weight: 600;
    cursor: pointer;
  }
  body.dark { color-scheme: dark; background: #020617; color: #f1f5f9; }
  body.dark header { background: rgba(15, 23, 42, 0.96); border-bottom-color: #1e293b; }
  body.dark .brand { color: #f1f5f9; }
  body.dark .theme-btn { background: #1e293b; border-color: #334155; color: #e2e8f0; }
  body.dark .subtitle, body.dark .count-bar { color: #94a3b8; }
  body.dark input[type="search"] { background: #0f172a; border-color: #334155; color: #f1f5f9; }
  body.dark input[type="search"]:focus { border-color: #14b8a6; box-shadow: 0 0 0 3px rgba(20, 184, 166, 0.25); }
  body.dark .clear-btn { color: #94a3b8; }
  body.dark .filters { background: #1e293b; }
  body.dark .filter-btn { color: #cbd5e1; }
  body.dark .filter-btn.active { background: #0f172a; color: #5eead4; }
  body.dark .card, body.dark .empty { background: #0f172a; border-color: #1e293b; color: #cbd5e1; }
  body.dark .meta, body.dark .label, body.dark .voter-no-label { color: #94a3b8; }
  body.dark .name { color: #f1f5f9; }
  body.dark .migrated-name { color: #fcd34d; }
  body.dark .copy-btn { background: #1e293b; border-color: #334155; color: #e2e8f0; }
  body.dark .voter-no-row, body.dark .details { border-top-color: #1e293b; }
  body.dark .details .full { border-top-color: #1e293b; }
  body.dark .voter-no-val { color: #2dd4bf; }
  body.dark .val { color: #e2e8f0; }
  body.dark .muted { color: #64748b; }
  body.dark mark { background: #fbbf24; color: #0f172a; }
</style>
</head>
<body>
<header>
  <div class="container header-inner">
    <div class="brand">Voter list by Naem</div>
    <button id="themeBtn" class="theme-btn" type="button" aria-pressed="false">ডার্ক থিম</button>
  </div>
</header>
<main class="container">
  <h1>Voter list by Naem</h1>
  <p class="subtitle">অফলাইন সংস্করণ — বাংলা বা ইংরেজি সংখ্যায় নাম, ভোটার নম্বর, ঠিকানা বা জন্মতারিখ খুঁজুন।</p>
  <div class="search-wrap">
    <input id="q" type="search" placeholder="নাম, ভোটার নম্বর, পিতা/মাতা, ঠিকানা বা জন্মতারিখ লিখুন..." autocomplete="off" />
    <button id="clearBtn" class="clear-btn" type="button" aria-label="মুছুন">×</button>
  </div>
  <div class="filters" role="group" aria-label="ফিল্টার">
    <button class="filter-btn active" data-mode="all" type="button">সব</button>
    <button class="filter-btn" data-mode="word" type="button">নাম/শব্দ</button>
    <button class="filter-btn" data-mode="number" type="button">সংখ্যা/ভোটার নং</button>
  </div>
  <div id="countBar" class="count-bar"></div>
  <div id="results" class="grid"></div>
  <div id="moreWrap" class="more-wrap"></div>
</main>
<script id="voter-data" type="application/json">${safeJson}</script>
<script>
(function() {
  var BN = ['০','১','২','৩','৪','৫','৬','৭','৮','৯'];
  var EN = ['0','1','2','3','4','5','6','7','8','9'];
  function toBn(s) { return String(s || '').replace(/[0-9]/g, function(d){ return BN[Number(d)]; }); }
  function norm(s) {
    var nfc = String(s || '').normalize('NFC');
    var out = '';
    for (var i = 0; i < nfc.length; i++) {
      var c = nfc.charCodeAt(i);
      if (c >= 0x09E6 && c <= 0x09EF) out += EN[c - 0x09E6];
      else if (c >= 65 && c <= 90) out += nfc[i].toLowerCase();
      else out += nfc[i];
    }
    return out;
  }
  function esc(s) {
    return String(s || '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  }
  function highlight(text, query, enabled) {
    if (!text) return '<span class="muted">উল্লেখ নেই</span>';
    if (!enabled || !query.trim()) return esc(text);
    var tokens = norm(query).trim().split(/\\s+/).filter(Boolean);
    if (!tokens.length) return esc(text);
    var nfc = text.normalize('NFC');
    var nText = norm(nfc);
    var ranges = [];
    tokens.forEach(function(t) {
      var idx = 0;
      while (idx < nText.length) {
        var found = nText.indexOf(t, idx);
        if (found === -1) break;
        ranges.push([found, found + t.length]);
        idx = found + t.length;
      }
    });
    if (!ranges.length) return esc(nfc);
    ranges.sort(function(a,b){ return a[0] - b[0]; });
    var merged = [];
    ranges.forEach(function(r) {
      if (!merged.length || r[0] > merged[merged.length - 1][1]) merged.push(r);
      else merged[merged.length - 1][1] = Math.max(merged[merged.length - 1][1], r[1]);
    });
    var html = '', cur = 0;
    merged.forEach(function(r) {
      if (r[0] > cur) html += esc(nfc.slice(cur, r[0]));
      html += '<mark>' + esc(nfc.slice(r[0], r[1])) + '</mark>';
      cur = r[1];
    });
    if (cur < nfc.length) html += esc(nfc.slice(cur));
    return html;
  }
  var raw = JSON.parse(document.getElementById('voter-data').textContent || '[]');
  var voters = raw.map(function(v, i) {
    var m = String(v.rawText || '').trim().match(/^([০-৯0-9]+)\\s*[.\\-:\\)]/);
    var serial = v.serial ? toBn(v.serial) : (m ? toBn(m[1]) : toBn(String(i + 1).padStart(3, '0')));
    var page = toBn(v.page || '');
    var migrated = !String(v.name || '').trim() && !String(v.voterNo || '').trim() && String(v.rawText || '').trim().length > 0;
    var note = migrated ? String(v.rawText || '').replace(/^[০-৯0-9]+\\s*[.\\-:\\)]\\s*/, '').trim() : '';
    var area = v.area || '', gender = v.gender || '';
    var word = [v.name, v.father, v.mother, v.occupation, v.address, area, gender, note].filter(Boolean).join(' ');
    var num = [serial, v.voterNo, v.dob, page, area].filter(Boolean).join(' ');
    return {
      serial: serial, page: page, name: v.name || '', voterNo: v.voterNo || '',
      father: v.father || '', mother: v.mother || '', occupation: v.occupation || '',
      dob: v.dob || '', address: v.address || '', area: area, gender: gender,
      migrated: migrated, note: note,
      sWord: norm(word), sNum: norm(num), sAll: norm(word + ' ' + num + ' ' + (v.rawText || ''))
    };
  });
  var PAGE_SIZE = 80, limit = PAGE_SIZE;
  var mode = 'all', qInput = document.getElementById('q'), clearBtn = document.getElementById('clearBtn');
  var countBar = document.getElementById('countBar'), results = document.getElementById('results'), moreWrap = document.getElementById('moreWrap');
  function render() {
    var q = qInput.value || '';
    clearBtn.style.display = q ? 'block' : 'none';
    var tokens = norm(q).trim().split(/\\s+/).filter(Boolean);
    if (!tokens.length) {
      countBar.textContent = 'মোট ' + toBn(voters.length) + 'টি ভোটার তথ্য সংরক্ষিত রয়েছে';
      results.className = '';
      results.innerHTML = '<div class="empty">তথ্য দেখতে উপরের সার্চ বক্সে নাম, ভোটার নম্বর, এলাকা বা জন্মতারিখ লিখুন।</div>';
      moreWrap.innerHTML = '';
      return;
    }
    var list = voters.filter(function(v) {
      var hay = mode === 'word' ? v.sWord : (mode === 'number' ? v.sNum : v.sAll);
      return tokens.every(function(t){ return hay.indexOf(t) !== -1; });
    });
    var shown = list.slice(0, limit);
    countBar.textContent = 'মোট ' + toBn(voters.length) + 'টি তথ্যের মধ্যে ' + toBn(list.length) + 'টি মিল পাওয়া গেছে' + (list.length > shown.length ? ' (প্রদর্শিত ' + toBn(shown.length) + 'টি)' : '');
    if (!list.length) {
      results.className = '';
      results.innerHTML = '<div class="empty">কোনো মিল পাওয়া যায়নি। অন্য শব্দ বা সংখ্যা দিয়ে চেষ্টা করুন।</div>';
      moreWrap.innerHTML = '';
      return;
    }
    var hw = mode === 'all' || mode === 'word';
    var hn = mode === 'all' || mode === 'number';
    results.className = 'grid';
    results.innerHTML = shown.map(function(v, idx) {
      var metaParts = ['ক্রমিক ' + highlight(v.serial, q, hn), 'পৃষ্ঠা ' + highlight(v.page, q, hn)];
      if (v.area) metaParts.push(highlight(v.area, q, hw || hn));
      if (v.gender) metaParts.push(highlight(v.gender, q, hw));
      var head = v.migrated
        ? '<h2 class="name migrated-name">' + highlight(v.note, q, hw) + '</h2>'
        : '<h2 class="name">' + highlight(v.name, q, hw) + '</h2>';
      var body = v.migrated ? '' : (
        '<div class="voter-no-row"><span class="voter-no-label">ভোটার নং</span><span class="voter-no-val">' + highlight(v.voterNo, q, hn) + '</span></div>' +
        '<div class="details">' +
          '<div><span class="label">পিতার নাম</span><span class="val">' + highlight(v.father, q, hw) + '</span></div>' +
          '<div><span class="label">মাতার নাম</span><span class="val">' + highlight(v.mother, q, hw) + '</span></div>' +
          '<div><span class="label">পেশা</span><span class="val">' + highlight(v.occupation, q, hw) + '</span></div>' +
          '<div><span class="label">জন্ম তারিখ</span><span class="val">' + highlight(v.dob, q, hn) + '</span></div>' +
          '<div class="full"><span class="label">ঠিকানা</span><span class="val">' + highlight(v.address, q, hw) + '</span></div>' +
        '</div>'
      );
      return '<article class="card"><div class="card-top"><div><div class="meta">' + metaParts.join(' · ') + '</div>' + head +
        '</div><button class="copy-btn" data-idx="' + idx + '" type="button">কপি</button></div>' + body + '</article>';
    }).join('');
    results.querySelectorAll('.copy-btn').forEach(function(btn) {
      btn.addEventListener('click', function() {
        var v = shown[Number(btn.getAttribute('data-idx'))];
        var extra = (v.area ? '\\nএলাকা: ' + v.area : '') + (v.gender ? '\\nধরন: ' + v.gender : '');
        var txt = v.migrated
          ? ('ক্রমিক নং: ' + v.serial + '\\nঅবস্থা: ' + v.note + extra + '\\nপৃষ্ঠা নং: ' + v.page)
          : ('ক্রমিক নং: ' + v.serial + '\\nনাম: ' + (v.name || 'উল্লেখ নেই') + '\\nভোটার নং: ' + (v.voterNo || 'উল্লেখ নেই') + '\\nপিতার নাম: ' + (v.father || 'উল্লেখ নেই') + '\\nমাতার নাম: ' + (v.mother || 'উল্লেখ নেই') + '\\nপেশা: ' + (v.occupation || 'উল্লেখ নেই') + '\\nজন্ম তারিখ: ' + (v.dob || 'উল্লেখ নেই') + '\\nঠিকানা: ' + (v.address || 'উল্লেখ নেই') + extra + '\\nপৃষ্ঠা নং: ' + (v.page || 'উল্লেখ নেই'));
        if (navigator.clipboard) navigator.clipboard.writeText(txt);
        btn.textContent = 'কপি হয়েছে';
        btn.classList.add('copied');
        setTimeout(function(){ btn.textContent = 'কপি'; btn.classList.remove('copied'); }, 1500);
      });
    });
    if (list.length > shown.length) {
      var rem = list.length - shown.length;
      moreWrap.innerHTML = '<button id="moreBtn" class="more-btn" type="button">আরও ' + toBn(Math.min(PAGE_SIZE, rem)) + 'টি দেখুন (বাকি ' + toBn(rem) + 'টি)</button>';
      document.getElementById('moreBtn').addEventListener('click', function() { limit += PAGE_SIZE; render(); });
    } else {
      moreWrap.innerHTML = '';
    }
  }
  qInput.addEventListener('input', function(){ limit = PAGE_SIZE; render(); });
  clearBtn.addEventListener('click', function(){ qInput.value = ''; limit = PAGE_SIZE; qInput.focus(); render(); });
  document.querySelectorAll('.filter-btn').forEach(function(b) {
    b.addEventListener('click', function() {
      mode = b.getAttribute('data-mode');
      limit = PAGE_SIZE;
      document.querySelectorAll('.filter-btn').forEach(function(x){ x.classList.remove('active'); });
      b.classList.add('active');
      render();
    });
  });
  var themeBtn = document.getElementById('themeBtn');
  function applyTheme(dark) {
    document.body.classList.toggle('dark', dark);
    themeBtn.textContent = dark ? 'লাইট থিম' : 'ডার্ক থিম';
    themeBtn.setAttribute('aria-pressed', dark ? 'true' : 'false');
    try { localStorage.setItem('voter_theme_v1', dark ? 'dark' : 'light'); } catch (e) {}
  }
  try {
    if (localStorage.getItem('voter_theme_v1') === 'dark') applyTheme(true);
  } catch (e) {}
  themeBtn.addEventListener('click', function() {
    applyTheme(!document.body.classList.contains('dark'));
  });
  render();
})();
</script>
</body>
</html>`;
}

export function triggerFileDownload(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
