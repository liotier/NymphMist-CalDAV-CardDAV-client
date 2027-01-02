# Change log

What changed for those who use NymphMist and for those who host it, the latest version first. Under "To do when updating" stands what an administrator has to do by hand.

Versions are numbered as [Semantic Versioning](https://semver.org/) has it, seen from the administrator's side: until 1.0.0, the second number says that something may have to be done, and the third that nothing has. A version that ends in `-rc.1`, `-rc.2` and so on is a candidate, offered for trial. The version that runs stands beside "Source code", at the bottom of the application.

## 0.1.0 - not released yet

The first version: nothing to compare it with. What it does is on the [front page](README.md#features).

### To do when updating

Nothing: there is no former version. Those who tried the candidate 0.1.0-rc.1 have two things to do:

- Take the configuration of the web server again ([nginx](deploy/nginx/README.md), [Caddy](deploy/caddy/README.md)), or the file of the stack ([containers](deploy/compose/README.md)). Nothing fails without it, but with the new one, pages of the DAV server, such as Radicale's own interface, no longer run with the rights of NymphMist.
- If `NYMPHMIST_VERSION=0.1.0-rc.1` stands among the settings of the stack, remove it: the stack would stay with that candidate.

A tab that was open with the candidate asks for the password once more at its next reload: what the candidate kept there does not say for which server it is, and is not used.
