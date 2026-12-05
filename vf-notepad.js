// Verbal Fluency notepad — matches the master exams portal notepad
// (portal-notepad.js, Dec 4, 2026). A bulleted notepad, collapsed by
// default, with a Notepad bar he clicks to expand and contract.
// Add at the end, insert above/below any entry, edit in place and delete.
// Entries save as he types, in localStorage under 'vf-notepad-v1',
// and are restored on load. The notepad starts empty.
(function () {
  var KEY = 'vf-notepad-v1';
  var OPEN_KEY = 'vf-notepad-open';

  function newId() {
    return 'np' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);
  }
  function normEntry(e) {
    if (typeof e === 'string') return { id: newId(), text: e, ts: Date.now() };
    return { id: e && e.id ? e.id : newId(), text: e && e.text ? String(e.text) : '', ts: e && e.ts ? e.ts : Date.now() };
  }
  function load() {
    try {
      var raw = JSON.parse(localStorage.getItem(KEY) || 'null');
      if (raw && Array.isArray(raw.entries)) return { entries: raw.entries.map(normEntry), removed: raw.removed || {} };
      if (Array.isArray(raw)) return { entries: raw.map(normEntry), removed: {} };
    } catch (e) { /* keep an empty notepad on bad storage */ }
    return { entries: [], removed: {} };
  }
  function save(d) {
    try { localStorage.setItem(KEY, JSON.stringify(d)); } catch (e) { /* storage full or unavailable */ }
  }
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  var box = document.getElementById('vf-notepad-box');
  if (!box) return;

  var editOriginal = null; // text of the entry being edited, before editing (for Cancel)

  function render(editId) {
    var d = load();
    var open = localStorage.getItem(OPEN_KEY) === '1';
    var html = '<button type="button" id="vf-notepad-toggle" aria-expanded="' + (open ? 'true' : 'false') + '" style="display:flex;justify-content:space-between;align-items:center;width:100%;text-align:left;background:#fff;border:2px solid #111827;border-radius:10px;padding:0.7rem 0.9rem;font-weight:700;font-size:1.15rem;cursor:pointer;color:#111827;">' +
      '<span>Notepad</span><span>' + (open ? '▾ Collapse' : '▸ Expand') + '</span></button>';
    if (open) {
      html += '<ul id="vf-notepad-list" style="margin:8px 0;">';
      d.entries.forEach(function (e, i) {
        html += '<li style="margin:5px 0;">';
        if (e.id === editId) {
          html += '<input id="vf-notepad-edit" type="text" size="42" value="' + esc(e.text) + '"> ' +
            '<button type="button" data-act="save" data-i="' + i + '">Save</button> ' +
            '<button type="button" data-act="cancel" data-i="' + i + '">Cancel</button>';
        } else {
          html += '<span data-act="edit" data-i="' + i + '" title="Click to edit" style="cursor:text;">' + esc(e.text) + '</span> ' +
            '<button type="button" data-act="above" data-i="' + i + '" title="Insert a bullet above">+ above</button> ' +
            '<button type="button" data-act="below" data-i="' + i + '" title="Insert a bullet below">+ below</button> ' +
            '<button type="button" data-act="edit" data-i="' + i + '">Edit</button> ' +
            '<button type="button" data-act="del" data-i="' + i + '">Delete</button>';
        }
        html += '</li>';
      });
      html += '</ul><p><button type="button" id="vf-notepad-add">+ Add entry</button></p>';
    }
    box.innerHTML = html;

    var toggle = document.getElementById('vf-notepad-toggle');
    if (toggle) toggle.addEventListener('click', function () {
      localStorage.setItem(OPEN_KEY, open ? '0' : '1');
      editOriginal = null;
      render(null);
    });
    if (!open) return;

    var add = document.getElementById('vf-notepad-add');
    if (add) add.addEventListener('click', function () {
      var dd = load();
      var ne = { id: newId(), text: '', ts: Date.now() };
      dd.entries.push(ne);
      save(dd);
      editOriginal = '';
      render(ne.id);
    });

    box.querySelectorAll('button[data-act], span[data-act]').forEach(function (el) {
      el.addEventListener('click', function () {
        var i = parseInt(el.getAttribute('data-i'), 10);
        var act = el.getAttribute('data-act');
        var dd = load();
        if (act === 'del') {
          var removed = dd.entries[i];
          if (removed) dd.removed[removed.id] = Date.now();
          dd.entries.splice(i, 1);
          save(dd);
          editOriginal = null;
          render(null);
        } else if (act === 'edit') {
          editOriginal = dd.entries[i] ? dd.entries[i].text : '';
          var id = dd.entries[i] ? dd.entries[i].id : null;
          render(id);
        } else if (act === 'above' || act === 'below') {
          var ne2 = { id: newId(), text: '', ts: Date.now() };
          dd.entries.splice(act === 'above' ? i : i + 1, 0, ne2);
          save(dd);
          editOriginal = '';
          render(ne2.id);
        } else if (act === 'save') {
          var inp = document.getElementById('vf-notepad-edit');
          var v = inp ? inp.value.trim() : '';
          if (!v) dd.entries.splice(i, 1);
          else dd.entries[i].text = v;
          save(dd);
          editOriginal = null;
          render(null);
        } else if (act === 'cancel') {
          if (editOriginal === '') dd.entries.splice(i, 1);
          else if (dd.entries[i]) dd.entries[i].text = editOriginal;
          save(dd);
          editOriginal = null;
          render(null);
        }
      });
    });
    focusEdit(editId);
  }

  function focusEdit(editId) {
    if (!editId) return;
    var inp = document.getElementById('vf-notepad-edit');
    if (!inp) return;
    inp.focus();
    inp.setSelectionRange(inp.value.length, inp.value.length);
    // Save as he types, so a reload mid-edit still keeps the text.
    inp.addEventListener('input', function () {
      var dd = load();
      for (var j = 0; j < dd.entries.length; j++) {
        if (dd.entries[j].id === editId) { dd.entries[j].text = inp.value; break; }
      }
      save(dd);
    });
    inp.addEventListener('keydown', function (ev) {
      if (ev.key === 'Enter') {
        ev.preventDefault();
        var saveBtn = box.querySelector('button[data-act="save"]');
        if (saveBtn) saveBtn.click();
      }
    });
  }

  render(null);
})();
