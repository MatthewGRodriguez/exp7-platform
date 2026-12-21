// Adds Window > Exp7 view to the editor, and the console command Exp7.OpenView. The tab holds one SExp7View showing the
// composer's opening screen at 390 px wide, captured from the Exp7 lean by ue/tools/capture_view.mjs.
#include "Framework/Application/SlateApplication.h"
#include "Framework/Docking/TabManager.h"
#include "HAL/IConsoleManager.h"
#include "Modules/ModuleManager.h"
#include "SExp7View.h"
#include "ToolMenus.h"
#include "Widgets/Docking/SDockTab.h"
#include "Widgets/Layout/SBox.h"

static const FName Exp7ViewTab(TEXT("Exp7View"));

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
	}

	virtual void ShutdownModule() override
	{
		Command.Reset();
		if (FSlateApplication::IsInitialized()) { FGlobalTabmanager::Get()->UnregisterNomadTabSpawner(Exp7ViewTab); }
	}

private:
	static TSharedRef<SDockTab> Spawn(const FSpawnTabArgs&)
	{
		return SNew(SDockTab).TabRole(ETabRole::NomadTab)
		[
			SNew(SBox).WidthOverride(390.f).HeightOverride(844.f)
			[
				SNew(SExp7View).ViewFile(TEXT("composer-setup-390.dl")).ViewWidth(390.f)
			]
		];
	}

	TUniquePtr<FAutoConsoleCommand> Command;
};

IMPLEMENT_MODULE(FExp7JRenderEditorModule, Exp7JRenderEditor)
