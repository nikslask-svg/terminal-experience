/* Web version: maps the app's db / user / downloads calls onto this browser's localStorage.
   Data stays in the browser of each user (not shared). Backup/restore links at the bottom. */
(function () {
  'use strict';
  if (window.claude) return; /* shared mode (Supabase) is active */
  var KEY = 'returns-desk-docs-v1', cache = null, subs = [], ready = null;
  function save() { try { localStorage.setItem(KEY, JSON.stringify(cache)); } catch (e) { alert('Δεν υπάρχει χώρος αποθήκευσης στον browser. Κάνε Backup και καθάρισε δεδομένα.'); throw e; } }
  function snap() {
    var docs = Object.keys(cache).map(function (id) { var d = cache[id]; return { id: id, exists: true, data: function () { return d; }, metadata: { fromCache: false } }; });
    return { docs: docs, size: docs.length, empty: !docs.length, metadata: { fromCache: false } };
  }
  function emit() { var s = snap(); subs.forEach(function (f) { try { f(s); } catch (e) { console.error(e); } }); }
  function load() {
    if (ready) return ready;
    ready = new Promise(function (res) {
      var raw = null; try { raw = localStorage.getItem(KEY); } catch (e) {}
      if (raw) { try { cache = JSON.parse(raw); } catch (e) { cache = null; } }
      if (cache) return res();
      fetch('seed.json').then(function (r) { return r.json(); }).catch(function () { return {}; }).then(function (d) { cache = d || {}; try { save(); } catch (e) {} res(); });
    });
    return ready;
  }
  window.addEventListener('storage', function (e) { if (e.key === KEY && e.newValue) { try { cache = JSON.parse(e.newValue); emit(); } catch (x) {} } });
  function newId() { return 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function ref(id) {
    return {
      id: id,
      set: function (d) { return load().then(function () { cache[id] = d; save(); emit(); }); },
      update: function (d) { return load().then(function () { if (!cache[id]) throw new Error('not found'); cache[id] = Object.assign({}, cache[id], d); save(); emit(); }); },
      delete: function () { return load().then(function () { delete cache[id]; save(); emit(); }); }
    };
  }
  var coll = {
    doc: function (id) { return ref(id || newId()); },
    add: function (d) { var id = newId(); return ref(id).set(d).then(function () { return ref(id); }); },
    onSnapshot: function (ok) { subs.push(ok); load().then(function () { try { ok(snap()); } catch (e) { console.error(e); } }); return function () { subs = subs.filter(function (f) { return f !== ok; }); }; }
  };
  function download(name, text, type) {
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: type || 'text/plain;charset=utf-8' })); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  var NKEY = 'returns-desk-name', namePromise = null;
  function getName() { try { return localStorage.getItem(NKEY) || ''; } catch (e) { return ''; } }
  function askName() {
    var n = getName(); if (n) return Promise.resolve(n);
    if (namePromise) return namePromise;
    namePromise = new Promise(function (res) {
      function build() {
        var w = document.createElement('div'); w.style.cssText = 'position:fixed;inset:0;z-index:999;background:rgba(0,0,0,.55);display:flex;align-items:center;justify-content:center;padding:16px';
        var c = document.createElement('form'); c.style.cssText = 'background:#fff;color:#111;border-radius:14px;padding:22px;max-width:360px;width:100%;font:14px system-ui,sans-serif;display:flex;flex-direction:column;gap:12px';
        var t = document.createElement('strong'); t.textContent = 'Πώς σε λένε;'; t.style.fontSize = '16px';
        var p = document.createElement('div'); p.textContent = 'Το όνομα θα φαίνεται δίπλα σε κάθε αλλαγή που κάνεις.';
        var i = document.createElement('input'); i.placeholder = 'π.χ. Νίκος Κ.'; i.maxLength = 40; i.style.cssText = 'padding:9px 10px;font:inherit;border:1px solid #bbb;border-radius:8px';
        var b = document.createElement('button'); b.type = 'submit'; b.textContent = 'Συνέχεια'; b.style.cssText = 'padding:9px;border:0;border-radius:8px;background:#0a7;color:#fff;font:inherit;cursor:pointer';
        c.append(t, p, i, b); w.append(c); document.body.append(w); i.focus();
        c.onsubmit = function (e) { e.preventDefault(); var v = i.value.trim().slice(0, 40) || 'Χρήστης'; try { localStorage.setItem(NKEY, v); } catch (x) {} w.remove(); res(v); };
      }
      if (document.body) build(); else document.addEventListener('DOMContentLoaded', build);
    });
    return namePromise;
  }
  var caps = {
    db: { collection: function () { return coll; } },
    user: { id: function () { return askName().then(function (n) { return 'u:' + n; }); }, can: function () { return Promise.resolve(true); }, profiles: function (ids) { var o = {}; (ids || []).forEach(function (i) { o[i] = { name: String(i).replace(/^u:/, '') || 'Εσύ' }; }); return Promise.resolve(o); } },
    downloads: { save: function (o) { download(o.filename, o.data, 'text/csv;charset=utf-8'); return Promise.resolve(); } }
  };
  window.claude = { use: function (n) { return Promise.resolve(caps[n] || null); } };

  document.addEventListener('DOMContentLoaded', function () {
    var f = document.createElement('div');
    f.style.cssText = 'max-width:1440px;margin:8px auto 40px;padding:0 16px;font:12.5px/1.5 system-ui,sans-serif;opacity:.75;display:flex;flex-wrap:wrap;gap:6px 16px;align-items:center';
    f.innerHTML = '<span>Τα δεδομένα αποθηκεύονται μόνο σε αυτόν τον browser.</span>';
    function link(t, fn) { var b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.style.cssText = 'background:none;border:0;padding:0;color:inherit;text-decoration:underline;cursor:pointer;font:inherit'; b.onclick = fn; f.appendChild(b); return b; }
    var nb = link('Όνομα: ' + (getName() || '—') + ' (αλλαγή)', function () { try { localStorage.removeItem(NKEY); } catch (e) {} location.reload(); });
    askName().then(function (n) { nb.textContent = 'Όνομα: ' + n + ' (αλλαγή)'; });
    link('Backup (JSON)', function () { load().then(function () { download('returns-backup-' + new Date().toISOString().slice(0, 10) + '.json', JSON.stringify(cache), 'application/json'); }); });
    link('Επαναφορά από backup…', function () {
      var i = document.createElement('input'); i.type = 'file'; i.accept = '.json,application/json';
      i.onchange = function () { var r = new FileReader(); r.onload = function () { try { var d = JSON.parse(r.result); if (!d || typeof d !== 'object' || Array.isArray(d)) throw 0; if (!confirm('Θα αντικατασταθούν τα τωρινά δεδομένα. Συνέχεια;')) return; cache = d; save(); emit(); } catch (e) { alert('Μη έγκυρο αρχείο backup.'); } }; r.readAsText(i.files[0]); };
      i.click();
    });
    link('Επαναφορά demo δεδομένων', function () { if (!confirm('Θα διαγραφούν οι αλλαγές σου και θα επανέλθουν τα demo δεδομένα. Συνέχεια;')) return; try { localStorage.removeItem(KEY); } catch (e) {} location.reload(); });
    document.body.appendChild(f);
  });
})();
