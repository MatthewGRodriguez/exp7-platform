/** @module Interface jrender:sm-pose/mixer@0.1.0 **/
export function go(state: number, tMs: number): number;
export function tick(tMs: number): number;
export function cur(): number;
export function setEdgeMs(ms: number): void;
export function getPose(): Pose;
export interface Pose {
  scale: number,
  lift: number,
  op: number,
  ring: number,
}
