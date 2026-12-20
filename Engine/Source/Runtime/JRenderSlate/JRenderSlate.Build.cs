using System.IO;
using UnrealBuildTool;

// Not part of Epic's Unreal Engine: added by the independently maintained Exp7 fork. Runs Exp7's page code in JavaScriptCore and
// draws it with the JRender core inside Slate. Mac only for now.
public class JRenderSlate : ModuleRules
{
	public JRenderSlate(ReadOnlyTargetRules Target) : base(Target)
	{
		PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;
		PrivateDependencyModuleNames.AddRange(new[] { "ApplicationCore", "Core", "CoreUObject", "Engine", "InputCore", "RHI", "RenderCore", "Slate", "SlateCore" });
		if (Target.Platform == UnrealTargetPlatform.Mac)
		{
			PublicAdditionalLibraries.Add(Path.Combine(Target.UEThirdPartySourceDirectory, "JRender", "lib", "Mac", "libjrender.a"));
			PublicFrameworks.Add("JavaScriptCore");
		}
	}
}
