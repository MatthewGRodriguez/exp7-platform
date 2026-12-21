// Exp7 composer bridge core: see Exp7BridgeCore.h. Standard C++ only; every filesystem call takes an error_code, so
// nothing here throws.

#pragma push_macro("check")
#pragma push_macro("verify")
#undef check
#undef verify
#include <algorithm>
#include <array>
#include <cstring>
#include <filesystem>
#include <fstream>
#include <iterator>
#include <system_error>
#pragma pop_macro("verify")
#pragma pop_macro("check")

#include "Exp7BridgeCore.h"

namespace exp7bridge
{
	namespace fs = std::filesystem;

	namespace
	{
		// ---- SHA-256 (FIPS 180-4) ----
		constexpr std::array<std::uint32_t, 64> K = {
			0x428a2f98u, 0x71374491u, 0xb5c0fbcfu, 0xe9b5dba5u, 0x3956c25bu, 0x59f111f1u, 0x923f82a4u, 0xab1c5ed5u,
			0xd807aa98u, 0x12835b01u, 0x243185beu, 0x550c7dc3u, 0x72be5d74u, 0x80deb1feu, 0x9bdc06a7u, 0xc19bf174u,
			0xe49b69c1u, 0xefbe4786u, 0x0fc19dc6u, 0x240ca1ccu, 0x2de92c6fu, 0x4a7484aau, 0x5cb0a9dcu, 0x76f988dau,
			0x983e5152u, 0xa831c66du, 0xb00327c8u, 0xbf597fc7u, 0xc6e00bf3u, 0xd5a79147u, 0x06ca6351u, 0x14292967u,
			0x27b70a85u, 0x2e1b2138u, 0x4d2c6dfcu, 0x53380d13u, 0x650a7354u, 0x766a0abbu, 0x81c2c92eu, 0x92722c85u,
			0xa2bfe8a1u, 0xa81a664bu, 0xc24b8b70u, 0xc76c51a3u, 0xd192e819u, 0xd6990624u, 0xf40e3585u, 0x106aa070u,
			0x19a4c116u, 0x1e376c08u, 0x2748774cu, 0x34b0bcb5u, 0x391c0cb3u, 0x4ed8aa4au, 0x5b9cca4fu, 0x682e6ff3u,
			0x748f82eeu, 0x78a5636fu, 0x84c87814u, 0x8cc70208u, 0x90befffau, 0xa4506cebu, 0xbef9a3f7u, 0xc67178f2u};

		inline std::uint32_t Rotr(std::uint32_t X, int N) { return (X >> N) | (X << (32 - N)); }

		void Block(std::array<std::uint32_t, 8>& H, const unsigned char* P)
		{
			std::uint32_t W[64];
			for (int I = 0; I < 16; ++I)
			{
				W[I] = (std::uint32_t(P[4 * I]) << 24) | (std::uint32_t(P[4 * I + 1]) << 16) | (std::uint32_t(P[4 * I + 2]) << 8) | std::uint32_t(P[4 * I + 3]);
			}
			for (int I = 16; I < 64; ++I)
			{
				const std::uint32_t S0 = Rotr(W[I - 15], 7) ^ Rotr(W[I - 15], 18) ^ (W[I - 15] >> 3);
				const std::uint32_t S1 = Rotr(W[I - 2], 17) ^ Rotr(W[I - 2], 19) ^ (W[I - 2] >> 10);
				W[I] = W[I - 16] + S0 + W[I - 7] + S1;
			}
			std::uint32_t A = H[0], B = H[1], C = H[2], D = H[3], E = H[4], F = H[5], G = H[6], Hh = H[7];
			for (std::size_t I = 0; I < 64; ++I)
			{
				const std::uint32_t T1 = Hh + (Rotr(E, 6) ^ Rotr(E, 11) ^ Rotr(E, 25)) + ((E & F) ^ (~E & G)) + K[I] + W[I];
				const std::uint32_t T2 = (Rotr(A, 2) ^ Rotr(A, 13) ^ Rotr(A, 22)) + ((A & B) ^ (A & C) ^ (B & C));
				Hh = G; G = F; F = E; E = D + T1; D = C; C = B; B = A; A = T1 + T2;
			}
			H[0] += A; H[1] += B; H[2] += C; H[3] += D; H[4] += E; H[5] += F; H[6] += G; H[7] += Hh;
		}

		// ---- paths ----
		// A path from UTF-8 bytes, on every platform.
		fs::path PathOf(const std::string& Utf8)
		{
#if defined(__cpp_char8_t)
			return fs::path(std::u8string(Utf8.begin(), Utf8.end()));
#else
			return fs::u8path(Utf8);
#endif
		}

		std::string Utf8Of(const fs::path& Path)
		{
#if defined(__cpp_char8_t)
			const std::u8string S = Path.u8string();
			return std::string(S.begin(), S.end());
#else
			return Path.u8string();
#endif
		}

		bool EndsWith(const std::string& S, const char* Tail)
		{
			const std::size_t N = std::strlen(Tail);
			return S.size() >= N && S.compare(S.size() - N, N, Tail) == 0;
		}

		Outcome Fail(int Status, std::string Why)
		{
			Outcome Out;
			Out.Status = Status;
			Out.Why = std::move(Why);
			return Out;
		}

		bool IsFile(const fs::path& Path)
		{
			std::error_code Ec;
			return fs::is_regular_file(Path, Ec);   // follows links, as Python's os.path.isfile does
		}

		bool IsDir(const fs::path& Path)
		{
			std::error_code Ec;
			return fs::is_directory(Path, Ec);
		}

		// Reads a whole file of at most Limit bytes. Status 413 past the limit, 404 when it can't be read.
		Bytes ReadWhole(const fs::path& Path, std::size_t Limit, const char* TooBig, const char* Missing)
		{
			Bytes Out;
			std::error_code Ec;
			const std::uintmax_t Size = fs::file_size(Path, Ec);
			if (Ec)
			{
				Out.Result = Fail(404, Missing);
				return Out;
			}
			if (Size > Limit)
			{
				Out.Result = Fail(413, TooBig);
				return Out;
			}
			std::ifstream In(Path, std::ios::binary);
			if (!In)
			{
				Out.Result = Fail(404, Missing);
				return Out;
			}
			Out.Data.assign(std::istreambuf_iterator<char>(In), std::istreambuf_iterator<char>());
			if (In.bad() || Out.Data.size() != Size)
			{
				Out.Data.clear();
				Out.Result = Fail(404, Missing);
				return Out;
			}
			Out.Sha = Sha256Hex(Out.Data);
			return Out;
		}

		// Writes Data to Path whole: Path + ".tmp", then a rename over Path. On failure Path is as it was.
		Outcome WriteWhole(const fs::path& Path, const std::string& Data)
		{
			fs::path Tmp = Path;
			Tmp += ".tmp";
			{
				std::ofstream Out(Tmp, std::ios::binary | std::ios::trunc);
				if (!Out)
				{
					return Fail(500, "the file could not be written: " + Utf8Of(Tmp));
				}
				Out.write(Data.data(), static_cast<std::streamsize>(Data.size()));
				Out.flush();
				if (!Out)
				{
					std::error_code Ignored;
					fs::remove(Tmp, Ignored);
					return Fail(500, "the file could not be written: " + Utf8Of(Tmp));
				}
			}
			std::error_code Ec;
			fs::rename(Tmp, Path, Ec);
			if (Ec)
			{
				std::error_code Ignored;
				fs::remove(Tmp, Ignored);
				return Fail(500, "the file could not be put in place: " + Utf8Of(Path) + " (" + Ec.message() + ")");
			}
			return Outcome();
		}

		// Whether Inner, with links resolved, is inside Base (also resolved), as the bridge's realpath check.
		bool Inside(const fs::path& Base, const fs::path& Inner)
		{
			std::error_code Ec;
			const fs::path B = fs::weakly_canonical(Base, Ec);
			if (Ec) { return false; }
			const fs::path I = fs::weakly_canonical(Inner, Ec);
			if (Ec) { return false; }
			const std::string Bs = Utf8Of(B), Is = Utf8Of(I);
			const std::string Sep(1, static_cast<char>(fs::path::preferred_separator));
			return Is.size() > Bs.size() + 1 && Is.compare(0, Bs.size() + 1, Bs + Sep) == 0;
		}

		bool SplitArtPath(const std::string& Path, std::vector<std::string>& Parts)
		{
			Parts.clear();
			std::size_t Start = 0;
			while (true)
			{
				const std::size_t Slash = Path.find('/', Start);
				Parts.push_back(Path.substr(Start, Slash == std::string::npos ? std::string::npos : Slash - Start));
				if (Slash == std::string::npos) { break; }
				Start = Slash + 1;
			}
			return !Parts.empty() && std::all_of(Parts.begin(), Parts.end(), [](const std::string& P) { return IsPart(P); });
		}
	}

	std::string Sha256Hex(const std::string& Data)
	{
		std::array<std::uint32_t, 8> H = {0x6a09e667u, 0xbb67ae85u, 0x3c6ef372u, 0xa54ff53au, 0x510e527fu, 0x9b05688cu, 0x1f83d9abu, 0x5be0cd19u};
		const unsigned char* P = reinterpret_cast<const unsigned char*>(Data.data());
		const std::size_t N = Data.size();
		std::size_t Done = 0;
		for (; Done + 64 <= N; Done += 64) { Block(H, P + Done); }
		unsigned char Tail[128] = {};
		const std::size_t Rest = N - Done;
		std::memcpy(Tail, P + Done, Rest);
		Tail[Rest] = 0x80;
		const std::size_t TailLen = Rest + 1 + 8 <= 64 ? 64 : 128;
		const std::uint64_t Bits = static_cast<std::uint64_t>(N) * 8u;
		for (std::size_t I = 0; I < 8; ++I) { Tail[TailLen - 1 - I] = static_cast<unsigned char>(Bits >> (8 * I)); }
		Block(H, Tail);
		if (TailLen == 128) { Block(H, Tail + 64); }
		static const char* Hex = "0123456789abcdef";
		std::string Out;
		Out.reserve(64);
		for (std::uint32_t Word : H)
		{
			for (int Shift = 28; Shift >= 0; Shift -= 4) { Out.push_back(Hex[(Word >> Shift) & 0xF]); }
		}
		return Out;
	}

	bool IsId(const std::string& Value)
	{
		if (Value.empty() || Value.size() > 40) { return false; }
		const auto Letter = [](char C) { return (C >= 'A' && C <= 'Z') || (C >= 'a' && C <= 'z'); };
		const auto Digit = [](char C) { return C >= '0' && C <= '9'; };
		if (!Letter(Value[0])) { return false; }
		return std::all_of(Value.begin() + 1, Value.end(), [&](char C) { return Letter(C) || Digit(C) || C == '_'; });
	}

	bool IsPart(const std::string& Value)
	{
		if (Value.empty() || Value.size() > 200) { return false; }
		const auto Word = [](char C) { return (C >= 'A' && C <= 'Z') || (C >= 'a' && C <= 'z') || (C >= '0' && C <= '9') || C == '_'; };
		if (!Word(Value[0])) { return false; }   // so never . or ..
		return std::all_of(Value.begin() + 1, Value.end(), [&](char C) { return Word(C) || C == '.' || C == '-'; });
	}

	bool IsUtf8(const std::string& Data)
	{
		const unsigned char* P = reinterpret_cast<const unsigned char*>(Data.data());
		const std::size_t N = Data.size();
		std::size_t I = 0;
		while (I < N)
		{
			const unsigned char C = P[I];
			if (C < 0x80) { ++I; continue; }
			std::size_t Len;
			std::uint32_t Cp;
			if (C >= 0xC2 && C <= 0xDF) { Len = 2; Cp = C & 0x1F; }
			else if (C >= 0xE0 && C <= 0xEF) { Len = 3; Cp = C & 0x0F; }
			else if (C >= 0xF0 && C <= 0xF4) { Len = 4; Cp = C & 0x07; }
			else { return false; }
			if (I + Len > N) { return false; }
			for (std::size_t J = 1; J < Len; ++J)
			{
				if ((P[I + J] & 0xC0) != 0x80) { return false; }
				Cp = (Cp << 6) | (P[I + J] & 0x3F);
			}
			if ((Len == 3 && Cp < 0x800) || (Len == 4 && Cp < 0x10000) || Cp > 0x10FFFF || (Cp >= 0xD800 && Cp <= 0xDFFF)) { return false; }
			I += Len;
		}
		return true;
	}

	const char* DraftFormat(Kind InKind)
	{
		return InKind == Kind::View ? ViewDraftFormat : AppDraftFormat;
	}

	Folder::Folder(std::string RootUtf8)
		: RootPath(std::move(RootUtf8))
	{
	}

	Outcome Folder::Ready() const
	{
		const fs::path Root = PathOf(RootPath);
		if (RootPath.empty() || !Root.is_absolute())
		{
			return Fail(404, "the drafts folder must be a whole path: '" + RootPath + "'");
		}
		if (!IsDir(Root))
		{
			return Fail(404, "there is no drafts folder at " + RootPath + "; start the Exp7 bridge once with --dir " + RootPath);
		}
		if (!IsFile(Root / CodeFile) || !IsDir(Root / "apps"))
		{
			return Fail(404, RootPath + " is not an Exp7 drafts folder (no bridge code or no apps folder); start the Exp7 bridge once with --dir " + RootPath);
		}
		return Outcome();
	}

	Listing Folder::List(Kind InKind) const
	{
		Listing Out;
		Out.Result = Ready();
		if (!Out.Result.Ok()) { return Out; }
		const fs::path Where = InKind == Kind::View ? PathOf(RootPath) : PathOf(RootPath) / "apps";
		std::vector<std::string> Names;
		std::error_code Ec;
		fs::directory_iterator It(Where, Ec), End;
		if (Ec)
		{
			Out.Result = Fail(500, "the folder could not be listed: " + Utf8Of(Where));
			return Out;
		}
		for (; It != End; It.increment(Ec))
		{
			if (Ec)
			{
				Out.Result = Fail(500, "the folder could not be listed: " + Utf8Of(Where));
				return Out;
			}
			const std::string Name = Utf8Of(It->path().filename());
			if (EndsWith(Name, ".json") && IsId(Name.substr(0, Name.size() - 5)) && IsFile(It->path()))
			{
				Names.push_back(Name);
			}
		}
		std::sort(Names.begin(), Names.end());   // byte order of UTF-8 is code point order, as Python's sorted
		for (std::size_t I = 0; I < Names.size() && I < MaxDrafts; ++I)
		{
			Bytes Got = ReadWhole(Where / PathOf(Names[I]), static_cast<std::size_t>(-1), "", "the draft could not be read");
			if (!Got.Result.Ok())
			{
				Out.Drafts.clear();
				Out.Result = Fail(500, "the draft " + Names[I] + " could not be read");
				return Out;
			}
			Out.Drafts.push_back({Names[I].substr(0, Names[I].size() - 5), Got.Sha});
		}
		Out.Left = Names.size() - Out.Drafts.size();
		return Out;
	}

	Bytes Folder::Read(Kind InKind, const std::string& Id) const
	{
		Bytes Out;
		Out.Result = Ready();
		if (!Out.Result.Ok()) { return Out; }
		if (!IsId(Id))
		{
			Out.Result = Fail(404, "no such draft");
			return Out;
		}
		const fs::path Path = (InKind == Kind::View ? PathOf(RootPath) : PathOf(RootPath) / "apps") / PathOf(Id + ".json");
		if (!IsFile(Path))
		{
			Out.Result = Fail(404, "no such draft");
			return Out;
		}
		return ReadWhole(Path, MaxFile, "over 1 MiB", "no such draft");
	}

	Written Folder::Write(Kind InKind, const std::string& Id, const std::string& Data) const
	{
		Written Out;
		Out.Result = Ready();
		if (!Out.Result.Ok()) { return Out; }
		if (!IsId(Id))
		{
			Out.Result = Fail(404, "no such draft");
			return Out;
		}
		if (Data.size() > MaxFile)
		{
			Out.Result = Fail(413, "a draft is at most 1 MiB");
			return Out;
		}
		const fs::path Where = InKind == Kind::View ? PathOf(RootPath) : PathOf(RootPath) / "apps";
		const fs::path Path = Where / PathOf(Id + ".json");
		std::error_code Ec;
		const bool Exists = fs::exists(Path, Ec);
		if (!Exists)
		{
			// As the bridge: every name ending .json in the folder counts toward the 64.
			std::size_t Count = 0;
			fs::directory_iterator It(Where, Ec), End;
			if (Ec)
			{
				Out.Result = Fail(500, "the folder could not be listed: " + Utf8Of(Where));
				return Out;
			}
			for (; It != End; It.increment(Ec))
			{
				if (Ec)
				{
					Out.Result = Fail(500, "the folder could not be listed: " + Utf8Of(Where));
					return Out;
				}
				if (EndsWith(Utf8Of(It->path().filename()), ".json")) { ++Count; }
			}
			if (Count >= MaxDrafts)
			{
				Out.Result = Fail(413, "the folder already holds 64 drafts");
				return Out;
			}
		}
		Out.Result = WriteWhole(Path, Data);
		if (Out.Result.Ok())
		{
			Out.Sha = Sha256Hex(Data);
			Out.Size = Data.size();
		}
		return Out;
	}

	Outcome Folder::Remove(Kind InKind, const std::string& Id) const
	{
		Outcome Out = Ready();
		if (!Out.Ok()) { return Out; }
		if (!IsId(Id)) { return Fail(404, "no such draft"); }
		const fs::path Path = (InKind == Kind::View ? PathOf(RootPath) : PathOf(RootPath) / "apps") / PathOf(Id + ".json");
		if (!IsFile(Path)) { return Fail(404, "no such draft"); }
		std::error_code Ec;
		if (!fs::remove(Path, Ec) || Ec) { return Fail(500, "the draft could not be removed: " + Id); }
		return Outcome();
	}

	Bytes Folder::ReadArt(const std::string& View, const std::string& Layer, const std::string& Run, const std::string& Path) const
	{
		Bytes Out;
		Out.Result = Ready();
		if (!Out.Result.Ok()) { return Out; }
		std::vector<std::string> Parts;
		const std::size_t Length = std::strlen("/art/") + View.size() + Layer.size() + Run.size() + Path.size() + 3;
		if (Length > MaxArtPath || !IsId(View) || !IsId(Layer) || !IsId(Run) || !SplitArtPath(Path, Parts))
		{
			Out.Result = Fail(404, "no such art file");
			return Out;
		}
		const fs::path Base = PathOf(RootPath) / "art";
		fs::path File = Base / PathOf(View) / PathOf(Layer) / PathOf(Run);
		for (const std::string& Part : Parts) { File /= PathOf(Part); }
		if (!Inside(Base, File) || !IsFile(File))
		{
			Out.Result = Fail(404, "no such art file");
			return Out;
		}
		return ReadWhole(File, MaxArt, "an art file is at most 2 MiB", "no such art file");
	}

	Written Folder::WriteArt(const std::string& View, const std::string& Layer, const std::string& Run, const std::string& Path, const std::string& Data) const
	{
		Written Out;
		Out.Result = Ready();
		if (!Out.Result.Ok()) { return Out; }
		std::vector<std::string> Parts;
		const std::size_t Length = std::strlen("/art/") + View.size() + Layer.size() + Run.size() + Path.size() + 3;
		if (Length > MaxArtPath || !IsId(View) || !IsId(Layer) || !IsId(Run) || !SplitArtPath(Path, Parts))
		{
			Out.Result = Fail(404, "not an art file's place: art/VIEW/LAYER/RUN/PATH, names of letters, digits and _ (PATH's parts may also have . and -, never first)");
			return Out;
		}
		if (Data.size() > MaxArt)
		{
			Out.Result = Fail(413, "an art file is at most 2 MiB");
			return Out;
		}
		const fs::path Base = PathOf(RootPath) / "art";
		fs::path File = Base / PathOf(View) / PathOf(Layer) / PathOf(Run);
		for (const std::string& Part : Parts) { File /= PathOf(Part); }
		if (IsDir(File))
		{
			Out.Result = Fail(400, "a folder is already at that art file's place");
			return Out;
		}
		std::error_code Ec;
		fs::create_directories(File.parent_path(), Ec);
		if (Ec || !IsDir(File.parent_path()))
		{
			Out.Result = Fail(500, "the art folder could not be made: " + Utf8Of(File.parent_path()));
			return Out;
		}
		if (!Inside(Base, File))
		{
			Out.Result = Fail(404, "that art file's place is outside the art folder");
			return Out;
		}
		Out.Result = WriteWhole(File, Data);
		if (Out.Result.Ok())
		{
			Out.Sha = Sha256Hex(Data);
			Out.Size = Data.size();
		}
		return Out;
	}
}
