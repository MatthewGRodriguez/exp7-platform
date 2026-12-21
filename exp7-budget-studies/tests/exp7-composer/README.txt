Exp7 composer (stage 11 of the official pipeline in exp7-workflow.html)

Live JRender Exp7 views — Calendar, Board, Plan (reqs), Resources, and the Expense /
Income / Debt / Asset boards — from an exp7-platform lean HTML, on the made-up
fixture atlas (fixtures-budget.mjs). Never real financial data.

The authored stage-5 handle, pivot and rotate art (gizmo-art/gizmo-parts.json) and
the 14 image-set cursors replace the old placeholder squares. Empty gizmo space is
see-through: move is the box border only, so taps fall through to the views. The
Layers panel shows stacking order with visibility, lock, select and reorder.

Transforms: corner scale (proportional, Shift frees), rotate around a movable pivot
(Shift snaps to 15 deg), Cmd-drag distort, Cmd+Shift edge skew, Cmd+Opt+Shift
perspective, move. Groups rotate with PR #53 projective groups
(JRender.quadMatrix / setGroupMatrix) from the composer pack's renderer
(ash/projective-groups). The workflow page's embedded JRender is still
exp7-jrender main 8be9160 and does not have that API; the composer does not fake it.

Save / load: exp7-composition/1 (window.__composer.save()). Proofs: composer.html?proof=1
or postMessage {type:'composer-proof'} from the workflow page.

The workflow bridge (0.9.1+) serves this pack at http://127.0.0.1:8978/composer/ when
the files sit in a composer/ folder next to exp7-workflow.html.

Query: ?src=<renderer dir>  ?lean=<lean HTML url>  ?dpr=<n>  ?themes=demo  ?proof=1

Gate approvals (Nov 29): a gate's decision, questions, stills, note box and Approve / Request changes are rows of the run's own item in the layer prompt
window's context chain. The workflow page draws none of it (Gates section is a pointer plus an Open the composer button). The page keeps the gate data and
checks that a decision comes from a real (trusted) pointer event (window.exp7.decideGate); the composer relays Matthew's click. Tests: gates-in-chain.test.mjs,
proof-run.mjs 'gates in chain', gate-e2e/.
