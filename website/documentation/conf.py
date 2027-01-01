# SPDX-License-Identifier: AGPL-3.0-or-later
# SPDX-FileCopyrightText: 2026 NymphMist contributors

"""The documentation site: the Markdown files of the repository, as they are,
in the theme of Read the Docs (ADR 0021).

    sphinx-build -c website/documentation . OUTPUT

The source directory is the root of the repository, so that a link from one
file to another is the same here and on GitHub.
"""

import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
REPOSITORY = 'https://github.com/liotier/NymphMist-CalDAV-CardDAV-client'

project = 'NymphMist'
author = 'NymphMist contributors'
project_copyright = '2026 NymphMist contributors, AGPL-3.0-or-later'
release = json.loads((ROOT / 'package.json').read_text(encoding='utf-8'))['version']
version = release

extensions = ['myst_parser', 'sphinx_rtd_theme']
root_doc = 'docs/guide/index'
include_patterns = [
    'docs/guide/**.md',
    'docs/spec/*.md',
    'docs/decisions/*.md',
    'docs/ns/index.md',
    'docs/translations/README.md',
    'deploy/**.md',
    'packages/elements/README.md',
    'packages/calendar-views/README.md',
    'ACCESSIBILITY.md',
    'CHANGELOG.md',
    'CONTRIBUTING.md',
]
exclude_patterns = ['**/node_modules']

# The anchors that GitHub gives to titles, which the files link to.
myst_heading_anchors = 4
myst_enable_extensions = ['colon_fence']

html_theme = 'sphinx_rtd_theme'
html_title = f'NymphMist {release}'
html_favicon = '../../apps/web/public/favicon.svg'
html_static_path = ['static']
html_css_files = ['nymphmist.css']
html_copy_source = False
html_show_sphinx = False
html_theme_options = {'collapse_navigation': True, 'navigation_depth': 3, 'titles_only': True, 'style_external_links': True}
html_context = {
    'display_github': True,
    'github_user': 'liotier',
    'github_repo': 'NymphMist-CalDAV-CardDAV-client',
    'github_version': 'main',
    'conf_py_path': '/',
}

# The order of the site. It is written here, since GitHub would show it as code
# in the files themselves.
CONTENTS = {
    'docs/guide/index': [
        ('Using it', ['first-steps', 'calendar', 'contacts', 'shortcuts', 'troubleshooting', '../../ACCESSIBILITY']),
        ('Running it', ['../../deploy/README', '../../deploy/caddy/README', '../../deploy/nginx/README', '../../deploy/compose/README', '../../CHANGELOG']),
        ('Taking part', ['../translations/README', '../../packages/elements/README', '../../packages/calendar-views/README', '../../CONTRIBUTING', 'how-it-is-made']),
    ],
    'docs/guide/how-it-is-made': [
        ('Specification', ['../spec/*']),
        ('Decision records', ['../decisions/*']),
        ('XML namespace', ['../ns/index']),
    ],
}


def contents(docname):
    """The tables of contents of a page: in the margin alone for the first page, which has its own links."""
    hidden = ':hidden:\n' if docname == root_doc else ''
    return ''.join(
        f'\n```{{toctree}}\n:caption: {caption}\n:maxdepth: 1\n:glob:\n{hidden}\n' + '\n'.join(pages) + '\n```\n'
        for caption, pages in CONTENTS.get(docname, [])
    )


LINK = re.compile(r'(?<=\]\()(?!https?:|mailto:|#)([^)\s#]+)(#[^)\s]*)?(?=\))')


def complete(app, docname, source):
    """Adds the contents, and sends to GitHub the links to what the site does not hold: code, configurations, records."""
    folder = (ROOT / docname).parent

    def target(match):
        path = (folder / match[1]).resolve()
        name = path.relative_to(ROOT).as_posix()
        if name.removesuffix('.md') in app.env.found_docs or path.suffix in {'.webp', '.png', '.svg'}:
            return match[0]
        if not path.exists():
            raise ValueError(f'{docname}: nothing at {match[1]}')
        return f"{REPOSITORY}/{'tree' if path.is_dir() else 'blob'}/main/{name}{match[2] or ''}"

    source[0] = LINK.sub(target, source[0]) + contents(docname)


def setup(app):
    app.connect('source-read', complete)
    return {'parallel_read_safe': True}
