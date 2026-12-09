/* Maps the Claude artifact runtime (db / user / downloads) onto the desktop app's local storage. */
(function () {
  'use strict';
  var api = window.deskApi;
  if (!api) return;
  var cache = {}, ready = null, subs = [];
  function snap() {
    var ids = Object.keys(cache);
    var docs = ids.map(function (id) {
      var d = cache[id];
      return { id: id, exists: true, data: function () { return d; }, metadata: { fromCache: false } };
    });
    return { docs: docs, size: docs.length, empty: !docs.length, metadata: { fromCache: false } };
  }
  function emit() { var s = snap(); subs.forEach(function (f) { try { f(s); } catch (e) { console.error(e); } }); }
  function load() {
    if (!ready) ready = api.getAll().then(function (docs) { cache = docs || {}; });
    return ready;
  }
  api.onChange(function (docs) { cache = docs || {}; emit(); });
  function ref(id) {
    return {
      id: id,
      set: function (d) { return api.op({ type: 'set', id: id, data: d }); },
      update: function (d) { return api.op({ type: 'update', id: id, data: d }); },
      delete: function () { return api.op({ type: 'delete', id: id }); }
    };
  }
  var coll = {
    doc: function (id) { return ref(id || ('d' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7))); },
    add: function (d) {
      var id = 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
      return api.op({ type: 'set', id: id, data: d }).then(function () { return ref(id); });
    },
    onSnapshot: function (ok) {
      subs.push(ok);
      load().then(function () { try { ok(snap()); } catch (e) { console.error(e); } });
      return function () { subs = subs.filter(function (f) { return f !== ok; }); };
    }
  };
  var caps = {
    db: { collection: function () { return coll; } },
    user: {
      id: function () { return Promise.resolve(api.user); },
      can: function () { return Promise.resolve(true); },
      profiles: function (ids) { var o = {}; (ids || []).forEach(function (i) { o[i] = { name: i }; }); return Promise.resolve(o); }
    },
    downloads: { save: function (o) { return api.saveFile(o.filename, o.data).then(function (r) { if (r && r.canceled) { var e = new Error('declined'); e.code = 'declined'; throw e; } }); } }
  };
  window.claude = { use: function (name) { return Promise.resolve(caps[name] || null); } };
})();
