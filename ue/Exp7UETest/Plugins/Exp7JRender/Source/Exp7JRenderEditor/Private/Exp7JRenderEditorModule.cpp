// Adds Window > Exp7 view to the editor, and the console commands Exp7.OpenView and Exp7.CaptureView. The tab holds one
// SExp7View showing the composer's opening screen at 390 px wide, captured from the Exp7 lean by ue/tools/capture_view.mjs,
// on opaque black, the same black ue/tools/chrome_view.html clears to, so the two pictures can be compared pixel for pixel
// (tools/ue/compare_views.mjs). Exp7.CaptureView <file.png> saves the view as drawn, at the editor's scale: the window's
// picture cut to exactly the rect the view drew into, and beside it <file.png>.json with that size in points and the scale,
// for the Chrome half to draw the same size (the tab gives the view what height the window has room for).
// Strict fail and carry on: with no view tab open, or a capture or save that fails, it says why in the log and saves nothing.
#include "Framework/Application/SlateApplication.h"
#include "ImageCore.h"
#include "ImageUtils.h"
#include "Misc/FileHelper.h"
#include "Styling/CoreStyle.h"
#include "Widgets/SWindow.h"
#include "Widgets/Layout/SBorder.h"
#include "Framework/Docking/TabManager.h"
#include "HAL/IConsoleManager.h"
#include "Modules/ModuleManager.h"
#include "SExp7View.h"
#include "ToolMenus.h"
#include "Widgets/Docking/SDockTab.h"
#include "Widgets/Layout/SBox.h"

static const FName Exp7ViewTab(TEXT("Exp7View"));
DEFINE_LOG_CATEGORY_STATIC(LogExp7ViewCapture, Log, All);
static TWeakPtr<SExp7View> GOpenView;

class FExp7JRenderEditorModule : public IModuleInterface
{
public:
	virtual void StartupModule() override
	{
		FGlobalTabmanager::Get()->RegisterNomadTabSpawner(Exp7ViewTab, FOnSpawnTab::CreateStatic(&FExp7JRenderEditorModule::Spawn))
			.SetDisplayName(FText::FromString(TEXT("Exp7 view")));
		UToolMenus::RegisterStartupCallback(FSimpleMulticastDelegate::FDelegate::CreateLambda([]()
		{
			if (UToolMenu* Menu = UToolMenus::Get()->ExtendMenu(TEXT("LevelEditor.MainMenu.Window")))
			{
				Menu->AddMenuEntry(TEXT("Exp7"), FToolMenuEntry::InitMenuEntry(TEXT("Exp7View"), FText::FromString(TEXT("Exp7 view")),
					FText::FromString(TEXT("JRender drawing an Exp7 view inside UE's canvas")), FSlateIcon(),
					FUIAction(FExecuteAction::CreateLambda([]() { FGlobalTabmanager::Get()->TryInvokeTab(Exp7ViewTab); }))));
			}
		}));
		Command = MakeUnique<FAutoConsoleCommand>(TEXT("Exp7.OpenView"), TEXT("Opens the Exp7 view tab"),
			FConsoleCommandDelegate::CreateLambda([]() { FGlobalTabmanager::Get()->TryInvokeTab(Exp7ViewTab); }));
		Capture = MakeUnique<FAutoConsoleCommand>(TEXT("Exp7.CaptureView"), TEXT("Exp7.CaptureView <file.png>: saves what the Exp7 view tab shows"),
			FConsoleCommandWithArgsDelegate::CreateStatic(&FExp7JRenderEditorModule::CaptureView));
	}

	virtual void ShutdownModule() override
	{
		Command.Reset();
		Capture.Reset();
		if (FSlateApplication::IsInitialized()) { FGlobalTabmanager::Get()->UnregisterNomadTabSpawner(Exp7ViewTab); }
	}

private:
	static TSharedRef<SDockTab> Spawn(const FSpawnTabArgs&)
	{
		TSharedRef<SExp7View> Exp7View = SNew(SExp7View).ViewFile(TEXT("composer-setup-390.dl")).ViewWidth(390.f);
		TSharedRef<SWidget> View = SNew(SBorder).BorderImage(FCoreStyle::Get().GetBrush(TEXT("WhiteBrush")))
			.BorderBackgroundColor(FLinearColor::Black).Padding(0.f)
			[
				SNew(SBox).WidthOverride(390.f).HeightOverride(844.f)
				[
					Exp7View
				]
			];
		GOpenView = Exp7View;
		return SNew(SDockTab).TabRole(ETabRole::NomadTab)
		[
			SNew(SBox).HAlign(HAlign_Left).VAlign(VAlign_Top)
			[
				View
			]
		];
	}

	static void CaptureView(const TArray<FString>& Args)
	{
		const TSharedPtr<SExp7View> View = GOpenView.Pin();
		if (Args.Num() != 1 || !Args[0].EndsWith(TEXT(".png")))
		{
			UE_LOG(LogExp7ViewCapture, Error, TEXT("Exp7.CaptureView: give one file ending in .png"));
			return;
		}
		if (!View.IsValid())
		{
			UE_LOG(LogExp7ViewCapture, Error, TEXT("Exp7.CaptureView: no Exp7 view tab is open (Exp7.OpenView first)"));
			return;
		}
		const FIntRect Rect = View->GetDrawRect();
		const float Scale = View->GetDrawScale();
		const TSharedPtr<SWindow> Window = FSlateApplication::Get().FindWidgetWindow(View.ToSharedRef());
		if (Rect.Area() <= 0 || !(Scale > 0.f) || !Window.IsValid())
		{
			UE_LOG(LogExp7ViewCapture, Error, TEXT("Exp7.CaptureView: the view has not been drawn in a window yet"));
			return;
		}
		// The whole window's picture, cut to the rect the view drew into: the same pixels the view's own pass used.
		TArray<FColor> All;
		FIntVector Size;
		if (!FSlateApplication::Get().TakeScreenshot(Window.ToSharedRef(), All, Size) || Size.X <= 0 || Size.Y <= 0 || All.Num() != Size.X * Size.Y)
		{
			UE_LOG(LogExp7ViewCapture, Error, TEXT("Exp7.CaptureView: the window could not be captured"));
			return;
		}
		if (Rect.Min.X < 0 || Rect.Min.Y < 0 || Rect.Max.X > Size.X || Rect.Max.Y > Size.Y)
		{
			UE_LOG(LogExp7ViewCapture, Error, TEXT("Exp7.CaptureView: the view's rect (%d,%d)-(%d,%d) is not inside the window's picture (%d x %d)"),
				Rect.Min.X, Rect.Min.Y, Rect.Max.X, Rect.Max.Y, Size.X, Size.Y);
			return;
		}
		const int32 W = Rect.Width(), H = Rect.Height();
		TArray<FColor> Pixels;
		Pixels.SetNumUninitialized(W * H);
		for (int32 Y = 0; Y < H; ++Y)
		{
			FMemory::Memcpy(&Pixels[Y * W], &All[(Rect.Min.Y + Y) * Size.X + Rect.Min.X], W * sizeof(FColor));
		}
		if (!FImageUtils::SaveImageAutoFormat(*Args[0], FImageView(Pixels.GetData(), W, H)))
		{
			UE_LOG(LogExp7ViewCapture, Error, TEXT("Exp7.CaptureView: could not save %s"), *Args[0]);
			return;
		}
		const FString Json = FString::Printf(TEXT("{\"pixels\": [%d, %d], \"width\": %g, \"height\": %g, \"dpr\": %g}\n"), W, H, W / Scale, H / Scale, Scale);
		if (!FFileHelper::SaveStringToFile(Json, *(Args[0] + TEXT(".json"))))
		{
			UE_LOG(LogExp7ViewCapture, Error, TEXT("Exp7.CaptureView: saved %s but could not save its size beside it"), *Args[0]);
			return;
		}
		UE_LOG(LogExp7ViewCapture, Display, TEXT("Exp7.CaptureView: saved %s (%d x %d pixels, %g x %g points at scale %g); draw Chrome's with w=%g&h=%g&dpr=%g"),
			*Args[0], W, H, W / Scale, H / Scale, Scale, W / Scale, H / Scale, Scale);
	}

	TUniquePtr<FAutoConsoleCommand> Command;
	TUniquePtr<FAutoConsoleCommand> Capture;
};

IMPLEMENT_MODULE(FExp7JRenderEditorModule, Exp7JRenderEditor)
