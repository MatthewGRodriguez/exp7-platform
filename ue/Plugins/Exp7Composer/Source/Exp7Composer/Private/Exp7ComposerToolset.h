// Exp7Composer toolset: the composer's agent bridge as tools of the Unreal MCP server (through the Toolset Registry).
// Exp7's own code. Built only inside the independently maintained Unreal Engine fork exp7-platform, under the Unreal
// Engine EULA that ships with it (LICENSE.md, LICENSE.txt).
#pragma once

#include "CoreMinimal.h"
#include "ToolsetRegistry/Toolset.h"

namespace Exp7Composer
{
	// The folder the tools use: the console variable exp7.Composer.DraftsFolder, or ~/Exp7/drafts (the bridge's own
	// default) when it is empty.
	FString DraftsFolder();

	class FExp7ComposerToolset final : public UE::ToolsetRegistry::FToolset
	{
	public:
		FExp7ComposerToolset();

		virtual FString GetToolsetName() const override;
		virtual FString GetToolsetVersion() const override;
		virtual FString GetToolsetDescription() const override;

	protected:
		virtual TFuture<TValueOrError<FString, FString>> ExecuteToolInternal(
			const FString& ToolName, const FString& JsonInput, UE::ToolsetRegistry::FToolCallContext Context) override;

		virtual UE::ToolsetRegistry::FToolsetJsonSchema GetJsonSchemaInternal() const override;

	private:
		TValueOrError<FString, FString> Run(const FString& ToolName, const FString& JsonInput) const;

		UE::ToolsetRegistry::FToolsetJsonSchema Schema;
	};
}
