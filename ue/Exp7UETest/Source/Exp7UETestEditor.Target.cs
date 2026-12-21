using UnrealBuildTool;

public class Exp7UETestEditorTarget : TargetRules
{
	public Exp7UETestEditorTarget(TargetInfo Target) : base(Target)
	{
		Type = TargetType.Editor;
		DefaultBuildSettings = BuildSettingsVersion.Latest;
		IncludeOrderVersion = EngineIncludeOrderVersion.Latest;
		ExtraModuleNames.Add("Exp7UETest");
	}
}
