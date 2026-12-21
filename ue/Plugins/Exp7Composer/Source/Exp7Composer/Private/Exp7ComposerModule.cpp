// Exp7Composer module: registers the Exp7Composer toolset with the Toolset Registry, which the Unreal MCP server offers to
// agents, and serves the composer's bridge on 127.0.0.1:47807. Exp7's own code. Each fails alone: a missing registry, a
// refused toolset, an unusable folder or a taken port is logged, and the editor and the other part carry on.

#include "CoreMinimal.h"
#include "Modules/ModuleManager.h"
#include "ToolsetRegistry/ToolsetRegistry.h"

#include "Exp7ComposerBridgeServer.h"
#include "Exp7ComposerToolset.h"
#include "HAL/IConsoleManager.h"
#include "Misc/CoreDelegates.h"

DEFINE_LOG_CATEGORY_STATIC(LogExp7ComposerModule, Log, All);

namespace
{
	TAutoConsoleVariable<bool> CVarServeBridgeAtStart(
		TEXT("exp7.Composer.ServeBridgeAtStart"),
		true,
		TEXT("Whether the editor serves the composer's bridge (exp7-bridge/1 on 127.0.0.1:47807) on the drafts folder when it starts. A taken port (the bridge script running) is logged and the editor carries on."),
		ECVF_Default);

	// exp7.Composer.Bridge start | stop | status: serves the drafts folder exp7.Composer.DraftsFolder names now.
	FAutoConsoleCommand GBridgeCommand(
		TEXT("exp7.Composer.Bridge"),
		TEXT("exp7.Composer.Bridge start|stop|status: serve the composer's bridge on 127.0.0.1:47807 on the drafts folder exp7.Composer.DraftsFolder names, stop it, or say whether it serves."),
		FConsoleCommandWithArgsDelegate::CreateLambda([](const TArray<FString>& Args)
		{
			const FString What = Args.Num() == 1 ? Args[0] : FString();
			if (What == TEXT("start")) { Exp7Composer::StartBridge(Exp7Composer::DraftsFolder()); }
			else if (What == TEXT("stop")) { Exp7Composer::StopBridge(); }
			else if (What == TEXT("status")) { UE_LOG(LogExp7ComposerModule, Log, TEXT("Exp7 bridge: %s"), Exp7Composer::IsBridgeServing() ? TEXT("serving") : TEXT("not serving")); }
			else { UE_LOG(LogExp7ComposerModule, Warning, TEXT("exp7.Composer.Bridge takes start, stop or status.")); }
		}));
}

class FExp7ComposerModule : public IModuleInterface
{
public:
	virtual void StartupModule() override
	{
		RegisterTools();
		ServeBridge();   // apart from the tools: if one fails, the other carries on
		// Let go of both before the engine shuts its core modules down, as the editor's own toolsets do: unregistering
		// tells the Unreal MCP server, whose handler reads its settings object, so it must not run after the UObject
		// system is gone (at module unload it crashed the editor on quit).
		PreExitHandle = FCoreDelegates::OnEnginePreExit.AddRaw(this, &FExp7ComposerModule::Release);
	}

	void RegisterTools()
	{
		UE::ToolsetRegistry::FToolsetRegistry* Registry = UE::ToolsetRegistry::FToolsetRegistry::Get();
		if (Registry == nullptr)
		{
			UE_LOG(LogExp7ComposerModule, Error, TEXT("Exp7Composer: the Toolset Registry is not loaded, so the composer's bridge tools are not offered."));
			return;
		}
		if (!Registry->RegisterToolsetForPlugin(PluginName, MakeShared<Exp7Composer::FExp7ComposerToolset>()))
		{
			UE_LOG(LogExp7ComposerModule, Error, TEXT("Exp7Composer: the Toolset Registry refused the toolset, so the composer's bridge tools are not offered."));
			return;
		}
		bRegistered = true;
		UE_LOG(LogExp7ComposerModule, Log, TEXT("Exp7Composer: the composer's bridge tools are offered (drafts folder %s)."), *Exp7Composer::DraftsFolder());
	}

	// The editor serves the composer's bridge on the drafts folder, unless exp7.Composer.ServeBridgeAtStart is off.
	void ServeBridge()
	{
		if (CVarServeBridgeAtStart.GetValueOnGameThread())
		{
			Exp7Composer::StartBridge(Exp7Composer::DraftsFolder());
		}
	}

	virtual void ShutdownModule() override
	{
		FCoreDelegates::OnEnginePreExit.Remove(PreExitHandle);
		Release();   // when the module is unloaded before the engine exits; does nothing after OnEnginePreExit
	}

	void Release()
	{
		Exp7Composer::StopBridge();
		if (!bRegistered)
		{
			return;
		}
		if (UE::ToolsetRegistry::FToolsetRegistry* Registry = UE::ToolsetRegistry::FToolsetRegistry::Get())
		{
			Registry->UnregisterToolsetsForPlugin(PluginName);
		}
		bRegistered = false;
	}

private:
	const FName PluginName = TEXT("Exp7Composer");
	bool bRegistered = false;
	FDelegateHandle PreExitHandle;
};

IMPLEMENT_MODULE(FExp7ComposerModule, Exp7Composer)
