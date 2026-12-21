// Exp7Composer: the editor serves the composer's bridge (exp7-bridge/1) on 127.0.0.1:47807, as the bridge script does, so
// the browser composer links to the editor with no script running. Exp7's own code. Built only inside the independently
// maintained Unreal Engine fork exp7-platform, under the Unreal Engine EULA that ships with it.
#pragma once

#include "CoreMinimal.h"

namespace Exp7Composer
{
	// Starts serving FOLDER (made with its apps/ folder and bridge code if they are not there, as the script does). Fails
	// alone, logging why, when the folder or its code file is not usable or the port is taken (a bridge script running);
	// the editor and the toolset carry on. Game thread.
	bool StartBridge(const FString& Folder);
	void StopBridge();
	bool IsBridgeServing();
}
