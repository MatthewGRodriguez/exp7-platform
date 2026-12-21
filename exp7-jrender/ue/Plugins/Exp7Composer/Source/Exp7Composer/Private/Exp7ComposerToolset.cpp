// Exp7Composer toolset: see Exp7ComposerToolset.h. Exp7's own code.
//
// What an agent may do through it is what the bridge lets it do today, and no more: read and write the composer's view
// and app drafts and the art files of a layer's run in the drafts folder on this computer. Never the atlas repo, never a
// delete (removing a view or an app is the person's, in the composer), never anything the person approves (stages,
// established views). Every tool but Exp7Composer.Bridge takes the composer version the agent was set up for, and a
// version other than this toolset's fails, as a bridge for another composer fails.

#include "Exp7ComposerToolset.h"

#include "Dom/JsonObject.h"
#include "Dom/JsonValue.h"
#include "HAL/IConsoleManager.h"
#include "HAL/PlatformProcess.h"
#include "Misc/Base64.h"
#include "Misc/Paths.h"
#include "Policies/CondensedJsonPrintPolicy.h"
#include "Serialization/JsonReader.h"
#include "Serialization/JsonSerializer.h"
#include "Serialization/JsonWriter.h"
#include "Templates/ValueOrError.h"

#include "Exp7BridgeCore.h"

DEFINE_LOG_CATEGORY_STATIC(LogExp7Composer, Log, All);

namespace Exp7Composer
{
	namespace
	{
		const TCHAR* ToolsetName = TEXT("Exp7Composer");
		constexpr int32 ToolsetRevision = 1;

		TAutoConsoleVariable<FString> CVarDraftsFolder(
			TEXT("exp7.Composer.DraftsFolder"),
			TEXT(""),
			TEXT("The Exp7 composer's drafts folder that the Exp7Composer toolset reads and writes, as given to the Exp7 bridge with --dir. Empty: ~/Exp7/drafts, the bridge's own default."),
			ECVF_Default);

		using FResult = TValueOrError<FString, FString>;
		using FArgs = TSharedPtr<FJsonObject>;

		std::string Utf8(const FString& S)
		{
			const FTCHARToUTF8 Conv(*S, S.Len());
			return std::string(reinterpret_cast<const char*>(Conv.Get()), static_cast<std::size_t>(Conv.Length()));
		}

		FString FromUtf8(const std::string& S)
		{
			const FUTF8ToTCHAR Conv(reinterpret_cast<const ANSICHAR*>(S.data()), static_cast<int32>(S.size()));
			return FString(Conv.Length(), Conv.Get());
		}

		FResult Refuse(int32 Status, const FString& Why)
		{
			return MakeError(FString::Printf(TEXT("[%d] %s"), Status, *Why));
		}

		FResult Refuse(const exp7bridge::Outcome& Out)
		{
			return Refuse(Out.Status, FromUtf8(Out.Why));
		}

		FResult Answer(const TSharedRef<FJsonObject>& Object)
		{
			FString Out;
			const TSharedRef<TJsonWriter<TCHAR, TCondensedJsonPrintPolicy<TCHAR>>> Writer = TJsonWriterFactory<TCHAR, TCondensedJsonPrintPolicy<TCHAR>>::Create(&Out);
			if (!FJsonSerializer::Serialize(Object, Writer))
			{
				return Refuse(500, TEXT("the answer could not be written as JSON"));
			}
			return MakeValue(MoveTemp(Out));
		}

		// ---- the schema ----
		TSharedRef<FJsonObject> Prop(const TCHAR* Type, const FString& Description)
		{
			TSharedRef<FJsonObject> P = MakeShared<FJsonObject>();
			P->SetStringField(TEXT("type"), Type);
			P->SetStringField(TEXT("description"), Description);
			return P;
		}

		TSharedRef<FJsonObject> ComposerProp()
		{
			TSharedRef<FJsonObject> P = Prop(TEXT("integer"), FString::Printf(TEXT("The composer version your setup prompt names. This toolset is for composer %d; any other fails."), exp7bridge::Composer));
			return P;
		}

		TSharedRef<FJsonObject> KindProp()
		{
			TSharedRef<FJsonObject> P = Prop(TEXT("string"), TEXT("view: a view draft (FOLDER/ID.json). app: an app draft (FOLDER/apps/ID.json)."));
			TArray<TSharedPtr<FJsonValue>> Values;
			Values.Add(MakeShared<FJsonValueString>(TEXT("view")));
			Values.Add(MakeShared<FJsonValueString>(TEXT("app")));
			P->SetArrayField(TEXT("enum"), Values);
			return P;
		}

		struct FProp
		{
			FString Key;
			TSharedRef<FJsonObject> Schema;
		};
		using FProps = TArray<FProp>;

		TSharedRef<FJsonObject> Tool(const TCHAR* Name, const FString& Description, const TCHAR* Access,
			const FProps& Props, const TArray<FString>& Required)
		{
			TSharedRef<FJsonObject> Input = MakeShared<FJsonObject>();
			Input->SetStringField(TEXT("type"), TEXT("object"));
			TSharedRef<FJsonObject> Properties = MakeShared<FJsonObject>();
			for (const FProp& P : Props)
			{
				Properties->SetObjectField(P.Key, P.Schema);
			}
			Input->SetObjectField(TEXT("properties"), Properties);
			TArray<TSharedPtr<FJsonValue>> Req;
			for (const FString& R : Required)
			{
				Req.Add(MakeShared<FJsonValueString>(R));
			}
			Input->SetArrayField(TEXT("required"), Req);
			Input->SetBoolField(TEXT("additionalProperties"), false);

			TSharedRef<FJsonObject> Annotations = MakeShared<FJsonObject>();
			Annotations->SetStringField(TEXT("accessMode"), Access);

			TSharedRef<FJsonObject> T = MakeShared<FJsonObject>();
			T->SetStringField(TEXT("name"), FString(ToolsetName) + TEXT(".") + Name);
			T->SetStringField(TEXT("description"), Description);
			T->SetObjectField(TEXT("inputSchema"), Input);
			T->SetObjectField(TEXT("annotations"), Annotations);
			return T;
		}

		UE::ToolsetRegistry::FToolsetJsonSchema MakeSchema()
		{
			const TSharedRef<FJsonObject> Id = Prop(TEXT("string"), TEXT("The draft's id: a letter, then up to 39 letters, digits or _."));
			const auto Art = [](bool bWithData)
			{
				FProps P;
				P.Add(FProp{TEXT("composer"), ComposerProp()});
				P.Add(FProp{TEXT("view"), Prop(TEXT("string"), TEXT("The view's id."))});
				P.Add(FProp{TEXT("layer"), Prop(TEXT("string"), TEXT("The layer's id."))});
				P.Add(FProp{TEXT("run"), Prop(TEXT("string"), TEXT("The run's id."))});
				P.Add(FProp{TEXT("path"), Prop(TEXT("string"), TEXT("The file's path inside the run, parts joined by /: each part letters, digits, _, . and -, never first . or -."))});
				if (bWithData)
				{
					P.Add(FProp{TEXT("text"), Prop(TEXT("string"), TEXT("The file as text (written as UTF-8). Give text or base64, not both."))});
					P.Add(FProp{TEXT("base64"), Prop(TEXT("string"), TEXT("The file's bytes in base64. Give text or base64, not both."))});
				}
				return P;
			};

			TArray<TSharedPtr<FJsonValue>> Tools;
			Tools.Add(MakeShared<FJsonValueObject>(Tool(TEXT("Bridge"),
				FString::Printf(TEXT("Says which bridge this is: exp7-bridge/1 for composer %d, and the drafts folder the other tools use. Check the composer number against your setup prompt first; if they differ, don't use these tools."), exp7bridge::Composer),
				TEXT("read"), FProps(), TArray<FString>())));
			{
				FProps P;
				P.Add(FProp{TEXT("composer"), ComposerProp()});
				P.Add(FProp{TEXT("kind"), KindProp()});
				Tools.Add(MakeShared<FJsonValueObject>(Tool(TEXT("ListDrafts"),
					TEXT("Lists the view drafts or the app drafts in the drafts folder: id and SHA-256 of each, at most 64 in name order, and how many more there are."),
					TEXT("read"), P, {TEXT("composer"), TEXT("kind")})));
			}
			{
				FProps P;
				P.Add(FProp{TEXT("composer"), ComposerProp()});
				P.Add(FProp{TEXT("kind"), KindProp()});
				P.Add(FProp{TEXT("id"), Id});
				Tools.Add(MakeShared<FJsonValueObject>(Tool(TEXT("ReadDraft"),
					TEXT("Reads one draft as text, with its SHA-256. A draft is at most 1 MiB."),
					TEXT("read"), P, {TEXT("composer"), TEXT("kind"), TEXT("id")})));
			}
			{
				FProps P;
				P.Add(FProp{TEXT("composer"), ComposerProp()});
				P.Add(FProp{TEXT("kind"), KindProp()});
				P.Add(FProp{TEXT("id"), Id});
				P.Add(FProp{TEXT("text"), Prop(TEXT("string"), TEXT("The whole draft: a JSON object whose format is exp7-view-draft/5 (a view) or exp7-app-draft/5 (an app) and whose id is this id. At most 1 MiB as UTF-8."))});
				Tools.Add(MakeShared<FJsonValueObject>(Tool(TEXT("WriteDraft"),
					TEXT("Writes one whole draft, as the composer's bridge takes it: the composer shows it as a draft, and the person approves every stage there. Never the atlas repo. At most 64 drafts of a kind. Removing a draft is the person's, in the composer."),
					TEXT("write"), P, {TEXT("composer"), TEXT("kind"), TEXT("id"), TEXT("text")})));
			}
			Tools.Add(MakeShared<FJsonValueObject>(Tool(TEXT("ReadArt"),
				TEXT("Reads an art file of a layer's run, FOLDER/art/VIEW/LAYER/RUN/PATH, as base64 with its SHA-256. At most 2 MiB."),
				TEXT("read"), Art(false), {TEXT("composer"), TEXT("view"), TEXT("layer"), TEXT("run"), TEXT("path")})));
			Tools.Add(MakeShared<FJsonValueObject>(Tool(TEXT("WriteArt"),
				TEXT("Writes an art file the agent made for a layer's run, FOLDER/art/VIEW/LAYER/RUN/PATH, for the composer to send with the view. At most 2 MiB."),
				TEXT("write"), Art(true), {TEXT("composer"), TEXT("view"), TEXT("layer"), TEXT("run"), TEXT("path")})));

			TSharedRef<FJsonObject> Schema = MakeShared<FJsonObject>();
			Schema->SetStringField(TEXT("name"), ToolsetName);
			Schema->SetArrayField(TEXT("tools"), Tools);
			return UE::ToolsetRegistry::FToolsetJsonSchema(Schema);
		}

		// ---- reading a call's arguments (strict: exactly the keys asked for, each its own type) ----
		bool OnlyKeys(const FArgs& Args, const TArray<FString>& Allowed, FString& Why)
		{
			for (const TPair<FString, TSharedPtr<FJsonValue>>& Field : Args->Values)
			{
				if (!Allowed.Contains(Field.Key))
				{
					Why = FString::Printf(TEXT("'%s' is not an argument of this tool"), *Field.Key);
					return false;
				}
			}
			return true;
		}

		bool GetString(const FArgs& Args, const TCHAR* Key, FString& Out, FString& Why)
		{
			const TSharedPtr<FJsonValue> V = Args->TryGetField(Key);
			if (!V.IsValid() || V->Type != EJson::String)
			{
				Why = FString::Printf(TEXT("'%s' must be a string"), Key);
				return false;
			}
			Out = V->AsString();
			return true;
		}

		bool CheckComposer(const FArgs& Args, FString& Why)
		{
			const TSharedPtr<FJsonValue> V = Args->TryGetField(TEXT("composer"));
			if (!V.IsValid() || V->Type != EJson::Number)
			{
				Why = TEXT("'composer' must be the composer version your setup prompt names");
				return false;
			}
			if (V->AsNumber() != static_cast<double>(exp7bridge::Composer))
			{
				Why = FString::Printf(TEXT("this bridge is for composer %d, not %s: set the agent up again from the composer's prompt"), exp7bridge::Composer, *FString::SanitizeFloat(V->AsNumber()));
				return false;
			}
			return true;
		}

		bool GetKind(const FArgs& Args, exp7bridge::Kind& Out, FString& Why)
		{
			FString K;
			if (!GetString(Args, TEXT("kind"), K, Why)) { return false; }
			if (K.Equals(TEXT("view"), ESearchCase::CaseSensitive)) { Out = exp7bridge::Kind::View; return true; }
			if (K.Equals(TEXT("app"), ESearchCase::CaseSensitive)) { Out = exp7bridge::Kind::App; return true; }
			Why = TEXT("'kind' must be view or app");
			return false;
		}

		FArgs ParseArgs(const FString& JsonInput, FString& Why)
		{
			FArgs Args;
			const TSharedRef<TJsonReader<TCHAR>> Reader = TJsonReaderFactory<TCHAR>::Create(JsonInput.IsEmpty() ? FString(TEXT("{}")) : JsonInput);
			if (!FJsonSerializer::Deserialize(Reader, Args) || !Args.IsValid())
			{
				Why = TEXT("the arguments must be a JSON object");
				return nullptr;
			}
			return Args;
		}

		// The draft must be a JSON object of the right format for this id, as the bridge's PUT checks.
		bool IsDraftFor(const FString& Text, exp7bridge::Kind Kind, const FString& Id, FString& Why)
		{
			TSharedPtr<FJsonObject> Draft;
			const TSharedRef<TJsonReader<TCHAR>> Reader = TJsonReaderFactory<TCHAR>::Create(Text);
			const FString Want = UTF8_TO_TCHAR(exp7bridge::DraftFormat(Kind));
			FString Format, DraftId;
			if (!FJsonSerializer::Deserialize(Reader, Draft) || !Draft.IsValid()
				|| !Draft->TryGetStringField(TEXT("format"), Format) || !Format.Equals(Want, ESearchCase::CaseSensitive)
				|| !Draft->TryGetStringField(TEXT("id"), DraftId) || !DraftId.Equals(Id, ESearchCase::CaseSensitive)
				|| Draft->TryGetField(TEXT("format"))->Type != EJson::String || Draft->TryGetField(TEXT("id"))->Type != EJson::String)
			{
				Why = FString::Printf(TEXT("not an %s for %s"), *Want, *Id);
				return false;
			}
			return true;
		}
	}

	FString DraftsFolder()
	{
		const FString Given = CVarDraftsFolder.GetValueOnAnyThread();
		if (!Given.IsEmpty())
		{
			return Given;
		}
		return FPaths::Combine(FString(FPlatformProcess::UserHomeDir()), TEXT("Exp7"), TEXT("drafts"));
	}

	FExp7ComposerToolset::FExp7ComposerToolset()
		: Schema(MakeSchema())
	{
	}

	FString FExp7ComposerToolset::GetToolsetName() const
	{
		return ToolsetName;
	}

	FString FExp7ComposerToolset::GetToolsetVersion() const
	{
		return FString::Printf(TEXT("%d (exp7-bridge/1, composer %d)"), ToolsetRevision, exp7bridge::Composer);
	}

	FString FExp7ComposerToolset::GetToolsetDescription() const
	{
		return FString::Printf(TEXT("The Exp7 composer's agent bridge (exp7-bridge/1, composer %d): read and write the composer's view and app drafts and a layer's art files in the drafts folder on this computer, as the bridge script does. Never the atlas repo, never a delete; the person approves every stage in the composer."), exp7bridge::Composer);
	}

	UE::ToolsetRegistry::FToolsetJsonSchema FExp7ComposerToolset::GetJsonSchemaInternal() const
	{
		return Schema;
	}

	TFuture<TValueOrError<FString, FString>> FExp7ComposerToolset::ExecuteToolInternal(
		const FString& ToolName, const FString& JsonInput, UE::ToolsetRegistry::FToolCallContext Context)
	{
		return MakeFulfilledPromise<TValueOrError<FString, FString>>(Run(ToolName, JsonInput)).GetFuture();
	}

	TValueOrError<FString, FString> FExp7ComposerToolset::Run(const FString& ToolName, const FString& JsonInput) const
	{
		FString Why;
		const FArgs Args = ParseArgs(JsonInput, Why);
		if (!Args.IsValid())
		{
			return Refuse(400, Why);
		}
		const auto Is = [&ToolName](const TCHAR* Name) { return ToolName.Equals(Name, ESearchCase::IgnoreCase); };
		const FString Root = DraftsFolder();
		const exp7bridge::Folder Folder(Utf8(Root));

		if (Is(TEXT("Bridge")))
		{
			if (!OnlyKeys(Args, {}, Why)) { return Refuse(400, Why); }
			TSharedRef<FJsonObject> Out = MakeShared<FJsonObject>();
			Out->SetStringField(TEXT("format"), UTF8_TO_TCHAR(exp7bridge::BridgeFormat));
			Out->SetNumberField(TEXT("composer"), exp7bridge::Composer);
			Out->SetNumberField(TEXT("toolset"), ToolsetRevision);
			Out->SetStringField(TEXT("folder"), Root);
			return Answer(Out);
		}

		if (Is(TEXT("ListDrafts")))
		{
			exp7bridge::Kind Kind = exp7bridge::Kind::View;
			if (!OnlyKeys(Args, {TEXT("composer"), TEXT("kind")}, Why) || !CheckComposer(Args, Why) || !GetKind(Args, Kind, Why)) { return Refuse(400, Why); }
			const exp7bridge::Listing Got = Folder.List(Kind);
			if (!Got.Result.Ok()) { return Refuse(Got.Result); }
			TArray<TSharedPtr<FJsonValue>> Drafts;
			for (const exp7bridge::DraftEntry& E : Got.Drafts)
			{
				TSharedRef<FJsonObject> D = MakeShared<FJsonObject>();
				D->SetStringField(TEXT("id"), FromUtf8(E.Id));
				D->SetStringField(TEXT("sha"), FromUtf8(E.Sha));
				Drafts.Add(MakeShared<FJsonValueObject>(D));
			}
			TSharedRef<FJsonObject> Out = MakeShared<FJsonObject>();
			Out->SetArrayField(TEXT("drafts"), Drafts);
			Out->SetNumberField(TEXT("left"), static_cast<double>(Got.Left));
			return Answer(Out);
		}

		if (Is(TEXT("ReadDraft")))
		{
			exp7bridge::Kind Kind = exp7bridge::Kind::View;
			FString Id;
			if (!OnlyKeys(Args, {TEXT("composer"), TEXT("kind"), TEXT("id")}, Why) || !CheckComposer(Args, Why) || !GetKind(Args, Kind, Why) || !GetString(Args, TEXT("id"), Id, Why)) { return Refuse(400, Why); }
			const exp7bridge::Bytes Got = Folder.Read(Kind, Utf8(Id));
			if (!Got.Result.Ok()) { return Refuse(Got.Result); }
			if (!exp7bridge::IsUtf8(Got.Data)) { return Refuse(400, TEXT("the draft is not UTF-8 text")); }
			TSharedRef<FJsonObject> Out = MakeShared<FJsonObject>();
			Out->SetStringField(TEXT("id"), Id);
			Out->SetStringField(TEXT("sha"), FromUtf8(Got.Sha));
			Out->SetStringField(TEXT("text"), FromUtf8(Got.Data));
			return Answer(Out);
		}

		if (Is(TEXT("WriteDraft")))
		{
			exp7bridge::Kind Kind = exp7bridge::Kind::View;
			FString Id, Text;
			if (!OnlyKeys(Args, {TEXT("composer"), TEXT("kind"), TEXT("id"), TEXT("text")}, Why) || !CheckComposer(Args, Why) || !GetKind(Args, Kind, Why)
				|| !GetString(Args, TEXT("id"), Id, Why) || !GetString(Args, TEXT("text"), Text, Why)) { return Refuse(400, Why); }
			const exp7bridge::Outcome Ready = Folder.Ready();
			if (!Ready.Ok()) { return Refuse(Ready); }
			if (!exp7bridge::IsId(Utf8(Id))) { return Refuse(404, TEXT("no such draft")); }
			const std::string Data = Utf8(Text);
			if (Data.size() > exp7bridge::MaxFile) { return Refuse(413, TEXT("a draft is at most 1 MiB")); }
			if (!IsDraftFor(Text, Kind, Id, Why)) { return Refuse(400, Why); }
			const exp7bridge::Written Got = Folder.Write(Kind, Utf8(Id), Data);
			if (!Got.Result.Ok()) { return Refuse(Got.Result); }
			UE_LOG(LogExp7Composer, Log, TEXT("Wrote %s draft %s (%d bytes, sha %s) in %s"), Kind == exp7bridge::Kind::View ? TEXT("view") : TEXT("app"), *Id, static_cast<int32>(Got.Size), *FromUtf8(Got.Sha), *Root);
			TSharedRef<FJsonObject> Out = MakeShared<FJsonObject>();
			Out->SetStringField(TEXT("id"), Id);
			Out->SetStringField(TEXT("sha"), FromUtf8(Got.Sha));
			return Answer(Out);
		}

		if (Is(TEXT("ReadArt")) || Is(TEXT("WriteArt")))
		{
			const bool bWrite = Is(TEXT("WriteArt"));
			FString View, Layer, RunId, Path;
			TArray<FString> Keys = {TEXT("composer"), TEXT("view"), TEXT("layer"), TEXT("run"), TEXT("path")};
			if (bWrite) { Keys.Add(TEXT("text")); Keys.Add(TEXT("base64")); }
			if (!OnlyKeys(Args, Keys, Why) || !CheckComposer(Args, Why) || !GetString(Args, TEXT("view"), View, Why) || !GetString(Args, TEXT("layer"), Layer, Why)
				|| !GetString(Args, TEXT("run"), RunId, Why) || !GetString(Args, TEXT("path"), Path, Why)) { return Refuse(400, Why); }
			if (!bWrite)
			{
				const exp7bridge::Bytes Got = Folder.ReadArt(Utf8(View), Utf8(Layer), Utf8(RunId), Utf8(Path));
				if (!Got.Result.Ok()) { return Refuse(Got.Result); }
				TArray<uint8> Raw(reinterpret_cast<const uint8*>(Got.Data.data()), static_cast<int32>(Got.Data.size()));
				TSharedRef<FJsonObject> Out = MakeShared<FJsonObject>();
				Out->SetStringField(TEXT("sha"), FromUtf8(Got.Sha));
				Out->SetNumberField(TEXT("size"), static_cast<double>(Got.Data.size()));
				Out->SetStringField(TEXT("base64"), FBase64::Encode(Raw));
				return Answer(Out);
			}
			const bool bText = Args->HasField(TEXT("text")), bB64 = Args->HasField(TEXT("base64"));
			if (bText == bB64) { return Refuse(400, TEXT("give the file as text or as base64, one of them")); }
			std::string Data;
			if (bText)
			{
				FString Text;
				if (!GetString(Args, TEXT("text"), Text, Why)) { return Refuse(400, Why); }
				Data = Utf8(Text);
			}
			else
			{
				FString B64;
				TArray<uint8> Raw;
				if (!GetString(Args, TEXT("base64"), B64, Why)) { return Refuse(400, Why); }
				if (!FBase64::Decode(B64, Raw)) { return Refuse(400, TEXT("'base64' is not base64")); }
				Data.assign(reinterpret_cast<const char*>(Raw.GetData()), static_cast<std::size_t>(Raw.Num()));
			}
			const exp7bridge::Written Got = Folder.WriteArt(Utf8(View), Utf8(Layer), Utf8(RunId), Utf8(Path), Data);
			if (!Got.Result.Ok()) { return Refuse(Got.Result); }
			UE_LOG(LogExp7Composer, Log, TEXT("Wrote art %s/%s/%s/%s (%d bytes, sha %s) in %s"), *View, *Layer, *RunId, *Path, static_cast<int32>(Got.Size), *FromUtf8(Got.Sha), *Root);
			TSharedRef<FJsonObject> Out = MakeShared<FJsonObject>();
			Out->SetStringField(TEXT("sha"), FromUtf8(Got.Sha));
			Out->SetNumberField(TEXT("size"), static_cast<double>(Got.Size));
			return Answer(Out);
		}

		return Refuse(404, FString::Printf(TEXT("no tool %s in %s"), *ToolName, ToolsetName));
	}
}
