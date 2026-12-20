// Exp7's Expense board in a Slate window: -JRenderBoard on the command line, or the console command JRender.Board.
// -JRenderBoardTest=<folder> drives it with Slate input events, saves a picture and a record per step, and quits.
#include "Modules/ModuleManager.h"
#if PLATFORM_MAC
#include "SJRenderBoard.h"
#include "JRenderCore.h"
#include "Containers/Ticker.h"
#include "Engine/Engine.h"
#include "Engine/GameViewportClient.h"
#include "Framework/Application/SlateApplication.h"
#include "GameFramework/PlayerController.h"
#include "HAL/IConsoleManager.h"
#include "ImageUtils.h"
#include "Misc/CommandLine.h"
#include "Misc/CoreDelegates.h"
#include "Misc/FileHelper.h"
#include "Misc/ForkNotice.h"
#include "Misc/Parse.h"
#include "Misc/Paths.h"
#include "Styling/CoreStyle.h"
#include "Widgets/Layout/SBorder.h"
#include "Widgets/SViewport.h"
#include "Widgets/SWindow.h"

DEFINE_LOG_CATEGORY_STATIC(LogJRenderSlate, Log, All);

class FJRenderSlateModule : public IModuleInterface
{
	TSharedPtr<SWindow> Window;
	TSharedPtr<SJRenderBoard> Board;
	TUniquePtr<FAutoConsoleCommand> Command;
	FTSTicker::FDelegateHandle Ticker;
	FString TestDir;
	int32 Step = 0, Failed = 0;
	double Next = 0, GiveUp = 0;
	FString Before;
	FVector2f Mouse = FVector2f(-1, -1);

	virtual void StartupModule() override
	{
		Command = MakeUnique<FAutoConsoleCommand>(TEXT("JRender.Board"), TEXT("Opens Exp7's Expense board, drawn by JRender"), FConsoleCommandDelegate::CreateRaw(this, &FJRenderSlateModule::Open));
		FCoreDelegates::OnFEngineLoopInitComplete.AddRaw(this, &FJRenderSlateModule::Ready);
		FCoreDelegates::OnPreExit.AddRaw(this, &FJRenderSlateModule::Close);
	}
	virtual void ShutdownModule() override
	{
		FCoreDelegates::OnFEngineLoopInitComplete.RemoveAll(this); FCoreDelegates::OnPreExit.RemoveAll(this); Close(); Command.Reset();
	}
	void Close() { FTSTicker::RemoveTicker(Ticker); Board.Reset(); Window.Reset(); }

	void Ready()
	{
		FParse::Value(FCommandLine::Get(), TEXT("JRenderBoardTest="), TestDir);
		if (TestDir.IsEmpty() && !FParse::Param(FCommandLine::Get(), TEXT("JRenderBoard"))) { return; }
		Open();
		if (Board && !TestDir.IsEmpty())
		{
			Board->GetScript().bRecord = true;
			Ticker = FTSTicker::GetCoreTicker().AddTicker(FTickerDelegate::CreateRaw(this, &FJRenderSlateModule::Test));
		}
	}

	void Open()
	{
		if (!FSlateApplication::IsInitialized() || IsRunningCommandlet()) { return; }
		if (Window) { Window->BringToFront(); return; }
		SAssignNew(Window, SWindow).Title(FText::FromString(TEXT("Exp7 Expense board - " UE_FORK_NOTICE_SHORT))).ClientSize(FVector2f(1064, 836)).SupportsMaximize(false)
		[
			SNew(SBorder).BorderImage(FCoreStyle::Get().GetBrush("WhiteBrush")).BorderBackgroundColor(FLinearColor(0.02f, 0.03f, 0.05f)).Padding(20.f).HAlign(HAlign_Left).VAlign(VAlign_Top)
			[ SAssignNew(Board, SJRenderBoard).From(TestDir.IsEmpty() ? FString() : FString(TEXT("2026-11-14T12:00:00"))) ] // the fixture's own date
		];
		Window->SetOnWindowClosed(FOnWindowClosed::CreateLambda([this](const TSharedRef<SWindow>&) { FTSTicker::RemoveTicker(Ticker); Board.Reset(); Window.Reset(); }));
		FSlateApplication::Get().AddWindow(Window.ToSharedRef());
		FreeMouse();
		FSlateApplication::Get().SetKeyboardFocus(Board, EFocusCause::SetDirectly);
	}

	/** A game's window takes and hides the mouse whenever it has focus. With the board open the mouse stays visible and free. */
	void FreeMouse()
	{
		UGameViewportClient* Game = GEngine ? GEngine->GameViewport.Get() : nullptr;
		if (!Game) { return; } // the editor
		Game->SetMouseCaptureMode(EMouseCaptureMode::NoCapture);
		Game->SetMouseLockMode(EMouseLockMode::DoNotLock);
		Game->SetHideCursorDuringCapture(false);
		if (APlayerController* Player = GEngine->GetFirstLocalPlayerController(Game->GetWorld())) { Player->SetShowMouseCursor(true); }
		FSlateApplication::Get().ReleaseAllPointerCapture();
	}

	// ---- the check: real Slate events through FSlateApplication, then what the board and the screen show ----
	FString Ask(const char* Function, const FString& Arg = FString()) { FString R; Board->GetScript().Call(Function, { Arg }, &R); return R; }
	void Expect(bool bOk, const TCHAR* What)
	{
		if (!bOk) { ++Failed; }
		UE_LOGF(LogJRenderSlate, Display, "CHECK %ls %ls", bOk ? TEXT("ok  ") : TEXT("FAIL"), What);
	}
	FVector2f Find(const TCHAR* Action)
	{
		FString X, Y, At = Ask("where", Action); At.ReplaceInline(TEXT("["), TEXT("")); At.ReplaceInline(TEXT("]"), TEXT(""));
		if (!At.Split(TEXT(","), &X, &Y)) { Expect(false, *FString::Printf(TEXT("button %s is on the board"), Action)); return FVector2f(-1, -1); }
		return Board->GetTickSpaceGeometry().LocalToAbsolute(FVector2f(FCString::Atof(*X), FCString::Atof(*Y)));
	}
	FPointerEvent Event(const FVector2f& At, bool bDown, FKey Button, float Wheel = 0.f)
	{
		TSet<FKey> Held; if (bDown) { Held.Add(EKeys::LeftMouseButton); }
		const FPointerEvent E(FSlateApplicationBase::CursorPointerIndex, At, Mouse, Held, Button, Wheel, FModifierKeysState()); Mouse = At; return E;
	}
	void Move(const FVector2f& At) { FSlateApplication::Get().ProcessMouseMoveEvent(Event(At, false, EKeys::Invalid)); }
	void Down(const FVector2f& At) { FSlateApplication::Get().ProcessMouseButtonDownEvent(Window->GetNativeWindow(), Event(At, true, EKeys::LeftMouseButton)); }
	void Up(const FVector2f& At) { FSlateApplication::Get().ProcessMouseButtonUpEvent(Event(At, false, EKeys::LeftMouseButton)); }
	void Key(FKey K, bool bCommand = false)
	{
		const FModifierKeysState M(false, false, bCommand, false, false, false, false, false, false);
		FSlateApplication::Get().ProcessKeyDownEvent(FKeyEvent(K, M, 0, false, 0, 0)); FSlateApplication::Get().ProcessKeyUpEvent(FKeyEvent(K, M, 0, false, 0, 0));
	}
	void Type(const TCHAR* Text) { for (; *Text; ++Text) { FSlateApplication::Get().ProcessKeyCharEvent(FCharacterEvent(*Text, FModifierKeysState(), 0, false)); } }

	void Save(const TCHAR* Name)
	{
		TArray<FColor> Pixels; FIntVector Size;
		const bool bShot = FSlateApplication::Get().TakeScreenshot(Board.ToSharedRef(), Pixels, Size);
		if (bShot)
		{
			for (FColor& C : Pixels) { C.A = 255; }
			TArray64<uint8> Png; FImageUtils::PNGCompressImageArray(Size.X, Size.Y, Pixels, Png); FFileHelper::SaveArrayToFile(Png, *(TestDir / FString(Name) + TEXT(".png")));
		}
		Expect(bShot, *FString::Printf(TEXT("picture %s"), Name));
		FFileHelper::SaveArrayToFile(Board->GetScript().Record, *(TestDir / FString(Name) + TEXT(".ops")));
		const FString State = Ask("report"); FFileHelper::SaveStringToFile(State, *(TestDir / FString(Name) + TEXT(".json")));
		UE_LOGF(LogJRenderSlate, Display, "STEP %ls: %ls (scene draws %d, composites %d)", Name, *State, Board->SceneDraws(), Board->Composites());
	}
	FString Scroll() { FString R = Ask("report"), V; FParse::Value(*R, TEXT("\"scroll\":"), V); return V; }
	void Wheel(float Steps) { FSlateApplication::Get().ProcessMouseWheelOrGestureEvent(Event(Mouse, false, EKeys::Invalid, Steps), nullptr); }
	bool Has(const TCHAR* Text) { return Ask("report").Contains(Text, ESearchCase::CaseSensitive); }

	bool MouseFree()
	{
		const FSlateApplication& App = FSlateApplication::Get(); const APlayerController* Player = GEngine->GetFirstLocalPlayerController(GEngine->GameViewport->GetWorld());
		UE_LOGF(LogJRenderSlate, Display, "MOUSE captured %d, raw movement %d, cursor shown %d", App.HasAnyMouseCaptor(), App.IsUsingHighPrecisionMouseMovment(), Player && Player->ShouldShowMouseCursor());
		return !App.HasAnyMouseCaptor() && !App.IsUsingHighPrecisionMouseMovment() && Player && Player->ShouldShowMouseCursor();
	}

	bool Test(float)
	{
		if (!Board) { return false; }
		const FString State = Board->GetScript().State();
		if (State == TEXT("failed") || (Board->GetScript().ErrorCount() && !Board->GetScene())) { Expect(false, TEXT("the board starts")); return Done(); }
		const double Now = FPlatformTime::Seconds(); FSlateApplication& App = FSlateApplication::Get();
		if (GiveUp == 0) { GiveUp = Now + 30; }
		if (State != TEXT("ready") || Board->Composites() == 0) { if (Now < GiveUp) { return true; } Expect(false, TEXT("the board is drawn within 30 s")); return Done(); }
		if (Step == 1) { Move(Mouse); } // stay on the button: Slate keeps reporting the real cursor, which is elsewhere
		if (Now < Next) { return true; }
		Next = Now + 0.6; // time for the step's motion to settle and be drawn
		switch (Step++)
		{
		case 0: Expect(true, TEXT("the board starts")); Save(TEXT("0-rest")); Move(Find(TEXT("act:new"))); break;
		case 1: Expect(!Has(TEXT("\"hover\":null")), TEXT("moving over + New item lights it")); Save(TEXT("1-hover")); Down(Mouse); break;
		case 2: Expect(!Has(TEXT("\"pressed\":null")), TEXT("holding the button shows it pressed")); Save(TEXT("2-pressed")); Up(Mouse); break;
		case 3: Expect(Has(TEXT("\"kind\":\"newitem\"")) && Has(TEXT("\"typing\":true")), TEXT("clicking opens the form with its name field focused")); Save(TEXT("3-form"));
			Type(TEXT("Cofee")); Key(EKeys::Left); Key(EKeys::Left); Type(TEXT("f")); break;
		case 4: Expect(Has(TEXT("\"typed\":\"Coffee\"")), TEXT("typing and the arrow keys edit the name")); Save(TEXT("4-typed"));
			Key(EKeys::BackSpace); Expect(Has(TEXT("\"typed\":\"Cofee\"")), TEXT("Backspace deletes")); Key(EKeys::Z, true); Expect(Has(TEXT("\"typed\":\"Coffee\"")), TEXT("Command Z undoes"));
			Before = Scroll(); Wheel(3.f); break;
		case 5: Expect(Scroll() != Before, *FString::Printf(TEXT("the wheel scrolls the board (%s to %s)"), *Before, *Scroll())); Save(TEXT("5-scrolled")); Wheel(-10.f); Down(Find(TEXT("form:cancel"))); Up(Mouse); break;
		case 6: Expect(Has(TEXT("\"form\":null")) && !Has(TEXT("Coffee")), TEXT("Cancel closes the form and adds nothing")); Save(TEXT("6-cancelled")); Move(Find(TEXT("act:new"))); Down(Mouse); Up(Mouse); break;
		case 7: Type(TEXT("Coffee")); Key(EKeys::Enter); break;
		case 8: Expect(Has(TEXT("\"form\":null")) && Has(TEXT("\"Coffee\"")), TEXT("Enter adds the item to the board")); Save(TEXT("7-added")); break;
		case 9: // click the game's own window, which is what used to take the mouse
			if (const TSharedPtr<SWindow> Game = GEngine->GameViewport->GetWindow())
			{
				Expect(MouseFree(), TEXT("the mouse is free with the board open"));
				App.SetAllUserFocus(GEngine->GameViewport->GetGameViewportWidget(), EFocusCause::Mouse);
				const FVector2f At(Game->GetPositionInScreen() + Game->GetSizeInScreen() / 2);
				App.ProcessMouseButtonDownEvent(Game->GetNativeWindow(), Event(At, true, EKeys::LeftMouseButton)); Up(At);
			}
			else { Expect(false, TEXT("the game has a window")); }
			break;
		case 10: Expect(MouseFree(), TEXT("the mouse is still free after clicking the game's window")); break;
		default: Expect(Board->GetScript().ErrorCount() == 0, TEXT("no script errors")); return Done();
		}
		return true;
	}
	bool Done()
	{
		UE_LOGF(LogJRenderSlate, Display, "RESULT %ls, %d failed", Failed ? TEXT("FAIL") : TEXT("PASS"), Failed);
		FPlatformMisc::RequestExit(false); return false;
	}
};
IMPLEMENT_MODULE(FJRenderSlateModule, JRenderSlate)
#else
IMPLEMENT_MODULE(FDefaultModuleImpl, JRenderSlate)
#endif
