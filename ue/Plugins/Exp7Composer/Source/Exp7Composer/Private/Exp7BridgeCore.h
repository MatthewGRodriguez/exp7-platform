// Exp7 composer bridge core (exp7-bridge/1, composer 11), for the Exp7Composer toolset in the Unreal MCP server.
// Exp7's own code, standard C++ only, no engine code: it keeps the composer's drafts folder exactly as the bridge script
// (exp7-bridge.py, the composer-bridge block of the Exp7 lean) does, so an agent writing through Unreal and the composer
// reading through the bridge see the same files. It never reads or writes the atlas repo.
//
// Strict fail and carry on: every call checks what it is given and fails alone, with the reason and the status the
// bridge script would answer (400, 404, 413). Nothing is made up, repaired or upgraded; a failed write leaves the file as
// it was.
#pragma once

#include <cstddef>
#include <cstdint>
#include <string>
#include <utility>
#include <vector>

namespace exp7bridge
{
	// Kept equal to the bridge script by exp7-jrender tests/layer-ue-composer.mjs.
	constexpr int Composer = 11;                              // COMPOSER
	constexpr const char* BridgeFormat = "exp7-bridge/1";
	constexpr const char* ViewDraftFormat = "exp7-view-draft/5";
	constexpr const char* AppDraftFormat = "exp7-app-draft/4";
	constexpr std::size_t MaxFile = 1024 * 1024;              // MAX_FILE: a draft is at most 1 MiB
	constexpr std::size_t MaxDrafts = 64;                     // MAX_DRAFTS
	constexpr std::size_t MaxArt = 2 * 1024 * 1024;           // MAX_ART: an art file is at most 2 MiB
	constexpr std::size_t MaxArtPath = 600;                   // the bridge's limit on /art/VIEW/LAYER/RUN/PATH
	constexpr const char* CodeFile = ".exp7-bridge-code";     // made by the bridge script; never read here

	enum class Kind { View, App };

	// Outcome of a call: Status 200 when it worked, else the bridge's status and why.
	struct Outcome
	{
		int Status = 200;
		std::string Why;
		bool Ok() const { return Status == 200; }
	};

	class Folder;

	struct DraftEntry
	{
		std::string Id;
		std::string Sha;
	};

	struct Listing
	{
		Outcome Result;
		std::vector<DraftEntry> Drafts;   // at most MaxDrafts, in name order
		std::size_t Left = 0;             // how many more there are
	};

	struct Bytes
	{
		Outcome Result;
		std::string Data;                 // the file's bytes
		std::string Sha;                  // their SHA-256, lower-case hex
	};

	struct Written
	{
		Outcome Result;
		std::string Sha;
		std::size_t Size = 0;
	};

	std::string Sha256Hex(const std::string& Data);

	bool IsId(const std::string& Value);     // ^[A-Za-z][A-Za-z0-9_]{0,39}$
	bool IsPart(const std::string& Value);   // ^[A-Za-z0-9_][A-Za-z0-9_.\-]{0,199}$, never . or ..
	bool IsUtf8(const std::string& Data);    // well-formed UTF-8 (no overlongs, no surrogates, nothing past U+10FFFF)

	const char* DraftFormat(Kind InKind);

	// ---- the bridge itself (exp7-bridge/1 over HTTP), as the bridge script answers it; the editor serves it on 127.0.0.1:47807 ----
	constexpr int Port = 47807;

	// Makes FOLDER and FOLDER/apps if they are not there, and reads the bridge code from FOLDER/.exp7-bridge-code, making it
	// first (four random bytes as XXXX-XXXX, the file readable by its owner only) when there is none, as the bridge script does.
	// A code file that is not a bridge code fails, saying to delete it, and nothing is served.
	Outcome PrepareFolder(const std::string& RootUtf8, std::string& OutCode);

	bool IsCode(const std::string& Value);   // ^[0-9A-F]{4}-[0-9A-F]{4}$

	// Whether Data is JSON (as Python's json.loads reads it: UTF-8, NaN and Infinity allowed, a repeated key's last value
	// wins) whose value is an object with "format" the string Format and "id" the string Id.
	bool IsJsonObjectFor(const std::string& Data, const char* Format, const std::string& Id);

	struct HttpRequest
	{
		std::string Method;               // GET, PUT, DELETE, OPTIONS, ...
		std::string Target;               // the path as sent, with any query
		bool HasHost = false;     std::string Host;
		bool HasCode = false;     std::string Code;     // X-Exp7-Bridge
		bool HasOrigin = false;   std::string Origin;
		bool HasLength = false;   std::string Length;   // Content-Length
		std::string Body;
	};

	struct HttpResponse
	{
		int Status = 200;
		std::vector<std::pair<std::string, std::string>> Headers;   // besides Content-Length
		std::string Body;
		bool Close = false;
	};

	// One request, answered as the bridge script answers it (same statuses, bodies and CORS headers).
	HttpResponse Serve(const Folder& InFolder, const std::string& Code, const HttpRequest& Request);

	// A drafts folder: Root is FOLDER (UTF-8), as given to the bridge script with --dir.
	class Folder
	{
	public:
		explicit Folder(std::string RootUtf8);

		const std::string& Root() const { return RootPath; }

		// FOLDER is the bridge's: a folder holding the bridge code file and apps/. Every other call checks it first.
		Outcome Ready() const;

		Listing List(Kind InKind) const;
		Bytes Read(Kind InKind, const std::string& Id) const;

		// Data must already be a draft of DraftFormat(InKind) for Id (the caller reads the JSON); this checks the rest,
		// as the bridge's PUT does, and writes it whole (a .tmp file, then a rename).
		Written Write(Kind InKind, const std::string& Id, const std::string& Data) const;

		// Removes a draft, as the bridge's DELETE does when the person removes a view or deletes an app in the composer. Only
		// the editor-served bridge calls it; the toolset has no delete.
		Outcome Remove(Kind InKind, const std::string& Id) const;

		// An art file at FOLDER/art/View/Layer/Run/Path, Path being parts joined by '/'.
		Bytes ReadArt(const std::string& View, const std::string& Layer, const std::string& Run, const std::string& Path) const;
		Written WriteArt(const std::string& View, const std::string& Layer, const std::string& Run, const std::string& Path, const std::string& Data) const;

	private:
		std::string RootPath;
	};
}
