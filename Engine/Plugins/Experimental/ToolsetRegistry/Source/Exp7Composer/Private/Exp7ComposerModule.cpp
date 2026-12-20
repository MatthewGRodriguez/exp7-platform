// Exp7Composer module: registers the Exp7Composer toolset with the Toolset Registry, which the Unreal MCP server offers to
// agents. Exp7's own code. If the registry is not there, or refuses the toolset, that is logged and nothing else stops:
// the editor carries on without these tools.

#include "CoreMinimal.h"
#include "Modules/ModuleManager.h"
#include "ToolsetRegistry/ToolsetRegistry.h"

#include "Exp7ComposerToolset.h"

DEFINE_LOG_CATEGORY_STATIC(LogExp7ComposerModule, Log, All);

class FExp7ComposerModule : public IModuleInterface
{
public:
	virtual void StartupModule() override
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

	virtual void ShutdownModule() override
	{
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
};

IMPLEMENT_MODULE(FExp7ComposerModule, Exp7Composer)
