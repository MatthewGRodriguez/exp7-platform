// Exp7Composer: the composer's agent bridge as an Unreal MCP toolset. Exp7's own code, built only inside the
// independently maintained Unreal Engine fork exp7-platform, under the Unreal Engine EULA that ships with it.

using UnrealBuildTool;

public class Exp7Composer : ModuleRules
{
	public Exp7Composer(ReadOnlyTargetRules Target) : base(Target)
	{
		// Exp7BridgeCore.cpp is standard C++ with no engine headers: no shared PCH and no unity file, so it compiles
		// alone, the same way the exp7-jrender tests compile it.
		PCHUsage = ModuleRules.PCHUsageMode.NoPCHs;
		bUseUnity = false;
		CppStandard = CppStandardVersion.Cpp20;

		PrivateDependencyModuleNames.AddRange(new string[]
		{
			"Core",
			"CoreUObject",
			"Json",
			"ToolsetRegistry",
		});
	}
}
