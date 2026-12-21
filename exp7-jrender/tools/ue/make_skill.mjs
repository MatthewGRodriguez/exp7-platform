/* Writes the Exp7 composer's agent skill for the UE6 editor (step 3 of the composer's UE6 integration, Matthew 2026-12-21:
 * "Do these"): ue/Plugins/Exp7Composer/skills/exp7-composer/SKILL.md, which the editor's Toolset Registry publishes as an
 * agent skill (AgentMarkdownSkills.Enabled). It is the composer's own setup prompt, taken word for word from the lean
 * (Exp7Composer.steps(), the prompt Copy prompt gives), under a short part on what is different inside the editor. The
 * bridge script itself is left out: the editor is the bridge.
 *   node tools/ue/make_skill.mjs [--check]     (EXP7_LEAN picks the lean, as the tests do)
 * --check writes nothing and exits 1 when the file is not what the lean gives (tests/layer-ue-skill.mjs runs it). */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadLean, leanPath } from '../../tests/lib/lean.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const SKILL = path.resolve(HERE, '../../ue/Plugins/Exp7Composer/skills/exp7-composer/SKILL.md');

export function skillText(version, steps) {
  return [
    '---',
    'name: exp7-composer',
    'description: Work on the Exp7 composer\'s view drafts, app drafts and art (composer ' + version + ') from inside the Unreal editor, through the Exp7Composer tools. Use when the person asks you to make or change an Exp7 view or app in the composer.',
    '---',
    '',
    '# Exp7 composer ' + version + ' in the Unreal editor',
    '',
    'This skill is the composer\'s own setup prompt for composer ' + version + ' (below, word for word), with what is different inside the',
    'Unreal editor first:',
    '',
    '- The editor is the bridge. It serves the composer on 127.0.0.1:47807 itself (the console command exp7.Composer.Bridge status',
    '  says whether it does). Steps 1 and 2 below (python3 and the bridge script) are the editor\'s part: skip them. Do not',
    '  start or stop exp7-bridge.py as a bridge, and do not stop anything on port 47807. Save it as ~/Exp7/exp7-bridge.py only',
    '  to run its --watch (step 5), which reads the drafts folder and never serves; if the editor keeps the drafts in another',
    '  folder, give it with --dir.',
    '- The bridge code is in the editor\'s log (Bridge code: XXXX-XXXX) and in the drafts folder\'s .exp7-bridge-code. Tell the',
    '  person the code, as step 3 below says.',
    '- Read and write the drafts and art with the Exp7Composer tools (Exp7Composer.Bridge, ListDrafts, ReadDraft, WriteDraft,',
    '  ReadArt, WriteArt), each with composer: ' + version + '. Call Exp7Composer.Bridge first: if its composer is not ' + version + ', stop and say so,',
    '  because this skill and the editor are for another composer.',
    '- There is no delete. Removing a view or an app is the person\'s, in the composer.',
    '- Everything else below holds as written: what a draft is, what you may change and what the person approves.',
    '',
    '## The composer\'s setup prompt',
    '',
    steps.replace(/\s+$/, ''),
    ''
  ].join('\n');
}

export async function expected() {
  const W = await loadLean(leanPath(), {});
  const CO = W.Exp7Composer;
  return skillText(CO.VERSION !== undefined ? CO.VERSION : Number((/Exp7 composer (\d+): agent setup/.exec(CO.steps()) || [])[1]), CO.steps());
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const want = await expected();
  if (process.argv.includes('--check')) {
    const have = fs.existsSync(SKILL) ? fs.readFileSync(SKILL, 'utf8') : null;
    if (have !== want) { console.log('SKILL.md is not what the lean gives: run node tools/ue/make_skill.mjs'); process.exit(1); }
    console.log('SKILL.md is what the lean gives');
  } else {
    fs.mkdirSync(path.dirname(SKILL), { recursive: true });
    fs.writeFileSync(SKILL, want);
    console.log('Wrote ' + path.relative(process.cwd(), SKILL) + ' (' + Buffer.byteLength(want) + ' B)');
  }
}
