#pragma once
#include "JRenderElement.h"
#include "JRenderScript.h"
#include "Widgets/SLeafWidget.h"

/** Exp7's Expense board, live: Slate's input goes to JRender and Exp7's own code; what changes is drawn again. */
class SJRenderBoard : public SLeafWidget
{
public:
	SLATE_BEGIN_ARGS(SJRenderBoard) {}
		SLATE_ARGUMENT(FString, From) // see FJRenderScript::Start
	SLATE_END_ARGS()
	void Construct(const FArguments& InArgs);
	virtual ~SJRenderBoard() override;

	virtual void Tick(const FGeometry& Geometry, const double Time, const float Delta) override;
	virtual int32 OnPaint(const FPaintArgs& Args, const FGeometry& Geometry, const FSlateRect& Culling, FSlateWindowElementList& Out, int32 Layer, const FWidgetStyle& Style, bool bEnabled) const override;
	virtual FVector2D ComputeDesiredSize(float) const override { return FVector2D(Size); }

	virtual bool SupportsKeyboardFocus() const override { return true; }
	virtual FReply OnMouseMove(const FGeometry& Geometry, const FPointerEvent& Event) override;
	virtual FReply OnMouseButtonDown(const FGeometry& Geometry, const FPointerEvent& Event) override;
	virtual FReply OnMouseButtonDoubleClick(const FGeometry& Geometry, const FPointerEvent& Event) override { return OnMouseButtonDown(Geometry, Event); }
	virtual FReply OnMouseButtonUp(const FGeometry& Geometry, const FPointerEvent& Event) override;
	virtual FReply OnMouseWheel(const FGeometry& Geometry, const FPointerEvent& Event) override;
	virtual void OnMouseLeave(const FPointerEvent& Event) override;
	virtual void OnMouseCaptureLost(const FCaptureLostEvent& Event) override;
	virtual FCursorReply OnCursorQuery(const FGeometry& Geometry, const FPointerEvent& Event) const override;
	virtual FReply OnKeyDown(const FGeometry& Geometry, const FKeyEvent& Event) override;
	virtual FReply OnKeyUp(const FGeometry& Geometry, const FKeyEvent& Event) override;
	virtual FReply OnKeyChar(const FGeometry& Geometry, const FCharacterEvent& Event) override;

	// for checks
	FJRenderScript& GetScript() { return Script; }
	uint32 GetScene() const { return Scene; }
	int32 SceneDraws() const { return Element->SceneDraws; }
	int32 Composites() const { return Element->Composites; }

private:
	bool Pointer(int32 Kind, const FGeometry& Geometry, const FPointerEvent& Event);
	void Publish();
	mutable FJRenderScript Script;
	TSharedPtr<FJRenderElement, ESPMode::ThreadSafe> Element;
	FString From;
	uint32 Scene = 0;
	FVector2f Size = FVector2f(1024, 796);
	float Dpr = 0.f;
};
