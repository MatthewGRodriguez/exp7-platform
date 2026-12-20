#include "JRenderScript.h"
#if PLATFORM_MAC
#include "JRenderCore.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
THIRD_PARTY_INCLUDES_START
// as Mac/MacSystemIncludes.h does: Apple's CarbonCore has its own FVector
#pragma push_macro("FVector")
#define FVector FVectorWorkaround
#include <JavaScriptCore/JavaScript.h>
#undef FVector
#pragma pop_macro("FVector")
THIRD_PARTY_INCLUDES_END

DEFINE_LOG_CATEGORY_STATIC(LogJRenderScript, Log, All);

struct FJRenderScript::FImpl { JSGlobalContextRef Context = nullptr; JSObjectRef Board = nullptr; };

static FJRenderScript* GScript = nullptr; // the core itself is global, so one script at a time

struct FJsString
{
	JSStringRef Ref;
	explicit FJsString(const char* In) : Ref(JSStringCreateWithUTF8CString(In)) {}
	explicit FJsString(const FString& In) : Ref(JSStringCreateWithUTF8CString(TCHAR_TO_UTF8(*In))) {}
	~FJsString() { JSStringRelease(Ref); }
	FJsString(const FJsString&) = delete;
};
static FString ToText(JSContextRef Ctx, JSValueRef Value)
{
	JSStringRef S = Value ? JSValueToStringCopy(Ctx, Value, nullptr) : nullptr;
	if (!S) { return FString(); }
	TArray<char> Utf8; Utf8.SetNumZeroed(JSStringGetMaximumUTF8CStringSize(S));
	JSStringGetUTF8CString(S, Utf8.GetData(), Utf8.Num());
	JSStringRelease(S);
	return FString(UTF8_TO_TCHAR(Utf8.GetData()));
}
static JSValueRef TextValue(JSContextRef Ctx, const FString& In) { FJsString S(In); return JSValueMakeString(Ctx, S.Ref); }
// scripts hand over whole arrays (offset 0), copied here before the script can change them
static TArray<uint8> Bytes(JSContextRef Ctx, JSValueRef Value)
{
	TArray<uint8> Out;
	if (JSObjectRef O = Value && JSValueIsObject(Ctx, Value) ? JSValueToObject(Ctx, Value, nullptr) : nullptr)
	{
		const void* P = JSObjectGetTypedArrayBytesPtr(Ctx, O, nullptr);
		if (P) { Out.Append(static_cast<const uint8*>(P), JSObjectGetTypedArrayByteLength(Ctx, O, nullptr)); }
	}
	return Out;
}
static void ToCore(const TArray<uint8>& In) { FMemory::Memcpy(jrd_alloc(In.Num()), In.GetData(), In.Num()); }

using FA = const double*;
static uint32 U(double V) { return static_cast<uint32>(static_cast<int64>(V)); } // ids use all 32 bits
static const struct FNative { const char* Name; int32 Args; double (*Fn)(FA); } GNatives[] =
{
	{ "jrd_create", 3, [](FA A) -> double { return jrd_create(A[0], A[1], A[2]); } },
	{ "jrd_free", 1, [](FA A) -> double { jrd_free(U(A[0])); return 0; } },
	{ "jrd_load", 1, [](FA A) -> double { return jrd_load(U(A[0])); } },
	{ "jrd_patch", 1, [](FA A) -> double { return jrd_patch(U(A[0])); } },
	{ "jrd_resize", 4, [](FA A) -> double { return jrd_resize(U(A[0]), A[1], A[2], A[3]); } },
	{ "jrd_compact", 1, [](FA A) -> double { return jrd_compact(U(A[0])); } },
	{ "jrd_pointer2", 7, [](FA A) -> double { return jrd_pointer2(U(A[0]), U(A[1]), A[2], A[3], U(A[4]), U(A[5]), U(A[6])); } },
	{ "jrd_drag_threshold", 2, [](FA A) -> double { jrd_drag_threshold(U(A[0]), A[1]); return 0; } },
	{ "jrd_wheel", 5, [](FA A) -> double { return jrd_wheel(U(A[0]), A[1], A[2], A[3], A[4]); } },
	{ "jrd_key", 3, [](FA A) -> double { return jrd_key(U(A[0]), U(A[1]), U(A[2])); } },
	{ "jrd_scroll", 4, [](FA A) -> double { return jrd_scroll(U(A[0]), U(A[1]), A[2], A[3]); } },
	{ "jrd_scroll_x", 2, [](FA A) -> double { return jrd_scroll_x(U(A[0]), U(A[1])); } },
	{ "jrd_scroll_y", 2, [](FA A) -> double { return jrd_scroll_y(U(A[0]), U(A[1])); } },
	{ "jrd_scroll_at", 3, [](FA A) -> double { return jrd_scroll_at(U(A[0]), A[1], A[2]); } },
	{ "jrd_node_flags", 2, [](FA A) -> double { return jrd_node_flags(U(A[0]), U(A[1])); } },
	{ "jrd_hit", 3, [](FA A) -> double { return jrd_hit(U(A[0]), A[1], A[2]); } },
	{ "jrd_flags", 1, [](FA A) -> double { return jrd_flags(U(A[0])); } },
	{ "jrd_budget", 2, [](FA A) -> double { jrd_budget(U(A[0]), U(A[1])); return 0; } },
	{ "jrd_work", 2, [](FA A) -> double { return jrd_work(U(A[0]), U(A[1])); } },
	{ "jrd_events_clear", 1, [](FA A) -> double { jrd_events_clear(U(A[0])); return 0; } },
	{ "jrd_len", 2, [](FA A) -> double { return jrd_len(U(A[0]), U(A[1])); } },
};

#define JR_NATIVE(Name) static JSValueRef Name(JSContextRef Ctx, JSObjectRef, JSObjectRef, size_t Num, const JSValueRef Args[], JSValueRef* Exception)
struct FJRenderNatives
{
	JR_NATIVE(Run)
	{
		JSStringRef Code = JSValueToStringCopy(Ctx, Args[0], Exception), Name = JSValueToStringCopy(Ctx, Args[1], Exception);
		if (Code && Name) { JSEvaluateScript(Ctx, Code, nullptr, Name, 1, Exception); }
		if (Code) { JSStringRelease(Code); }
		if (Name) { JSStringRelease(Name); }
		return JSValueMakeUndefined(Ctx);
	}
	JR_NATIVE(Log)
	{
		const int32 Level = JSValueToNumber(Ctx, Args[0], nullptr); const FString Text = ToText(Ctx, Args[1]);
		if (Level == 2) { if (GScript) { ++GScript->Errors; } UE_LOGF(LogJRenderScript, Error, "%ls", *Text); }
		else if (Level == 1) { UE_LOGF(LogJRenderScript, Warning, "%ls", *Text); }
		else { UE_LOGF(LogJRenderScript, Display, "%ls", *Text); }
		return JSValueMakeUndefined(Ctx);
	}
	JR_NATIVE(Put) { if (GScript) { GScript->Input = Bytes(Ctx, Args[0]); } return JSValueMakeUndefined(Ctx); }
	JR_NATIVE(Font)
	{
		static TArray<TArray<uint8>> Loaded; // the core keeps fonts for the process, so a second board finds the first one's
		TArray<uint8> Font = Bytes(Ctx, Args[0]);
		int32 Id = Loaded.IndexOfByKey(Font);
		if (Id == INDEX_NONE) { ToCore(Font); Id = jrd_font(); if (Id == Loaded.Num()) { Loaded.Add(MoveTemp(Font)); } }
		return JSValueMakeNumber(Ctx, Id);
	}
	JR_NATIVE(Names)
	{
		FString S = TEXT("[");
		for (const FNative& N : GNatives) { S += FString::Printf(TEXT("%s\"%hs\""), S.Len() > 1 ? TEXT(",") : TEXT(""), N.Name); }
		return TextValue(Ctx, S + TEXT("]"));
	}
	JR_NATIVE(Call)
	{
		const int32 i = Num ? static_cast<int32>(JSValueToNumber(Ctx, Args[0], nullptr)) : -1;
		if (i < 0 || i >= static_cast<int32>(UE_ARRAY_COUNT(GNatives)) || Num < static_cast<size_t>(GNatives[i].Args) + 1)
		{
			*Exception = TextValue(Ctx, FString::Printf(TEXT("JRender native call %d: wrong function or arguments"), i));
			return JSValueMakeUndefined(Ctx);
		}
		double A[8] = {};
		for (int32 k = 0; k < GNatives[i].Args; ++k) { A[k] = JSValueToNumber(Ctx, Args[k + 1], nullptr); }
		const bool bLoad = GNatives[i].Fn == GNatives[2].Fn, bPatch = GNatives[i].Fn == GNatives[3].Fn;
		if ((bLoad || bPatch) && GScript)
		{
			ToCore(GScript->Input);
			if (GScript->bRecord)
			{
				if (bLoad) { GScript->Record.Reset(); }
				const uint32 Head[2] = { bLoad ? 0u : 1u, static_cast<uint32>(GScript->Input.Num()) };
				GScript->Record.Append(reinterpret_cast<const uint8*>(Head), 8); GScript->Record.Append(GScript->Input);
			}
		}
		return JSValueMakeNumber(Ctx, GNatives[i].Fn(A));
	}
	JR_NATIVE(Events)
	{
		const uint32 H = U(JSValueToNumber(Ctx, Args[0], nullptr)); const uint32 Len = jrd_len(H, 5);
		void* Copy = FMemory::Malloc(FMath::Max(Len, 1u)); FMemory::Memcpy(Copy, jrd_ptr(H, 5), Len);
		return JSObjectMakeArrayBufferWithBytesNoCopy(Ctx, Copy, Len, [](void* P, void*) { FMemory::Free(P); }, nullptr, Exception);
	}
};

FJRenderScript::FJRenderScript() : Impl(MakeUnique<FImpl>()) {}

FJRenderScript::~FJRenderScript()
{
	if (Impl->Context)
	{
		if (Impl->Board) { JSValueUnprotect(Impl->Context, Impl->Board); }
		JSGlobalContextRelease(Impl->Context);
	}
	if (GScript == this) { GScript = nullptr; }
}

bool FJRenderScript::Start(const FVector2f& Size, float Dpr, const FString& From)
{
	if (GScript) { UE_LOGF(LogJRenderScript, Error, "a board is already open"); return false; }
	const FString Web = FPaths::EngineSourceDir() / TEXT("Runtime/JRenderSlate/Web");
	FString Page, Fixture, Board;
	if (!FFileHelper::LoadFileToString(Page, *(FPaths::RootDir() / TEXT("exp7-platform/exp7-platform-lean.html")))
		|| !FFileHelper::LoadFileToString(Fixture, *(Web / TEXT("fixture.js"))) || !FFileHelper::LoadFileToString(Board, *(Web / TEXT("board.js"))))
	{
		UE_LOGF(LogJRenderScript, Error, "the Exp7 page or the board scripts are missing"); return false;
	}
	GScript = this;
	JSGlobalContextRef Ctx = Impl->Context = JSGlobalContextCreate(nullptr);
	JSObjectRef Host = JSObjectMake(Ctx, nullptr, nullptr);
	const struct { const char* Name; JSObjectCallAsFunctionCallback Fn; } Functions[] = { { "run", FJRenderNatives::Run }, { "log", FJRenderNatives::Log }, { "put", FJRenderNatives::Put },
		{ "font", FJRenderNatives::Font }, { "names", FJRenderNatives::Names }, { "call", FJRenderNatives::Call }, { "events", FJRenderNatives::Events } };
	for (const auto& F : Functions) { FJsString Name(F.Name); JSObjectSetProperty(Ctx, Host, Name.Ref, JSObjectMakeFunctionWithCallback(Ctx, Name.Ref, F.Fn), kJSPropertyAttributeReadOnly, nullptr); }
	{ FJsString Name("__jr"); JSObjectSetProperty(Ctx, JSContextGetGlobalObject(Ctx), Name.Ref, Host, kJSPropertyAttributeNone, nullptr); }
	const TPair<const char*, const FString*> Scripts[] = { { "fixture.js", &Fixture }, { "board.js", &Board } };
	for (const auto& S : Scripts)
	{
		FJsString Code(*S.Value), Name(S.Key); JSValueRef Error = nullptr;
		JSEvaluateScript(Ctx, Code.Ref, nullptr, Name.Ref, 1, &Error);
		if (Error) { ++Errors; UE_LOGF(LogJRenderScript, Error, "%hs: %ls", S.Key, *ToText(Ctx, Error)); return false; }
	}
	FJsString Name("Exp7Board"); JSValueRef Value = JSObjectGetProperty(Ctx, JSContextGetGlobalObject(Ctx), Name.Ref, nullptr);
	Impl->Board = JSValueToObject(Ctx, Value, nullptr);
	if (!Impl->Board) { return false; }
	JSValueProtect(Ctx, Impl->Board);
	return Call("start", { Page, Size.X, Size.Y, Dpr, From });
}

bool FJRenderScript::Call(const char* Function, TArrayView<const FArg> Args, FString* Out)
{
	if (!Impl->Board) { return false; }
	JSContextRef Ctx = Impl->Context; FJsString Name(Function); JSValueRef Error = nullptr;
	JSValueRef F = JSObjectGetProperty(Ctx, Impl->Board, Name.Ref, &Error); JSObjectRef Fn = F && JSValueIsObject(Ctx, F) ? JSValueToObject(Ctx, F, &Error) : nullptr;
	if (!Fn) { ++Errors; UE_LOGF(LogJRenderScript, Error, "no function %hs", Function); return false; }
	TArray<JSValueRef, TInlineAllocator<8>> Values;
	for (const FArg& A : Args) { Values.Add(A.Text ? TextValue(Ctx, *A.Text) : JSValueMakeNumber(Ctx, A.Number)); }
	JSValueRef R = JSObjectCallAsFunction(Ctx, Fn, Impl->Board, Values.Num(), Values.GetData(), &Error); // promise jobs run before this returns
	if (Error) { ++Errors; UE_LOGF(LogJRenderScript, Error, "%hs: %ls", Function, *ToText(Ctx, Error)); return false; }
	if (Out) { *Out = ToText(Ctx, R); }
	return true;
}

FString FJRenderScript::State()
{
	if (!Impl->Board) { return TEXT("failed"); }
	FJsString Name("state"); return ToText(Impl->Context, JSObjectGetProperty(Impl->Context, Impl->Board, Name.Ref, nullptr));
}
#endif
