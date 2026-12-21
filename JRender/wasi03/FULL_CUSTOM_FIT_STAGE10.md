# Stage10 full custom calendar fit

The actual full ten-tab controller exposed an overflow not covered by the smaller standard calendar fixture: an 8px minimum line height produced 200px of text inside a fixed 78px day (72px usable) for 24 long labels plus the day number.

Native layout now preserves prior geometry whenever it fits. Only in the overflow case it binary-searches a proportional font/line-height fit using actual native font measurements and wrapping, retaining every label and glyph, without ellipsis. The same 25 entries now occupy 71.9999999675px; font size 2.1333333324. Equal day cell dimensions remain unchanged. No application score/risk logic changed.

Validation on actual WASI0.3/Node24 JSPI: all seven-buffer core parity (22 checks), original native layout/keyed diff production parity (682 checks), exact candidate embedded full custom scenes and crowded text stress pass. Hardware GPU/pixel QA was not performed.

Integration source and reports live in authoritative JEditor/wasi03_eval. Its guest retains the original controller and custom transforms in Boa inside WASI; this is not a native Rust rewrite of the controller.
