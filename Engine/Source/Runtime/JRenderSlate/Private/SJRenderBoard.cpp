#include "SJRenderBoard.h"
#if PLATFORM_MAC
#include "HAL/PlatformApplicationMisc.h"
#include "JRenderCore.h"
#include "Rendering/DrawElements.h"
#include "RenderingThread.h"

// JRender's modifier bits. Unreal on Mac reports the Command key as Control and the Control key as Command.
static int32 Mods(const FInputEvent& E) { return (E.IsShiftDown() ? 1 : 0) | (E.IsCommandDown() ? 2 : 0) | (E.IsAltDown() ? 4 : 0) | (E.IsControlDown() ? 8 : 0); }

void SJRenderBoard::Construct(const FArguments& InArgs) { From = InArgs._From; Element = MakeShared<FJRenderElement, ESPMode::ThreadSafe>(); }

SJRenderBoard::~SJRenderBoard()
{
	if (Scene) { jrd_free(Scene); }
	// the render thread may still be drawing this element
	ENQUEUE_RENDER_COMMAND(JRenderRelease)([E = MoveTemp(Element)](FRHICommandListImmediate&) mutable { E.Reset(); });
}

void SJRenderBoard::Tick(const FGeometry& Geometry, const double Time, const float Delta)
{
	if (Geometry.Scale <= 0.f) { return; }
	if (Dpr == 0.f) { Dpr = Geometry.Scale; Script.Start(Size, Dpr, From); }
	else if (Scene && !FMath::IsNearlyEqual(Dpr, Geometry.Scale)) { Dpr = Geometry.Scale; Script.Call("scale", { Dpr }); } // another display density
	Script.Call("tick", { Time * 1000.0 });
	FString H; Script.Call("scene", {}, &H); Scene = FCString::Atoi(*H); // a rebuilt view has a new scene
	if (Scene && (jrd_flags(Scene) & JRender::DrawChanged)) { Publish(); }
}

void SJRenderBoard::Publish()
{
	TSharedPtr<FJRenderSnapshot, ESPMode::ThreadSafe> S = MakeShared<FJRenderSnapshot, ESPMode::ThreadSafe>();
	S->Vertices.Append(jrd_ptr(Scene, 0), jrd_len(Scene, 0));
	S->Groups.Append(jrd_ptr(Scene, 1), jrd_len(Scene, 1));
	FMemory::Memcpy(&S->Ndc, jrd_ptr(Scene, 2), 16);
	const uint32 RangeBytes = jrd_len(Scene, 3);
	S->Ranges.SetNumUninitialized(RangeBytes / 4);
	FMemory::Memcpy(S->Ranges.GetData(), jrd_ptr(Scene, 3), RangeBytes);
	S->PixelSize = FIntPoint(FMath::RoundToInt(Size.X * Dpr), FMath::RoundToInt(Size.Y * Dpr));
	jrd_clean(Scene);
	ENQUEUE_RENDER_COMMAND(JRenderSnapshot)([E = Element, S](FRHICommandListImmediate&) { E->SetSnapshot_RenderThread(S); });
	Invalidate(EInvalidateWidgetReason::Paint);
}

int32 SJRenderBoard::OnPaint(const FPaintArgs& Args, const FGeometry& Geometry, const FSlateRect& Culling, FSlateWindowElementList& Out, int32 Layer, const FWidgetStyle& Style, bool bEnabled) const
{
	if (!Scene) { return Layer; }
	const FSlateRect R = Geometry.GetRenderBoundingRect();
	const FSlateRect C = R.IntersectionWith(Culling);
	const FIntPoint At(FMath::RoundToInt(R.Left), FMath::RoundToInt(R.Top));
	const FIntRect Clip(FMath::RoundToInt(C.Left), FMath::RoundToInt(C.Top), FMath::RoundToInt(C.Right), FMath::RoundToInt(C.Bottom));
	ENQUEUE_RENDER_COMMAND(JRenderPlacement)([E = Element, At, Clip](FRHICommandListImmediate&) { E->SetPlacement_RenderThread(At, Clip); });
	FSlateDrawElement::MakeCustom(Out, Layer, Element);
	return Layer;
}

bool SJRenderBoard::Pointer(int32 Kind, const FGeometry& Geometry, const FPointerEvent& Event)
{
	if (!Scene) { return false; }
	const FVector2f P(Geometry.AbsoluteToLocal(Event.GetScreenSpacePosition()));
	return Script.Call("pointer", { Kind, P.X, P.Y, Event.IsMouseButtonDown(EKeys::LeftMouseButton) ? 1 : 0, Mods(Event) });
}

FReply SJRenderBoard::OnMouseMove(const FGeometry& Geometry, const FPointerEvent& Event) { return Pointer(0, Geometry, Event) ? FReply::Handled() : FReply::Unhandled(); }

FReply SJRenderBoard::OnMouseButtonDown(const FGeometry& Geometry, const FPointerEvent& Event)
{
	if (Event.GetEffectingButton() != EKeys::LeftMouseButton || !Pointer(1, Geometry, Event)) { return FReply::Unhandled(); }
	return FReply::Handled().CaptureMouse(SharedThis(this)).SetUserFocus(SharedThis(this), EFocusCause::Mouse);
}

FReply SJRenderBoard::OnMouseButtonUp(const FGeometry& Geometry, const FPointerEvent& Event)
{
	if (Event.GetEffectingButton() != EKeys::LeftMouseButton || !Pointer(2, Geometry, Event)) { return FReply::Unhandled(); }
	return FReply::Handled().ReleaseMouseCapture();
}

FReply SJRenderBoard::OnMouseWheel(const FGeometry& Geometry, const FPointerEvent& Event)
{
	if (!Scene) { return FReply::Unhandled(); }
	constexpr float PixelsPerStep = 40.f;
	const FVector2f P(Geometry.AbsoluteToLocal(Event.GetScreenSpacePosition()));
	return Script.Call("wheel", { P.X, P.Y, 0, -Event.GetWheelDelta() * PixelsPerStep }) ? FReply::Handled() : FReply::Unhandled();
}

void SJRenderBoard::OnMouseLeave(const FPointerEvent& Event) { if (Scene && !HasMouseCapture()) { Script.Call("pointer", { 3, -1, -1, 0, 0 }); } }
void SJRenderBoard::OnMouseCaptureLost(const FCaptureLostEvent& Event) { if (Scene) { Script.Call("pointer", { 4, -1, -1, 0, 0 }); } }

FCursorReply SJRenderBoard::OnCursorQuery(const FGeometry& Geometry, const FPointerEvent& Event) const
{
	return Scene && (jrd_flags(Scene) & JRender::CursorHand) ? FCursorReply::Cursor(EMouseCursor::Hand) : FCursorReply::Cursor(EMouseCursor::Default);
}

/** The key as a browser names it, for JRender's text field. */
static FString BrowserKey(const FKeyEvent& E)
{
	static const TMap<FKey, FString> Names = { { EKeys::Left, TEXT("ArrowLeft") }, { EKeys::Right, TEXT("ArrowRight") }, { EKeys::Up, TEXT("ArrowUp") }, { EKeys::Down, TEXT("ArrowDown") },
		{ EKeys::BackSpace, TEXT("Backspace") }, { EKeys::Delete, TEXT("Delete") }, { EKeys::Enter, TEXT("Enter") }, { EKeys::Tab, TEXT("Tab") }, { EKeys::Escape, TEXT("Escape") },
		{ EKeys::Home, TEXT("Home") }, { EKeys::End, TEXT("End") } };
	if (const FString* N = Names.Find(E.GetKey())) { return *N; }
	const FString K = E.GetKey().ToString();
	return K.Len() == 1 ? K.ToLower() : K;
}

FReply SJRenderBoard::OnKeyDown(const FGeometry& Geometry, const FKeyEvent& Event)
{
	if (!Scene) { return FReply::Unhandled(); }
	const FString Key = BrowserKey(Event);
	if (Event.IsControlDown() && !Event.IsAltDown()) // Command on a Mac
	{
		if (Key == TEXT("c") || Key == TEXT("x"))
		{
			FString Text; Script.Call("copy", { Key == TEXT("x") ? 1 : 0 }, &Text);
			if (!Text.IsEmpty()) { FPlatformApplicationMisc::ClipboardCopy(*Text); return FReply::Handled(); }
		}
		else if (Key == TEXT("v")) { FString Text; FPlatformApplicationMisc::ClipboardPaste(Text); if (Script.CallTrue("paste", { Text })) { return FReply::Handled(); } }
	}
	return Script.CallTrue("key", { 1, Key, static_cast<double>(Event.GetKeyCode()), Mods(Event) }) ? FReply::Handled() : FReply::Unhandled();
}

FReply SJRenderBoard::OnKeyUp(const FGeometry& Geometry, const FKeyEvent& Event)
{
	if (Scene) { Script.Call("key", { 0, BrowserKey(Event), static_cast<double>(Event.GetKeyCode()), Mods(Event) }); }
	return FReply::Unhandled();
}

FReply SJRenderBoard::OnKeyChar(const FGeometry& Geometry, const FCharacterEvent& Event)
{
	const TCHAR C = Event.GetCharacter();
	if (!Scene || C < 32 || C == 127 || Event.IsControlDown() || Event.IsCommandDown()) { return FReply::Unhandled(); }
	return Script.CallTrue("char", { FString::Chr(C) }) ? FReply::Handled() : FReply::Unhandled();
}
#endif
