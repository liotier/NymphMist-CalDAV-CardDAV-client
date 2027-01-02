# 0021 - Website: one page by hand, and the documentation by Sphinx, both on GitHub Pages

- Status: Accepted, as proposed to the owner, who asked for both: "a landing page on Github Pages", and for the documentation "the style of popular readthedocs.io - or should we use that toolset itself ?"
- Date: 2027-01-01

## Context

Those who may want NymphMist run their own servers, but not all of them enjoy reading a repository. They need to see it before they install it, and a manual that looks like one. The documentation exists: some forty Markdown files, which GitHub shows, which cite each other, and which the tests and the code cite.

The same promises hold for the website as for the application: no third party is asked for anything, nothing is counted, and it can be used by everybody (R-SEC-40, R-UX-10).

## Options

For the documentation:

| Option | For | Against |
|---|---|---|
| Markdown on GitHub alone | Nothing to do | No search of its own, no navigation, no manual for users |
| [MkDocs](https://www.mkdocs.org/), with a theme that looks like Read the Docs | Simple, all Markdown | Its [last version](https://pypi.org/project/mkdocs/) is of August 2024; the authors of its best-known theme, which is [in maintenance mode](https://squidfunk.github.io/mkdocs-material/blog/2025/11/05/zensical/), call it unmaintained |
| [Zensical](https://pypi.org/project/zensical/), by the same authors | Its successor | Version 0.1: too young for what should last |
| **[Sphinx](https://www.sphinx-doc.org/) with [MyST](https://myst-parser.readthedocs.io/) and the [theme of Read the Docs](https://sphinx-rtd-theme.readthedocs.io/)** | What most of the sites that the owner likes are made with; maintained; reads our Markdown files where they are; a link that leads nowhere is an error; its search runs in the browser | Python, a second toolchain, for whoever builds the site only |

For its address:

| Option | For | Against |
|---|---|---|
| [readthedocs.org](https://about.readthedocs.com/pricing/) | Free for open source; one version of the manual for each release | [Advertising](https://docs.readthedocs.com/platform/stable/advertising/ethical-advertising.html) on the pages; one more account, and one more party that sees who reads |
| **GitHub Pages** | Beside the landing page, under one address; no other account; nothing added to our pages | One version only, that of `main` |

## Decision

- `website/index.html` is written by hand: one page, white, without script, with pictures taken from the application.
- The documentation is built by Sphinx, with MyST and the theme of Read the Docs, **from the files of the repository, where they are**. They stay readable on GitHub, and nothing is written twice. A link to a file that the site does not hold, such as a configuration, is sent to GitHub by `website/documentation/conf.py`.
- What is for users and what is for development are apart, in the repository as on the site (the owner's request of 1 January 2027): `docs/` is the guide for users, which was missing, and `docs/development/` holds the specification, the decisions and all the rest. On the site, using comes first; hosting, second; development, last, behind one link.
- `npm run website:build` makes the whole site in `website/dist/`. The workflow "Website" builds and tests it at every change, and publishes that of `main`.
- The address that names the preferences kept on a DAV server ([ADR 0019](0019-preferences-as-dead-properties.md)) is on this site, and leads to the page that documents them.
- The pictures are taken by a script, `npm run website:pictures`, in front of a real server that holds the calendars and contacts of a household that does not exist. Nobody's photo is in them.

## Consequences

- Nothing changes in what is deployed by those who host NymphMist: the website is no part of it.
- The Python packages are pinned by hash, as those of the test servers are, and Dependabot proposes their updates.
- When the interface changes in a way that the pictures show, they have to be taken again.
- GitHub sees the addresses of those who visit the site, as it does for the repository.
- If several versions have to be documented one day, a `.readthedocs.yaml` of a few lines is enough to go to readthedocs.org, since the toolset is theirs.
