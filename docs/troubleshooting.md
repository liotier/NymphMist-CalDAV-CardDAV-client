# When something goes wrong

NymphMist says what it knows of a failure, and "Details" holds what an administrator needs.

## "This browser is too old"

NymphMist needs Firefox 153, Chrome or Edge 144, or a later version. Update the browser; where your organisation decides on it, tell them what "Details" says. Safari has the functions in question since 27.3, but NymphMist has not been tested in it.

## "User name or password incorrect"

These are the credentials of your calendar server, not of another service. With Radicale, they are in its `htpasswd` file.

## "No calendar or contact service was found at this address"

The web server answers, but not with a DAV server. Check that `/dav/` leads to it: see [the checks](../deploy/README.md) of the deployment guide. In the meantime, "Advanced" in the sign-in form takes the address of your account, such as `/dav/alice/`.

## "The server cannot be reached"

The network, the name or the certificate: a browser does not tell which. Open the address of the server in another tab to learn more.

## "The server is reachable but refuses requests from this application"

NymphMist and the server are on two different hosts, and the server does not allow it. The simplest remedy is [one host for both](../deploy/README.md).

## A change made on my telephone does not appear

"Refresh" asks the server at once. If nothing comes, the telephone has not sent it yet: start the synchronisation there. DAVx5 does so every few hours unless it is told otherwise.

## A calendar is missing

Look at the list beside the calendar: it may not be ticked. Those that hold only tasks are listed apart, and not shown.

## Reminders do not come

They need the page to be open. For notifications of the system, the browser must allow them for this site.

## After an update, the page looks the same

A tab keeps the version with which it was opened. Reload it: the version stands at the foot of the page.

## Report a problem

[On GitHub](https://github.com/liotier/NymphMist-CalDAV-CardDAV-client/issues), with the version, your browser and your server. The issue is public: leave out the names, addresses and telephone numbers of your contacts. For a matter of security, say only that you have one, and wait to be told where to send the details.
