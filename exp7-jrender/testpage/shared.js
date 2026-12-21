/* JRender test page: which of a lean HTML's shared blocks the page runs, and how.
 * A block with no type (or a JavaScript type) is a script. Every other block is data: the art packs
 * (art-budget-journal, art-exp7-views, art-exp7-chrome) and circuit-wasm are <script type="text/plain"> blocks
 * that the lean's own scripts read with document.getElementById, so they go into the page as the same tags
 * (same type, id, data-enc and text), in page order, and are never run.
 * The renderer blocks are swapped for this repo's src/: jrender and jrender-images run from src/, and the
 * jr-wasm and font blocks are left out because the page adds src/'s binaries under the same ids.
 * plan(blocks) takes { key, type, attrs: [[name, value], ...], text } in page order and returns, in the same order,
 *   { act: 'run', key, from: 'src' | 'lean', text }   a script to run
 *   { act: 'data', key, attrs, text }                  a data tag to add
 *   { act: 'skip', key }                               a renderer binary src/ provides
 * Used by testpage/index.html and checked by tests/testpage.mjs. */
(function (root) {
  'use strict';
  var JS = /^(?:(?:text|application)\/(?:java|ecma)script)?$/i;
  var OURS = { jrender: 1, 'jrender-images': 1 };
  var BINARY = /^jr-(?:wasm|font)/;
  function isScript(type) { return type === null || type === undefined || JS.test(String(type).trim()); }
  function plan(blocks) {
    return blocks.map(function (b) {
      if (BINARY.test(b.key)) return { act: 'skip', key: b.key };
      if (!isScript(b.type)) return { act: 'data', key: b.key, attrs: b.attrs, text: b.text };
      return { act: 'run', key: b.key, from: OURS[b.key] ? 'src' : 'lean', text: b.text };
    });
  }
  root.JRTestShared = { plan: plan, isScript: isScript };
})(typeof window !== 'undefined' ? window : globalThis);
