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
- The pictures attached to the posts are loaded from X's own picture host `pbs.twimg.com`: many
  announcements have their day and place only in the picture. Only pictures of posts
  (`https://pbs.twimg.com/media/…`), never profile pictures.
- Only accounts somebody named are read. Nothing is searched; there are no search suggestions.
- Gently: two reads at a time, half a second apart; a reader that says "too many" rests ten minutes; an
  account read within half an hour is not read again by itself. Do not make it faster.
- What cannot be read is said to be unread and what was read before stays. Nothing is made up.
- These two readers are not X's own API. The owner knows; it is said in the app's terms and in
  `docs/store-review.md`. `src/lib/readers.mjs` is where another way of reading would go, if the owner
  decides on one.

## The app asks nobody else, and is whole without a connection

- Everything the app runs is inside it: `src/index.html`, the one script the build makes from `src/`
  (`www/app.js`), and `src/vendor/tesseract`. No script, font, style or data comes from another site, at
  build time or when the app runs. The Content-Security-Policy in `src/index.html` allows the app's own
  files, the two readers and the picture host only: when a host is added, it is added there too, on
  purpose. `test/policy.test.mjs` holds this.
- With no connection the app starts, shows what it keeps, and lets the reader correct it: do not make a
  screen that needs the network to open. While the phone says it has no connection, nothing is asked.
- Nothing is read from outside before the reader has agreed to the terms on the first screen.
- The letters in a picture are read on the device (`src/vendor/tesseract`). A picture is never sent to an
  outside service to be read. Pictures are read sparingly (`src/lib/merge.mjs` picturePosts: ten posts for
  an account, the owner's number; each once).
- The public holidays (Japan, the United States) are worked out on the device (`src/lib/holidays.mjs`),
  not fetched: no holiday service, no calendar service.
- Accounts' pictures are drawn from their names, not fetched from X.

## Everything is kept on the device

The favourites (a hundred at most), what was read, the reader's corrections and notes, and the settings
live on the device and nowhere else; there is no server, no account, no analytics, no advertising, no
tracking. Do not add any.

- They are written through `src/lib/store.mjs` to the phone's own storage (`src/app/native.mjs`:
  Capacitor Preferences and the app's own folder). Not to the web view's `localStorage` / IndexedDB: an
  iPhone may clear those. `test/policy.test.mjs` holds this too.
- A backup is a file the reader writes and puts where they like (`src/lib/backup.mjs`). A file read back
  in is looked at piece by piece: only what has the right shape comes in.
- Reminders are local notifications, made by the phone. No push service.

## Google Calendar

An opened event has a link that opens Google Calendar with the event filled in (`src/lib/calendar.mjs`,
the link Google's own guide gives). The owner chose this link over the Calendar API (2026-11-29): the app
loads no script of Google's, signs in nowhere and asks Google nothing. Do not add the API or a sign-in
without asking. What the app adds works on the device alone: it remembers that an event was handed over
(and says when the event has changed since), keeps a list of events to hand over later when the link was
pressed with no connection, and writes calendar files (`src/lib/ics.mjs`).

## Events are read here

`src/lib/extract.mjs` reads the events from the posts' words, with no outside service. Any kind of account
and event is read (idols, singers, actors, comedians, writers; concerts, plays, talks, signings,
exhibitions): do not narrow it to one genre. Whatever comes from a post or an account's name is shown as
text (`textContent`), and only `https:` links are followed.

`src/lib/readers.mjs`, `extract.mjs`, `places.mjs` and `ocr.mjs` are the same files as in Githitosh/event:
a change to how posts or events are read is made there too (or there first). `merge.mjs` and
`calendar.mjs` have the app's additions (a price and a note among the corrections, what was read kept
beside a correction, the description in two languages), marked in their comments.

## Two languages, two calendars

Every word the app shows is in `src/lib/i18n.mjs`, in Japanese and in English; `test/i18n.test.mjs` holds
the two to the same words. Japanese is the first language. With Japanese the calendar is Japan's, with
English the United States' (`src/lib/dates.mjs`), unless the reader chose otherwise. The terms and the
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
  reads where it is from the environment).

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
