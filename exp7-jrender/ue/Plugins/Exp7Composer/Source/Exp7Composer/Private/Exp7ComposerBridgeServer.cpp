// Exp7Composer: the editor serves the composer's bridge. The engine's HTTP server only carries the bytes; every answer comes
// from exp7bridge::Serve (Exp7BridgeServe.cpp), the same code the exp7-jrender tests check against the bridge script. The
// engine's HTTP server listens on localhost unless its config says otherwise, and a request from anywhere but this computer
// is refused here too. It never reads or writes the atlas repo. Exp7's own code.

#include "Exp7ComposerBridgeServer.h"

#include "HttpPath.h"
#include "HttpResultCallback.h"
#include "HttpServerModule.h"
#include "HttpServerRequest.h"
#include "HttpServerResponse.h"
#include "IHttpRouter.h"
#include "IPAddress.h"

#include "Exp7BridgeCore.h"

DEFINE_LOG_CATEGORY_STATIC(LogExp7ComposerBridge, Log, All);

namespace Exp7Composer
{
	namespace
	{
		struct FServing
		{
			TSharedPtr<IHttpRouter> Router;
			FDelegateHandle Preprocessor;
			FString Folder;
			std::string Code;
		};
		TUniquePtr<FServing> GServing;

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

		const TCHAR* VerbName(EHttpServerRequestVerbs Verb)
		{
			switch (Verb)
			{
			case EHttpServerRequestVerbs::VERB_GET: return TEXT("GET");
			case EHttpServerRequestVerbs::VERB_PUT: return TEXT("PUT");
			case EHttpServerRequestVerbs::VERB_DELETE: return TEXT("DELETE");
			case EHttpServerRequestVerbs::VERB_OPTIONS: return TEXT("OPTIONS");
			case EHttpServerRequestVerbs::VERB_POST: return TEXT("POST");
			case EHttpServerRequestVerbs::VERB_PATCH: return TEXT("PATCH");
			case EHttpServerRequestVerbs::VERB_HEAD: return TEXT("HEAD");
			default: return TEXT("OTHER");
			}
		}

		bool Header(const FHttpServerRequest& Request, const TCHAR* Name, std::string& Out)
		{
			const TArray<FString>* Values = Request.Headers.Find(Name);   // header names are matched without case
			if (Values == nullptr || Values->Num() == 0)
			{
				return false;
			}
			Out = Utf8((*Values)[0]);
			return true;
		}

		bool FromThisComputer(const FHttpServerRequest& Request)
		{
			if (!Request.PeerAddress.IsValid())
			{
				return false;
			}
			const FString Peer = Request.PeerAddress->ToString(false);
			return Peer == TEXT("127.0.0.1") || Peer == TEXT("::1") || Peer == TEXT("::ffff:127.0.0.1");
		}

		bool Answer(const FHttpServerRequest& Request, const FHttpResultCallback& OnComplete)
		{
			if (!GServing.IsValid())
			{
				return false;
			}
			exp7bridge::HttpRequest In;
			In.Method = Utf8(VerbName(Request.Verb));
			In.Target = Utf8(Request.RelativePath.GetPath());
			if (Request.QueryParams.Num() > 0)
			{
				In.Target += "?";   // the bridge has no route with a query: any query is answered as the script answers one
			}
			In.HasHost = Header(Request, TEXT("Host"), In.Host);
			In.HasCode = Header(Request, TEXT("X-Exp7-Bridge"), In.Code);
			In.HasOrigin = Header(Request, TEXT("Origin"), In.Origin);
			In.HasLength = Header(Request, TEXT("Content-Length"), In.Length);
			In.Body.assign(reinterpret_cast<const char*>(Request.Body.GetData()), static_cast<std::size_t>(Request.Body.Num()));
			if (!FromThisComputer(Request))
			{
				In.HasHost = false;   // answered as a request naming another site: 403 host
			}

			const exp7bridge::Folder Folder(Utf8(GServing->Folder));
			const exp7bridge::HttpResponse Out = exp7bridge::Serve(Folder, GServing->Code, In);

			TUniquePtr<FHttpServerResponse> Response = MakeUnique<FHttpServerResponse>();
			Response->Code = static_cast<EHttpServerResponseCodes>(Out.Status);
			for (const std::pair<std::string, std::string>& H : Out.Headers)
			{
				Response->Headers.FindOrAdd(FromUtf8(H.first)).Add(FromUtf8(H.second));
			}
			if (Out.Close)
			{
				Response->Headers.FindOrAdd(TEXT("Connection")).Add(TEXT("close"));
			}
			Response->Body.Append(reinterpret_cast<const uint8*>(Out.Body.data()), static_cast<int32>(Out.Body.size()));
			OnComplete(MoveTemp(Response));
			return true;
		}
	}

	bool StartBridge(const FString& Folder)
	{
		StopBridge();
		std::string Code;
		const exp7bridge::Outcome Ready = exp7bridge::PrepareFolder(Utf8(Folder), Code);
		if (!Ready.Ok())
		{
			UE_LOG(LogExp7ComposerBridge, Error, TEXT("Exp7 bridge did not start: %s"), *FromUtf8(Ready.Why));
			return false;
		}
		const TSharedPtr<IHttpRouter> Router = FHttpServerModule::Get().GetHttpRouter(exp7bridge::Port, true);
		if (!Router.IsValid())
		{
			UE_LOG(LogExp7ComposerBridge, Warning, TEXT("Exp7 bridge did not start: port %d on 127.0.0.1 is taken; is the bridge script already running?"), exp7bridge::Port);
			return false;
		}
		TUniquePtr<FServing> Serving = MakeUnique<FServing>();
		Serving->Router = Router;
		Serving->Folder = Folder;
		Serving->Code = Code;
		Serving->Preprocessor = Router->RegisterRequestPreprocessor(FHttpRequestHandler::CreateStatic(&Answer));
		GServing = MoveTemp(Serving);
		FHttpServerModule::Get().StartAllListeners();
		UE_LOG(LogExp7ComposerBridge, Log, TEXT("Exp7 bridge for composer %d"), exp7bridge::Composer);
		UE_LOG(LogExp7ComposerBridge, Log, TEXT("Drafts: %s"), *Folder);
		UE_LOG(LogExp7ComposerBridge, Log, TEXT("Bridge code: %s"), *FromUtf8(Code));
		UE_LOG(LogExp7ComposerBridge, Log, TEXT("Listening on http://127.0.0.1:%d"), exp7bridge::Port);
		return true;
	}

	void StopBridge()
	{
		if (!GServing.IsValid())
		{
			return;
		}
		GServing->Router->UnregisterRequestPreprocessor(GServing->Preprocessor);
		FHttpServerModule::Get().StopListener(exp7bridge::Port);
		UE_LOG(LogExp7ComposerBridge, Log, TEXT("Exp7 bridge stopped (port %d is free)."), exp7bridge::Port);
		GServing.Reset();
	}

	bool IsBridgeServing()
	{
		return GServing.IsValid();
	}
}
