// C ABI of exp7-jrender's Rust core (rust/runtime/src/dl.rs), linked as a static library. The core keeps global state: game thread only.
#pragma once
#include "CoreMinimal.h"
extern "C"
{
	uint8* jrd_alloc(uint32 Bytes);
	int32 jrd_font();
	uint32 jrd_create(float W, float H, float Dpr);
	void jrd_free(uint32 Scene);
	int32 jrd_load(uint32 Scene);
	int32 jrd_patch(uint32 Scene);
	uint32 jrd_resize(uint32 Scene, float W, float H, float Dpr);
	uint32 jrd_compact(uint32 Scene);
	uint32 jrd_pointer2(uint32 Scene, uint32 Kind, float X, float Y, uint32 Buttons, uint32 PointerId, uint32 Mods);
	void jrd_drag_threshold(uint32 Scene, float Px);
	uint32 jrd_wheel(uint32 Scene, float X, float Y, float Dx, float Dy);
	uint32 jrd_key(uint32 Scene, uint32 Down, uint32 Code);
	uint32 jrd_scroll(uint32 Scene, uint32 Group, float X, float Y);
	float jrd_scroll_x(uint32 Scene, uint32 Group);
	float jrd_scroll_y(uint32 Scene, uint32 Group);
	uint32 jrd_scroll_at(uint32 Scene, float X, float Y);
	uint32 jrd_node_flags(uint32 Scene, uint32 Node);
	uint32 jrd_hit(uint32 Scene, float X, float Y);
	uint32 jrd_flags(uint32 Scene);
	void jrd_budget(uint32 Scene, uint32 Verts);
	uint32 jrd_work(uint32 Scene, uint32 Verts);
	void jrd_clean(uint32 Scene);
	void jrd_events_clear(uint32 Scene);
	const uint8* jrd_ptr(uint32 Scene, uint32 Kind); // 0 vertices, 1 groups, 2 uniform, 3 draw ranges, 5 events
	uint32 jrd_len(uint32 Scene, uint32 Kind);
}
namespace JRender
{
	// jrd_flags
	constexpr uint32 DrawChanged = 1 | 2 | 4 | 8 | 16; // vertices, groups, uniform, ranges, reallocated
	constexpr uint32 CursorHand = 128;
}
