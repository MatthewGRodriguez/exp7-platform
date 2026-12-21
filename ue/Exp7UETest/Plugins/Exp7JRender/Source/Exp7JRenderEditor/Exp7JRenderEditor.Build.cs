using UnrealBuildTool;

public class Exp7JRenderEditor : ModuleRules
{
	public Exp7JRenderEditor(ReadOnlyTargetRules Target) : base(Target)
	{
		PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;
		PrivateDependencyModuleNames.AddRange(new string[] { "Core", "CoreUObject", "Slate", "SlateCore", "ToolMenus", "Engine", "ImageCore", "Exp7JRender" });
	}
}
