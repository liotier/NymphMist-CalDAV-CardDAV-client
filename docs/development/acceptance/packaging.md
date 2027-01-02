# Packaging - acceptance

Made on 2027-01-01. The first candidate, [0.1.0-rc.1](https://github.com/liotier/NymphMist-CalDAV-CardDAV-client/releases/tag/v0.1.0-rc.1), was published on 2027-01-02, on the owner's word and by their hand. [The milestone](../spec/10-milestones.md#packaging-before-the-announcement) is that of chapter [8.7](../spec/08-deployment.md#87-releases).

| Criterion | Evidence | State |
|---|---|---|
| Someone who starts from nothing goes to a sign-in by the guide | `test/deploy/with-radicale.sh`: the commands of [`deploy/compose/`](../../../deploy/compose/README.md), in an empty folder, on amd64 and arm64; Firefox signs in on amd64 | Automated, at every change; and [from what was published](https://github.com/liotier/NymphMist-CalDAV-CardDAV-client/actions/runs/53288162223), on 2027-01-02, with the other guides |
| So does someone whose Radicale runs in a container | `test/deploy/alone.sh`, with a Radicale set up by other means, under another name and on another port | The same |
| So does someone who has Radicale and a web server | `test/deploy/caddy.sh`: the five commands of [`deploy/caddy/`](../../../deploy/caddy/README.md), with the archive and the Caddy of Ubuntu. With nginx, the archive holds the files that the integration tests use unchanged, but its installation is not played by a script | The same |
| So does a developer | The [Quickstart](../../../README.md#quickstart) of the front page, which builds from the source until the first release, and the whole of CI | Automated |
| The stack starts from Portainer Community Edition | `test/deploy/portainer.sh` pastes it through the request that the web editor makes. Planned by hand, hence better than asked; what a script does not judge is how clear the page of the guide is | Automated |
| A rebuilt base image leads to a pull request | The three images are pinned by digest, and `.github/dependabot.yml` names both ecosystems. Dependabot reads it on the default branch | Seen on 2027-01-02, minutes after the merge into `main`: [Radicale](https://github.com/liotier/NymphMist-CalDAV-CardDAV-client/pull/9), [Node](https://github.com/liotier/NymphMist-CalDAV-CardDAV-client/pull/5) |
| Releases are reproducible, with a bill of materials (R-SEC-51) | `test/deploy/reproducible.sh` makes the archive again elsewhere, byte for byte; `test/deploy/same-site.sh` compares it with the image | Automated; and on 2027-01-02, the archive of 0.1.0-rc.1, made again from its tag on another machine, had the checksum that was published. With Node.js 26 and its npm 11, all was the same but the wording of `sbom.json` |
| The publication works | `packages.yml`, job "Rehearsal": the images of both architectures, in a registry of its own. The rest of the workflow only runs on a tag | [Passed](https://github.com/liotier/NymphMist-CalDAV-CardDAV-client/actions/runs/53288162223) on 2027-01-02, for 0.1.0-rc.1 |

## What the work found

- **The first account was refused with an error 500.** Radicale 3.9.3, told to detect the kind of its password hashes, prepares for bcrypt only if an account has such a hash when it starts. Started without any account, which is what the new stack does, it fails on the first one made later. The stack names bcrypt, and nothing is left to detect.
- **Portainer answers before the stack runs**, and wants a token that it writes in its log before it takes its first administrator. Only the test cares.
- **A cloud session may not push a tag**, only its own branch. The owner makes the tag, which is as it should be for what publishes; the workflow therefore also takes a release made in the browser, and fills it.
- **A tab outlives an update.** The guide said that nobody keeps running an old version for long, which is wrong for a page that stays open all day. It now says what happens, and the version stands beside "Source code".

- **The first attempt published an empty page.** Requests of Dependabot were merged between the checks of `main` and the release, and [one of them](https://github.com/liotier/NymphMist-CalDAV-CardDAV-client/pull/10) brought a TypeScript that `typescript-eslint` refuses: nothing installed any more. The workflow stopped before publishing anything, which is its purpose; the owner removed the page and the tag, and the name served again. Dependabot now leaves that version alone, and a major version comes by itself.
- **The image was public at once**, although GitHub [may create a package private](https://docs.github.com/en/packages/learn-github-packages/configuring-a-packages-access-control-and-visibility): the job "Use what was published" would have said so.

## What is left

1. **The candidate tried by somebody** other than CI, then the owner's word for 0.1.0, as [CONTRIBUTING.md](../../../CONTRIBUTING.md#releasing) says.
2. **The statement of origin** ([8.7](../spec/08-deployment.md#87-releases)), added after this candidate, runs for the first time with the next tag: what it writes is public and stays, hence no rehearsal. The job "Say where it was made" verifies it as anyone would. Once it has passed, the remarks "from 0.1.0 on" of the guides can go.
3. **The front page** builds from the source until 0.1.0, a candidate being no "latest", and turns to what is published in the commit that follows it; the three remarks "Until 0.1.0 is released" of the guides go in the commit of that release, since the archive holds them. [The page for testers](../../trial.md), whose commands name the candidate, then goes too, or turns to 0.1.0.
