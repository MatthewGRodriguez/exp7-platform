/* reaches(html) -> what in a box's scripts reaches outside the box, or null. The platform's and the launcher's own boxes are written
 * into the page, not sealed (1.8.221), so their code is held to what a sealed one could do: exp7 and its own document. */
export function reaches(html) {
  const js = [...html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/gi)].map(m => m[1]).join('\n').replace(/\/\*[\s\S]*?\*\//g, ' ');
  const bad = /(?:^|[^.\w$])(parent|top|opener|self|window|globalThis|frames|fetch|eval|Function|XMLHttpRequest|WebSocket|EventSource|Worker|postMessage|indexedDB|localStorage|sessionStorage|location|navigator|import)\b(?!\s*:)|(?:^|[^.\w$])open\s*\(|\.\s*(frameElement|defaultView|ownerDocument|domain|cookie|constructor|contentWindow|contentDocument|sendBeacon|parent|location)\b|\bframeElement\b/.exec(js);
  return bad ? bad[0].trim() : null;
}
