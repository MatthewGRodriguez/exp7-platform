// Exp7Composer: the composer's agent bridge as an Unreal MCP toolset, a module of the Toolset Registry plugin in the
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
		// No CppStandard here: the engine's own headers use C++23 (if consteval), so the module takes the engine's
		// default standard. Exp7BridgeCore.cpp stays standard C++20 and builds under it too.

		PrivateDependencyModuleNames.AddRange(new string[]
		{
			"Core",
			"CoreUObject",
			"HTTPServer",
			"Json",
			"Sockets",
			"ToolsetRegistry",
		});
	}
}
