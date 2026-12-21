// JRender inside Slate's frame. On the game thread SExp7View feeds JRender (the native Rust runtime) its size and input and
// takes a copy of each changed frame (vertices, group table, uniform, draw ranges). On the render thread FExp7DLElement draws
// the frame with the draw-list shader (Exp7JRenderDL.usf) into a 4x MSAA target the size of the widget's rect, cleared to
// transparent, as the browser draws with 4x MSAA; resolves it; and lays it over Slate's own output texture inside the rect.
#include "SExp7View.h"

#include "Exp7JRenderABI.h"
#include "GlobalShader.h"
#include "Interfaces/IPluginManager.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
#include "PipelineStateCache.h"
#include "RenderGraphBuilder.h"
#include "RenderGraphUtils.h"
#include "Rendering/DrawElementTypes.h"
#include "Rendering/RenderingCommon.h"
#include "RenderResource.h"
#include "RHIStaticStates.h"
#include "ShaderParameterStruct.h"
#include "CommonRenderResources.h"

DEFINE_LOG_CATEGORY_STATIC(LogExp7View, Log, All);

// ---------- shader ----------

BEGIN_SHADER_PARAMETER_STRUCT(FExp7DLParameters, )
	SHADER_PARAMETER(FVector4f, S)
	SHADER_PARAMETER_RDG_BUFFER_SRV(StructuredBuffer<float4>, G)
END_SHADER_PARAMETER_STRUCT()

class FExp7DLVS : public FGlobalShader
{
	DECLARE_GLOBAL_SHADER(FExp7DLVS);
	SHADER_USE_PARAMETER_STRUCT(FExp7DLVS, FGlobalShader);
	using FParameters = FExp7DLParameters;
};
class FExp7DLPS : public FGlobalShader
{
	DECLARE_GLOBAL_SHADER(FExp7DLPS);
	SHADER_USE_PARAMETER_STRUCT(FExp7DLPS, FGlobalShader);
	using FParameters = FExp7DLParameters;
};
IMPLEMENT_GLOBAL_SHADER(FExp7DLVS, "/Plugin/Exp7JRender/Private/Exp7JRenderDL.usf", "MainVS", SF_Vertex);
IMPLEMENT_GLOBAL_SHADER(FExp7DLPS, "/Plugin/Exp7JRender/Private/Exp7JRenderDL.usf", "MainPS", SF_Pixel);

BEGIN_SHADER_PARAMETER_STRUCT(FExp7CompositeParameters, )
	SHADER_PARAMETER_RDG_TEXTURE(Texture2D<float4>, T)
	SHADER_PARAMETER(FVector4f, RectMin)
	RENDER_TARGET_BINDING_SLOTS()
END_SHADER_PARAMETER_STRUCT()

class FExp7CompositeVS : public FGlobalShader
{
	DECLARE_GLOBAL_SHADER(FExp7CompositeVS);
	SHADER_USE_PARAMETER_STRUCT(FExp7CompositeVS, FGlobalShader);
	using FParameters = FExp7CompositeParameters;
};
class FExp7CompositePS : public FGlobalShader
{
	DECLARE_GLOBAL_SHADER(FExp7CompositePS);
	SHADER_USE_PARAMETER_STRUCT(FExp7CompositePS, FGlobalShader);
	using FParameters = FExp7CompositeParameters;
};
IMPLEMENT_GLOBAL_SHADER(FExp7CompositeVS, "/Plugin/Exp7JRender/Private/Exp7JRenderDL.usf", "CompositeVS", SF_Vertex);
IMPLEMENT_GLOBAL_SHADER(FExp7CompositePS, "/Plugin/Exp7JRender/Private/Exp7JRenderDL.usf", "CompositePS", SF_Pixel);

BEGIN_SHADER_PARAMETER_STRUCT(FExp7DLPassParameters, )
	SHADER_PARAMETER_STRUCT_INCLUDE(FExp7DLParameters, Shader)
	RDG_BUFFER_ACCESS(Vertices, ERHIAccess::VertexOrIndexBuffer)
	RENDER_TARGET_BINDING_SLOTS()
END_SHADER_PARAMETER_STRUCT()

// 16-byte vertex: float2 position, unorm8x4 colour (RGBA in memory), uint group
class FExp7DLVertexDeclaration : public FRenderResource
{
public:
	FVertexDeclarationRHIRef VertexDeclarationRHI;
	virtual void InitRHI(FRHICommandListBase& RHICmdList) override
	{
		FVertexDeclarationElementList Elements;
		Elements.Add(FVertexElement(0, 0, VET_Float2, 0, 16));
		Elements.Add(FVertexElement(0, 8, VET_UByte4N, 1, 16));
		Elements.Add(FVertexElement(0, 12, VET_UInt, 2, 16));
		VertexDeclarationRHI = PipelineStateCache::GetOrCreateVertexDeclaration(Elements);
	}
	virtual void ReleaseRHI() override { VertexDeclarationRHI.SafeRelease(); }
};
static TGlobalResource<FExp7DLVertexDeclaration> GExp7DLVertexDeclaration;

// ---------- one frame, copied off the game thread ----------

struct FExp7DLFrame
{
	uint64 Generation = 0;
	TArray<uint8> Vertices;      // 16 bytes each
	TArray<FVector4f> Groups;    // 8 per group
	FVector4f S = FVector4f::Zero();
	TArray<uint32> Ranges;       // (first vertex, vertex count) pairs
};

class FExp7DLElement : public ICustomSlateElement
{
public:
	// game thread
	void SetFrame(TSharedPtr<const FExp7DLFrame, ESPMode::ThreadSafe> InFrame, const FIntRect& InRect)
	{
		FScopeLock Lock(&Guard);
		if (InFrame.IsValid()) { Pending = MoveTemp(InFrame); }
		PendingRect = InRect;
	}

	// render thread
	virtual void Draw_RenderThread(FRDGBuilder& GraphBuilder, const FDrawPassInputs& Inputs) override
	{
		TSharedPtr<const FExp7DLFrame, ESPMode::ThreadSafe> Frame;
		FIntRect Rect;
		{ FScopeLock Lock(&Guard); Frame = Pending; Rect = PendingRect; }
		if (!Frame.IsValid() || Frame->Vertices.Num() == 0 || Frame->Groups.Num() == 0 || Frame->Ranges.Num() == 0 || Rect.Area() <= 0)
		{
			return; // nothing laid out yet, or the view failed: this element draws nothing and Slate carries on
		}
		if (Frame->Generation != UploadedGeneration)
		{
			const uint32 NumVerts = Frame->Vertices.Num() / 16;
			FRDGBufferRef V = GraphBuilder.CreateBuffer(FRDGBufferDesc::CreateBufferDesc(16, NumVerts), TEXT("Exp7JRender.Vertices"));
			GraphBuilder.QueueBufferUpload(V, Frame->Vertices.GetData(), Frame->Vertices.Num());
			FRDGBufferRef Gb = CreateStructuredBuffer(GraphBuilder, TEXT("Exp7JRender.Groups"), sizeof(FVector4f), Frame->Groups.Num(),
				Frame->Groups.GetData(), Frame->Groups.Num() * sizeof(FVector4f));
			VertexPool = GraphBuilder.ConvertToExternalBuffer(V);
			GroupPool = GraphBuilder.ConvertToExternalBuffer(Gb);
			UploadedGeneration = Frame->Generation;
		}
		FRDGBufferRef Vertices = GraphBuilder.RegisterExternalBuffer(VertexPool);
		FRDGBufferRef Groups = GraphBuilder.RegisterExternalBuffer(GroupPool);

		const FIntPoint TargetSize = Inputs.OutputTexture->Desc.Extent;
		Rect.Clip(FIntRect(FIntPoint::ZeroValue, TargetSize));
		if (Rect.Area() <= 0) { return; }

		// 4x MSAA target the size of the rect, cleared to transparent, in the output's format; then its resolve.
		const FIntPoint Size = Rect.Size();
		const EPixelFormat Format = Inputs.OutputTexture->Desc.Format;
		const ETextureCreateFlags Srgb = Inputs.OutputTexture->Desc.Flags & TexCreate_SRGB;   // encode as the output does, so colours stay as they were
		FRDGTextureRef Msaa = GraphBuilder.CreateTexture(FRDGTextureDesc::Create2D(Size, Format, FClearValueBinding::Transparent,
			TexCreate_RenderTargetable | Srgb, 1, 4), TEXT("Exp7JRender.Msaa"));
		FRDGTextureRef Resolved = GraphBuilder.CreateTexture(FRDGTextureDesc::Create2D(Size, Format, FClearValueBinding::Transparent,
			TexCreate_RenderTargetable | TexCreate_ResolveTargetable | TexCreate_ShaderResource | Srgb), TEXT("Exp7JRender.Resolved"));

		FExp7DLPassParameters* Params = GraphBuilder.AllocParameters<FExp7DLPassParameters>();
		Params->Shader.S = Frame->S;
		Params->Shader.G = GraphBuilder.CreateSRV(Groups);
		Params->Vertices = Vertices;
		Params->RenderTargets[0] = FRenderTargetBinding(Msaa, Resolved, ERenderTargetLoadAction::EClear);

		FGlobalShaderMap* ShaderMap = GetGlobalShaderMap(GMaxRHIFeatureLevel);
		TShaderMapRef<FExp7DLVS> VS(ShaderMap);
		TShaderMapRef<FExp7DLPS> PS(ShaderMap);
		const TArray<uint32> Ranges = Frame->Ranges;

		GraphBuilder.AddPass(RDG_EVENT_NAME("Exp7JRender.Draw"), Params, ERDGPassFlags::Raster,
			[Params, VS, PS, Size, Ranges](FRHICommandList& RHICmdList)
			{
				RHICmdList.SetViewport(0.f, 0.f, 0.f, Size.X, Size.Y, 1.f);
				FGraphicsPipelineStateInitializer Pso;
				RHICmdList.ApplyCachedRenderTargets(Pso);
				Pso.BlendState = TStaticBlendState<CW_RGBA, BO_Add, BF_One, BF_InverseSourceAlpha, BO_Add, BF_One, BF_InverseSourceAlpha>::GetRHI();
				Pso.RasterizerState = TStaticRasterizerState<FM_Solid, CM_None>::GetRHI();
				Pso.DepthStencilState = TStaticDepthStencilState<false, CF_Always>::GetRHI();
				Pso.BoundShaderState.VertexDeclarationRHI = GExp7DLVertexDeclaration.VertexDeclarationRHI;
				Pso.BoundShaderState.VertexShaderRHI = VS.GetVertexShader();
				Pso.BoundShaderState.PixelShaderRHI = PS.GetPixelShader();
				Pso.PrimitiveType = PT_TriangleList;
				Pso.NumSamples = 4;
				SetGraphicsPipelineState(RHICmdList, Pso, 0);
				SetShaderParameters(RHICmdList, VS, VS.GetVertexShader(), Params->Shader);
				SetShaderParameters(RHICmdList, PS, PS.GetPixelShader(), Params->Shader);
				RHICmdList.SetStreamSource(0, Params->Vertices->GetRHI(), 0);
				for (int32 I = 0; I + 1 < Ranges.Num(); I += 2)
				{
					if (Ranges[I + 1] >= 3) { RHICmdList.DrawPrimitive(Ranges[I], Ranges[I + 1] / 3, 1); }
				}
			});

		FExp7CompositeParameters* Comp = GraphBuilder.AllocParameters<FExp7CompositeParameters>();
		Comp->T = Resolved;
		Comp->RectMin = FVector4f(Rect.Min.X, Rect.Min.Y, 0.f, 0.f);
		Comp->RenderTargets[0] = FRenderTargetBinding(Inputs.OutputTexture, ERenderTargetLoadAction::ELoad);
		TShaderMapRef<FExp7CompositeVS> CVS(ShaderMap);
		TShaderMapRef<FExp7CompositePS> CPS(ShaderMap);
		GraphBuilder.AddPass(RDG_EVENT_NAME("Exp7JRender.Composite"), Comp, ERDGPassFlags::Raster,
			[Comp, CVS, CPS, Rect](FRHICommandList& RHICmdList)
			{
				RHICmdList.SetViewport(Rect.Min.X, Rect.Min.Y, 0.f, Rect.Max.X, Rect.Max.Y, 1.f);
				FGraphicsPipelineStateInitializer Pso;
				RHICmdList.ApplyCachedRenderTargets(Pso);
				Pso.BlendState = TStaticBlendState<CW_RGBA, BO_Add, BF_One, BF_InverseSourceAlpha, BO_Add, BF_One, BF_InverseSourceAlpha>::GetRHI();
				Pso.RasterizerState = TStaticRasterizerState<FM_Solid, CM_None>::GetRHI();
				Pso.DepthStencilState = TStaticDepthStencilState<false, CF_Always>::GetRHI();
				Pso.BoundShaderState.VertexDeclarationRHI = GEmptyVertexDeclaration.VertexDeclarationRHI;
				Pso.BoundShaderState.VertexShaderRHI = CVS.GetVertexShader();
				Pso.BoundShaderState.PixelShaderRHI = CPS.GetPixelShader();
				Pso.PrimitiveType = PT_TriangleList;
				SetGraphicsPipelineState(RHICmdList, Pso, 0);
				SetShaderParameters(RHICmdList, CPS, CPS.GetPixelShader(), *Comp);
				RHICmdList.DrawPrimitive(0, 1, 1);
			});
	}

private:
	FCriticalSection Guard;
	TSharedPtr<const FExp7DLFrame, ESPMode::ThreadSafe> Pending;
	FIntRect PendingRect;
	uint64 UploadedGeneration = 0;
	TRefCountPtr<FRDGPooledBuffer> VertexPool;
	TRefCountPtr<FRDGPooledBuffer> GroupPool;
};

// ---------- the widget ----------

namespace
{
	bool PutInput(const TArray<uint8>& Bytes)
	{
		uint8* Dst = jrd_alloc(Bytes.Num());
		if (Dst == nullptr) { return false; }
		FMemory::Memcpy(Dst, Bytes.GetData(), Bytes.Num());
		return true;
	}

	// JRF fonts in JRViews' order: ids 0..3 must come out as 0..3, or every text run in the draw list names the wrong font.
	// Loaded once per process; a failed font fails every view (its id would be wrong), and says so.
	bool GFontsTried = false;
	bool GFontsOk = false;
	bool LoadFontsOnce(const FString& Dir)
	{
		if (GFontsTried) { return GFontsOk; }
		GFontsTried = true;
		const TCHAR* Names[] = { TEXT("jr-font.jrf"), TEXT("jr-font-bold.jrf"), TEXT("jr-font-ss3.jrf"), TEXT("jr-font-ss3-semibold.jrf") };
		for (int32 I = 0; I < 4; ++I)
		{
			TArray<uint8> Bytes;
			if (!FFileHelper::LoadFileToArray(Bytes, *FPaths::Combine(Dir, Names[I])) || !PutInput(Bytes) || jrd_font() != I)
			{
				UE_LOG(LogExp7View, Error, TEXT("Exp7 view: font %s failed to load as id %d; no Exp7 view draws."), Names[I], I);
				return false;
			}
		}
		GFontsOk = true;
		return true;
	}

	uint64 GGeneration = 0;
}

void SExp7View::Construct(const FArguments& InArgs)
{
	Width = InArgs._ViewWidth;
	Element = MakeShared<FExp7DLElement, ESPMode::ThreadSafe>();
	const TSharedPtr<IPlugin> Plugin = IPluginManager::Get().FindPlugin(TEXT("Exp7JRender"));
	if (!Plugin.IsValid() || !(Width > 0.f)) { UE_LOG(LogExp7View, Error, TEXT("Exp7 view: no plugin or no view width; this view draws nothing.")); return; }
	const FString Dir = FPaths::Combine(Plugin->GetBaseDir(), TEXT("Resources"));
	if (!LoadFontsOnce(Dir)) { return; }
	TArray<uint8> DL;
	if (!FFileHelper::LoadFileToArray(DL, *FPaths::Combine(Dir, InArgs._ViewFile)))
	{
		UE_LOG(LogExp7View, Error, TEXT("Exp7 view: %s can't be read; this view draws nothing."), *InArgs._ViewFile);
		return;
	}
	const uint32 S = jrd_create(Width, 1.f, 1.f);
	if (S == 0) { UE_LOG(LogExp7View, Error, TEXT("Exp7 view: JRender made no scene; this view draws nothing.")); return; }
	if (!PutInput(DL)) { jrd_free(S); return; }
	const int32 R = jrd_load(S);
	if (R < 0)
	{
		UE_LOG(LogExp7View, Error, TEXT("Exp7 view: JRender refused %s (%d); this view draws nothing."), *InArgs._ViewFile, R);
		jrd_free(S);
		return;
	}
	Scene = S;
}

SExp7View::~SExp7View()
{
	if (Scene != 0) { jrd_free(Scene); }
}

FVector2D SExp7View::ComputeDesiredSize(float) const
{
	return FVector2D(Width, 0.0);
}

int32 SExp7View::OnPaint(const FPaintArgs&, const FGeometry& AllottedGeometry, const FSlateRect&,
	FSlateWindowElementList& OutDrawElements, int32 LayerId, const FWidgetStyle&, bool) const
{
	if (Scene == 0) { return LayerId; }
	// Whole pixels, as Slate snaps the boxes around the view (round half up): the top left rounded and the size rounded to
	// pixels, so the view lands exactly where its black backing does, never partway into a pixel of the frame around it (seen
	// 2026-12-21: a 569.5-point-tall tab gave one row of the frame). The scene is then sized from that snapped rect, so one
	// point is exactly Dpr pixels as in the browser (a scene laid out 569.2 points tall in 1138 rows drew about 0.04% short).
	const float Dpr = AllottedGeometry.GetAccumulatedLayoutTransform().GetScale();
	const FVector2f Local(AllottedGeometry.GetLocalSize());
	const FSlateRect R = AllottedGeometry.GetRenderBoundingRect();
	const FIntPoint Min(FMath::FloorToInt(R.Left + 0.5f), FMath::FloorToInt(R.Top + 0.5f));
	DrawRect = FIntRect(Min, Min + FIntPoint(FMath::RoundToInt(Local.X * Dpr), FMath::RoundToInt(Local.Y * Dpr)));
	const FVector2f Size = Dpr > 0.f ? FVector2f(DrawRect.Width() / Dpr, DrawRect.Height() / Dpr) : FVector2f::ZeroVector;
	if (Size != SceneSize || Dpr != SceneDpr)
	{
		jrd_resize(Scene, Size.X, Size.Y, Dpr);
		SceneSize = Size;
		SceneDpr = Dpr;
	}
	const uint32 Flags = jrd_compact(Scene);
	TSharedPtr<FExp7DLFrame, ESPMode::ThreadSafe> Frame;
	if (Flags != 0)
	{
		Frame = MakeShared<FExp7DLFrame, ESPMode::ThreadSafe>();
		Frame->Generation = ++GGeneration;
		Frame->Vertices = TArray<uint8>(jrd_ptr(Scene, 0), jrd_len(Scene, 0));
		Frame->Groups = TArray<FVector4f>(reinterpret_cast<const FVector4f*>(jrd_ptr(Scene, 1)), jrd_len(Scene, 1) / sizeof(FVector4f));
		const float* U = reinterpret_cast<const float*>(jrd_ptr(Scene, 2));
		Frame->S = FVector4f(U[0], U[1], U[2], U[3]);
		Frame->Ranges = TArray<uint32>(reinterpret_cast<const uint32*>(jrd_ptr(Scene, 3)), jrd_len(Scene, 3) / sizeof(uint32));
		jrd_clean(Scene);
	}
	Element->SetFrame(Frame, DrawRect);
	FSlateDrawElement::MakeCustom(OutDrawElements, LayerId, Element);
	return LayerId + 1;
}

FReply SExp7View::OnMouseWheel(const FGeometry& MyGeometry, const FPointerEvent& MouseEvent)
{
	if (Scene == 0) { return FReply::Unhandled(); }
	const FVector2f P(MyGeometry.AbsoluteToLocal(MouseEvent.GetScreenSpacePosition()));
	jrd_wheel(Scene, P.X, P.Y, 0.f, -MouseEvent.GetWheelDelta() * 40.f);
	Invalidate(EInvalidateWidgetReason::Paint);
	return FReply::Handled();
}

FReply SExp7View::OnMouseMove(const FGeometry& MyGeometry, const FPointerEvent& MouseEvent)
{
	if (Scene == 0) { return FReply::Unhandled(); }
	const FVector2f P(MyGeometry.AbsoluteToLocal(MouseEvent.GetScreenSpacePosition()));
	jrd_pointer(Scene, 0, P.X, P.Y, 0);
	Invalidate(EInvalidateWidgetReason::Paint);
	return FReply::Unhandled();
}
