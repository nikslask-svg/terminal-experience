/* Web version: maps the app's db / user / downloads calls onto this browser's localStorage.
   Data stays in the browser of each user (not shared). Backup/restore links at the bottom. */
(function () {
  'use strict';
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
  var caps = {
    db: { collection: function () { return coll; } },
    user: { id: function () { return Promise.resolve('local'); }, can: function () { return Promise.resolve(true); }, profiles: function (ids) { var o = {}; (ids || []).forEach(function (i) { o[i] = { name: 'Εσύ' }; }); return Promise.resolve(o); } },
    downloads: { save: function (o) { download(o.filename, o.data, 'text/csv;charset=utf-8'); return Promise.resolve(); } }
  };
  window.claude = { use: function (n) { return Promise.resolve(caps[n] || null); } };

  document.addEventListener('DOMContentLoaded', function () {
    var f = document.createElement('div');
    f.style.cssText = 'max-width:1440px;margin:8px auto 40px;padding:0 16px;font:12.5px/1.5 system-ui,sans-serif;opacity:.75;display:flex;flex-wrap:wrap;gap:6px 16px;align-items:center';
    f.innerHTML = '<span>Τα δεδομένα αποθηκεύονται μόνο σε αυτόν τον browser.</span>';
    function link(t, fn) { var b = document.createElement('button'); b.type = 'button'; b.textContent = t; b.style.cssText = 'background:none;border:0;padding:0;color:inherit;text-decoration:underline;cursor:pointer;font:inherit'; b.onclick = fn; f.appendChild(b); }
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
