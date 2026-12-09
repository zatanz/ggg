/* Only PoE beta keys on the shared GitHub Pages origin. No legacy-key migration. */
(() => {
 "use strict";
 const prefix = "poe-ae-beta-r3:";
 const withPrefix = key => prefix + String(key);
 window.POE_BETA_STORAGE = Object.freeze({
  getItem: key => window.localStorage.getItem(withPrefix(key)),
  setItem: (key, value) => window.localStorage.setItem(withPrefix(key), value),
  removeItem: key => window.localStorage.removeItem(withPrefix(key))
 });
})();
