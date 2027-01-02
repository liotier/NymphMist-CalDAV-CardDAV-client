# Security

NymphMist holds the password of a calendar account in the browser, and shows what other people send. A fault there deserves a report that is not public.

## Report a vulnerability

[Report it in private, on GitHub](https://github.com/liotier/NymphMist-CalDAV-CardDAV-client/security/advisories/new). It takes an account there; only the maintainer of NymphMist and those whom they invite can read it. If that page does not open, [open an issue](https://github.com/liotier/NymphMist-CalDAV-CardDAV-client/issues/new/choose) that says only that you have a matter of security, without any detail, and wait to be told where to send the rest.

Say:

- the version, which stands at the foot of the page, and how it was installed;
- the browser and its version, and the DAV server;
- what the attacker controls - an invitation, a shared calendar, a file to import, another site - and what they obtain;
- how to see it: the smallest event, card or request that shows it, with invented names and a test account.

The report is answered there, the correction is prepared there, and both become public with the version that corrects it. You are named in the advisory, unless you prefer not to be. No delay can be promised, and there is no reward.

## Which versions are corrected

The latest one, by a new version: a published version never changes ([change log](CHANGELOG.md)). Until 0.1.0 is released, the latest candidate.

## What is a vulnerability here

[Chapter 6 of the specification](docs/development/spec/06-security.md) says what NymphMist protects, against whom, and by which means: a fault in one of its requirements is a vulnerability. That covers the application, the elements and the core, the web server configurations of [`deploy/`](deploy/README.md), the archive and the image.

It is none when it takes what already gives the attacker everything: the DAV server itself, which receives the password at each request, the computer or the browser profile of the user, or another site put on the host name of NymphMist against the [deployment guide](deploy/README.md#principles). A fault of Radicale, Baïkal, Caddy or nginx is for those projects, unless our configuration makes it worse.
