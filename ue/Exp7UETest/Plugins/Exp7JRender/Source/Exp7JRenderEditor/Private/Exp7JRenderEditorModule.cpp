// Adds Window > Exp7 view to the editor, and the console commands Exp7.OpenView and Exp7.CaptureView. The tab holds one
// SExp7View showing the composer's opening screen at 390 px wide, captured from the Exp7 lean by ue/tools/capture_view.mjs,
// on opaque black, the same black ue/tools/chrome_view.html clears to, so the two pictures can be compared pixel for pixel
// (tools/ue/compare_views.mjs). Exp7.CaptureView <file.png> saves what the open view tab shows, at the editor's scale.
// Strict fail and carry on: with no view tab open, or a capture or save that fails, it says why in the log and saves nothing.
#include "Framework/Application/SlateApplication.h"
#include "ImageCore.h"
#include "ImageUtils.h"
#include "Styling/CoreStyle.h"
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
static TWeakPtr<SWidget> GOpenView;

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
		TSharedRef<SWidget> View = SNew(SBorder).BorderImage(FCoreStyle::Get().GetBrush(TEXT("WhiteBrush")))
			.BorderBackgroundColor(FLinearColor::Black).Padding(0.f)
			[
				SNew(SBox).WidthOverride(390.f).HeightOverride(844.f)
				[
					SNew(SExp7View).ViewFile(TEXT("composer-setup-390.dl")).ViewWidth(390.f)
				]
			];
		GOpenView = View;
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
		const TSharedPtr<SWidget> View = GOpenView.Pin();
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
		TArray<FColor> Pixels;
		FIntVector Size;
		if (!FSlateApplication::Get().TakeScreenshot(View.ToSharedRef(), Pixels, Size) || Size.X <= 0 || Size.Y <= 0 || Pixels.Num() != Size.X * Size.Y)
		{
			UE_LOG(LogExp7ViewCapture, Error, TEXT("Exp7.CaptureView: the view tab could not be captured"));
			return;
		}
		if (!FImageUtils::SaveImageAutoFormat(*Args[0], FImageView(Pixels.GetData(), Size.X, Size.Y)))
		{
			UE_LOG(LogExp7ViewCapture, Error, TEXT("Exp7.CaptureView: could not save %s"), *Args[0]);
			return;
		}
		UE_LOG(LogExp7ViewCapture, Display, TEXT("Exp7.CaptureView: saved %s (%d x %d)"), *Args[0], Size.X, Size.Y);
	}

	TUniquePtr<FAutoConsoleCommand> Command;
	TUniquePtr<FAutoConsoleCommand> Capture;
};

IMPLEMENT_MODULE(FExp7JRenderEditorModule, Exp7JRenderEditor)
