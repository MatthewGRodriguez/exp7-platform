// One Exp7 view drawn by JRender inside Slate's own frame (a custom Slate element), not over it.
// Strict fail and carry on: a view whose files or draw list fail draws nothing, says why once in the log, and the editor
// carries on. Bound driven: the widget asks for the view's own width; its height is what the parent gives it.
#pragma once

#include "Widgets/SLeafWidget.h"

class FExp7DLElement;

class EXP7JRENDER_API SExp7View : public SLeafWidget
{
public:
	SLATE_BEGIN_ARGS(SExp7View) {}
		SLATE_ARGUMENT(FString, ViewFile)     // draw list bytes, from ue/tools/capture_view.mjs
		SLATE_ARGUMENT(float, ViewWidth)      // the width the view was laid out at
	SLATE_END_ARGS()

	void Construct(const FArguments& InArgs);
	virtual ~SExp7View() override;

	virtual int32 OnPaint(const FPaintArgs& Args, const FGeometry& AllottedGeometry, const FSlateRect& MyCullingRect,
		FSlateWindowElementList& OutDrawElements, int32 LayerId, const FWidgetStyle& InWidgetStyle, bool bParentEnabled) const override;
	virtual FVector2D ComputeDesiredSize(float LayoutScaleMultiplier) const override;
	virtual FReply OnMouseWheel(const FGeometry& MyGeometry, const FPointerEvent& MouseEvent) override;
	virtual FReply OnMouseMove(const FGeometry& MyGeometry, const FPointerEvent& MouseEvent) override;
	virtual bool SupportsKeyboardFocus() const override { return false; }

	// Where the view was last drawn in its window's output, in pixels, and at what scale (pixels per point): what
	// Exp7.CaptureView crops the window's picture to. Empty before the first paint.
	FIntRect GetDrawRect() const { return DrawRect; }
	float GetDrawScale() const { return SceneDpr; }

private:
	uint32 Scene = 0;
	float Width = 0.f;
	mutable FVector2f SceneSize = FVector2f::ZeroVector;
	mutable float SceneDpr = 0.f;
	mutable FIntRect DrawRect;
	TSharedPtr<FExp7DLElement, ESPMode::ThreadSafe> Element;
};
