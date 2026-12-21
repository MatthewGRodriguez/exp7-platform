#include "JRenderElement.h"
#include "GlobalShader.h"
#include "PipelineStateCache.h"
#include "PixelShaderUtils.h"
#include "RHIStaticStates.h"
#include "RenderGraphBuilder.h"
#include "RenderGraphUtils.h"
#include "ShaderParameterStruct.h"

DEFINE_LOG_CATEGORY_STATIC(LogJRenderDraw, Log, All);

struct FJrGroupGpu { FVector4f V[8]; };
static_assert(sizeof(FJrGroupGpu) == 128);

BEGIN_SHADER_PARAMETER_STRUCT(FJrDrawParameters, )
	SHADER_PARAMETER_RDG_BUFFER_SRV(StructuredBuffer<FJrGroup>, JrGroups)
	SHADER_PARAMETER(FVector4f, JrNdc)
	RDG_BUFFER_ACCESS(VertexBuffer, ERHIAccess::VertexOrIndexBuffer)
	RENDER_TARGET_BINDING_SLOTS()
END_SHADER_PARAMETER_STRUCT()

class FJrDrawVS : public FGlobalShader
{
	DECLARE_GLOBAL_SHADER(FJrDrawVS);
	using FParameters = FJrDrawParameters;
	SHADER_USE_PARAMETER_STRUCT(FJrDrawVS, FGlobalShader);
};
IMPLEMENT_GLOBAL_SHADER(FJrDrawVS, "/Engine/Private/JRenderDL.usf", "MainVS", SF_Vertex);

class FJrDrawPS : public FGlobalShader
{
	DECLARE_GLOBAL_SHADER(FJrDrawPS);
	using FParameters = FJrDrawParameters;
	SHADER_USE_PARAMETER_STRUCT(FJrDrawPS, FGlobalShader);
};
IMPLEMENT_GLOBAL_SHADER(FJrDrawPS, "/Engine/Private/JRenderDL.usf", "MainPS", SF_Pixel);

class FJrCompositePS : public FGlobalShader
{
	DECLARE_GLOBAL_SHADER(FJrCompositePS);
	SHADER_USE_PARAMETER_STRUCT(FJrCompositePS, FGlobalShader);
	BEGIN_SHADER_PARAMETER_STRUCT(FParameters, )
		SHADER_PARAMETER_RDG_TEXTURE(Texture2D<float4>, JrScene)
		SHADER_PARAMETER(FIntPoint, JrOrigin)
		RENDER_TARGET_BINDING_SLOTS()
	END_SHADER_PARAMETER_STRUCT()
};
IMPLEMENT_GLOBAL_SHADER(FJrCompositePS, "/Engine/Private/JRenderDL.usf", "CompositePS", SF_Pixel);

class FJrVertexDeclaration : public FRenderResource
{
public:
	FVertexDeclarationRHIRef Rhi;
	virtual void InitRHI(FRHICommandListBase& RHICmdList) override
	{
		FVertexDeclarationElementList Elements;
		Elements.Add(FVertexElement(0, 0, VET_Float2, 0, 16));
		Elements.Add(FVertexElement(0, 8, VET_UByte4N, 1, 16));
		Elements.Add(FVertexElement(0, 12, VET_UInt, 2, 16));
		Rhi = PipelineStateCache::GetOrCreateVertexDeclaration(Elements);
	}
	virtual void ReleaseRHI() override { Rhi.SafeRelease(); }
};
static TGlobalResource<FJrVertexDeclaration> GJrVertexDeclaration;

// src-over on premultiplied colour, as the WebGPU host blends
using FJrBlend = TStaticBlendState<CW_RGBA, BO_Add, BF_One, BF_InverseSourceAlpha, BO_Add, BF_One, BF_InverseSourceAlpha>;

static FRDGTextureRef DrawScene(FRDGBuilder& GraphBuilder, const TSharedPtr<const FJRenderSnapshot, ESPMode::ThreadSafe>& Snap)
{
	constexpr uint8 Samples = 4; // as the WebGPU host
	const FIntPoint Size = Snap->PixelSize;
	FRDGTextureRef Resolved = GraphBuilder.CreateTexture(FRDGTextureDesc::Create2D(Size, PF_B8G8R8A8, FClearValueBinding::Transparent,
		TexCreate_RenderTargetable | TexCreate_ResolveTargetable | TexCreate_ShaderResource), TEXT("JRenderScene"));
	FRDGTextureRef Msaa = GraphBuilder.CreateTexture(FRDGTextureDesc::Create2D(Size, PF_B8G8R8A8, FClearValueBinding::Transparent,
		TexCreate_RenderTargetable, 1, Samples), TEXT("JRenderSceneMS"));
	// nothing tests it, but this engine notes that Metal hangs on a multisampled target with no depth stencil bound (UE-217933)
	FRDGTextureRef Depth = GraphBuilder.CreateTexture(FRDGTextureDesc::Create2D(Size, PF_DepthStencil, FClearValueBinding::DepthFar,
		TexCreate_DepthStencilTargetable, 1, Samples), TEXT("JRenderDepthMS"));

	FRDGBufferRef Vertices = CreateVertexBuffer(GraphBuilder, TEXT("JRenderVertices"),
		FRDGBufferDesc::CreateBufferDesc(16, Snap->Vertices.Num() / 16), Snap->Vertices.GetData(), Snap->Vertices.Num());
	FRDGBufferRef Groups = CreateStructuredBuffer(GraphBuilder, TEXT("JRenderGroups"), sizeof(FJrGroupGpu),
		Snap->Groups.Num() / sizeof(FJrGroupGpu), Snap->Groups.GetData(), Snap->Groups.Num());

	FJrDrawParameters* Params = GraphBuilder.AllocParameters<FJrDrawParameters>();
	Params->JrGroups = GraphBuilder.CreateSRV(Groups);
	Params->JrNdc = Snap->Ndc;
	Params->VertexBuffer = Vertices;
	Params->RenderTargets[0] = FRenderTargetBinding(Msaa, Resolved, ERenderTargetLoadAction::EClear);
	Params->RenderTargets.DepthStencil = FDepthStencilBinding(Depth, ERenderTargetLoadAction::EClear, ERenderTargetLoadAction::EClear, FExclusiveDepthStencil::DepthWrite_StencilWrite);

	FGlobalShaderMap* Map = GetGlobalShaderMap(GMaxRHIShaderPlatform);
	TShaderMapRef<FJrDrawVS> VS(Map);
	TShaderMapRef<FJrDrawPS> PS(Map);
	GraphBuilder.AddPass(RDG_EVENT_NAME("JRenderDrawList"), Params, ERDGPassFlags::Raster,
		[Params, VS, PS, Vertices, Snap, Size](FRHICommandList& RHICmdList)
		{
			RHICmdList.SetViewport(0, 0, 0.f, Size.X, Size.Y, 1.f);
			FGraphicsPipelineStateInitializer Pso;
			RHICmdList.ApplyCachedRenderTargets(Pso);
			Pso.BlendState = FJrBlend::GetRHI();
			Pso.RasterizerState = TStaticRasterizerState<FM_Solid, CM_None>::GetRHI();
			Pso.DepthStencilState = TStaticDepthStencilState<false, CF_Always>::GetRHI();
			Pso.PrimitiveType = PT_TriangleList;
			Pso.BoundShaderState.VertexDeclarationRHI = GJrVertexDeclaration.Rhi;
			Pso.BoundShaderState.VertexShaderRHI = VS.GetVertexShader();
			Pso.BoundShaderState.PixelShaderRHI = PS.GetPixelShader();
			SetGraphicsPipelineState(RHICmdList, Pso, 0);
			SetShaderParameters(RHICmdList, VS, VS.GetVertexShader(), *Params);
			SetShaderParameters(RHICmdList, PS, PS.GetPixelShader(), *Params);
			RHICmdList.SetStreamSource(0, Vertices->GetRHI(), 0);
			for (int32 i = 0; i + 1 < Snap->Ranges.Num(); i += 2)
			{
				RHICmdList.DrawPrimitive(Snap->Ranges[i], Snap->Ranges[i + 1] / 3, 1);
			}
		});
	return Resolved;
}

void FJRenderElement::Draw_RenderThread(FRDGBuilder& GraphBuilder, const FDrawPassInputs& Inputs)
{
	if (!Inputs.OutputTexture || !Snapshot || Snapshot->Vertices.IsEmpty()) { return; }
	const FIntPoint Offset(FMath::RoundToInt(Inputs.ElementsOffset.X), FMath::RoundToInt(Inputs.ElementsOffset.Y));
	const FIntPoint At = Origin + Offset;
	FIntRect Area(At, At + Snapshot->PixelSize);
	Area.Clip(FIntRect(Clip.Min + Offset, Clip.Max + Offset));
	Area.Clip(FIntRect(FIntPoint::ZeroValue, Inputs.OutputTexture->Desc.Extent));
	if (!bLogged)
	{
		bLogged = true;
		UE_LOGF(LogJRenderDraw, Display, "hook: output %ls %dx%d srgb=%d hdr=%d gamma=%.2f; view %dx%d px at %d,%d; drawn area %d,%d-%d,%d; rhi %ls",
			GPixelFormats[Inputs.OutputTexture->Desc.Format].Name, Inputs.OutputTexture->Desc.Extent.X, Inputs.OutputTexture->Desc.Extent.Y,
			EnumHasAnyFlags(Inputs.OutputTexture->Desc.Flags, TexCreate_SRGB), Inputs.bOutputIsHDRDisplay, Inputs.DisplayGamma,
			Snapshot->PixelSize.X, Snapshot->PixelSize.Y, At.X, At.Y, Area.Min.X, Area.Min.Y, Area.Max.X, Area.Max.Y, GDynamicRHI->GetName());
	}
	if (Area.IsEmpty()) { return; }

	RDG_EVENT_SCOPE(GraphBuilder, "JRender");
	FRDGTextureRef Scene;
	if (SceneTexture) { Scene = GraphBuilder.RegisterExternalTexture(SceneTexture); }
	else
	{
		Scene = DrawScene(GraphBuilder, Snapshot);
		SceneTexture = GraphBuilder.ConvertToExternalTexture(Scene);
		++SceneDraws;
	}
	FJrCompositePS::FParameters* Params = GraphBuilder.AllocParameters<FJrCompositePS::FParameters>();
	Params->JrScene = Scene;
	Params->JrOrigin = At;
	Params->RenderTargets[0] = FRenderTargetBinding(Inputs.OutputTexture, ERenderTargetLoadAction::ELoad);
	FGlobalShaderMap* Map = GetGlobalShaderMap(GMaxRHIShaderPlatform);
	FPixelShaderUtils::AddFullscreenPass(GraphBuilder, Map, RDG_EVENT_NAME("JRenderComposite"), TShaderMapRef<FJrCompositePS>(Map), Params, Area, FJrBlend::GetRHI());
	++Composites;
}
