// Maps the plugin's Shaders folder to /Plugin/Exp7JRender so UE can compile the JRender draw-list shader.
// Loads at PostConfigInit, before global shaders are compiled.
#include "Interfaces/IPluginManager.h"
#include "Misc/Paths.h"
#include "Modules/ModuleManager.h"
#include "ShaderCore.h"

DEFINE_LOG_CATEGORY_STATIC(LogExp7JRender, Log, All);

class FExp7JRenderModule : public IModuleInterface
{
public:
	virtual void StartupModule() override
	{
		const TSharedPtr<IPlugin> Plugin = IPluginManager::Get().FindPlugin(TEXT("Exp7JRender"));
		if (!Plugin.IsValid())
		{
			UE_LOG(LogExp7JRender, Error, TEXT("Exp7JRender: the plugin can't find itself; its shader is not mapped."));
			return;
		}
		AddShaderSourceDirectoryMapping(TEXT("/Plugin/Exp7JRender"), FPaths::Combine(Plugin->GetBaseDir(), TEXT("Shaders")));
	}
};

IMPLEMENT_MODULE(FExp7JRenderModule, Exp7JRender)
