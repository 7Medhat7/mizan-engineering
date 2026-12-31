/* Browser-local persistence: settings, calculation history, favourites.
   No account and no server in this version, so this is the whole data layer. */
(function (root) {
  'use strict';
  var KEY = 'mizan.v1';

  var defaults = {
    lang: 'en',
    theme: 'dark',
    precision: 6,
    notation: 'auto',
    defaultCode: 'EN1992',
    history: [],
    favorites: []
  };

  var state = load();

  function load() {
    try {
      var raw = root.localStorage && root.localStorage.getItem(KEY);
      if (!raw) return JSON.parse(JSON.stringify(defaults));
      var parsed = JSON.parse(raw);
      return Object.assign(JSON.parse(JSON.stringify(defaults)), parsed);
    } catch (e) {
      return JSON.parse(JSON.stringify(defaults));
    }
  }
  function save() {
    try { root.localStorage && root.localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* private mode */ }
  }
  function get(k) { return state[k]; }
  function set(k, v) { state[k] = v; save(); }

  function addHistory(entry) {
    entry.id = 'h' + Date.now() + Math.random().toString(36).slice(2, 6);
    entry.ts = Date.now();
    state.history.unshift(entry);
    if (state.history.length > 300) state.history.length = 300;
    save();
    return entry;
  }
  function removeHistory(id) {
    state.history = state.history.filter(function (h) { return h.id !== id; });
    save();
  }
  function clearHistory() { state.history = []; save(); }

  function favKey(f) { return f.type + ':' + f.id; }
  function isFav(type, id) {
    return state.favorites.some(function (f) { return favKey(f) === type + ':' + id; });
  }
  function toggleFav(type, id, label) {
    if (isFav(type, id)) {
      state.favorites = state.favorites.filter(function (f) { return favKey(f) !== type + ':' + id; });
      save();
      return false;
    }
    state.favorites.unshift({ type: type, id: id, label: label || id, ts: Date.now() });
    save();
    return true;
  }
  function clearFavs() { state.favorites = []; save(); }

  var API = {
    get: get, set: set, state: state,
    addHistory: addHistory, removeHistory: removeHistory, clearHistory: clearHistory,
    isFav: isFav, toggleFav: toggleFav, clearFavs: clearFavs, favKey: favKey
  };
  root.EC = root.EC || {};
  root.EC.store = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
