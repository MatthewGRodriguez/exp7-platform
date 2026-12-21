using UnrealBuildTool;

public class Exp7UETestTarget : TargetRules
{
	public Exp7UETestTarget(TargetInfo Target) : base(Target)
	{
		Type = TargetType.Game;
		DefaultBuildSettings = BuildSettingsVersion.Latest;
		IncludeOrderVersion = EngineIncludeOrderVersion.Latest;
		ExtraModuleNames.Add("Exp7UETest");
	}
}
