// Test harness for the Exp7Composer toolset's core (ue/Plugins/Exp7Composer/.../Exp7BridgeCore.cpp), built by
// tests/layer-ue-composer.mjs with the system C++ compiler. Made-up data only.
//   core_harness FOLDER ready | list view|app | read view|app ID | write view|app ID < bytes
//                       | readart V L R PATH | writeart V L R PATH < bytes | sha < bytes | id S | part S | utf8 < bytes
//                       | prepare | json FORMAT ID < bytes
//                       | http CODE METHOD TARGET < "key\tvalue" lines (host, code, origin, length), an empty line, then the body
// Prints one JSON line: {"status":N,"why":"...", ...}.
#include <cstdio>
#include <iostream>
#include <iterator>
#include <string>

#include "Exp7BridgeCore.h"

using namespace exp7bridge;

static std::string Esc(const std::string& S)
{
	std::string O;
	for (unsigned char C : S)
	{
		if (C == '"' || C == '\\') { O += '\\'; O += static_cast<char>(C); }
		else if (C < 0x20) { char B[8]; std::snprintf(B, sizeof B, "\\u%04x", C); O += B; }
		else { O += static_cast<char>(C); }
	}
	return O;
}

static std::string B64(const std::string& S)
{
	static const char* T = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
	std::string O;
	std::size_t I = 0;
	for (; I + 2 < S.size(); I += 3)
	{
		const unsigned V = (static_cast<unsigned char>(S[I]) << 16) | (static_cast<unsigned char>(S[I + 1]) << 8) | static_cast<unsigned char>(S[I + 2]);
		O += T[V >> 18]; O += T[(V >> 12) & 63]; O += T[(V >> 6) & 63]; O += T[V & 63];
	}
	if (I + 1 == S.size()) { const unsigned V = static_cast<unsigned char>(S[I]) << 16; O += T[V >> 18]; O += T[(V >> 12) & 63]; O += "=="; }
	else if (I + 2 == S.size()) { const unsigned V = (static_cast<unsigned char>(S[I]) << 16) | (static_cast<unsigned char>(S[I + 1]) << 8); O += T[V >> 18]; O += T[(V >> 12) & 63]; O += T[(V >> 6) & 63]; O += '='; }
	return O;
}

static std::string In()
{
	std::ios::sync_with_stdio(false);
	return std::string(std::istreambuf_iterator<char>(std::cin), std::istreambuf_iterator<char>());
}

static void Print(const Outcome& O, const std::string& Extra = "")
{
	std::printf("{\"status\":%d,\"why\":\"%s\"%s}\n", O.Status, Esc(O.Why).c_str(), Extra.c_str());
}

int main(int Argc, char** Argv)
{
	if (Argc < 3) { std::fprintf(stderr, "usage\n"); return 2; }
	const std::string Op = Argv[2];
	const Folder F(Argv[1]);
	const auto KindOf = [&](int I) { return std::string(Argv[I]) == "app" ? Kind::App : Kind::View; };
	if (Op == "sha") { Print(Outcome(), ",\"sha\":\"" + Sha256Hex(In()) + "\""); return 0; }
	if (Op == "utf8") { Print(Outcome(), std::string(",\"ok\":") + (IsUtf8(In()) ? "true" : "false")); return 0; }
	if (Op == "id") { Print(Outcome(), std::string(",\"ok\":") + (IsId(Argv[3]) ? "true" : "false")); return 0; }
	if (Op == "part") { Print(Outcome(), std::string(",\"ok\":") + (IsPart(Argv[3]) ? "true" : "false")); return 0; }
	if (Op == "ready") { Print(F.Ready()); return 0; }
	if (Op == "prepare") { std::string Code; const Outcome O = PrepareFolder(Argv[1], Code); Print(O, O.Ok() ? ",\"code\":\"" + Code + "\"" : ""); return 0; }
	if (Op == "json") { Print(Outcome(), std::string(",\"ok\":") + (IsJsonObjectFor(In(), Argv[3], Argv[4]) ? "true" : "false")); return 0; }
	if (Op == "http")
	{
		const std::string All = In();
		HttpRequest R;
		R.Method = Argv[4];
		R.Target = Argv[5];
		std::size_t Pos = 0;
		while (true)
		{
			const std::size_t End = All.find('\n', Pos);
			if (End == std::string::npos) { break; }
			const std::string Line = All.substr(Pos, End - Pos);
			Pos = End + 1;
			if (Line.empty()) { break; }
			const std::size_t Tab = Line.find('\t');
			const std::string K = Line.substr(0, Tab), V = Tab == std::string::npos ? std::string() : Line.substr(Tab + 1);
			if (K == "host") { R.HasHost = true; R.Host = V; }
			else if (K == "code") { R.HasCode = true; R.Code = V; }
			else if (K == "origin") { R.HasOrigin = true; R.Origin = V; }
			else if (K == "length") { R.HasLength = true; R.Length = V; }
		}
		R.Body = All.substr(Pos);
		const HttpResponse Res = Serve(F, Argv[3], R);
		std::string H = ",\"headers\":[";
		for (std::size_t I = 0; I < Res.Headers.size(); ++I) { H += (I ? "," : "") + std::string("[\"") + Esc(Res.Headers[I].first) + "\",\"" + Esc(Res.Headers[I].second) + "\"]"; }
		H += "],\"body64\":\"" + B64(Res.Body) + "\",\"close\":" + (Res.Close ? "true" : "false");
		Outcome O; O.Status = Res.Status;
		Print(O, H);
		return 0;
	}
	if (Op == "list")
	{
		const Listing L = F.List(KindOf(3));
		std::string D = ",\"drafts\":[";
		for (std::size_t I = 0; I < L.Drafts.size(); ++I)
		{
			D += (I ? "," : "") + std::string("{\"id\":\"") + Esc(L.Drafts[I].Id) + "\",\"sha\":\"" + L.Drafts[I].Sha + "\"}";
		}
		D += "],\"left\":" + std::to_string(L.Left);
		Print(L.Result, L.Result.Ok() ? D : "");
		return 0;
	}
	if (Op == "read")
	{
		const Bytes B = F.Read(KindOf(3), Argv[4]);
		Print(B.Result, B.Result.Ok() ? ",\"sha\":\"" + B.Sha + "\",\"size\":" + std::to_string(B.Data.size()) : "");
		return 0;
	}
	if (Op == "write")
	{
		const Written W = F.Write(KindOf(3), Argv[4], In());
		Print(W.Result, W.Result.Ok() ? ",\"sha\":\"" + W.Sha + "\"" : "");
		return 0;
	}
	if (Op == "readart")
	{
		const Bytes B = F.ReadArt(Argv[3], Argv[4], Argv[5], Argv[6]);
		Print(B.Result, B.Result.Ok() ? ",\"sha\":\"" + B.Sha + "\",\"size\":" + std::to_string(B.Data.size()) : "");
		return 0;
	}
	if (Op == "writeart")
	{
		const Written W = F.WriteArt(Argv[3], Argv[4], Argv[5], Argv[6], In());
		Print(W.Result, W.Result.Ok() ? ",\"sha\":\"" + W.Sha + "\",\"size\":" + std::to_string(W.Size) : "");
		return 0;
	}
	std::fprintf(stderr, "no op %s\n", Op.c_str());
	return 2;
}
