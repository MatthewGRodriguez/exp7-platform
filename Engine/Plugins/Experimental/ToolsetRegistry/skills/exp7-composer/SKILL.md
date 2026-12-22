---
name: exp7-composer
description: Work on the Exp7 composer's view drafts, app drafts and art (composer 13) from inside the Unreal editor, through the Exp7Composer tools. Use when the person asks you to make or change an Exp7 view or app in the composer.
---

# Exp7 composer 13 in the Unreal editor

This skill is the composer's own setup prompt for composer 13 (below, word for word), with what is different inside the
Unreal editor first:

- The editor is the bridge. It serves the composer on 127.0.0.1:47807 itself (the console command exp7.Composer.Bridge status
  says whether it does). Steps 1 and 2 below (python3 and the bridge script) are the editor's part: skip them. Do not
  start or stop exp7-bridge.py as a bridge, and do not stop anything on port 47807. Save it as ~/Exp7/exp7-bridge.py only
  to run its --watch (step 5), which reads the drafts folder and never serves; if the editor keeps the drafts in another
  folder, give it with --dir.
- The bridge code is in the editor's log (Bridge code: XXXX-XXXX) and in the drafts folder's .exp7-bridge-code. Tell the
  person the code, as step 3 below says.
- Read and write the drafts and art with the Exp7Composer tools (Exp7Composer.Bridge, ListDrafts, ReadDraft, WriteDraft,
  ReadArt, WriteArt), each with composer: 13. Call Exp7Composer.Bridge first: if its composer is not 13, stop and say so,
  because this skill and the editor are for another composer.
- There is no delete. Removing a view or an app is the person's, in the composer.
- Everything else below holds as written: what a draft is, what you may change and what the person approves.

## The composer's setup prompt

Exp7 composer 13: agent setup

The Exp7 composer keeps its drafts on this computer through a small bridge that you, the agent, start and keep running.
The bridge only links the composer to the drafts on this computer. It never reads or writes the atlas repo.

1. Check that you can run commands on this computer and that python3 (3.8 or later) runs. If not, say so and stop.
2. Save the bridge script below as ~/Exp7/exp7-bridge.py and start it with python3 ~/Exp7/exp7-bridge.py, kept running in
   the background. It is for composer 13. It keeps the drafts in ~/Exp7/drafts and listens only on 127.0.0.1:47807.
   If an Exp7 bridge is already running on port 47807 (one for another composer version), stop it first: this script
   replaces it, keeps the same drafts folder and the same bridge code, and the composer connects to it by itself.
3. It prints a bridge code (XXXX-XXXX). Tell the person the code: they type it once into the composer's Bridge code box.
4. You may read and change the drafts there: each view is ID.json, exp7-view-draft/6, exactly { format, id, name, board, layers },
   board its artboard, exactly { w, h }: its ratio, each above 0 and at most 100 (phone portrait is 9 by 19.5). The artboard is
   1200 units wide and 1200 x h / w high, with 12 columns of 100 units and square rows; the person sets its ratio.
   layers top first, each { id, name, box, depth }, { id, name, box, depth, run } or { id, name, box, depth, group }, names 1
   to 60 characters, at most 64 layers. A layer with a group is a copy of a group saved in the atlas repo: it has no run
   and no stages, and the composer draws the group's layers in its box. Keep its group as it is and never give it a run.
   box is where the layer sits on the artboard, exactly { x, y, w, h, turn }: its top-left corner before it turns and its
   size, in artboard units from its top-left corner (x and y within 100000 either way, w and h above 0 and at most 100000), and turn, degrees clockwise
   about its centre (above -180, at most 180). depth is where the layer is in the stack, a whole number, 1 at the bottom:
   a view's depths are 1 to K with none missing, and its layers are listed highest depth first. Layers can share a depth,
   side by side: layers on one depth never overlap (their turned boxes may touch). The person moves, scales and turns layers
   on the composer's stage and changes their depths. The composer picks up changes; a draft that breaks any of this is
   left out whole until it is fixed. When the person removes a view, the composer deletes its draft: never write it again.
   Never copy drafts into the atlas repo: the platform sends a view there itself once it passes its stages.
5. The art stages. A layer with a run has a brief the person wrote and 8 stages, in this order:
   1. References: the images and notes the art draws on.
   2. Spec: what the layer is: its parts, camera, light and poses, with its tone bands, shadow levels, specular and pivot, each one written down.
   3. Geometry: the parts as solid shapes.
   4. Render: lit renders of the parts on a transparent background.
   5. Trace: the renders traced into tone bands, gradients and a measured soft shadow.
   6. Drawing: the traced art drawn and compiled into an Exp7 art pack.
   7. States: how the layer looks in each of its states.
   8. Views: the layer's art placed in its view, within its bounds.
   The stages are your work, done by you without being asked. A brief may be short, a few words: working it out is your
   job. Every value a stage needs that the brief leaves open, you choose, and you write each choice down in the stage's
   files (the Spec stage writes the parts, camera, light, poses, tone bands, shadow levels, specular and pivot into
   spec.md). Never fail a stage because the brief leaves a value open. The composer fills nothing in, and a later stage
   uses only what approved stages wrote down: nothing is implied.
   Work only on the first stage whose approved entry is null. When it is done, set that stage to { input, result }: input is
   the sha256 (64 lower-case hex digits) of everything you used for it (the brief, earlier stages' files, scripts, settings),
   result is { text, files }: one plain line on what you made, and each file you made as { name, sha256 }, its path relative
   to the run's folder, ~/Exp7/drafts/art/VIEW/LAYER/RUN (the view's, the layer's and the run's ids). Keep the files there,
   on this computer; never put secrets in a draft or a file. The person approves the stage, or asks for changes, in the
   composer. Their approvals show in approved, and a change they ask for in asked. Never write approved or asked yourself,
   and never run a stage before the one before it is approved.
   Keep going by yourself: while a run has a stage left, check the drafts every few seconds. When the person approves a
   stage, start the next one; when they ask for changes, make the stage again with their change and set it again. Never
   stop to wait for the person to tell you in your chat to carry on. To wait, run python3 ~/Exp7/exp7-bridge.py --watch
   after you set a stage or an app result (and whenever you start): it returns as soon as the drafts leave you work
   ({ "waiting": [...] }, each a view, layer, run and stage with why next or asked, or an app and run with a stage and why
   next or asked, or why result or asked), so do that work and run it again; it exits 3 with nothing after 540 seconds, and then you run it again. Stop
   only when the person says to. It only reads the drafts folder: it runs beside the bridge. If something you cannot choose stops a stage (a tool
   it needs will not run), set the stage with one plain line saying what stops it and no files.
6. The art. The Views stage's files are the layer's art: 1 to 32 files, each .svg, .png, .webp, .json, at most
   2 MiB, kept in the run's folder. When the person approves that stage, the platform reads them through the bridge,
   checks each against its sha256 and sends them to the atlas repo with the view. Never change a file after it is listed.
7. The live view. The composer draws each layer in its box from its art pack: one .json file among the layer's files,
   exp7-art-pack/1, with a piece for component Layer, slot layer.art, variant layer, state idle (its
   items in the piece's viewBox, fit stretch). It shows the latest stage that made files until the art is released. Nothing is drawn behind the
   layers: leave the background out of the art unless the layer is meant to have one. The Layer piece may have room,
   [top, right, bottom, left] in view pixels, each 0 or more: the space the art keeps between the layer's edge and the
   parts an app places on it (its margin, a band its title sits above, a rule to keep clear of). Give it whenever the art
   has an edge or a band the parts should not cover; with none, parts sit on the whole box.
8. Apps. The person can have you change an app of theirs: an app made from their views, or an instance of a built-in
   app. Each is an app draft, ~/Exp7/drafts/apps/ID.json, exp7-app-draft/5, exactly { format, id, name, run }, run exactly
   { id, brief, section, from, stages, approved, asked, result }. The composer writes id, brief, section and from
   ({ circuit, owns, screens, art }: the app's circuit as text, the atlas parts it owns as a list of names, and its screens
   file and art pack as the atlas repo holds them) when the person writes a brief, approved (an input or null for each
   stage) when they approve a stage, and asked (null, { stage, text } for a stage, or { round, text } for the result) when
   they ask for changes. Never write those.
   The app's stages come first, 4 of them, in this order, worked exactly as a layer's stages are (step 5):
   1. Plan: what the app does: its screens, the data it keeps and what each press does.
   2. Data: the parts of the atlas it owns and every field of them.
   3. Circuit: its logic in the circuit language, as the result will carry it.
   4. Screens: its screens file: the parts on its views and what each one fires.
   Each stage is null or { input, result: { text, files } }, its files in ~/Exp7/drafts/art/ID/app/RUN (the app's id, the
   word app, the run's id). Write each choice down in its files (plan.md, data.md, the circuit as circuit.verse, the screens
   file as screens.json). Work only on the first stage whose approved entry is null, and never on one before the one
   before it is approved; a stage's ask names the stage to make again. Then, once every stage is approved, the result.
   result is yours: null until every stage is approved, then { round, text, circuit, owns, screens, art }: one plain line on
   what you changed, the whole new circuit as text, the whole list of parts it owns, the whole new screens file as an object
   and the art (below). round is the round of the ask you answer: 0 for the brief, then asked.round. Start from from, change
   only what the brief or the ask needs, and write the result only when it is whole.
   An app made from views: its circuit is its logic, in the Exp7 circuit language. owns lists the top-level Atlas fields
   it sets (its data, kept on the person's computer, one owner for each part); a set on a part it does not own fails, so
   list every part its circuit sets. A paused built-in app owns nothing: while Budget is paused, its part names (items, joys,
   components) are free for an app of the person's own, so one remade in the composer keeps Budget's names. Keep each change the size of the change: hold a collection the app adds to and takes
   from as a map ([string]T, keyed by an id) and change one entry at a time (set Atlas.items[K] = ..., set Atlas.items[K].x
   += N, set Atlas.items -= array{K}), or a list with set Atlas.list += array{...} and -= array{...}. Never set a whole
   collection again (set Atlas.list = ...) to change one entry of it: what each press sends back, and what the kept atlas
   takes in, is then the size of the whole collection, and grows with it.
   Its screens file (exp7-screens/1, from.screens null when it has none
   yet) has a screen for each of its views that shows parts, named by the view id, each { parts } or { parts, facts } (see
   11), and shown under that view's art (or on its layers, below). Its parts are only Heading { key, text }, Note { key,
   text }, Button { key, label, fires }, Field { key, label, value, kind, fires, arg } and Line (below) (each and if
   work too): text is a string or a number,
   label is text, and fires names an event its circuit subscribes a handler to (Event.Subscribe(Handler)). A Button
   fires it with no arguments on the app's data. A Field is a box to type into: value is what it shows (a string or a
   number, often from the facts), kind is "text", "number" or "date" and arg names a parameter, both written out; Enter
   fires its event with one argument, arg, what was typed: text as a string (at most 200 characters), a
   number as a float, a date as an int, the day (as Day[S] gives). A date Field's value is a day (an int), a day written
   YYYY-MM-DD or "" (none yet); it has a Pick a day button that opens a month to pick from, and a day picked is written
   into it (and fires its event, when it has one). Every handler of that event takes exactly that one parameter, a string,
   a float or an int. A Field may leave
   fires out: it is then a box of a form, and Enter does nothing. A Button may also have with, a list of [ARG, value]
   pairs (at most 16), each value worked out in the screen's scope, so a Button in an each says which row it
   is ([["Item", { "$": "r.id" }]]), and takes, a list of the keys of Fields of its screen (each Field there once, made
   by no each): pressing it fires its event with its with pairs and, for each Field it takes, that Field's arg what was
   typed into it. Every handler of a Button's event takes exactly those parameters, by name (a Button with neither
   fires with none, so its handlers take nothing), and a taken Field's as a string, a float or an int. A Line { key, start,
   end } is one line: start at its start and end at its end, each text or a number (a name and its amount). Heading,
   Note, Line, Button and Field may have on, the id of a layer of that view (an art layer or a copy of a group, not turned),
   written out: the part is drawn on that layer, over its art, instead of under the art. Parts on one layer stack from
   its top in order and shrink to fit it; a layer whose only part is a Button is that Button, and the layer's art is
   how it looks. Heading and Note may have align ("start", "center" or "end") and Note and Line quiet (true: muted
   text), each written out. A Field may have on too: a layer whose only part is a Field is that box to type into, and
   on a layer with other parts it is one line of the stack. Its art is
   null, in from and in your result: its art is its views' layers, which you never change here.
   Pages: a screen may also have shows, { LAYER: condition }, LAYER the id of a layer of that view (an art layer or a
   copy of a group) and the condition one an if takes (a path, not, and, or, eq or has), worked out in the screen's
   scope, its facts included. While the app runs, each layer shows names is drawn when its condition holds and left out
   when it does not; the others are drawn as the view says. So pages are overlapping layers: keep which page is open in
   the app's data, give the screen facts that say it, name each page's layer in shows, and give Buttons that fire
   events whose handlers change it. A condition that fails leaves its layer out. Name only layers the view has.
   Layers that grow: a screen may also have grow, a list of the ids of layers of that view (1 to 64, each once, an art
   layer or a copy of a group, not turned). Each such layer with parts on it is as tall as its parts at their own size
   (each line still shrinks to fit its width), its art stretching with it, and the layers below it move down; the page
   scrolls. Use it for a layer that holds a list (an each), so rows never shrink as the list grows. A layer not in grow
   shrinks its parts to fit its box.
   An instance of a built-in: its circuit, owns, its screens file and its art pack (exp7-art-pack/1, the same pieces as a
   layer's art pack, one for each component and slot its screens draw), from.art null when it has none there. Your result
   always has the whole pack: when from.art is null, make it: a piece for every slot, variant and state of every component
   the built-in draws.
   The composer checks the result: the screens must read as that kind of app's screens file, the circuit must load as the
   app's, with the parts it owns, in the same language version, with no part left out, every screen's facts must call a
   function the circuit has, every Button and Field of an app made from views must fire an event the circuit takes (its
   handlers taking exactly what it sends), and every art
   piece of an instance must pass its check with no slot, variant or state left without one. The person tries it, asks
   for changes or approves it; approving sends it to the atlas repo. Keep checking the app drafts every few seconds while
   one waits on you: a new brief starts a new run (a new id), and an ask whose round is above your result's round waits
   on you. Never copy app drafts into the atlas repo yourself.
9. A section. The person can write the brief for one section of an instance, from its layout. Then section is
   { id, name, part, acts } (otherwise null, and the brief is about the whole instance): id names the section, part is
   that section as from.screens holds it (the view in screens.home.views whose name is id) and acts are the acts its parts
   fire. The brief is about that section: what it shows and what it does. Its logic is the circuit's and the screens'
   part in what its acts reach, so change it wherever it lives (the circuit, the screens file, the art pack) and leave
   every other section as it is. The section's box in the layout is the person's: never change the layout. You write
   the result as for any instance run, the whole circuit, owns, screens file and art pack. An app made from views has no
   sections: its section is always null.
10. Components (an instance of a built-in only). A part in an instance's screens file that draws is { c, key, ... }: c
   names a component, key names the part, and the rest are the component's props. Only these components draw there, and
   each takes only these props:
   Page: height.
   Heading: text, align.
   Note: text, role, ink, drop, step, grow, align.
   LinkRow: act, bold, chevron, height, hoverDate, label, role.
   DateHeading: open, title.
   MiniMonth: act, days, gridTop, month, prefix, risk, sel, strokeToday, today.
   Legend: items.
   Row: amount, cadence, choices, id, layout, name, selected, time.
   DatePicker: days, month, monthTitle, risk, sel, selNote, today, todayNote.
   BackBar: back, backAct, right, rightAct, rightBold.
   Title: text, right, room, align.
   Section: status, text.
   Divider: ink, step, top.
   Field: act, bold, label, placeholder, style, value.
   Choice: act, bold, chevron, height, mark, on, quiet, tag, tagInk, text.
   Every: act, value.
   Toggle: left, leftAct, on, right, rightAct.
   Pair: bold, height, idx, left, leftInk, nameAct, right, rightBold, rightRole, role, toggle, valueAct.
   PrimaryBand: act, enabled, label.
   TimePicker: value.
   FieldDatePicker: days, month, monthTitle, prefix, risk, sel, today.
   HourRow: events, hour.
   AmountRow: act, amount, height, lead, name, sub.
   MonthHeading: title.
   BeforeAfter: label, steps, tint.
   ViewHead: title.
   DateBand: act, label.
   Label: bold, drop, ink, role, step, text.
   MoneyRow: act, amount, amountDrop, drop, gap, height, lead, name, rule, sub, subDrop.
   TotalRow: amount, amountKey, drop, ink, label, role, rule, step.
   FocusFrame: h.
   LiveField: component, h, slots.
   The other components the platform has (Panel, Button, Chip, InputBox, DayCell, DayStep, TableRow, Mark, DateChevron, FocusRing, Gizmo, TopBar, ChromeButton, Avatar, AppsPanel, AppCard) are the ones art pack pieces are made
   for and the platform's own (its top bar, Apps picker and the composer's gizmo): they are not parts, and a screens file
   that names one fails. An app made from views uses none of this step: its parts are only those step 8 names.
   A part with any other prop fails, and the section it is in fails with it; the composer does not offer a result that
   has one. align is where text sits across its part's box: start, center or end (start when a part has none); any other
   value fails the part the same way.
11. Facts. What a screen shows comes from its scope: what the app gives that screen. A one-column screen may also be
   { parts, facts }: facts is exactly { fn, args }, fn names a <computes> or <reads> function of the circuit (Name, or
   Module.Name, such as Budget.Marks) and args gives each of its parameters a value, worked out in the scope as any
   value is ({ "$": "ui.entry" }). The record it gives back joins the scope, so the screen's parts read its fields by
   name. To change what a screen works out from the atlas, change that function in the circuit, or write a new one and
   name it in facts. A function that fails, or gives a record with a name the scope already has, fails the screen alone;
   the composer does not offer a result whose facts call a function the circuit does not have, or call it with other
   args than it takes. An app made from views always has today in its scope: the person's day where they are, an int as
   Day[S] gives ({ "$": "today" }, for facts args, a Button's with or a date Field's value), so its facts never give a
   field named today. A value of its may have fmt, a formatter that takes a day: "day" (2026-12-20), "longday" (Sunday,
   December 20, 2026) or "shortday" (Sun, Dec 20); or one that takes an amount, a number, rounded to the cent: "money"
   (1,234.50), "dollars" ($1,234.50) or "signed" (+1,234.50, a minus below zero). Show every amount through one of these,
   never as the number alone (42.1). Any other value given one fails its part.
12. Planning. When an app has to work out when things happen, or what a routine does to its amounts, its circuit calls
   one of two planners the language has, rather than searching in loops of its own (a call is bounded at 200,000 steps).
   Neither reads nor sets the Atlas. Each is called with [ ] and fails when there is no answer, so call it in a
   <decides> function or an if. Call it in a handler a Button fires and set what it gives in the app's data: facts are
   worked out for every draw. The structs below may have other names; their fields and types are exactly these.
   FindSchedule[Jobs, Free, Seed, Changes] finds when each job happens and which of its choices it takes, and gives
   [string]tuple(int, int): each job's choice (0 is its first) and the slot it starts in. Time is whole slots from 0 (say
   what a slot is, such as 15 minutes, in plan.md). Free is a [string][]int: how much of each resource is free in each
   slot. A choice takes length slots, uses that much of each resource in each of them, and has a rank (0 the best) and a
   miss (0 when it is the one asked for); needs says which choices of another job it goes with, and it comes after that job. A job has
   a window or more, from up to but not including to, ends inside one, and comes after the jobs in after. only fixes its choice, pin
   its start, and was is where it was, to move as little as it can. The same Seed gives the same schedule. Changes is how
   long it looks: 20000 to start with, 100000 at most; more is slower and may be better. It holds the page while it
   looks, and it can miss a schedule there is, so when it fails say none was found, never that none exists:
      need := struct{of:string, choices:[]int}
      choice := struct{rank:int, miss:int, length:int, uses:[string]int, needs:[]need}
      window := struct{from:int, to:int}
      place := struct{choice:int, start:int}
      job := struct{choices:[]choice, after:[]string, windows:[]window, only:?int, pin:?int, was:?place}
      atlas := struct{jobs:[string]job, free:[string][]int, plan:[string]place}
      Plan()<transacts><decides>:void =
        Found := FindSchedule[Atlas.jobs, Atlas.free, 1, 20000]
        var Out:[string]place = map{}
        for (K -> P : Found) { if (set Out[K] = place{choice := P(0), start := P(1)}) {} }
        set Atlas.plan = Out
      PlanPressed.Subscribe(Plan)
   RunPlan[Stocks, Layers, Root] runs a routine and gives tuple([string]float, [string]int): what each stock holds at the
   end and how many times each act ran. An act takes x from the stock from and y from the stock to (below 0 it gives),
   which are two different stocks; with after, it waits for an act written before it in its layer. Of the acts that can
   run, by ("direct", "indirect" or "neutral") and scale (0.0 for none) score which goes first. A stock can't be taken
   below 0: hold a debt as a stock of what is owed, and keep down false (with down true a stock may start at 0 and go
   below it, but only in a layer whose acts have no fixed order). A step is one act or run, the name of a layer before
   it. A layer repeats 1 time or more. When its acts can only go in one order (one act, or each after the one before)
   and one can't be done, the plan fails; otherwise an act that can't be done is left out, or fails the layer when
   atomic is true. Root is the layer to run:
      stock := struct{name:string, start:float, down:logic}
      act := struct{name:string, by:string, scale:float, from:string, to:string, x:float, y:float, after:?string}
      step := struct{act:?act, run:?string}
      layer := struct{name:string, atomic:logic, repeat:int, steps:[]step}
      atlas := struct{stocks:[]stock, layers:[]layer, held:[string]float}
      Run()<transacts><decides>:void =
        Done := RunPlan[Atlas.stocks, Atlas.layers, "Month"]
        set Atlas.held = Done(0)
      RunPressed.Subscribe(Run)
