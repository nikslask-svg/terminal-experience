/* Shared mode: maps db / user / downloads onto Supabase (login + shared table). Active only if config.js has url and key. */
(function () {
  'use strict';
  var cfg = window.RD_SUPABASE;
  if (!cfg || !cfg.url || !cfg.key) return;
  var sb = null, session = null, cache = {}, subs = [], listening = false, loadedOnce = false;

  function el(tag, css, text) { var e = document.createElement(tag); if (css) e.style.cssText = css; if (text != null) e.textContent = text; return e; }
  function overlay(build) {
    var w = el('div', 'position:fixed;inset:0;z-index:9999;background:rgba(5,10,20,.92);display:flex;align-items:center;justify-content:center;padding:16px');
    var f = el('form', 'background:#fff;color:#111;border-radius:14px;padding:24px;max-width:360px;width:100%;font:14px system-ui,sans-serif;display:flex;flex-direction:column;gap:12px');
    build(f); w.appendChild(f); document.body.appendChild(w); return { w: w, f: f };
  }
  var INPUT = 'padding:9px 10px;font:inherit;border:1px solid #bbb;border-radius:8px';
  var BTN = 'padding:10px;border:0;border-radius:8px;background:#0a7;color:#fff;font:inherit;cursor:pointer';

  function loadSdk() {
    return new Promise(function (res, rej) {
      if (window.supabase) return res();
      var s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js';
      s.onload = res; s.onerror = function () { rej(new Error('Δεν φορτώθηκε η βιβλιοθήκη σύνδεσης.')); };
      document.head.appendChild(s);
    });
  }
  function needBody() { return new Promise(function (r) { if (document.body) r(); else document.addEventListener('DOMContentLoaded', r); }); }

  function login() {
    return new Promise(function (res) {
      var msg;
      var o = overlay(function (f) {
        var t = el('strong', 'font-size:17px', 'Returns Desk · Σύνδεση');
        var em = el('input', INPUT); em.type = 'email'; em.placeholder = 'Email'; em.required = true; em.autocomplete = 'username';
        var pw = el('input', INPUT); pw.type = 'password'; pw.placeholder = 'Κωδικός'; pw.required = true; pw.autocomplete = 'current-password';
        msg = el('div', 'color:#b00020;font-size:13px;min-height:1em');
        var b = el('button', BTN, 'Σύνδεση'); b.type = 'submit';
        f.append(t, el('div', 'color:#555', 'Η πρόσβαση γίνεται μόνο με πρόσκληση.'), em, pw, msg, b);
        f.onsubmit = function (e) {
          e.preventDefault(); b.disabled = true; msg.textContent = '';
          sb.auth.signInWithPassword({ email: em.value.trim(), password: pw.value }).then(function (r) {
            if (r.error || !r.data || !r.data.session) { b.disabled = false; msg.textContent = 'Λάθος email ή κωδικός.'; return; }
            session = r.data.session; o.w.remove(); res();
          }, function () { b.disabled = false; msg.textContent = 'Δεν υπάρχει σύνδεση με τον server.'; });
        };
        setTimeout(function () { em.focus(); }, 0);
      });
    });
  }
  function askName() {
    return new Promise(function (res) {
      var o = overlay(function (f) {
        var t = el('strong', 'font-size:17px', 'Πώς σε λένε;');
        var i = el('input', INPUT); i.placeholder = 'π.χ. Νίκος Κ.'; i.maxLength = 40; i.required = true;
        var b = el('button', BTN, 'Συνέχεια'); b.type = 'submit';
        f.append(t, el('div', 'color:#555', 'Το όνομα θα φαίνεται δίπλα σε κάθε αλλαγή σου.'), i, b);
        f.onsubmit = function (e) { e.preventDefault(); var n = i.value.trim().slice(0, 40) || 'Χρήστης'; sb.from('profiles').upsert({ id: session.user.id, name: n }).then(function () { o.w.remove(); res(n); }, function () { o.w.remove(); res(n); }); };
        setTimeout(function () { i.focus(); }, 0);
      });
    });
  }

  var myName = '';
  var ready = (async function () {
    await needBody(); await loadSdk();
    sb = window.supabase.createClient(cfg.url, cfg.key, { auth: { persistSession: true, autoRefreshToken: true } });
    var s = await sb.auth.getSession(); session = s && s.data && s.data.session;
    if (!session) await login();
    var p = await sb.from('profiles').select('name').eq('id', session.user.id).maybeSingle();
    myName = (p && p.data && p.data.name) || await askName();
    addFooter();
  })();

  function addFooter() {
    var f = el('div', 'max-width:1440px;margin:8px auto 40px;padding:0 16px;font:12.5px/1.5 system-ui,sans-serif;opacity:.75;display:flex;flex-wrap:wrap;gap:6px 16px;align-items:center');
    f.appendChild(el('span', '', 'Συνδεδεμένος: ' + myName + ' · κοινή βάση'));
    var b = el('button', 'background:none;border:0;padding:0;color:inherit;text-decoration:underline;cursor:pointer;font:inherit', 'Αποσύνδεση');
    b.type = 'button'; b.onclick = function () { sb.auth.signOut().then(function () { location.reload(); }); };
    f.appendChild(b); document.body.appendChild(f);
  }

  function snap() {
    var docs = Object.keys(cache).map(function (id) { var d = cache[id]; return { id: id, exists: true, data: function () { return d; }, metadata: { fromCache: false } }; });
    return { docs: docs, size: docs.length, empty: !docs.length, metadata: { fromCache: false } };
  }
  function emit() { var s = snap(); subs.forEach(function (f) { try { f.ok(s); } catch (e) { console.error(e); } }); }
  function fail(e) { var er = new Error((e && e.message) || 'db error'); er.code = (e && e.code === '42501') ? 'permission_denied' : 'unavailable'; subs.forEach(function (f) { if (f.err) try { f.err(er); } catch (x) {} }); return er; }
  async function fetchAll() {
    var out = {}, from = 0, step = 1000;
    for (;;) {
      var r = await sb.from('returns_docs').select('id,data').order('id').range(from, from + step - 1);
      if (r.error) throw r.error;
      r.data.forEach(function (x) { out[x.id] = x.data; });
      if (r.data.length < step) break; from += step;
    }
    return out;
  }
  async function startListening() {
    if (listening) return; listening = true;
    sb.channel('returns-docs').on('postgres_changes', { event: '*', schema: 'public', table: 'returns_docs' }, function (p) {
      if (p.eventType === 'DELETE') { if (p.old && p.old.id) delete cache[p.old.id]; }
      else if (p.new && p.new.id) cache[p.new.id] = p.new.data;
      emit();
    }).subscribe();
    window.addEventListener('focus', function () { fetchAll().then(function (d) { cache = d; emit(); }, function () {}); });
  }
  function newId() { return 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function write(id, data) {
    return ready.then(function () { return sb.from('returns_docs').upsert({ id: id, data: data, updated_at: new Date().toISOString() }); })
      .then(function (r) { if (r.error) throw r.error; cache[id] = data; emit(); });
  }
  function ref(id) {
    return {
      id: id,
      set: function (d) { return write(id, d); },
      update: function (d) { return ready.then(function () { if (!cache[id]) throw new Error('not found'); return write(id, Object.assign({}, cache[id], d)); }); },
      delete: function () { return ready.then(function () { return sb.from('returns_docs').delete().eq('id', id); }).then(function (r) { if (r.error) throw r.error; delete cache[id]; emit(); }); }
    };
  }
  var coll = {
    doc: function (id) { return ref(id || newId()); },
    add: function (d) { var id = newId(); return write(id, d).then(function () { return ref(id); }); },
    onSnapshot: function (ok, err) {
      var sub = { ok: ok, err: err }; subs.push(sub);
      ready.then(fetchAll).then(function (d) { cache = d; loadedOnce = true; ok(snap()); return startListening(); }, fail);
      return function () { subs = subs.filter(function (f) { return f !== sub; }); };
    }
  };
  function download(name, text, type) {
    var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: type || 'text/plain;charset=utf-8' })); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  }
  var caps = {
    db: { collection: function () { return coll; } },
    user: {
      id: function () { return ready.then(function () { return session.user.id; }); },
      can: function () { return Promise.resolve(true); },
      profiles: function (ids) {
        return ready.then(function () { return sb.from('profiles').select('id,name').in('id', ids || []); }).then(function (r) {
          var o = {}; ((r && r.data) || []).forEach(function (x) { o[x.id] = { name: x.name }; }); return o;
        });
      }
    },
    downloads: { save: function (o) { download(o.filename, o.data, 'text/csv;charset=utf-8'); return Promise.resolve(); } }
  };
  window.claude = { use: function (n) { return Promise.resolve(caps[n] || null); } };
})();
