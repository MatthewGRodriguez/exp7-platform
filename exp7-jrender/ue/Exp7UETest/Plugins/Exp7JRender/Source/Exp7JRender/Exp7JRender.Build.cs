using System.IO;
using UnrealBuildTool;

// Links JRender's Rust runtime (exp7-jrender rust/runtime) as a static library built for the Mac by
// ue/tools/setup_mac.sh. The library is not in the repository; a missing library fails the build here, by name.
public class Exp7JRender : ModuleRules
{
	public Exp7JRender(ReadOnlyTargetRules Target) : base(Target)
	{
		PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;
		PublicDependencyModuleNames.AddRange(new string[] { "Core", "CoreUObject", "SlateCore", "Slate" });
		PrivateDependencyModuleNames.AddRange(new string[] { "Projects", "RenderCore", "RHI", "Renderer" });

		string Lib = Path.Combine(PluginDirectory, "Source", "ThirdParty", "jrender", "lib", "Mac", "libjrender.a");
		if (!File.Exists(Lib))
		{
			throw new BuildException("Exp7JRender: " + Lib + " is missing. Run ue/tools/setup_mac.sh first.");
		}
		PublicAdditionalLibraries.Add(Lib);
	}
}
