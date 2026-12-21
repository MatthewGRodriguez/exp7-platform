// JRender's draw-list host ABI (the jrd_* exports of exp7-jrender rust/runtime/src/dl.rs), linked natively.
// The same calls the browser host makes on the wasm module. Every call runs on the game thread: the runtime keeps one
// global state and is not thread safe.
#pragma once

#include "CoreTypes.h"

extern "C"
{
	uint8* jrd_alloc(uint32 N);                       // input buffer for the next load, patch or font
	int32 jrd_font();                                 // load a JRF font from the input buffer: id >= 0, or -1
	uint32 jrd_create(float W, float H, float Dpr);   // scene handle, 0 on failure
	void jrd_free(uint32 Scene);
	int32 jrd_load(uint32 Scene);                     // load a draw list from the input buffer: < 0 on failure
	uint32 jrd_resize(uint32 Scene, float W, float H, float Dpr);
	uint32 jrd_compact(uint32 Scene);                 // tessellate what the view needs; returns flags
	void jrd_clean(uint32 Scene);                     // the host has taken this frame's changes
	uint32 jrd_pointer(uint32 Scene, uint32 Kind, float X, float Y, uint32 Buttons);
	uint32 jrd_wheel(uint32 Scene, float X, float Y, float Dx, float Dy);
	uint32 jrd_flags(uint32 Scene);
	const uint8* jrd_ptr(uint32 Scene, uint32 K);     // 0 vertices, 1 group table, 2 uniform, 3 draw ranges
	uint32 jrd_len(uint32 Scene, uint32 K);           // bytes
}
