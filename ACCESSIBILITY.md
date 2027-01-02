# Accessibility of NymphMist

NymphMist is made to be usable by everybody, people with disabilities included. No law obliges us to it: a calendar and an address book are things that everybody needs, and a barrier in them is a defect like any other.

This statement says what was done to that end, and, as plainly, what we do not know. It was written on 1 January 2027, for version 0.1.0-rc.1.

## Tell us what stands in your way

[Open an issue on GitHub](https://github.com/liotier/NymphMist-CalDAV-CardDAV-client/issues/new?template=accessibility.yml). It takes a GitHub account, and the issue is public: leave out the names and the addresses of the people in your calendar. What helps most:

- what you wanted to do, and what happened instead;
- your browser, and the assistive technology that you use, with their versions;
- the version of NymphMist, which stands at the foot of its page.

Your judgement is worth more than our tests. You need not know the standards, nor propose a solution.

NymphMist is run by whoever installed it: if the address, the sign-in or the server is the trouble, they can help, and we cannot.

## What we aim at

The [Web Content Accessibility Guidelines (WCAG) 2.2](https://www.w3.org/TR/WCAG22/), level AA. We do not claim that NymphMist conforms to them: nobody independent has assessed it.

## What was done

- **The keyboard is enough.** Every action can be done without a mouse or a finger, moving an event and drawing the frame of a photo included. What has the focus is always shown, and never hidden behind something else. When a dialog closes or an item is deleted, the focus goes to a sensible place.
- **What happens is said.** Screen readers are told when something was saved, deleted, moved, found or refused. Every button, field and icon has a name.
- **Shortcuts that can be turned off.** One key does what each common button does (`?` shows the list). Whoever dictates to the computer, or often presses a key by mistake, turns them off in the preferences.
- **Large text and narrow screens.** The page holds in 320 pixels, which is a window of 1280 pixels magnified four times, in each of its languages. The grids of the calendar, whose meaning is in their rows and columns, may scroll; the agenda shows the same events as a list.
- **Colours.** The text has the contrast that the guidelines ask for, in the light and in the dark theme. No information is given by colour alone, and the high-contrast modes of the system are respected.
- **No hurry, no surprise.** Nothing blinks; the one thing that turns by itself is the sign of a slow refresh, and it stays still if your system asks for less motion. Nothing that you typed is lost when the session has to be renewed. What deletes asks first, and most changes can be undone.
- **Your language.** The interface speaks eighteen of them.

## How it is checked

- **At every change**, automatically, in Firefox and Chromium: nineteen screens and dialogs, in light and in dark, against the rules of [axe-core](https://github.com/dequelabs/axe-core); every stop of the Tab key; the width of 320 pixels in each language; where the focus goes after each action; which messages a screen reader receives.
- **By listening**, on 25 December 2026 and on 1 January 2027: a script used the application through the keyboard with [Orca](https://orca.gnome.org/) 46.1, the screen reader of GNOME, and Firefox, and wrote down what was spoken. This found silences that no other check had, and they were corrected.

The details are in the [record of these audits](docs/development/acceptance/m8.md#2-accessibility).

## What we do not know

- **Nobody who relies on assistive technology has tested NymphMist.** A script can tell that something is spoken, not whether it makes sense, nor whether it comes at the right moment. This is the greatest limit of our work.
- **Other screen readers** - NVDA, JAWS, VoiceOver, TalkBack - have never been listened to, nor has Orca with Chromium.
- **Voice control, switches, eye tracking and screen magnifiers** have not been tried.
- **Cognitive accessibility** has been thought of, not tested: the words are meant to be simple, and some dialogs remain long.
- **Translations**: most have not been read yet by someone who speaks the language, and how a screen reader pronounces them is unknown.

## What we know to be imperfect

- Screen readers keep single letters for themselves while they read a page. The shortcuts of NymphMist then work only in their focus mode (Orca: Insert+A; NVDA: Insert+Space), and the buttons do the same without it.
- In a month full of events, moving from one to the other by the keyboard takes many keys. The search and the agenda are shorter ways.
- In Firefox, a contact that is longer than the window adds a stop of the Tab key without a name: the pane itself, which the arrow keys then scroll.
- Calendars and contacts come from your server as they were written: a photo has no other description than the name of the contact, and an event in another language is not marked as such.

## If you run NymphMist for others

The link "Accessibility" at the foot of the page leads to this statement. If you publish one of your own, as public bodies must in many countries, [give its address in the settings](deploy/README.md#step-2---configure-the-application).
