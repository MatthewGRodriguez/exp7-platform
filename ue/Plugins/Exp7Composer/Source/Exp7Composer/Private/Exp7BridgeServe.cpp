// Exp7 composer bridge over HTTP: the editor answers the composer on 127.0.0.1:47807 exactly as the bridge script
// (exp7-bridge.py) does, on the same drafts folder, with the same bridge code. Standard C++ only, no engine headers; the
// engine's HTTP server only carries the bytes (Exp7ComposerBridgeServer.cpp). Every filesystem call takes an error_code,
// so nothing here throws. It never reads or writes the atlas repo.

#pragma push_macro("check")
#pragma push_macro("verify")
#undef check
#undef verify
#include <cstdio>
#include <cstring>
#include <iterator>
#include <filesystem>
#include <fstream>
#include <random>
#include <system_error>
#if !defined(_WIN32)
#include <fcntl.h>
#include <unistd.h>
#endif
#pragma pop_macro("verify")
#pragma pop_macro("check")

#include "Exp7BridgeCore.h"

namespace exp7bridge
{
	namespace fs = std::filesystem;

	namespace
	{
		fs::path PathOfUtf8(const std::string& Utf8)
		{
#if defined(__cpp_char8_t)
			return fs::path(std::u8string(Utf8.begin(), Utf8.end()));
#else
			return fs::u8path(Utf8);
#endif
		}

		// ---- a strict JSON reader, as Python's json.loads reads (NaN, Infinity and -Infinity allowed) ----
		class FJson
		{
		public:
			explicit FJson(const std::string& InText) : S(InText) {}

			// Reads the whole text as one value. When the value is an object, the last string value of each wanted key.
			bool ReadTop(bool& bIsObject, std::string& Format, bool& bFormatIsString, std::string& Id, bool& bIdIsString)
			{
				Ws();
				bIsObject = Pos < S.size() && S[Pos] == '{';
				bool bOk;
				if (bIsObject)
				{
					bOk = Object(0, &Format, &bFormatIsString, &Id, &bIdIsString);
				}
				else
				{
					bOk = Value(0);
				}
				if (!bOk) { return false; }
				Ws();
				return Pos == S.size();
			}

		private:
			const std::string& S;
			std::size_t Pos = 0;
			static constexpr int MaxDepth = 512;

			void Ws()
			{
				while (Pos < S.size() && (S[Pos] == ' ' || S[Pos] == '\t' || S[Pos] == '\n' || S[Pos] == '\r')) { ++Pos; }
			}

			bool Lit(const char* Word)
			{
				const std::size_t N = std::strlen(Word);
				if (S.compare(Pos, N, Word) == 0) { Pos += N; return true; }
				return false;
			}

			static void PutUtf8(std::string& Out, std::uint32_t Cp)
			{
				if (Cp < 0x80) { Out.push_back(static_cast<char>(Cp)); }
				else if (Cp < 0x800) { Out.push_back(static_cast<char>(0xC0 | (Cp >> 6))); Out.push_back(static_cast<char>(0x80 | (Cp & 0x3F))); }
				else if (Cp < 0x10000) { Out.push_back(static_cast<char>(0xE0 | (Cp >> 12))); Out.push_back(static_cast<char>(0x80 | ((Cp >> 6) & 0x3F))); Out.push_back(static_cast<char>(0x80 | (Cp & 0x3F))); }
				else { Out.push_back(static_cast<char>(0xF0 | (Cp >> 18))); Out.push_back(static_cast<char>(0x80 | ((Cp >> 12) & 0x3F))); Out.push_back(static_cast<char>(0x80 | ((Cp >> 6) & 0x3F))); Out.push_back(static_cast<char>(0x80 | (Cp & 0x3F))); }
			}

			bool Hex4(std::uint32_t& Out)
			{
				if (Pos + 4 > S.size()) { return false; }
				Out = 0;
				for (int I = 0; I < 4; ++I)
				{
					const char C = S[Pos++];
					Out <<= 4;
					if (C >= '0' && C <= '9') { Out |= static_cast<std::uint32_t>(C - '0'); }
					else if (C >= 'a' && C <= 'f') { Out |= static_cast<std::uint32_t>(C - 'a' + 10); }
					else if (C >= 'A' && C <= 'F') { Out |= static_cast<std::uint32_t>(C - 'A' + 10); }
					else { return false; }
				}
				return true;
			}

			// A string; Out gets its value as UTF-8, with a lone surrogate written as U+FFFD (it equals no wanted value).
			bool String(std::string* Out)
			{
				if (Pos >= S.size() || S[Pos] != '"') { return false; }
				++Pos;
				while (Pos < S.size())
				{
					const unsigned char C = static_cast<unsigned char>(S[Pos]);
					if (C == '"') { ++Pos; return true; }
					if (C < 0x20) { return false; }   // json.loads is strict about control characters
					if (C != '\\') { if (Out) { Out->push_back(static_cast<char>(C)); } ++Pos; continue; }
					++Pos;
					if (Pos >= S.size()) { return false; }
					const char E = S[Pos++];
					char Simple = 0;
					switch (E)
					{
					case '"': Simple = '"'; break;
					case '\\': Simple = '\\'; break;
					case '/': Simple = '/'; break;
					case 'b': Simple = '\b'; break;
					case 'f': Simple = '\f'; break;
					case 'n': Simple = '\n'; break;
					case 'r': Simple = '\r'; break;
					case 't': Simple = '\t'; break;
					case 'u':
					{
						std::uint32_t Cp;
						if (!Hex4(Cp)) { return false; }
						if (Cp >= 0xD800 && Cp <= 0xDBFF && Pos + 6 <= S.size() && S[Pos] == '\\' && S[Pos + 1] == 'u')
						{
							const std::size_t Back = Pos;
							Pos += 2;
							std::uint32_t Lo;
							if (!Hex4(Lo)) { return false; }
							if (Lo >= 0xDC00 && Lo <= 0xDFFF) { Cp = 0x10000 + ((Cp - 0xD800) << 10) + (Lo - 0xDC00); }
							else { Pos = Back; Cp = 0xFFFD; }
						}
						else if (Cp >= 0xD800 && Cp <= 0xDFFF)
						{
							Cp = 0xFFFD;
						}
						if (Out) { PutUtf8(*Out, Cp); }
						continue;
					}
					default: return false;
					}
					if (Out) { Out->push_back(Simple); }
				}
				return false;
			}

			bool Number()
			{
				const std::size_t Start = Pos;
				if (Pos < S.size() && S[Pos] == '-') { ++Pos; }
				if (Lit("Infinity")) { return true; }
				if (Pos >= S.size()) { return false; }
				if (S[Pos] == '0') { ++Pos; }
				else if (S[Pos] >= '1' && S[Pos] <= '9') { while (Pos < S.size() && S[Pos] >= '0' && S[Pos] <= '9') { ++Pos; } }
				else { Pos = Start; return false; }
				if (Pos < S.size() && S[Pos] == '.')
				{
					++Pos;
					const std::size_t D = Pos;
					while (Pos < S.size() && S[Pos] >= '0' && S[Pos] <= '9') { ++Pos; }
					if (Pos == D) { return false; }
				}
				if (Pos < S.size() && (S[Pos] == 'e' || S[Pos] == 'E'))
				{
					++Pos;
					if (Pos < S.size() && (S[Pos] == '+' || S[Pos] == '-')) { ++Pos; }
					const std::size_t D = Pos;
					while (Pos < S.size() && S[Pos] >= '0' && S[Pos] <= '9') { ++Pos; }
					if (Pos == D) { return false; }
				}
				return true;
			}

			bool Array(int Depth)
			{
				++Pos;   // [
				Ws();
				if (Pos < S.size() && S[Pos] == ']') { ++Pos; return true; }
				while (true)
				{
					Ws();
					if (!Value(Depth + 1)) { return false; }
					Ws();
					if (Pos >= S.size()) { return false; }
					if (S[Pos] == ',') { ++Pos; continue; }
					if (S[Pos] == ']') { ++Pos; return true; }
					return false;
				}
			}

			bool Object(int Depth, std::string* Format, bool* bFormatIsString, std::string* Id, bool* bIdIsString)
			{
				++Pos;   // {
				Ws();
				if (Pos < S.size() && S[Pos] == '}') { ++Pos; return true; }
				while (true)
				{
					Ws();
					std::string Key;
					if (!String(&Key)) { return false; }
					Ws();
					if (Pos >= S.size() || S[Pos] != ':') { return false; }
					++Pos;
					Ws();
					const bool bWantFormat = Format && Key == "format", bWantId = Id && Key == "id";
					if (bWantFormat || bWantId)
					{
						std::string Got;
						const bool bString = Pos < S.size() && S[Pos] == '"';
						if (bString ? !String(&Got) : !Value(Depth + 1)) { return false; }
						if (bWantFormat) { *Format = Got; *bFormatIsString = bString; }
						if (bWantId) { *Id = Got; *bIdIsString = bString; }
					}
					else if (!Value(Depth + 1))
					{
						return false;
					}
					Ws();
					if (Pos >= S.size()) { return false; }
					if (S[Pos] == ',') { ++Pos; continue; }
					if (S[Pos] == '}') { ++Pos; return true; }
					return false;
				}
			}

			bool Value(int Depth)
			{
				if (Depth > MaxDepth || Pos >= S.size()) { return false; }
				const char C = S[Pos];
				if (C == '{') { return Object(Depth, nullptr, nullptr, nullptr, nullptr); }
				if (C == '[') { return Array(Depth); }
				if (C == '"') { return String(nullptr); }
				if (Lit("true") || Lit("false") || Lit("null") || Lit("NaN")) { return true; }
				return Number();
			}
		};

		std::string JsonString(const std::string& Value)
		{
			// As Python's json.dumps writes a string (ensure_ascii): only ASCII reaches here, so escape what JSON needs.
			std::string Out = "\"";
			for (const unsigned char C : Value)
			{
				if (C == '"') { Out += "\\\""; }
				else if (C == '\\') { Out += "\\\\"; }
				else if (C == '\n') { Out += "\\n"; }
				else if (C == '\r') { Out += "\\r"; }
				else if (C == '\t') { Out += "\\t"; }
				else if (C < 0x20 || C >= 0x7F) { char B[8]; std::snprintf(B, sizeof B, "\\u%04x", C); Out += B; }
				else { Out.push_back(static_cast<char>(C)); }
			}
			return Out + "\"";
		}

		HttpResponse Json(int Status, const std::string& Body, const HttpRequest& Request)
		{
			HttpResponse R;
			R.Status = Status;
			if (Request.HasOrigin)
			{
				R.Headers.push_back({"Access-Control-Allow-Origin", Request.Origin});
				R.Headers.push_back({"Vary", "Origin"});
			}
			R.Headers.push_back({"Content-Type", "application/json"});
			R.Headers.push_back({"Cache-Control", "no-store"});
			R.Body = Body;
			return R;
		}

		HttpResponse Error(int Status, const std::string& Why, const HttpRequest& Request)
		{
			return Json(Status, "{\"error\": " + JsonString(Why) + "}", Request);
		}

		HttpResponse RawBytes(const std::string& Data, const HttpRequest& Request)
		{
			HttpResponse R = Json(200, Data, Request);
			for (auto& H : R.Headers)
			{
				if (H.first == "Content-Type") { H.second = "application/octet-stream"; }
			}
			return R;
		}

		bool HostAllowed(const HttpRequest& Request)
		{
			return Request.HasHost && (Request.Host == "127.0.0.1:47807" || Request.Host == "localhost:47807");
		}

		bool CodeAllowed(const HttpRequest& Request, const std::string& Code)
		{
			if (!Request.HasCode || Request.Code.size() != Code.size()) { return false; }
			unsigned char Diff = 0;   // compared in constant time, as hmac.compare_digest
			for (std::size_t I = 0; I < Code.size(); ++I) { Diff |= static_cast<unsigned char>(Request.Code[I] ^ Code[I]); }
			return Diff == 0;
		}

		// /drafts/ID or /apps/ID, as the bridge's draft_path: a kind and an id, or nothing.
		bool DraftPath(const std::string& Target, Kind& OutKind, std::string& OutId)
		{
			std::string Rest;
			if (Target.rfind("/drafts/", 0) == 0) { OutKind = Kind::View; Rest = Target.substr(8); }
			else if (Target.rfind("/apps/", 0) == 0) { OutKind = Kind::App; Rest = Target.substr(6); }
			else { return false; }
			if (Rest.empty() || Rest.find_first_of("/?#") != std::string::npos || !IsId(Rest)) { return false; }
			OutId = Rest;
			return true;
		}

		bool AllDigits(const std::string& S)
		{
			if (S.empty()) { return false; }
			for (const char C : S) { if (C < '0' || C > '9') { return false; } }
			return true;
		}
	}

	bool IsCode(const std::string& Value)
	{
		if (Value.size() != 9 || Value[4] != '-') { return false; }
		for (std::size_t I = 0; I < 9; ++I)
		{
			if (I == 4) { continue; }
			const char C = Value[I];
			if (!((C >= '0' && C <= '9') || (C >= 'A' && C <= 'F'))) { return false; }
		}
		return true;
	}

	bool IsJsonObjectFor(const std::string& Data, const char* Format, const std::string& Id)
	{
		if (!IsUtf8(Data)) { return false; }
		FJson Reader(Data);
		bool bObject = false, bFormatString = false, bIdString = false;
		std::string GotFormat, GotId;
		if (!Reader.ReadTop(bObject, GotFormat, bFormatString, GotId, bIdString)) { return false; }
		return bObject && bFormatString && GotFormat == Format && bIdString && GotId == Id;
	}

	// For Serve: a JSON reader's verdict alone (not JSON at all is 400 'not JSON', as the bridge).
	static bool IsJson(const std::string& Data)
	{
		if (!IsUtf8(Data)) { return false; }
		FJson Reader(Data);
		bool bObject = false, bFormatString = false, bIdString = false;
		std::string F, I;
		return Reader.ReadTop(bObject, F, bFormatString, I, bIdString);
	}

	Outcome PrepareFolder(const std::string& RootUtf8, std::string& OutCode)
	{
		Outcome Out;
		const fs::path Root = PathOfUtf8(RootUtf8);
		if (RootUtf8.empty() || !Root.is_absolute())
		{
			Out.Status = 404;
			Out.Why = "the drafts folder must be a whole path: '" + RootUtf8 + "'";
			return Out;
		}
		std::error_code Ec;
		fs::create_directories(Root / "apps", Ec);
		if (Ec || !fs::is_directory(Root / "apps", Ec))
		{
			Out.Status = 500;
			Out.Why = "the drafts folder could not be made: " + RootUtf8;
			return Out;
		}
		const fs::path CodePath = Root / CodeFile;
		if (fs::exists(CodePath, Ec))
		{
			std::ifstream In(CodePath, std::ios::binary);
			std::string Text((std::istreambuf_iterator<char>(In)), std::istreambuf_iterator<char>());
			// Python's .strip(): spaces, tabs and line ends at both ends
			const std::size_t A = Text.find_first_not_of(" \t\r\n\f\v"), B = Text.find_last_not_of(" \t\r\n\f\v");
			const std::string Code = A == std::string::npos ? std::string() : Text.substr(A, B - A + 1);
			if (!In.good() && !In.eof()) { Out.Status = 500; Out.Why = "the bridge code file could not be read: " + RootUtf8; return Out; }
			if (!IsCode(Code))
			{
				Out.Status = 400;
				Out.Why = RootUtf8 + "/" + CodeFile + " is not a bridge code (XXXX-XXXX); delete it to make a new one";
				return Out;
			}
			OutCode = Code;
			return Out;
		}
		std::random_device Random;
		static const char* Hex = "0123456789ABCDEF";
		std::string Code;
		for (int I = 0; I < 4; ++I)
		{
			const unsigned int Byte = Random() & 0xFFu;
			Code.push_back(Hex[Byte >> 4]);
			Code.push_back(Hex[Byte & 0xF]);
			if (I == 1) { Code.push_back('-'); }
		}
		const std::string Line = Code + "\n";
#if defined(_WIN32)
		{
			std::ofstream File(CodePath, std::ios::binary | std::ios::trunc);
			File.write(Line.data(), static_cast<std::streamsize>(Line.size()));
			if (!File) { Out.Status = 500; Out.Why = "the bridge code file could not be written: " + RootUtf8; return Out; }
		}
#else
		const int Fd = ::open(CodePath.c_str(), O_WRONLY | O_CREAT | O_EXCL, 0600);
		if (Fd < 0) { Out.Status = 500; Out.Why = "the bridge code file could not be made: " + RootUtf8; return Out; }
		const bool bWrote = ::write(Fd, Line.data(), Line.size()) == static_cast<ssize_t>(Line.size());
		::close(Fd);
		if (!bWrote) { Out.Status = 500; Out.Why = "the bridge code file could not be written: " + RootUtf8; return Out; }
#endif
		OutCode = Code;
		return Out;
	}

	HttpResponse Serve(const Folder& InFolder, const std::string& Code, const HttpRequest& Request)
	{
		const std::string& M = Request.Method;
		if (M == "OPTIONS")
		{
			if (!HostAllowed(Request)) { return Error(403, "host", Request); }
			HttpResponse R;
			R.Status = 204;
			if (Request.HasOrigin)
			{
				R.Headers.push_back({"Access-Control-Allow-Origin", Request.Origin});
				R.Headers.push_back({"Vary", "Origin"});
			}
			R.Headers.push_back({"Access-Control-Allow-Methods", "GET, PUT, DELETE"});
			R.Headers.push_back({"Access-Control-Allow-Headers", "X-Exp7-Bridge, Content-Type"});
			R.Headers.push_back({"Access-Control-Allow-Private-Network", "true"});
			R.Headers.push_back({"Access-Control-Max-Age", "600"});
			return R;
		}
		if (M != "GET" && M != "PUT" && M != "DELETE")
		{
			HttpResponse R;
			R.Status = 501;   // as Python's http.server: an unsupported method
			R.Headers.push_back({"Content-Type", "text/html;charset=utf-8"});
			R.Body = "Unsupported method";
			R.Close = true;
			return R;
		}
		if (!HostAllowed(Request)) { return Error(403, "host", Request); }
		if (!CodeAllowed(Request, Code)) { return Error(403, "code", Request); }
		const std::string& T = Request.Target;

		if (M == "GET")
		{
			if (T == "/bridge")
			{
				return Json(200, "{\"format\": " + JsonString(BridgeFormat) + ", \"composer\": " + std::to_string(Composer) + "}", Request);
			}
			if (T == "/drafts" || T == "/apps")
			{
				const Listing L = InFolder.List(T == "/drafts" ? Kind::View : Kind::App);
				if (!L.Result.Ok()) { return Error(L.Result.Status, L.Result.Why, Request); }
				std::string Body = "{\"drafts\": [";
				for (std::size_t I = 0; I < L.Drafts.size(); ++I)
				{
					Body += (I ? ", " : "") + std::string("{\"id\": ") + JsonString(L.Drafts[I].Id) + ", \"sha\": " + JsonString(L.Drafts[I].Sha) + "}";
				}
				Body += "], \"left\": " + std::to_string(L.Left) + "}";
				return Json(200, Body, Request);
			}
			if (T.rfind("/art/", 0) == 0)
			{
				const std::string Rest = T.substr(5);
				std::vector<std::string> Parts;
				std::size_t Start = 0;
				while (true)
				{
					const std::size_t Slash = Rest.find('/', Start);
					Parts.push_back(Rest.substr(Start, Slash == std::string::npos ? std::string::npos : Slash - Start));
					if (Slash == std::string::npos) { break; }
					Start = Slash + 1;
				}
				if (T.size() > MaxArtPath || Parts.size() < 4) { return Error(404, "no such art file", Request); }
				std::string Path;
				for (std::size_t I = 3; I < Parts.size(); ++I) { Path += (I > 3 ? "/" : "") + Parts[I]; }
				const exp7bridge::Bytes B = InFolder.ReadArt(Parts[0], Parts[1], Parts[2], Path);
				if (!B.Result.Ok()) { return Error(B.Result.Status, B.Result.Why, Request); }
				return RawBytes(B.Data, Request);
			}
			Kind K;
			std::string Id;
			if (!DraftPath(T, K, Id)) { return Error(404, "no such draft", Request); }
			const exp7bridge::Bytes B = InFolder.Read(K, Id);
			if (!B.Result.Ok()) { return Error(B.Result.Status, B.Result.Why, Request); }
			return Json(200, B.Data, Request);
		}

		Kind K;
		std::string Id;
		if (!DraftPath(T, K, Id)) { return Error(404, "no such draft", Request); }

		if (M == "DELETE")
		{
			const Outcome Gone = InFolder.Remove(K, Id);
			if (!Gone.Ok()) { return Error(Gone.Status, Gone.Why, Request); }
			return Json(200, "{\"deleted\": " + JsonString(Id) + "}", Request);
		}

		// PUT
		const std::size_t Lead = Request.HasLength ? Request.Length.find_first_not_of('0') : 0;
		const std::string Digits = Lead == std::string::npos ? std::string("0") : (Request.HasLength ? Request.Length.substr(Lead) : std::string());
		if (!Request.HasLength || !AllDigits(Request.Length) || Digits.size() > 9 || std::stoull(Digits) > MaxFile)
		{
			HttpResponse R = Error(413, "a draft is at most 1 MiB, with its length given", Request);
			R.Close = true;
			return R;
		}
		if (!IsJson(Request.Body)) { return Error(400, "not JSON", Request); }
		const char* Want = DraftFormat(K);
		if (!IsJsonObjectFor(Request.Body, Want, Id)) { return Error(400, std::string("not an ") + Want + " for " + Id, Request); }
		const Written W = InFolder.Write(K, Id, Request.Body);
		if (!W.Result.Ok()) { return Error(W.Result.Status, W.Result.Why, Request); }
		return Json(200, "{\"sha\": " + JsonString(W.Sha) + "}", Request);
	}
}
