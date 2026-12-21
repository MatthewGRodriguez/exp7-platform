#pragma once
#include "CoreMinimal.h"

/** Exp7's page code in one JavaScriptCore context, wired to the native JRender core (see Web/board.js). Game thread only, one at a time. */
class FJRenderScript
{
public:
	FJRenderScript();
	~FJRenderScript();
	/** From: for checks, a local time the page's clock starts at; empty for the real time. */
	bool Start(const FVector2f& Size, float Dpr, const FString& From);
	/** Calls Exp7Board.<Function> with numbers and strings. False on a script error; the result as text in Out. */
	struct FArg { double Number = 0; const FString* Text = nullptr; FArg(double In) : Number(In) {} FArg(const FString& In) : Text(&In) {} };
	bool Call(const char* Function, TArrayView<const FArg> Args, FString* Out = nullptr);
	bool CallTrue(const char* Function, TArrayView<const FArg> Args) { FString R; return Call(Function, Args, &R) && R == TEXT("true"); }
	FString State();
	int32 ErrorCount() const { return Errors; }
	/** Every load and patch sent to the native core, for replaying the same scene elsewhere. Off unless asked for. */
	bool bRecord = false;
	TArray<uint8> Record;

private:
	struct FImpl;
	TUniquePtr<FImpl> Impl;
	TArray<uint8> Input; // what the next load or patch reads
	int32 Errors = 0;
	friend struct FJRenderNatives;
};
