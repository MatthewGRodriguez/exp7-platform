/** @module Interface jrender:runtime/runtime@0.1.0 **/
export function load(jrb: Uint8Array, w: number, h: number, dpr: number, reduced: boolean): number;
export function resize(w: number, h: number, dpr: number): number;
export function frame(tMs: number): number;
export function reduced(on: boolean): number;
export function pointer(kind: number, x: number, y: number): number;
export function visible(on: boolean): number;
export function seek(ms: number): number;
export function aspect(): number;
export function clicks(): number;
export function bufLen(k: number): number;
export function buf(k: number): Uint8Array;
