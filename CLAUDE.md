# For anyone changing this repository (people and coding agents)

This is the app of [Githitosh/event](https://github.com/Githitosh/event) (イベント予定帳): the same reading of
X, the same reading of events, kept inside an app (Capacitor) that works with no connection. The owner's
decisions written in that repository's `AGENTS.md` hold here unchanged; they are repeated below with what
the app adds. Where the two differ, ask the owner: do not pick one.

## How X is read: the owner's decision

The owner decided (2026-11-29) that an account somebody named is read through FxTwitter, and through
vxTwitter when FxTwitter does not answer: for a named account they answer what X itself shows.
`src/lib/readers.mjs` is the only place that asks them.

- Only these two hosts read posts: `api.fxtwitter.com` and `api.vxtwitter.com`. Adding another reader,
  or another outside service of any kind, is the owner's decision, not a coding agent's: ask first.
- The pictures attached to the posts are fetched from X's own picture host `pbs.twimg.com`, only to have
  their letters read on the device: many announcements have their day and place only in the picture.
  They are never shown. A favourite's own picture on X is fetched from the same host too (the owner asked
  for it, 2026-12-02; before, never): once, to keep a small copy of it on the device as the favourite's
  round picture (see "An event on the screen"). Nothing else is fetched there: pictures of posts
  (`https://pbs.twimg.com/media/…`) and accounts' own pictures (`https://pbs.twimg.com/profile_images/…`),
  as `src/lib/readers.mjs` tells them (`picture`, `portrait`).
- Only accounts somebody named are read. Nothing is searched outside the device; there are no search
  suggestions from anybody. (A word typed where an account is added is looked for among what the device
  knows, and for all of X the reader is handed to X's own search page by a link: see "Where an account
  is added" below. The app asks no service to search: X's own search needs X's API, which the owner has
  decided not to use as long as it costs money (2026-12-02: 「有料の限り、使用しない」, 「無料で、可能な限り、進める」),
  and nothing unofficial is ever used for a search.)
- Gently: two reads at a time, half a second apart; a reader that says "too many" rests ten minutes; an
  account read within half an hour is not read again by itself. Do not make it faster.
- What cannot be read is said to be unread and what was read before stays. Nothing is made up.
- These two readers are not X's own API. The owner knows; it is said in the app's terms and in
  `docs/store-review.md`. `src/lib/readers.mjs` is where another way of reading would go, if the owner
  decides on one. X's own API is not that way while it costs money: the owner decided (2026-12-02) that
  it is not used as long as it is paid for, and that the app goes as far as it can with what is free
  (「有料の限り、使用しない」, 「無料で、可能な限り、進める」).

## The app asks nobody else, and is whole without a connection

- Everything the app runs is inside it: `src/index.html`, the one script the build makes from `src/`
  (`www/app.js`), and `src/vendor/tesseract`. No script, font, style or data comes from another site, at
  build time or when the app runs. The Content-Security-Policy in `src/index.html` allows the app's own
  files, the two readers and the picture host only (the picture host for fetching, not for showing:
  nothing is shown from another site's address): when a host is added, it is added there too, on purpose.
  `test/policy.test.mjs` holds this.
- With no connection the app starts, shows what it keeps, and lets the reader correct it: do not make a
  screen that needs the network to open. While the phone says it has no connection, nothing is asked.
- Nothing is read from outside before the reader has agreed to the terms on the first screen.
- The letters in a picture are read on the device (`src/vendor/tesseract`). A picture is never sent to an
  outside service to be read. Pictures are read sparingly (`src/lib/merge.mjs` picturePosts: only posts
  that name no day in words and either talk about an event or say next to nothing; ten posts for an
  account, the owner's number; each once; always, with no switch: the owner's choice, 2026-11-30), and
  what is read off a picture is kept only with a time or a place beside the day, marked as read from a
  picture.
- The pictures of a post that names its day are read too, for the time (the owner asked for it,
  2026-12-02: 「イベントの投稿は、画像貼ってあること多く、画像読み取りで、日時など読んで入力するように
  して」): a post with a picture whose words name a day that is not over, and no time; ten of them for
  an account, beside the ten above; the nearest day first; each once. The picture only adds to the
  post's events what the words leave open (`src/lib/ocr.mjs` picturesSay): the time it gives with its word
  (OPEN, START, 開場, 開演: a time with no word is a timetable's, and is not taken), and the place when
  the words name none and the picture names the day. Whose a picture is, is told before anything is
  taken from it: it names the event's day; or it names no day and the place of one event of the post
  alone; or one event is left that no picture was taken for, and the pictures nobody claimed name no
  other day and no other place, and all say the same time. Anything else adds nothing: an empty answer
  is better than a wrong one (seen on a real post: two days, a flyer for each). What was added is
  marked on the row (「時刻などは画像から」, until the row is corrected by hand), and the words it was
  read from stand under the post's in the memo, short. The terms' risk about misreading says so.
- A picture is read once (the owner, 2026-12-02: 「一度読み取り掲載したものは、更新の時、再度同じ投稿を
  こうしんしなくていい。かなり重くなる。未掲載のものだけ更新するようにして」). Which posts' pictures
  were read is remembered (`S.seen`, four thousand posts), and an update reads only the pictures of
  posts that were not read yet: also after the rules have changed (`RULES`: what was kept of an
  account's words is read anew then, its pictures are not). A picture that could not be had is tried
  again a day later. Everything is read again only when the reader asks for it: the settings have the
  button 「全更新」 (the owner asked for it the same day: 「設定のところに、全更新ボタン作って。そのボタン
  押すと全て改めて更新するようにして」; `refreshAnew` in `src/app/core.mjs`): every favourite now, as far
  back as a first read, and every picture again. Do not make an update read pictures again by itself.
- A flyer's letters are white on photographs and colours, and the three ways a picture was made ready
  read next to nothing of them (seen on real flyers). A fourth way keeps the white letters alone, as
  ink on white, and is read twice as large (`bright`, `LARGER`). A post that names its day is read in
  that way first, and no further once a time with its word was read (`waysFor`, `enoughFor`); any
  other post in all four. It costs time and battery on a phone: do not add a fifth without asking.
  What it cannot read (small letters, letters in colours, a day drawn large) stays unread.
- The public holidays (Japan, the United States) are worked out on the device (`src/lib/holidays.mjs`),
  not fetched: no holiday service, no calendar service.
- Accounts' pictures: a favourite of X has, at first, a small copy of the account's own picture on X,
  fetched once and kept on the device (the owner asked for it, 2026-12-02); else they are drawn from
  their names, or are a photo the reader chose on the device (see "An event on the screen"). Nothing is
  shown from X's address itself.

## Everything is kept on the device

The favourites (as many as the reader keeps: they have no limit, the owner's word, 2026-12-02; a hundred
at most before), what was read, the reader's corrections and notes, and the settings
live on the device and nowhere else; there is no server, no account, no analytics, no advertising, no
tracking. Do not add any.

- They are written through `src/lib/store.mjs` to the phone's own storage (`src/app/native.mjs`:
  Capacitor Preferences and the app's own folder). Not to the web view's `localStorage` / IndexedDB: an
  iPhone may clear those. `test/policy.test.mjs` holds this too.
- A backup is a file the reader writes and puts where they like (`src/lib/backup.mjs`). A file read back
  in is looked at piece by piece: only what has the right shape comes in.
- Reminders are local notifications, made by the phone. No push service. There are two, and the reader
  chooses when each comes, in the settings (the owner asked for it, 2026-12-01): how many days before
  the event's day (the day itself to a week before, `src/lib/reminders.mjs` DAYS_BEFORE) and at what time.

## Google Calendar

An opened event has a link that opens Google Calendar with the event filled in (`src/lib/calendar.mjs`,
the link Google's own guide gives). The owner chose this link over the Calendar API (2026-11-29): the app
loads no script of Google's, signs in nowhere and asks Google nothing. Do not add the API or a sign-in
without asking. What the app adds works on the device alone: it remembers that an event was handed over
(and says when the event has changed since), keeps a list of events to hand over later when the link was
pressed with no connection, and writes calendar files (`src/lib/ics.mjs`).

At the foot of the calendar's screen is a box that hands many events over at once (the owner asked for
it, 2026-12-01: 「まとめてGoogleカレンダーに追加」). A period is chosen (from today to thirty days on,
until the reader chooses), and its events are written as one calendar file, which Google Calendar's own
import reads in at once (on a computer: Settings, Import & export). Under the file's button every event
of the period has its link to Google's page, one by one: that is the way on a phone. What is handed over
is marked, as with the link, and is left out of the next file unless the reader asks for it. The app
still signs in nowhere and asks Google nothing: it does not write into a calendar itself, and it does
not read one (the owner asked about reading and about a sync the same day, and put them aside when told
what they need). Either needs Google's API and a sign-in: the owner's decision, as said above.

## An event on the screen: the owner's choices (2026-11-30)

As on the web page, and to be kept in step with it. Each event has a box of its own: its day as the
heading, with the link to the post on X beside the day (the owner asked for it there, a line above the
row), and under it the row, which says what, when, where and who. Opened, an event shows its memo, under it the
day's other events to be made one with it (below), the link to Google Calendar and the editing, and nothing else: what the row says is not said again, and the
post's picture is not shown. The memo starts as the whole words of the post (`wholeText` in
`src/lib/extract.mjs`, `memoOf` in `src/lib/merge.mjs`) and, for an event read from a picture, the words
read off the picture under them. It can be rewritten by hand like the name or the day, and travels to
Google Calendar and into a calendar file at the top of the event's description (`src/lib/calendar.mjs`
cuts a memo too long for a link's address, and says so). When the name, day, times or place are
corrected by hand, the same words in the memo are corrected with them (`src/lib/memo.mjs`): the row and
the memo must not say different things. It goes one way only: the memo rewritten changes the memo alone,
leaves the row as it was read and does not mark the row as corrected. Only what was really changed is
kept as a correction. What was corrected and what was put away are taken back apart (in the opened
event, and in the list of events changed by hand): a correction made before an event was put away
stays under it. The button that puts an event away stands beside the one that opens the editing, not
among its fields (the owner asked for it there, 2026-12-01): 「非表示」, with a question first.

An event is also put away by sliding its box sideways (the owner asked for it, 2026-12-01: quickly, one
after another, and as putting away, not as deleting; `slideAway` and `putAway` in `src/app/views.mjs`). Let
go past a third of its width, the event is put away at once, with no question and no message (it is
brought back at the foot of today's screen). Let go sooner, it comes back; a slide
is not a press, and may begin on the link or a button of the box; with the keys, Delete on the event's
row does the same. An event of the reader's own is put away like any other, by the button or the slide,
under the key its marks are kept under (`edits`; `rebuild` in `src/app/core.mjs` leaves it out). No button on
an event deletes it: an own event put away is deleted for good in the list of events changed by hand, with a question
first. Do not put a delete button back on the events without asking.

The day is said once (the owner, 2026-12-01). Where the events of one chosen day are listed (today's
strip of days, the calendar), there is no line with the day above the boxes: each event's own bar says
it, in letters as large as a section's heading. Only a day with no event has a line of its own (the day
and "0件") above what is said about it. Above a day's events stands the day at a glance instead (the
owner asked for it): how many events, where (the places by their names, without the prefecture) and
whose (the favourites that announced them). It is made from the events as they are shown, so that a
place corrected by hand, an event put away or a favourite put out of sight is followed there at once:
keep it so, and keep nothing of it apart.

On today's screen the events come first (the owner, 2026-12-01): under the field where an account is
named come the strip of days and the day's events. The numbers (favourites, shows, venues) and the
favourites' chips are the last thing on the screen: above the events they pushed them out of sight as
the favourites grew. Do not put anything that grows with the favourites above the events. After them,
as the very last thing, stands the way to the events changed by hand (「手で直した予定」: the owner had it
moved there from the settings, 2026-12-01; its screen goes back to today's) and, when something was put
away, the button that brings all of it back at once (「非表示をクリア」), so that what was slid away is
cleared where it was slid.

The heading of today's screen is the chosen day's (the owner, 2026-12-01): with another day chosen in
the strip it does not say "today". It says 「今日のイベント」, 「明日のイベント」, 「明後日のイベント」
("Today's events", "Tomorrow's events", "Events in two days") and, for any later day, 「イベント予定」
("Events") and no more. The date above it and the number beside it are the chosen day's too. The tab
「今日」 at the foot goes back to today (the owner, 2026-12-01): pressed, it chooses today's day again,
also when today's screen is the one already open.

Every favourite is in that last list, each with a button that puts its events out of sight or brings
them back (the owner asked for it, 2026-12-01; the button says 「ミュート」 and 「表示」, "Mute" and "Show",
the owner's words for a favourite the same day, and a favourite out of sight is said to be 「ミュート中」; `hidden` on the account, `rebuild` in
`src/app/core.mjs`). A favourite out of sight stays a favourite and is still read; its events are left
out of every list, of the calendar and of the reminders. This is another thing than an event put away
by hand (`edits`), and is taken back by its own button. In that list a favourite out of sight has its
name in white on grey; it is not struck through (the owner, 2026-12-01). The grey is a light one
(`--off`): the darker one stood out too much (the owner, the same day). The favourites' screen has the
same button beside each favourite, under its number of events (the owner asked for it, 2026-12-01):
one press puts its events out of sight or brings them back, with no question asked. There the word
「ミュート」 is a light grey, about the frame's (the owner, 2026-12-01: the list is to be quiet); 「表示」,
which brings a favourite's events back, keeps the colour of a link.

An area has the same button (the owner asked for it, 2026-12-01), which says 「非表示」 and 「表示」 (only
a favourite's says "mute"). On today's screen each area
(prefecture) of the coming events is a chip with the button that puts its events out of sight or brings
them back; it is pressed there, and its name is no link to the search any more. An area out of sight is
kept with the settings (`areasOut`, `rebuild` and `showArea` in `src/app/core.mjs`), stays on today's screen in
white on grey with the button that brings it back, and its events are left out as a favourite's are: of
every list, of the calendar and of the reminders. The sample keeps nothing, so there the areas stay
links to the search.

A favourite's name can be rewritten by the reader, emoji and all (the owner asked for it, 2026-12-01):
on the favourites' screen (the pen beside each) and on the account's own screen. The name written
(`label` on the account, `src/lib/names.mjs`: one line, forty letters as the eye sees them, an emoji never
cut in two) is the one shown everywhere: whatever shows a favourite's name asks `nameOf` / `shownName`
(`src/app/core.mjs`), never `name` itself. The name X gives stays beside it (`name`, read again with
the posts, never written over the reader's), an event is still found by it, and it is had back with
「Xから取得」 (below) or by leaving the name empty.

An event can be written in by hand (the owner asked for it, 2026-12-01): under the calendar is a button
that adds one for the day chosen (pressed, it opens a box with the fields; the bar at the top of that
box closes it again, as the button 「戻る」 under the fields does: the owner asked for it, 2026-12-02,
「1番上のタブのところを押すと閉じるように」), and in its fields whose it is, is chosen among the favourites (or
left open). Today's screen has the same button and fields under the last of the day's events, for the
day chosen in its strip (the owner asked for it there the same day). Such an event is the reader's own (`src/lib/own.mjs`, `S.own`): no post is behind it, it is
not merged with the events read, it is marked 「自分で追加」, and changed by rewriting. It is put away as
any event is, and deleted for good only in the list of events changed by hand (see above; the owner,
2026-12-01). It is with the others everywhere
(the lists, the day at a glance, the search, Google Calendar, the calendar file, the reminders, the
backup), and goes out of sight with its favourite. `src/lib/merge.mjs` is not touched for it: it stays
the web's file.

Whose such an event is, can be typed too (the owner asked for it, 2026-12-01, in place of 「（選ばない）」,
on today's screen and on the calendar's). The field 「アカウント」 is the choice among the favourites,
whose first line is 「新しく入力」, with a field for a name under it; left empty, the event is nobody's.
A name typed becomes an account of the reader's own (`src/lib/own.mjs` newAccount, `whose` in
`src/app/core.mjs`): it is kept among the favourites, is chosen like them
from then on, and is put out of sight, renamed and taken out as they are. It is no account of X. It is
kept under a name of the favourites' shape that nobody types (`me_…`, with `own: true`), and nothing is
ever read for it: `refresh` and `read` in `src/app/core.mjs` leave it out, and it must never reach
`src/lib/readers.mjs`. It has no @name on the screens and no link to X, and is left out of the list of
favourites that is shared. A name typed that a favourite is shown under already (or its @name) is that
favourite, not a new account; a name typed here is never taken for an account of X to be read (that
is what 「@追加」 is for). In the favourites it says 「自分で追加」; its name and its round picture are
changed as any favourite's are (below). Taken out of the favourites, its events stay, as nobody's.

Every favourite's round picture is the reader's to change (the owner asked for it, 2026-12-01: first the
colour of the accounts typed by hand, then the colour of the accounts of X too, and a photo for every
favourite). The pen in the favourites and the button on the account's own screen open one box for every
favourite, 「名前とアイコンを編集」: the name, twelve colours (`hue`, one of `HUES` in `src/lib/own.mjs`; a
chosen colour pressed again is let go, and the colour the name gives is back) and the photo (「写真を選ぶ」,
「写真を外す」). Nothing is kept until the box is saved, and the name is not asked for at once when the
box opens: a phone's keys would stand over the rest. A photo is chosen with the device's own chooser
(or pasted into the box) and stays on the device: it is opened in `src/app/dom.mjs` photoOpen (the one
place where a picture is opened; it is never put on the page as a picture element). A photo just chosen
is fitted into the round frame before it is kept (the owner asked for it, 2026-12-01: its place and its
size): it is drawn into a round frame in the box, moved with a finger and enlarged with two fingers or
with the slider 「拡大」 under it (`fitPhoto` in `src/lib/own.mjs`: up to five times, never past the
photo's edge). While there is a photo the colours are put away. What the frame holds when the box is
saved is drawn 128 dots wide and written as a JPEG in a data: address (photoCut); only that small
picture is kept, so a photo is fitted when it is chosen, not afterwards. The chooser is asked for
through a field of its own each time 「写真を選ぶ」 is pressed, so that it begins afresh (the owner,
2026-12-01: on an iPhone, opened again, it stayed with the photo chosen before); what the chooser
itself shows is the phone's own screen, which the app cannot change. It is kept apart from the favourites (`S.pics`, the piece `pics`: with the bulky pieces,
a file in the app's own folder in the app), goes into a backup, and is shown as the round's own ground
(`round` in `src/app/views.mjs`), where nothing but such an address can stand (`photoOf`). No picture
element is put on a screen and nothing is shown from another site's address: `test/policy.test.mjs` holds this.
The field that opens the chooser has no `capture`: with it the camera would be asked for, which needs a
permission, and a permission is the owner's decision. On an iPhone the chooser may also offer the camera, which needs a line in `ios/App/App/Info.plist`
(NSCameraUsageDescription): it is not there, the iPhone app is not built yet, and the README says so.
The privacy policy says that a photo is read only
when the reader chooses one; the terms name the photo among what is kept, and among the risks.

A favourite of X has, at first, the account's own picture on X as its round picture (the owner asked
for it, 2026-12-02: 「デフォルトのアイコンはXのアイコン」; until then no account's picture was ever
fetched, and the notes said so). Its address comes with the account's posts from the readers (`portrait`
in `src/lib/readers.mjs` lets nothing through but X's picture host for such pictures; an account that has
set no picture has none). `src/app/core.mjs` (`wantFace`, `fetchFaces`) fetches it from `pbs.twimg.com`
once the account is a favourite, one at a time, makes it small as a photo the reader chose is made, and
keeps it on the device (`S.faces`, the piece `faces`, with the bulky pieces; not in a backup: it comes
again with the posts). It is fetched again only when the account has another picture on X, and a day
later when it could not be had. An account that is only looked at is not asked for its picture, nor is
an account of the reader's own. It is shown as the round's own ground, as a photo is: no picture
element, nothing from another site's address (the policy's `img-src` is as it was), and it is there
with no connection. The reader's own photo stands in its place; so does a colour the reader chose (the
letter on that colour: let go again, the account's picture is back). The terms and the privacy policy
say that the icon is fetched and shown, and whose it is; the store's notes say it too. No real
account's picture is in the store's pictures: the accounts there are made up, and have none.

In the box 「名前とアイコンを編集」 of an account of X stands the button 「Xから取得」 (the owner asked for it,
2026-12-02), beside the two that close the box, in the place of the one that had X's name back
(「X の名前に戻す」). Pressed, the account is read again, now (`read` and `keep` in `src/app/core.mjs`, as
「最新の情報に更新」 does: one read, through the readers, of an account the reader named), its picture is
fetched if X has another one (`faceNow`), and the box is set to what X has: the account's name there and
its own picture; the reader's own name, photo and colour are let go. Like all else in the box that is
kept when the box is saved; what was read of the account is kept as it is read. With no connection, or
when the account cannot be read, the box says so (in the box itself: a passing message would stand
behind it) and nothing in it changes. An account of the reader's own has no such button.

Under a day's number of events stand the round pictures of the favourites whose events are on it, small
(the owner asked for it, 2026-12-01: in today's strip of days, and in the month's calendar). Each
favourite once, in the order of the favourites (the reader's first favourite first: see below); three at
most (`dayMarks` in `src/app/views.mjs`, `fewOf` in `src/lib/own.mjs`): when there are more, the first three,
and nothing stands for the others (the owner, 2026-12-02: 「カレンダーの日付の中のアイコンは最大三つまで
表示にして、…はなしにして」; before, two and three dots). Every account of a day is seen large under the
calendar when the day is chosen (below). Do not put the dots back. Like the day at a
glance they are made from the events as they are shown; they say nothing to a screen reader (the day's
own words say how many events it has).

Under the month's calendar stand the round pictures of the day chosen, large (the owner asked for it,
2026-12-02: 「カレンダーの日選択したら、その予定に入っているアカウントのアイコンがカレンダーの下に大きく
（6倍くらい）、並べて表示されるようにして。スマホで…スクロールしなくても、どのアカウントのイベントあるか
見えるようにして」): every account in that day's events, once, in the order of the favourites, six times
the size of the small ones in the days (72 dots), side by side, each with its name under it; more than
fit are reached by moving the row sideways (`faces` in `calendar`, `src/app/views.mjs`; `.dayfaces`). They
stand right under the calendar, above the line about the holidays and the button that adds an event: do
not put anything between the calendar and them. A day pressed, the page moves up just enough when they
would stand below the bar at the foot (a small phone, a browser with its bars). A day with no event has
none; a day gone by has them faint. They are made from the events as they are shown, like the small ones.

The month is turned by a flick sideways on the calendar too (the owner asked for it, 2026-12-02:
「カレンダーは横にフリックしたら次の月や前の月が、表示されるように」): to the left for the month after, to
the right for the month before, as a page is turned. The weeks move with the finger inside the
calendar's frame, and the days' names stay; let go after a fifth of the calendar's width, or after a
quick flick (`monthFlick` in `src/lib/dates.mjs`), the month is turned and the new month's weeks come in
from the side they were drawn from; let go sooner, they go back (`flickMonth` in `src/app/views.mjs`). The
page scrolls up and down as before (`touch-action: pan-y`), a flick is not a press (no day is chosen at
its end, and the day chosen stays the day it was), and the two buttons above the calendar turn the month
as before: they are the way with the keys and for a screen reader. Only the month's calendar is turned
so: today's strip of days is not, and an event's box under the calendar is slid to be put away, as before.

The calendar keeps the days gone by (the owner asked for it, 2026-12-02: an event that is over is not
taken away there, and the days gone by are all faint). In the month, a day that is over has its number
of events and its round pictures as any day has, faint; chosen, its events are listed under it, faint
too, with what was corrected in them, and can still be opened, corrected and put away (an event of the
reader's own that is over can be rewritten, and stays under its day; none is written in for a day gone
by). Only the calendar has them: today's screen, the weekend, the lists, the search, the account's own
screen, the reminders and the calendar files are of what is to come, as before (`S.events`;
`pastEvents` in `src/app/core.mjs` is what is over, made when the calendar asks). They are not kept
without end, on a device with little room: an account's announcements stay for a year after their day
(`PAST_DAYS` in `src/lib/merge.mjs`), four hundred of them at most for an account, the ones longest over
going first (`trimPast`); the reader's own events stay a year too, and when there is no room for a new
one, the one longest over makes room. A correction, an event put away and a calendar mark are kept as
long as their event is. What was let go before this (a day after its day) is not had back.

An event is over when its end has passed, and an event with no end time is an hour long (the owner,
2026-12-03, with a picture of today's screen at 7:40 that still listed what was eaten at 0:30:
「ラーメン食べるとかの投稿、終了時刻書いてない場合に記載され続けるが、長時間食べ続けるのはおかしい。
どのような予定でも、終了時刻ないものは、デフォルトで1時間にして。配信や他の予定も。終了時刻過ぎたら
今日のところには掲載しないで。カレンダーのところでは、時間関係なく今日の日では、文字は薄くせず全て記載
しておいて。日を跨いだら、昨日は薄くしておいて」).

- The length: an hour, whatever the event is: a meal, a stream, a concert (`LENGTH`, `when`, `endOf`,
  `over` in `src/lib/calendar.mjs`): from its start, else the doors, else the only act's own time. With an
  end time written by the reader it ends then. With no time at all, or over several days, it is over
  when its last day is. Google Calendar and a calendar file get an hour too (two hours before; what was
  handed over before has not "changed since": `signature` has no length in it).
- What is over is not among what is to come (`S.events`: `rebuild` in `src/app/core.mjs`): today's screen
  with its heading's number, its strip of days and the day at a glance, the weekend, the lists, the
  search, the account's own screen, the favourites' numbers, the reminders and the calendar files.
- The calendar has it (`pastEvents`): today has all its events, in the order of their times, and
  nothing of today is faint, whatever the hour. A day is faint from the day after on, as before
  (「23:59 夜食」 is yesterday's from midnight on, though its hour is not over yet).
- The screens follow by themselves (`watchTurn` in `src/app/main.mjs`, `nextTurn` in `src/app/core.mjs`): at
  the moment the next event to come is over, and at midnight in Japan, the screen is drawn again, when
  nobody is reading an event or typing, else a little later; and when the app comes back to the front.
- A concert that lasts three hours leaves today's screen an hour after it began, unless the reader
  writes its end time: the owner's word is "whatever the event". The terms' risk (9) says so. Do not
  make the length depend on the kind of event, or bring the two hours back, without asking.

The same event told by several accounts is one event, with all of them in it (the owner, 2026-12-02: the
members of a group, each with an account of their own, announce the group's event; kept as favourites
they stood apart). `addEvent` in `src/lib/merge.mjs` makes one of what is on the same day at the same
place at about the same time, as before, and now also of what is on the same day under the same name of
its own at about the same time, when the posts do not name two different places (`ownName`: a name any
event may have, ライブ, ワンマン, 定期公演 vol.8, 生誕祭, is no reason: a wrong joining is worse than none).
What it does not see as one, the reader makes one by hand (the owner asked for it the same day): in the
opened event, under its memo, the other events of its day are listed, each with a box to tick
(「この予定に統合」); ticked, it is made one with that event, at once. (The owner, 2026-12-02: 「この予定に
統合のボタンは、編集画面開いたら表示ではなく、タブ開いたら、メモの下につけて」. Before, the list stood
among the fields of the editing, and was kept when the editing was saved: do not put it back there.) Its
name, day, times and place stay;
the others' accounts are in it, each with its own words in the memo. It is kept as a mark on the
announcements made one with it (`join` in `edits`: the key of one of the event's own announcements;
`mergeAll` lets them join after everything else has found its place). What was made one is listed in
the same place, ticked, and in the list of events changed by hand (「統合した予定」, 「統合を解除」): unticked or
parted, it is an event of its own again, as it was read. Corrections are kept with the event's own
announcements only; a merged event put away is put away whole; when the event something was made one
with is not there (put away, gone, its favourite out of sight), it stands by itself again. An event of
the reader's own is not made one with others.

What the rules joined (the same place, the same name, a group: below) is parted there too, under the
memo of the opened event (2026-12-02, with the groups): every announcement in an event that is not its
first account's is listed there, ticked, like what was made one by hand. Unticked, it is an event of its own from then on,
whatever the rules would make of it (`apart` in `edits`; `mergeAll` puts it down after the rules have
had their say, and nothing joins it but what is made one with it by hand). It is had back in the list of
events changed by hand (「分けた予定」, 「元に戻す」), and goes into a backup.

The favourites have groups (the owner asked for them, 2026-12-02: 「お気に入りのところで、グループ設定
できるように」; a group has an account of X of its own, which is its main account, and members, who are
favourites too). The button 「グループ設定」 on the favourites' screen (at the right end of the line of the heading
「グループ」: the owner, 2026-12-02, 「グループ設定ボタンは、グループの文字の行の右端につけて」; among the
buttons at the foot before) opens a box: the group's account is
chosen among the favourites, and its members are ticked among the other favourites (`group` on a
member: the name of the group's own account; `groupsOf` in `src/lib/merge.mjs`, `groupsNow` and `setGroups`
in `src/app/core.mjs`, `editGroups` in `src/app/views.mjs`). A member is in one group; a group's own account is
no member. In the favourites
a row says whose member an account is, and how many members a group has. What a group does to the events
(`mergeAll`, `addEvent`):

- The group's own account speaks first, so that its events are the ones the others join.
- What an account of the group announces for the same day at about the same time, naming no other place,
  is the group's event, whatever its words: the group is told to the app beforehand so that the same
  day's announcements are one event.
- Another time of that day, or another place, is the member's own event, and stands by itself (the owner:
  「個別の予定は、個別に表示されるように識別すること」).
- An event the group's own account announced shows all the members, also those who said nothing of it
  (`member` on such an act: shown only, no words in the memo, no announcement of its own to correct).
- A member's event taken for the group's by mistake is parted in the editing, as above.

A favourite out of sight is in no group while it is so, and a group whose own account is out of sight is
none; when the group's own account is taken out of the favourites its members are members of nothing.
Groups go into a backup with the favourites; the list of favourites that is shared does not carry them.
Nothing more is read for a group: every account in it is a favourite the reader named. The terms name the
risk (9: events joined or left apart, members shown who do not appear).

A favourite's group is set by itself (the owner asked for it, 2026-12-02: 「xアカウントにグループ名など
書いてあるので、お気に入り入れると自動でグループ設定されるようにして。後から編集もできるようにして」).
An account's own words about itself (its profile on X) come with its posts from the readers (`about` in
`src/lib/readers.mjs`: the same answers as before, nothing more is asked) and are kept with what was read
of the account (not in a backup: they come again with the posts). `src/lib/groups.mjs` (`guessGroups`)
tells a group and its members from the favourites' names and words, one against another: a member's name
carries its group's whole name beside a name of its own (「花子（グループA）」 beside 「グループA」); or its
words name the group's account (@name); or the group's words are a list of accounts with the member's in
it. A group is found only when its own account is a favourite too: nothing is searched, and no account
is read because another one names it. An empty answer is better than a wrong one: when two accounts say
as much of each other, or an account could be in two groups alike, nothing is set. `autoGroups` in
`src/app/core.mjs` sets it when an account becomes a favourite and whenever a favourite is read, and only
for an account that is in no group: nothing is taken out of a group by itself, what the reader set
stays, and an account the reader took out of its group in 「グループ設定」 is marked (`nogroup`, kept in
a backup) and is not put back. It is the reader's to change afterwards, in that same box. No word on the
screens says that a group was set by itself (no explaining lines, no passing message): the favourites'
rows show whose member an account is. The terms' risk (9) says that accounts may be set as a group by
mistake; the privacy policy names the profile's words among what is kept.

A group is made by the reader too (the owner asked for it, 2026-12-02: 「グループも、Xアカウントだけでなく、
こちらで作れるようにして」): the group's own account need not be an account of X. In the box an account
of the reader's own is chosen like the others (it has no @name there), and the last choice, 「新しく入力」,
makes a group by its name, typed in the field under it (「グループ名」): saved, the name is an account of
the reader's own, kept among the favourites as a name typed for an event
is (`whose` and `setGroups` in `src/app/core.mjs`; a name a favourite is shown under already is that
favourite). Members ticked and no name typed: the box says so, in the box, and stays open (`check` of
`formBox` in `src/app/dom.mjs`). Nothing is read for such a group: it is no account of X. What it does:
its members' announcements for the same day at about the same time, naming no other place, are one
event among themselves (`groupsOf`, `addEvent`); and an event the reader writes in for a group's own
account has the group's members in it (`withOwn` in `src/lib/own.mjs`; so has one written in for a
group's account of X). The group's own account is not put into an event it did not announce, and an
event of the reader's own is still not made one with the events read. Such a group is found by itself
too, by its name alone (`guessGroups`: an account whose name on X carries the group's whole name beside
its own). The button 「グループ設定」 is there as soon as there is a favourite: so is the heading 「グループ」 that
carries it, also before there is a group.

The favourites are in the reader's order, and the groups are listed apart from them (the owner asked for
it, 2026-12-02: 「グループと分けて表示して、お気に入りは表示順変えられるようにして。その順番が、優先して
カレンダーやイベントのアイコンの最初に表示されるように紐付けしておいて」). On the favourites' screen the
groups' own accounts (an account another favourite is a member of) stand in one box, under the heading
「グループ」, and the accounts in a second one under it, under the heading 「アカウント」: the groups above
(the owner, the same day: 「お気に入りは、グループを上にして」); with no group yet the heading 「グループ」 stands alone, with its button, above the accounts
(`listed` in `src/lib/groups.mjs`; in the sample, which has no such button, there is one list and no heading). At the top of that screen, above the groups, stand the way
to add an account (「＋ アカウントを追加」, under the heading) and a small button with three lines and no
word, at the right end of the heading's own line (the owner, the same day: 「三ボタンは、お気に入りと
同じ行の右端にして」)
(the owner asked for it, 2026-12-02: 「アカウントを追加のボタンは、お気に入りグループタブの上において。
増えると下に行ってスクロールする必要が出る並べ替えのボタンも、上において。三のような、線を3本かいた
小さいボタンをつけるだけでいい」; before, both stood at the foot, under the lists: do not put them back
there). That small button (「並べ替え」 to a screen reader)
turns the rows into rows to be put in order: each has three buttons in the place of its others (to the
top, up, down), is no way to the account's screen, and moves among its like (`moved`; `moveAccount` in
`src/app/core.mjs`); pressed again (「完了」 to a screen reader; it is shown as pressed meanwhile) it turns them back, and so does opening another screen. They are buttons, not
a drag: they are sure to work on any phone and with the keys; a row that was moved stays under the
finger where the page can follow it. The order is the order the favourites are kept in (`S.accounts`; a
backup keeps it). It says who stands first where several favourites stand together (`inOrder` in
`src/app/core.mjs`): an event's round pictures and names, the names of the day at a glance, a day's
round pictures in the strip of days and in the calendar, and today's list of the favourites: the
groups' own accounts in the reader's order, then the accounts in theirs (the order of the favourites'
screen, from its top to its foot: keep the two the same). So a group's own account stands before the
accounts in an event. It
is also the order in which the favourites' announcements are put together (`rebuild`): of two wordings
of one event the first favourite's leads, as before; a group's own account still speaks before its
members (`mergeAll`).

The favourites have no limit (the owner, 2026-12-02: 「お気に入りの数制限なしにして。登録したお気に入りの数
つけるだけでいい」; a hundred at most before). The favourites' screen and today's say how many there
are, and no more; nothing says "full" any more: an account is kept, a name typed becomes an account, and
a backup brings every account in. With many favourites reading them all takes longer (two at a time,
half a second apart, as before: do not make it faster), and what is kept grows: in a browser the page's
storage may fill (the line under the top bar says when something could not be kept; the README says
so). A group is looked for only around the account that was read (`guessGroups(…, about)`): every
favourite against every other, each time one is read, would be slow with many.

Where an account is added is the favourites' screen with a box open at its top (the owner asked for
it, 2026-12-02: 「お気に入りのアカウントを追加のボタンを押すと、タブが開くように表示して。つまり、追加の
検索画面の下にはスクロールすると、お気に入りのグループやアカウントが見れるようにして。そうすると確認
しながら検索できる」; before, it was a screen of its own, with no favourites on it). 「＋ アカウントを
追加」 opens the box in its own place, under the heading 「お気に入り」: the fields, and what was found,
stand in it; under it the groups and the accounts are listed as on the favourites' screen, so that what
is added is seen there at once. The bar at the top of the open box (「アカウントを追加」) closes it again,
as the bar of any box that is opened to be used does. It is the same screen under the address of the
adding (`add` hands its fields to `favs` in `src/app/views.mjs`), so that the button at the top bar
(「@追加」), a list shared as a link and a search that is gone back to open it too. Do not make the
adding a screen of its own again without asking.

Where an account is added (the owner asked for it, 2026-12-02: 「アカウント検索は、アカウント名だけで
なく、通常のキーワード検索ができ、検索結果が下に表示されるようにして。検索欄をもう一個つくり、お気に入りに
登録されているものを選ぶと、そのアカウントのグループやグループのアカウントが表示され、表示全てに追加ボタン
が表示され、ボタンを押すとお気に入りに追加されるようにして」). The first field takes an account's name as
before (@name, its address on X, or its name alone), and a word too: what is not written as an account's
name is looked for among what the device knows (`findAccounts` in `src/lib/groups.mjs`, `foundFor` in
`src/app/core.mjs`): the favourites (their names on X, the names the reader gave them, their @names,
their own words, their group's name), and the accounts a favourite's own words name. What is listed
under the fields is what can be added: the accounts that are no favourites yet, each with the button
「追加」 (a favourite is not listed: the owner, the same day, 「お気に入りのものを表示しても意味ない」; one
added from the list just now stays, and says 「登録済み」). X itself is not searched from the app: no
service is asked (above). The owner then asked that what X finds be shown here (「Xから検索してヒットした
アカウントを表示して」): that needs X's own API (a paid key, a sign-in, and somewhere to keep the key),
and the owner decided against it as long as it costs money (2026-12-02: 「有料の限り、使用しない」, 「無料で、可能な限り、進める」):
the app goes as far as it can with what is free, and nothing that is paid for is put into it or
proposed for it. So the button 「X からさがす ↗」 stands
under the first field from the start (the owner: 「はじめからxから探すというボタンは表示しておいて」) and
opens X's own search in the browser, for the word that stands in the field as it is typed, and that is
all the app does for a search of X. Do not put another service's search in its place. A name that turns out to be no account's has what the device knows of the
word listed under the reader's answer. The second field (「お気に入りからさがす」) looks through the
favourites as it is typed in and shows them to be chosen; one chosen, its group, the group's members,
and the accounts its own words and its group's words name are looked up (`relatedTo`, `relatedOf`), and
the ones that are no favourites yet are listed, each with 「追加」. An account listed is read when the reader adds it, not
before: nothing is read because another account names it. Added, it is read with the accounts that are
due, and its group is found as any favourite's is.

The accounts a favourite's posts point to are listed there too (the owner asked for it, 2026-12-02:
「お気に入りから選択して、そのアカウントが所属しているグループユニットのアカウントやそのユニットのメンバーの
アカウントを表示し、その表示されたアカウントの横に追加ボタンを作って簡単に追加できるようにして」; few
profiles name accounts with an @, and little was listed). The answer that brings an account's posts also
tells whose posts it passed on or quoted (their author's @name, name and profile words) and whom its own
posts name with an @: `near` in `src/lib/readers.mjs` (FxTwitter's answer only; the same answers as before,
nothing more is asked, and no account is read for it). It is kept with what was read of the account
(`nearOf` in `src/lib/groups.mjs`: twenty accounts at most, a name and a little of the words of each; not in
a backup: it comes again with the posts). `relatedTo` tells each account listed as the favourite's group
(「グループ」: the favourite says it is of it, by the rules by which groups are set; a favourite that has
members of its own is of none, and one that could be of two alike is told of neither), as a member
(「メンバー」: it says it is of the favourite, or of the favourite's group), or as neither: the group first,
then the members, then the rest, the most pointed to first. A row has the account's name on X when that
is known, its @name, and that word beside it; added, it is a favourite at once under that name. A word
typed in the first field is looked for among these accounts too (`findAccounts`). An account listed is
still read only when the reader adds it. The terms' risk (9) says that an account may be listed that has
nothing to do with the favourite, or be told wrongly as its group or a member; the privacy policy names
these accounts' names and profile words among what is kept.

A group's members, all at once, and X's own search for the account (the owner asked for it, 2026-12-02,
with a picture of a real group: 「xから探すはお気に入りでも実行できるようにして。検索ヒットしなかった時も。
そのアカウント名を検索してユーザー検索できるようにして」, 「グループ名を検索した時、そのグループに所属して
いるメンバ全員を検索ヒットさせ表示して…複数同時に表示させて。クリックしていき、追加をサクサクできるように
して」, 「メンバーがうまく表示できない時があるので、xから検索を押すと、現在検索しているアカウントをxで検索して
ユーザー表示しているところに飛ぶ」). That group's own account passes on nobody's posts and names nobody,
so nothing was listed for it. What was done, with what the device has and nothing more asked:

- A member is told by its name too when the group's name is one name written twice, in full and in short
  (「ほしぞらパレット【ほしパレ】」): the members carry the short one beside their own (「そら【ほしパレ】」;
  `goesBy` in `src/lib/groups.mjs`: the short one has three letters at least, begins as the full one does and
  has its letters in the full one's order). The favourites' groups are set by themselves by this rule too.
- Whoever, in the posts of any other favourite, says it is of the favourite chosen or of its group is
  listed as a member (`relatedTo`): the members pass on and quote one another's posts.
- A favourite's name typed in the first field (its name on X, the name the reader gave it, its @name)
  brings who goes with it: its group's account and that group's members, before the rest (`findAccounts`;
  a favourite found by its own words only brings nobody).
- The list keeps its rows where they are while it is added from (`taken.order` in `src/app/views.mjs`): a row
  must not move under the finger; what is found meanwhile comes after them, until the list is opened anew.
- A name in 【 】 is what members are looked for by (the owner, 2026-12-02: 「メンバーの検索には、【】の
  ところだけ検索して。アカウント名に【】をつけて、その【】にグループの略称をかくことが、そのメンバで共通
  していることが多い」, 「【】付きの検索では、【記載のグループ名】で検索し、一覧表示させて」; `bracketOf` in
  `src/lib/groups.mjs`: 【公式】 and its like say nothing). Whoever the device has seen that carries the
  same 【 】 as the favourite chosen, or as its group, is listed as a member (`relatedTo`); words typed
  with a name in 【 】 are looked for by that name alone (`findAccounts`); and X is searched for
  「【…】」 alone, brackets and all, when the favourite's name on X or the words typed have one.
- 「X からさがす ↗」, with a favourite chosen and nothing typed, opens X's own search for that account's
  name on X (for its 【 】 alone when it has one), where X lists the accounts it finds (`f=user`); the same button stands under what was listed
  and under the line that says nothing was found, for the word or the account that was looked for. It is
  a link, as before: the app asks nobody to search.

The members are looked for further back, and what was met is kept (the owner, 2026-12-02, with a picture
of X's own search listing every member: 「【】付きの検索だけでなく、アカウント名やプロフィールから、同じ
グループを検知して、検索結果にメンバーを、表示して」). Telling a member is not what is missing (its name
in 【 】, its profile's words): who can be listed is who the device has seen, and it sees the accounts
that the favourites' posts point to. So:

- When a favourite is chosen where an account is added, or a favourite is found by its name there, its
  posts, its group's and the posts of that group's members among the favourites are read further back
  (`lookFurther` in `src/app/core.mjs`: five answers each, about a hundred posts), only for the accounts
  they point to: no event and no picture is read from them. Gently: one account at a time, six at
  most, each once a day, not while the favourites are being read, stopped when a reader says "too
  many". Nobody is read but favourites the reader named. (Seen on a real member's posts: the latest
  twenty point to one fellow member, a hundred to three.)
- The accounts a favourite's posts point to are kept as the account is read again (`moreNear` in
  `src/lib/groups.mjs`: forty at most, twenty before; an answer that tells fewer does not take away what
  was met before).

Who is listed is still only who the device has seen: a member that neither the group nor a favourite has
passed on, quoted or named is not known, and X's own list of whom an account follows is not read (that
would be another way of reading: the owner's decision). The button to X is the way then; the README says so.

An event has a time at which it ends (the owner asked for it, 2026-12-02, with the words above: a start
time and an end time). It is written in by hand: in an event of the reader's own, and as a correction of
an event read (`end` in `src/lib/own.mjs`, among the corrections in `src/lib/merge.mjs` and
`src/lib/backup.mjs`); no post is read for it. Under the event's time the row then says when it ends
(「〜21:00」) in the place of 「開始」; Google Calendar and a calendar file get the event from its start to
its end (`when` in `src/lib/calendar.mjs`: an end at or before the start is in the night after; with no
end time it is an hour long: the owner, 2026-12-03, below; two hours before; a run of days is whole days), and the description says it
(「開始 18:30 ／ 終了 21:00」). An event with no end time is told to a calendar as before (`signature`):
what was handed over before has not "changed since". The time the doors open is not asked for in an
event of the reader's own any more (what was written for one before is kept); in the editing of an
event read, its field is there when the event has such a time.

Nothing is said in a passing message when something worked (the owner, 2026-12-01: the black box stood
over the foot of the screen, and the next press had to wait for it; no explaining either). The screen
shows what was done. A passing message is only for what could not be done (a field left empty, a file
that cannot be read, no connection for Google's page, a share that failed) and for a list copied where
nothing else shows it (`toast` in `src/app/views.mjs` and the settings). Do not add one for a success.
A passing message stands on grey, in the screen's own ink (`--said` in `src/index.html`; the owner, 2026-12-01:
nothing on the screens is to have a black ground). Do not give anything a black ground.

The same day the owner had five explaining lines taken out of the screens: under the areas and under the
favourites on today's screen (what "hide" and "mute" do), in the form of an event of the reader's own,
in the box that says no events were found, and at the head of the favourites' screen. Do not put
explaining lines back, or add new ones, without asking.

The settings' parts (the language, the calendar, reminders, the data, about the app) are boxes that are
opened to be used (the owner asked for it, 2026-12-01): closed at first, each with its name on its bar.
Which are open is kept while the app is open, so that a part stays open when the screen is drawn again
after a choice made in it. The field for a reminder's time keeps to its half of the row (on an iPhone
it stood out of the box).

What the app has beside these stays (the owner, 2026-11-30: "the calendar and the two languages as they
are"): the month calendar with its holidays, a holiday named beside an event's day, the two languages,
the marks that an event was handed to a calendar (and has changed since, or waits to be handed over),
reminders, the backup and the calendar file of every event (in the settings).

## A notice changes the event it is about

The owner asked for it (2026-12-02: 「変更のお知らせなどあれば、その投稿から対応させて修正かけて」). A post
that says that something of an event has changed, that it is put off or called off (`noticeIn` in
`src/lib/extract.mjs`: 変更, 訂正, 正しくは, 延期, 振替, 中止) changes the event it is about (`amended` in
`src/lib/merge.mjs`). Seen on real posts: such a notice quotes the announcement.

- Whose it is: the events of the account's own post that it quotes or answers (`re` on a post:
  `src/lib/readers.mjs`; the post quoted comes whole with the same answer and is read as one of the account's
  posts, also when it has moved down the account's page); of several days of that post, the one the
  notice names. With no such post: the account's event on the day the notice names, announced before
  it, when there is one such day. Else nobody's, and nothing changes.
- What it changes is only what it says: the times with their words (a time with no word is none), the
  act's own time (🎤, 出番), the place an event is moved to (会場が…に変更), the day it is moved to
  (正しくは…, …に延期, 振替公演：…; a day on a line about tickets is none). What it changed has the last
  word over the other announcements of the event; what the reader corrected by hand has the last word
  over it. An event moved to another day keeps the reader's corrections (`day0`: the day as first read).
- The event is marked (「変更あり」, 「延期」, 「中止」: `changed`), and the notice's words stand under
  the announcement's in the memo (【変更のお知らせ】). An event called off is marked, not taken away:
  the reader puts it away.
- The notices of an account are kept with what was read of it (`notes`), for what a picture adds later.
- The terms' risks name it (a notice not followed, followed for another event, misread).

## A plan told in passing is an event too

The owner asked for it (2026-12-03, with three posts of the owner's own: 「23:59 夜食（テスト）」,
「0時30分にラーメン（テスト8）」, 「お腹すいた。カップ麺食べる（テスト9）」): 「こんな感じで、時間と予定など
書くだけで、イベントに記入されるようにして。文章読み取り、何かする予定あれば、それをカレンダーに記載する
ようにして」, 「テスト9のように時間がなくても、おおよその時間をつけて、カップ麺食べるという予定が入るように
して。時間はその投稿の日時から推定して。だいたいでよくて、今回なら、0時30分という風に、推測の場合は、
開始と書かず、推測とかいて」, 「このように、時間なしでも、お気に入りアカウントなどの何気ない投稿の予定も
入るようにして」.

A post that announces nothing (as before) may still say what its writer is going to do. Such a plan is
read from the post's words (`plansIn` in `src/lib/extract.mjs`), marked `plan`, and is an event like the
others: in the lists, the calendar, the search, Google Calendar, the calendar files and the reminders.

- Its day: the day written, 明日 / 明後日 / 今日, else the day of the post; the day after, when the time
  it gives was over more than an hour before the post (「0時30分にラーメン」 posted at 23:50).
- Its time: the time written. 7時 written after noon, with 19時 still to come, is 19時; 夜8時 is 20時;
  午後 and pm as everywhere. A time that says until when (23:59まで) is none.
- No time written (the owner: 「時間はその投稿の日時から推定して。だいたいでよくて」): the time is told
  from when the post was written: the next half hour, a quarter of an hour on at least (0:02 → 0:30;
  0:16 → 1:00), not before the part of the day the words name (朝 7時, 昼 12時, 夕方 17時, 夜 19時). It is
  marked `guess`: the row says 「推測」 under the time, in the place of 「開始」 (`ev.guess`; "Guess" in
  English), and a calendar's description says 「推測 00:30」. A start time written by the reader is no
  guess any more. A plan for another day (明日ラーメン食べる) has no time, but for such a word.
- What a plan is: with a time, what stands beside the time, whatever word it is (夜食, ラーメン, 歯医者).
  With no time, a sentence that ends in doing something: the verbs of doing and the things done that
  are listed in `src/lib/extract.mjs`, in the forms that say what is to come (食べる, 食べます,
  食べてくる, 食べよう, 食べに行く, 行ってきます, 散歩する, 配信します, …の予定). So 「眠い」,
  「ありがとうございます」, 「元気出る」 are no plans. Nor is what is over (食べた), only wanted (食べたい),
  asked (食べる？), said to the reader (来てね), a habit (毎日), for some day (今度, 来週, 次は), or hung
  on a reason or a condition (明日早いから寝る, 暇なら行く). The time said of the moment itself (もう3時か)
  is no plan either. A remark that only says the post is a test (「（テスト9）」) is no part of the name.
- An empty answer is better than a wrong one. Nothing is read from a post that looks back, from a
  notice of a change, from a line about tickets or goods (21時からチケ発), from a post of many words
  (120 letters), or from an announcement whose day is not in its words (OPEN / START, タイムテーブル; an
  event named with 決定, 解禁, 詳細: the picture has the day). A post that names an event (ライブ …)
  tells a plan with no time only with a word of now (今から, 行ってきます).
- Each sentence with a time of its own is a plan (「18時 美容院 ⏎ 20時 ごはん」: two; eight at most for a
  post). The second and the later ones are kept under a key of their own (`<post id>_<n>:<day>`:
  `editKey` in `src/lib/merge.mjs`), so that each is corrected and put away by itself. With no time
  written, a post tells one plan.
- A plan is an event of its own (`addEvent`): no rule joins it to the day's other events (the account's
  concert at the same hour, a group's event at about the same time) or to another plan; only the same
  account's plan of the same day under the same name is the same plan, told twice. By hand it is made
  one with another event as any event is. A plan of a group's own account has no members in it.
- The picture of such a post is read as before (a post of few words with a flyer: 「遊びに行く！」), and
  when it gives an event, the plan is let go (`amended`). The words of a picture tell no plan, and a
  picture adds nothing to one (`announcedIn`: the announcements only).
- `RULES` is 9: what was kept of the accounts' words is read anew (their pictures are not).
- The terms' risk (9) names it: a sentence that is no plan read as one, a plan put on another day, a
  guessed time that is not the real one.

Do not widen this without asking: a noun alone with no time (ラーメン) is no plan, and the lists of
words are not every verb (する, ある, なる, 思う): every post would become an event. Seen on the real
posts of two accounts kept for the checks (96 posts): one plan (「今からちょっとだけ配信する」).

## Events are read here

`src/lib/extract.mjs` reads the events from the posts' words, with no outside service. Any kind of account
and event is read (idols, singers, actors, comedians, writers; concerts, plays, talks, signings,
exhibitions): do not narrow it to one genre. Whatever comes from a post or an account's name is shown as
text (`textContent`), and only `https:` links are followed.

The prefecture of a place is told from lists kept here (`src/lib/places.mjs`, `src/lib/towns.mjs`: the
cities of Japan, the wards of Tokyo, places known by a name of their own), written by hand; no outside
service is asked where a place is. An empty answer is better than a wrong one. The reader can choose the
prefecture by hand in the editing. On the screen a prefecture is shown without 都, 府 or 県 (東京, 神奈川;
北海道 as it is; in English by its English name): the owner's choice (2026-11-30). It is kept whole in
what is stored and in the place sent to a calendar.

`src/lib/readers.mjs`, `extract.mjs`, `places.mjs`, `towns.mjs`, `ocr.mjs`, `memo.mjs` and `merge.mjs` are
the same files as in Githitosh/event (`lib/`), letter for letter, and their tests are the web's too (but
for where the files are): a change to how
posts or events are read, merged or corrected is made there too (or there first), and a change made
there is brought here. `calendar.mjs` is the web's with the app's additions (the description in two
languages, and what of an event went into a calendar), marked in its comments. What is read is stored
as the web page stores it (`src/lib/packed.mjs`: each post's words once).

## Two languages, two calendars

Every word the app shows is in `src/lib/i18n.mjs`, in Japanese and in English; `test/i18n.test.mjs` holds
the two to the same words.

The owner's wording (2026-12-01), in both languages, in the app, its terms and its store texts:

- Where things are kept is said plainly and no more: 「この端末に保存されます」 ("kept on this device").
  The app does not say 「どこにも送信されません」 or 「サーバーには送りません」 ("sent nowhere", "not
  sent to a server"), nor words to that effect. (That there is no server is still the rule above: it is
  only not said to the reader as a promise.)
- The disclaimer of the terms (`src/app/legal.mjs`, 10) says that the developer bears no responsibility
  whatsoever for anything (「開発者は、本アプリに関して、いかなることに対しても、一切の責任を負いま
  せん。」: said once, the owner's last word on it, 2026-12-01). Do not soften it, or add exceptions,
  without asking.
- The terms follow the order of X's own Terms of Service (the owner's model; the version effective
  2026-10-09 was read): who may use the app, privacy, the content, using it, the risks and the
  disclaimer, general. Their words are the app's own, not X's. The risks are named one by one (9), and
  of every one of them, as of anything else, the terms say that no responsibility is borne: a risk that
  comes with a new feature is added to that list. Among them, at the owner's word (2026-12-01): changes,
  fixes and updates of the app, bugs and behaviour the developer did not intend, cyberattacks, and leaks
  of personal information; and the user holds the developer responsible for nothing whatsoever to do
  with the app (10). The privacy policy says the same of a leak (its 10) and points to the terms.
- The page that tells how the app works is called 「アプリ」 ("App"), and the button that writes the
  calendar file 「カレンダー書き出し（.ics）」 ("Calendar export (.ics)").
- The button that leaves a form with nothing kept (an event being corrected or written in, a
  favourite's name) says 「戻る」 ("Back"), not 「やめる」. The button at the top that adds an account
  says 「@追加」 ("@ Add"), not 「＋ 追加」: a plus did not say what is added (the owner, 2026-12-01).
- The setting that chooses between Japanese and English is called 「言語」 ("Language"), not
  「ことば」, in the settings and wherever the terms and the notes name it (the owner, 2026-12-01).
- The button that brings back an event put away (in the list of events changed by hand) says 「表示する」 ("Show"), not
  「また表示する」 (the owner, 2026-12-01).
- The screens use the words anybody uses, not a show's (the owner, 2026-12-02: 「開演と書かなくていい。
  開始として、時刻設定では、開始時刻、終了時刻とかいて。会場ではなく、場所でいい。一般的な表現を用いた
  利用にして」): the app is used for any plan, a morning's run as well as a concert. An event's time says
  「開始」 ("Start") under it, not 「開演」; the fields are 「開始時刻」 and 「終了時刻」 ("Start time",
  "End time"), and 「場所」 ("Place"), not 「会場」 ("Venue"); the numbers on today's screen count
  「予定」 and 「場所」, not 「公演」 and 「会場」; a calendar's description says 「アカウント：」, 「開始」,
  「終了」. What a post itself says stays as the post says it (the memo, 「出番」), and the time the doors
  open keeps its own word (「開場」, 「開場時刻」): it is a show's own matter. Do not put the show's words
  back on the screens.
- The first screen's heading is the app's name and no more: 「イベント予定帳」 ("Event Book"), without
  「へようこそ」 ("Welcome to").

How it looks is the web page's look (the owner, 2026-12-01: the app is to look as event/ does). The
styles in `src/index.html` are the same lines as the page's `index.html`, and a change to one is made in
the other. The letters are the device's own (the list of families in `body`): no font is loaded or
carried, so the same lines show in the typeface of the phone or the computer they are read on. A
button's letters are bold (700), and the button that shows an account's events has the grey frame of
the field beside it: a frame let through in part was too faint to see on a phone. No colour is left for
the browser to mix (`color-mix()`): the app runs in Android web views from version 100, which do not
know it and then draw no frame or ground at all; the colours let through in part are written out as
variables, light and dark (`test/policy.test.mjs` holds this).
 Japanese is the first language. The calendar is the reader's choice, not the language's (the owner,
2026-12-01): weeks begin on Monday and Japan's holidays are marked until the reader chooses otherwise in
the settings (Monday or Sunday; Japan, the United States, none: `src/lib/dates.mjs`). There is no "auto"
among the choices, and the three choices of holidays stand in one line; what was kept as 'auto' before
reads as Monday and Japan. The words, the order of a date and the clock (AM and PM) follow the language. The terms and the
privacy policy (`src/app/legal.mjs`) are in both languages too; `docs/terms.html` and `docs/privacy.html`
are written from them by `node scripts/legal-pages.mjs`: run it when the text changes.

## The phone projects: Android first, the iPhone in step

`ios/` and `android/` are Capacitor's projects, kept in the repository. Capacitor and its plugins are the
official packages only (`@capacitor/*`), at exact versions (`package.json`). A plugin from anybody else is
the owner's decision: ask first.

The owner decided (2026-11-30) that Android comes first: the owner has no Mac, so the iPhone app waits.
The two are not to drift apart: what the app does is in `src/` and goes to both (`npx cap sync`); a change
to the Android project that has a counterpart on the iPhone (a permission, a colour, the opening screen,
the version) is made in `ios/` too, and the README says plainly that the iPhone side has not been built.

- Android is built and run on emulators by GitHub Actions on every push
  (`.github/workflows/android.yml`: `tools/check-apk.mjs` looks into the APK, `test/android/smoke.mjs`
  drives the app on Android itself). The debug APK of a run is what the owner puts on a phone.
- `npm run android` (`scripts/android.mjs`) is how the owner sees the app: on a phone on USB when one is
  plugged in, else on an emulator. Its words are for somebody who is not a developer: when something is
  missing it says what, and what to do, in Japanese. Keep it so.
- The Android app asks for no permission but the ones named in `tools/check-apk.mjs`; one more is the
  owner's decision. There is no Google services plugin in the build and no SDK of anybody's in the app.
- A release is signed with the owner's own key, which is never in the repository (`android/app/build.gradle`
  reads where it is from the environment). `npm run android:release` makes what is handed to Google Play:
  on its first run it makes the key on the owner's computer (in the home folder, its password asked for
  and shown nowhere), then a signed app bundle in `release/` (not kept in the repository either). The
  Android workflow runs the same command with a key made for that run, on Linux and on Windows, and
  looks into the bundle (`tools/check-aab.mjs`). A key is never made for the owner anywhere else, and
  never put where others can take it (an artifact, a log, the repository).
- What goes into Play Console beside the bundle is in `store/google-play/`: the listing's words in both
  languages (written by hand, in the owner's wording, within the store's lengths: `test/listing.test.mjs`),
  the icon, the wide picture and the phone's screens (`tools/store-listing.cjs` makes them from the app
  itself, with made-up accounts and the readers stood in for: no real account's post is in a picture,
  and no other company's name in the wide one), the notes for the reviewers, and the answers to the
  store's questions. When a screen or a feature changes, the pictures and the words are made again.

The built app has no `.mjs` file in it: an iPhone's web view runs a module only when it is served as
JavaScript, and Capacitor on iOS does not know that ending. The sources keep `.mjs`; `scripts/build.mjs`
makes one `app.js`. Nor has it a `.gz` file: Android's packer unpacks those and takes the ending off
their names, so the build unpacks the picture engine's data itself. `tools/check-apk.mjs` holds both.

## Before a change is pushed

`npm test` (`node --test test/*.test.mjs`), and `npm run test:e2e` when a screen changed (it needs
Playwright; the readers are stood in for, so it asks nobody). After the push, the Android run in GitHub
Actions is looked at: a change is not done while it is red. Its test on the emulator asks nobody either
(the phone is in flight mode before the app knows an account): keep it so. A change to what is read from a post's words
comes with a post written for the test in `test/extract.test.mjs`. What could only be seen on a phone is
said so in the README ("確かめたこと・まだのこと"), not passed off as seen.
