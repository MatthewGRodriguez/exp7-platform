/* The composer's screen in the Exp7 app, in the place of the MCP Apps SDK: what it asks goes straight to the platform, which answers as the server does (src/app.ts). The platform gives its side
 * on the frame it writes this page in, before it writes it: frame.exp7 = { tool(name, what), run, view(), ... } (the lean's composerMount). It is the platform's own page, never a person's app. */
(function () {
  'use strict';
  var H = window.frameElement.exp7, P = window.parent;
  /* the composer's own functions, and the platform's side of what runs in a box: they are in the platform already */
  ['Geometry', 'Model', 'Link', 'Pieces', 'Apps'].forEach(function (n) { globalThis['Exp7Composer' + n] = P['Exp7Composer' + n]; });
  globalThis.Exp7ComposerHost = H;
  function App() { var me = this; me.callServerTool = function (q) { return H.tool(q.name, q.arguments); }; me.getHostContext = H.context; me.connect = function () { H.up(me); return Promise.resolve(); }; }
  globalThis.Exp7McpApps = Object.freeze({ App: App, applyDocumentTheme: function () { /* it follows the device */ } });
})();
