/* Maps the Review Desk page onto either a demo store (this browser) or Supabase (real logins with roles).
   Exposes window.claude.use('db'|'user'|'assets'|'downloads') like the Claude artifact runtime, plus user.role() and window.rdPdfUrl. */
(function () {
  'use strict';
  var cfg = window.RD_SUPABASE || {}, REAL = !!(cfg.url && cfg.key);
  function el(tag, css, text) { var e = document.createElement(tag); if (css) e.style.cssText = css; if (text != null) e.textContent = text; return e; }
  function needBody() { return new Promise(function (r) { if (document.body) r(); else document.addEventListener('DOMContentLoaded', r); }); }
  function parts(p) { var i = p.lastIndexOf('/'); return [p.slice(0, i), p.slice(i + 1)]; }
  function aidOf(coll, id) { var s = coll.split('/'); if (s[0] === 'evals' || s[0] === 'acks') return s[1] || null; if (s[0] === 'roster') return id; return null; }
  function download(name, text) { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' })); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500); }
  function snapFrom(map) { var docs = Object.keys(map).map(function (id) { var d = map[id]; return { id: id, exists: true, data: function () { return d; }, metadata: { fromCache: false } }; }); return { docs: docs, size: docs.length, empty: !docs.length, metadata: { fromCache: false } }; }

  var backend; /* { ready, me(), role(), profiles(ids), read(coll), write(coll,id,data), del(coll,id), onChange(fn), upload(file), pdfUrl(id), footer() } */

  /* ---------------- demo backend ---------------- */
  function demoBackend() {
    var KEY = 'review-desk-demo-v1', IDK = 'review-desk-demo-as';
    var PEOPLE = { qa1: ['Μαρία QA', 'qa'], sup1: ['Γιώργος Supervisor', 'supervisor'], an1: ['Νίκος Analyst', 'analyst'], an2: ['Ελένη Analyst', 'analyst'], an3: ['Άννα Analyst', 'analyst'] };
    var store = null, listeners = [], blobs = {}, me = 'qa1';
    try { me = localStorage.getItem(IDK) || 'qa1'; } catch (e) {}
    if (!PEOPLE[me]) me = 'qa1';
    function save() { try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) {} }
    function seed() {
      var keys = ['struct.tpl', 'struct.fmt', 'struct.greet', 'comp.reg', 'comp.acct', 'und.inv', 'und.grasp', 'eng.emp', 'eng.norep', 'eng.pos', 'own.info', 'own.sol', 'own.tools', 'own.esc', 'doc.case', 'doc.desc', 'doc.path', 'close.stmt', 'close.sig', 'close.next', 'spell.spell'];
      var W = { struct: { tpl: 6, fmt: 6, greet: 3 }, und: { inv: 10, grasp: 10 }, doc: { case: 6, desc: 3, path: 6 }, close: { stmt: 5, sig: 5, next: 5 }, spell: { spell: 15 } };
      function sc(subs) { var tot = 0, crit = false, attrs = {};
        ['struct', 'und', 'doc', 'close', 'spell'].forEach(function (a) { var p = 0, m = 0; for (var k in W[a]) { m += W[a][k]; if (subs[a + '.' + k]) p += W[a][k]; } attrs[a] = { pts: p, max: m }; tot += p; });
        var n = ['emp', 'norep', 'pos'].filter(function (k) { return subs['eng.' + k]; }).length, ep = n === 3 ? 20 : n ? 10 : 0; attrs.eng = { pts: ep, max: 20 }; tot += ep;
        [['comp', ['reg', 'acct']], ['own', ['info', 'sol', 'tools', 'esc']]].forEach(function (x) { var ok = x[1].every(function (k) { return subs[x[0] + '.' + k]; }); attrs[x[0]] = { pass: ok }; if (!ok) crit = true; });
        var f = crit ? 0 : tot; return { f: f, pass: f >= 88, crit: crit, attrs: attrs }; }
      var s = {}, seedN = 3, rnd = function () { seedN = (seedN * 9301 + 49297) % 233280; return seedN / 233280; };
      var base = { an1: 0.015, an2: 0.04, an3: 0.08 }, dates = ['2026-09-15', '2026-10-08', '2026-10-27', '2026-11-12', '2026-11-26', '2026-12-03'];
      ['an1', 'an2', 'an3'].forEach(function (a) {
        s['roster/' + a] = { coll: 'roster', id: a, data: { at: '2026-09-01T08:00:00Z' } };
        dates.forEach(function (d, i) {
          var subs = {}; keys.forEach(function (k) { subs[k] = rnd() > base[a] * (/^(spell|doc|close)/.test(k) ? 1.6 : 1); });
          var r = sc(subs), id = 'e' + (i + 1);
          s['evals/' + a + '/items/' + id] = { coll: 'evals/' + a + '/items', id: id, data: { type: 'qa', analystId: a, date: d, ref: 'CAS-0' + Math.floor(2000000 + rnd() * 900000), channel: 'Email', subs: subs, score: r.f, pass: r.pass, critFail: r.crit, attrs: r.attrs, comments: 'Δοκιμαστική αξιολόγηση.', coaching: r.pass ? '' : 'Δες ξανά το template και τη μορφοποίηση.', evaluatorId: 'qa1', createdAt: d + 'T09:00:00Z', updatedAt: d + 'T09:00:00Z', updatedBy: 'qa1', history: [{ at: d + 'T09:00:00Z', by: 'qa1', t: 'Δημιουργία' }] } };
        });
        s['evals/' + a + '/items/r1'] = { coll: 'evals/' + a + '/items', id: 'r1', data: { type: 'review', analystId: a, date: '2026-12-01', review: { period: '2026-Q4', rating: 4, strengths: 'Καλή επικοινωνία με τον πελάτη.', improvements: 'Πληρότητα στο case documentation.', goals: 'QA άνω του 90% τον επόμενο μήνα.' }, comments: '', coaching: '', evaluatorId: 'qa1', createdAt: '2026-12-01T09:00:00Z', updatedAt: '2026-12-01T09:00:00Z', updatedBy: 'qa1', history: [] } };
      });
      return s;
    }
    try { store = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
    if (!store) { store = seed(); save(); }
    function role() { return PEOPLE[me][1]; }
    function visible(row) { var r = role(); if (r === 'qa' || r === 'supervisor') return true; return row.coll === 'roster' ? row.id === me : (row.coll.split('/')[1] === me); }
    function canWrite(coll, aid) { var r = role(); if (r === 'qa') return true; return r === 'analyst' && aid === me && (coll === 'roster' || coll.indexOf('acks/') === 0); }
    function denied() { var e = new Error('permission denied'); e.code = 'permission_denied'; return e; }
    function emit() { listeners.forEach(function (f) { try { f(); } catch (e) { console.error(e); } }); }
    window.addEventListener('storage', function (e) { if (e.key === KEY && e.newValue) { try { store = JSON.parse(e.newValue); emit(); } catch (x) {} } });
    return {
      ready: Promise.resolve(),
      me: function () { return me; }, role: function () { return role(); },
      profiles: function (ids) { var o = {}; (ids || []).forEach(function (i) { if (PEOPLE[i]) o[i] = { name: PEOPLE[i][0] }; }); return o; },
      read: function (coll) { var m = {}; Object.keys(store).forEach(function (p) { var r = store[p]; if (r.coll === coll && visible(r)) m[r.id] = r.data; }); return Promise.resolve(m); },
      get: function (coll, id) { var r = store[coll + '/' + id]; return Promise.resolve(r && visible(r) ? r.data : null); },
      write: function (coll, id, data) { var a = aidOf(coll, id); if (!canWrite(coll, a)) return Promise.reject(denied()); store[coll + '/' + id] = { coll: coll, id: id, data: JSON.parse(JSON.stringify(data)) }; save(); emit(); return Promise.resolve(); },
      del: function (coll, id) { var a = aidOf(coll, id); if (!canWrite(coll, a)) return Promise.reject(denied()); delete store[coll + '/' + id]; save(); emit(); return Promise.resolve(); },
      onChange: function (f) { listeners.push(f); },
      upload: function (file) { if (role() !== 'qa') return Promise.reject(denied()); var id = 'blob' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); blobs[id] = URL.createObjectURL(file); return Promise.resolve({ id: id, url: blobs[id] }); },
      pdfUrl: function (id) { return blobs[id] ? Promise.resolve(blobs[id]) : Promise.reject(new Error('Στο demo τα PDF ζουν μόνο όσο μένει ανοιχτή η καρτέλα.')); },
      footer: function (f) {
        f.appendChild(el('span', '', 'Demo: τα δεδομένα μένουν σε αυτόν τον browser. Προβολή ως:'));
        Object.keys(PEOPLE).forEach(function (id) {
          var b = el('button', 'background:none;border:0;padding:0;color:inherit;text-decoration:' + (id === me ? 'none' : 'underline') + ';font:inherit;cursor:pointer;font-weight:' + (id === me ? '700' : '400'), PEOPLE[id][0] + ' (' + PEOPLE[id][1] + ')');
          b.type = 'button'; b.onclick = function () { try { localStorage.setItem(IDK, id); } catch (e) {} location.reload(); }; f.appendChild(b);
        });
        var r = el('button', 'background:none;border:0;padding:0;color:inherit;text-decoration:underline;font:inherit;cursor:pointer', 'Επαναφορά demo'); r.type = 'button';
        r.onclick = function () { if (confirm('Θα επανέλθουν τα αρχικά demo δεδομένα. Συνέχεια;')) { try { localStorage.removeItem(KEY); } catch (e) {} location.reload(); } }; f.appendChild(r);
      }
    };
  }

  /* ---------------- Supabase backend ---------------- */
  function sbBackend() {
    var sb = null, session = null, prof = null, listeners = [];
    var INPUT = 'padding:9px 10px;font:inherit;border:1px solid #bbb;border-radius:8px', BTN = 'padding:10px;border:0;border-radius:8px;background:#0a7;color:#fff;font:inherit;cursor:pointer';
    function overlay(build) { var w = el('div', 'position:fixed;inset:0;z-index:9999;background:rgba(5,10,20,.92);display:flex;align-items:center;justify-content:center;padding:16px'); var f = el('form', 'background:#fff;color:#111;border-radius:14px;padding:24px;max-width:360px;width:100%;font:14px system-ui,sans-serif;display:flex;flex-direction:column;gap:12px'); build(f); w.appendChild(f); document.body.appendChild(w); return w; }
    function loadSdk() { return new Promise(function (res, rej) { if (window.supabase) return res(); var s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js'; s.onload = res; s.onerror = function () { rej(new Error('sdk')); }; document.head.appendChild(s); }); }
    function login() { return new Promise(function (res) { var msg, w = overlay(function (f) {
      var em = el('input', INPUT); em.type = 'email'; em.placeholder = 'Email'; em.required = true; em.autocomplete = 'username';
      var pw = el('input', INPUT); pw.type = 'password'; pw.placeholder = 'Κωδικός'; pw.required = true; pw.autocomplete = 'current-password';
      msg = el('div', 'color:#b00020;font-size:13px;min-height:1em'); var b = el('button', BTN, 'Σύνδεση'); b.type = 'submit';
      f.append(el('strong', 'font-size:17px', 'Review Desk · Σύνδεση'), el('div', 'color:#555', 'Η πρόσβαση γίνεται μόνο με πρόσκληση.'), em, pw, msg, b);
      f.onsubmit = function (e) { e.preventDefault(); b.disabled = true; msg.textContent = ''; sb.auth.signInWithPassword({ email: em.value.trim(), password: pw.value }).then(function (r) { if (r.error || !r.data || !r.data.session) { b.disabled = false; msg.textContent = 'Λάθος email ή κωδικός.'; return; } session = r.data.session; w.remove(); res(); }, function () { b.disabled = false; msg.textContent = 'Δεν υπάρχει σύνδεση με τον server.'; }); };
      setTimeout(function () { em.focus(); }, 0); }); }); }
    function askName() { return new Promise(function (res) { var w = overlay(function (f) { var i = el('input', INPUT); i.placeholder = 'π.χ. Νίκος Κ.'; i.maxLength = 40; i.required = true; var b = el('button', BTN, 'Συνέχεια'); b.type = 'submit';
      f.append(el('strong', 'font-size:17px', 'Πώς σε λένε;'), el('div', 'color:#555', 'Το όνομα θα φαίνεται στις αξιολογήσεις και στο ιστορικό.'), i, b);
      f.onsubmit = function (e) { e.preventDefault(); res(i.value.trim().slice(0, 40) || 'Χρήστης'); w.remove(); }; setTimeout(function () { i.focus(); }, 0); }); }); }
    var ready = (async function () {
      await needBody(); await loadSdk();
      sb = window.supabase.createClient(cfg.url, cfg.key, { auth: { persistSession: true, autoRefreshToken: true } });
      var s = await sb.auth.getSession(); session = s && s.data && s.data.session; if (!session) await login();
      var uid = session.user.id, p = await sb.from('rd_profiles').select('id,name,role').eq('id', uid).maybeSingle();
      prof = p && p.data;
      if (!prof) { var n = await askName(); await sb.from('rd_profiles').insert({ id: uid, name: n }); prof = { id: uid, name: n, role: 'analyst' }; }
      sb.channel('rd-docs').on('postgres_changes', { event: '*', schema: 'public', table: 'rd_docs' }, function () { listeners.forEach(function (f) { try { f(); } catch (e) {} }); }).subscribe();
      window.addEventListener('focus', function () { listeners.forEach(function (f) { try { f(); } catch (e) {} }); });
    })();
    function fail(e) { var er = new Error((e && e.message) || 'db'); er.code = (e && (e.code === '42501' || /row-level security/i.test(e.message || ''))) ? 'permission_denied' : 'unavailable'; return er; }
    return {
      ready: ready,
      me: function () { return session.user.id; }, role: function () { return prof.role; },
      profiles: async function (ids) { var r = await sb.from('rd_profiles').select('id,name').in('id', ids || []); var o = {}; ((r && r.data) || []).forEach(function (x) { o[x.id] = { name: x.name }; }); return o; },
      read: async function (coll) { var out = {}, from = 0; for (;;) { var r = await sb.from('rd_docs').select('id,data').eq('coll', coll).order('id').range(from, from + 999); if (r.error) throw fail(r.error); r.data.forEach(function (x) { out[x.id] = x.data; }); if (r.data.length < 1000) break; from += 1000; } return out; },
      get: async function (coll, id) { var r = await sb.from('rd_docs').select('data').eq('path', coll + '/' + id).maybeSingle(); if (r.error) throw fail(r.error); return r.data ? r.data.data : null; },
      write: async function (coll, id, data) { var r = await sb.from('rd_docs').upsert({ path: coll + '/' + id, coll: coll, id: id, aid: aidOf(coll, id), data: data, updated_at: new Date().toISOString() }); if (r.error) throw fail(r.error); listeners.forEach(function (f) { f(); }); },
      del: async function (coll, id) { var r = await sb.from('rd_docs').delete().eq('path', coll + '/' + id); if (r.error) throw fail(r.error); listeners.forEach(function (f) { f(); }); },
      onChange: function (f) { listeners.push(f); },
      upload: async function (file) { var aid = (window.__rdUploadAid || 'misc'), path = aid + '/' + Date.now().toString(36) + '-' + file.name.replace(/[^\w.\-]+/g, '_'); var r = await sb.storage.from('rd-pdfs').upload(path, file, { contentType: 'application/pdf' }); if (r.error) throw fail(r.error); return { id: path, url: '' }; },
      pdfUrl: async function (path) { var r = await sb.storage.from('rd-pdfs').createSignedUrl(path, 120); if (r.error) throw fail(r.error); return r.data.signedUrl; },
      footer: function (f) { f.appendChild(el('span', '', 'Συνδεδεμένος: ' + prof.name + ' · ' + prof.role)); var b = el('button', 'background:none;border:0;padding:0;color:inherit;text-decoration:underline;cursor:pointer;font:inherit', 'Αποσύνδεση'); b.type = 'button'; b.onclick = function () { sb.auth.signOut().then(function () { location.reload(); }); }; f.appendChild(b); }
    };
  }

  backend = REAL ? sbBackend() : demoBackend();

  /* ---------------- claude-like facade ---------------- */
  function collRef(coll) {
    return {
      doc: function (id) { return docRef(coll, id); },
      onSnapshot: function (ok, err) {
        var alive = true, refresh = function () { backend.ready.then(function () { return backend.read(coll); }).then(function (m) { if (alive) ok(snapFrom(m)); }, function (e) { if (alive && err) err(e); }); };
        backend.onChange(refresh); refresh(); return function () { alive = false; };
      }
    };
  }
  function docRef(coll, id) {
    return {
      id: id,
      get: function () { return backend.ready.then(function () { return backend.get(coll, id); }).then(function (d) { return { exists: d != null, data: function () { return d; } }; }); },
      set: function (d) { return backend.ready.then(function () { return backend.write(coll, id, d); }); },
      delete: function () { return backend.ready.then(function () { return backend.del(coll, id); }); }
    };
  }
  var db = { collection: function (p) { return collRef(p); }, doc: function (p) { var x = parts(p); return docRef(x[0], x[1]); } };
  var user = {
    id: function () { return backend.ready.then(function () { return backend.me(); }); },
    role: function () { return backend.ready.then(function () { return backend.role(); }); },
    canEdit: function () { return backend.ready.then(function () { var r = backend.role(); return r === 'qa' || r === 'supervisor'; }); },
    can: function () { return backend.ready.then(function () { return backend.role() !== 'supervisor'; }); },
    profiles: function (ids) { return backend.ready.then(function () { return backend.profiles(ids); }); }
  };
  var assets = {
    upload: function (file) { return backend.ready.then(function () { return backend.upload(file); }); }
  };
  var caps = { db: db, user: user, assets: assets, downloads: { save: function (o) { download(o.filename, o.data); return Promise.resolve(); } } };
  window.claude = { use: function (n) { return Promise.resolve(caps[n] || null); } };
  window.rdPdfUrl = function (id) { return backend.ready.then(function () { return backend.pdfUrl(id); }); };
  /* the page tells us which analyst a PDF belongs to before uploading */
  window.rdSetUploadAid = function (aid) { window.__rdUploadAid = aid; };

  document.addEventListener('DOMContentLoaded', function () {
    var f = el('div', 'max-width:1440px;margin:8px auto 40px;padding:0 16px;font:12.5px/1.5 system-ui,sans-serif;opacity:.8;display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center');
    backend.ready.then(function () { backend.footer(f); document.body.appendChild(f); });
  });
})();
