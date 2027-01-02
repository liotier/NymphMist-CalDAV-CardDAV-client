# Packaging - acceptance

Made on 2027-01-01; nothing is published yet, which takes the owner's word. [The milestone](../spec/10-milestones.md#packaging-before-the-announcement) is that of chapter [8.7](../spec/08-deployment.md#87-releases).

| Criterion | Evidence | State |
|---|---|---|
| Someone who starts from nothing goes to a sign-in by the guide | `test/deploy/with-radicale.sh`: the commands of [`deploy/compose/`](../../../deploy/compose/README.md), in an empty folder, on amd64 and arm64; Firefox signs in on amd64 | Automated, at every change; from the published artefacts on the day of the first release |
| So does someone whose Radicale runs in a container | `test/deploy/alone.sh`, with a Radicale set up by other means, under another name and on another port | The same |
| So does someone who has Radicale and a web server | `test/deploy/caddy.sh`: the five commands of [`deploy/caddy/`](../../../deploy/caddy/README.md), with the archive and the Caddy of Ubuntu. With nginx, the archive holds the files that the integration tests use unchanged, but its installation is not played by a script | The same |
| So does a developer | The [Quickstart](../../../README.md#quickstart) of the front page, which builds from the source until the first release, and the whole of CI | Automated |
| The stack starts from Portainer Community Edition | `test/deploy/portainer.sh` pastes it through the request that the web editor makes. Planned by hand, hence better than asked; what a script does not judge is how clear the page of the guide is | Automated |
| A rebuilt base image leads to a pull request | The three images are pinned by digest, and `.github/dependabot.yml` names both ecosystems. Dependabot reads it on the default branch | Cannot be seen before the work is merged into `main` |
| Releases are reproducible, with a bill of materials (R-SEC-51) | `test/deploy/reproducible.sh` makes the archive again elsewhere, byte for byte; `test/deploy/same-site.sh` compares it with the image | Automated |
| The publication works | `packages.yml`, job "Rehearsal": the images of both architectures, in a registry of its own. The rest of the workflow only runs on a tag | On the day of the first release |

## What the work found

- **The first account was refused with an error 500.** Radicale 3.9.3, told to detect the kind of its password hashes, prepares for bcrypt only if an account has such a hash when it starts. Started without any account, which is what the new stack does, it fails on the first one made later. The stack names bcrypt, and nothing is left to detect.
- **Portainer answers before the stack runs**, and wants a token that it writes in its log before it takes its first administrator. Only the test cares.
- **A cloud session may not push a tag**, only its own branch. The owner makes the tag, which is as it should be for what publishes; the workflow therefore also takes a release made in the browser, and fills it.
- **A tab outlives an update.** The guide said that nobody keeps running an old version for long, which is wrong for a page that stays open all day. It now says what happens, and the version stands beside "Source code".

## What is left

1. **The owner's word** to publish a first candidate, `v0.1.0-rc.1`, as [CONTRIBUTING.md](../../../CONTRIBUTING.md#releasing) says. It makes public a release on GitHub, and an image in its registry.
2. **The visibility of the image**: GitHub may create the package private, whatever the repository is. The job "Use what was published" says so; only the owner can change it, once.
3. **The front page** builds from the source until 0.1.0, a candidate being no "latest", and turns to what is published in the commit that follows it; the three remarks "Until 0.1.0 is released" of the guides go in the commit of that release, since the archive holds them.
