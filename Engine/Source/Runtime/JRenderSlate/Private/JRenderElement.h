#pragma once
#include "CoreMinimal.h"
#include "RenderGraphResources.h"
#include "Rendering/RenderingCommon.h"

/** The core's output buffers for one scene state, copied on the game thread and never changed after. */
struct FJRenderSnapshot
{
	TArray<uint8> Vertices; // 16 bytes each: float2 position, rgba8, uint group
	TArray<uint8> Groups;   // 128 bytes each
	TArray<uint32> Ranges;  // first, count
	FVector4f Ndc = FVector4f(0, 0, 0, 0);
	FIntPoint PixelSize = FIntPoint::ZeroValue;
};

/** Slate's custom draw hook. Lives as long as its widget; state reaches the render thread by render command. */
class FJRenderElement : public ICustomSlateElement
{
public:
	void SetSnapshot_RenderThread(TSharedPtr<const FJRenderSnapshot, ESPMode::ThreadSafe> In) { Snapshot = MoveTemp(In); SceneTexture.SafeRelease(); }
	void SetPlacement_RenderThread(FIntPoint InOrigin, FIntRect InClip) { Origin = InOrigin; Clip = InClip; }
	virtual void Draw_RenderThread(FRDGBuilder& GraphBuilder, const FDrawPassInputs& Inputs) override;

	std::atomic<int32> SceneDraws { 0 };
	std::atomic<int32> Composites { 0 };

private:
	TSharedPtr<const FJRenderSnapshot, ESPMode::ThreadSafe> Snapshot;
	TRefCountPtr<IPooledRenderTarget> SceneTexture; // the resolved scene, redrawn only when the snapshot changes
	FIntPoint Origin = FIntPoint::ZeroValue;
	FIntRect Clip;
	bool bLogged = false;
};
