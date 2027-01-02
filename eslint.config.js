// SPDX-License-Identifier: AGPL-3.0-or-later
// SPDX-FileCopyrightText: 2026 NymphMist contributors

import js from '@eslint/js';
import { defineConfig } from 'eslint/config';
import noUnsanitized from 'eslint-plugin-no-unsanitized';
import regexp from 'eslint-plugin-regexp';
import globals from 'globals';
import tseslint from 'typescript-eslint';

// R-SEC-1: no HTML parsing of strings anywhere, whatever their origin.
const HTML_SINK_MESSAGE = 'R-SEC-1: never parse strings as HTML; render through Lit text bindings.';
const htmlSinkProperties = ['innerHTML', 'outerHTML'].map((property) => ({ property, message: HTML_SINK_MESSAGE }));
const htmlSinkSyntax = [
  {
    selector:
      "CallExpression[callee.property.name=/^(?:insertAdjacentHTML|setHTMLUnsafe|parseHTMLUnsafe|createContextualFragment|write|writeln)$/]",
    message: HTML_SINK_MESSAGE,
  },
];
// R-QA-1: the browser is never asked for its name, nor for what it alone has.
const browserNames = ['userAgent', 'userAgentData', 'appName', 'appVersion', 'vendor'].map((property) => ({ object: 'navigator', property, message: 'R-QA-1: look for the function, not for the name of the browser.' }));
const vendorPrefixes = [
  { selector: 'TemplateElement[value.raw=/(?:^|[\\s:;{(])-(?:webkit|moz|ms|o)-/]', message: 'R-QA-1: no vendor prefix in a style sheet.' },
  { selector: 'MemberExpression > Identifier.property[name=/^(?:webkit|moz|ms)[A-Z]/]', message: 'R-QA-1: no function that one engine alone has.' },
];
const unsafeLitDirectives = {
  group: ['lit/directives/unsafe-*', 'lit-html/directives/unsafe-*'],
  message: 'R-SEC-1: unsafe Lit directives are forbidden.',
};
const styleAttributeDirectives = {
  group: ['lit/directives/style-map*', 'lit-html/directives/style-map*'],
  message: 'R-SEC-4: styleMap writes a style attribute, which the CSP blocks; use cssProperty().',
};

export default defineConfig(
  { ignores: ['**/dist/**', '.cache/**', 'coverage/**'] },
  js.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  {
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
  },
  regexp.configs['flat/recommended'],
  noUnsanitized.configs.recommended,
  {
    rules: {
      // R-SEC-22: no super-linear backtracking on untrusted input.
      'regexp/no-super-linear-backtracking': 'error',
      'regexp/no-super-linear-move': 'error',
      'no-restricted-properties': ['error', ...htmlSinkProperties, ...browserNames],
      'no-restricted-syntax': ['error', ...htmlSinkSyntax, ...vendorPrefixes],
      'no-restricted-imports': ['error', { patterns: [unsafeLitDirectives, styleAttributeDirectives] }],
    },
  },
  {
    // R-ARCH-1, R-ARCH-3: the core renders nothing, reaches the platform only
    // through injected services, and holds no module-level mutable state.
    files: ['packages/core/**/*.ts'],
    rules: {
      'no-restricted-globals': [
        'error',
        { name: 'fetch', message: 'R-PROTO-1: use the injected fetch.' },
        { name: 'indexedDB', message: 'R-ARCH-1: use the injected store.' },
        { name: 'caches', message: 'R-ARCH-1: use the injected store.' },
        { name: 'location', message: 'R-EMB-4: the core never reads the page URL.' },
      ],
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            unsafeLitDirectives,
            { group: ['lit', 'lit/*', 'lit-html', 'lit-html/*', 'lit-element', 'lit-element/*'], message: 'R-ARCH-1: the core has no rendering dependency.' },
          ],
        },
      ],
      'no-restricted-syntax': [
        'error',
        ...htmlSinkSyntax,
        ...vendorPrefixes,
        {
          selector: ":matches(Program, Program > ExportNamedDeclaration) > VariableDeclaration[kind!='const']",
          message: 'R-ARCH-3: no module-level mutable state in the core.',
        },
        {
          selector: 'CallExpression[callee.property.name=/^(?:push|unshift|splice|toSpliced|concat|max|min|fromCharCode|fromCodePoint)$/] > SpreadElement',
          message: 'R-SEC-24: each item goes on the stack, which an array as long as the data makes it overflows; use addAll(), reduce() or an array literal.',
        },
      ],
    },
  },
  {
    // R-EMB-4: the page belongs to the host.
    files: ['packages/elements/src/**/*.ts', 'packages/calendar-views/src/**/*.ts'],
    rules: {
      'no-restricted-globals': [
        'error',
        ...['location', 'history', 'navigation'].map((name) => ({ name, message: 'R-EMB-4: the address of the page belongs to its host.' })),
        ...['localStorage', 'sessionStorage', 'indexedDB'].map((name) => ({ name, message: 'R-EMB-5: the session keeps what is to be kept.' })),
      ],
    },
  },
  {
    // R-ARCH-10: the calendar views are a library of their own. They know Lit
    // and nothing of NymphMist; the package's rootDir forbids the relative
    // imports that would leave it.
    files: ['packages/calendar-views/src/**/*.ts', 'packages/calendar-views/demo/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            unsafeLitDirectives,
            styleAttributeDirectives,
            { regex: '^(?!lit(?:/|$)|\\.{1,2}/)', message: 'R-ARCH-10: the calendar views depend on Lit alone.' },
          ],
        },
      ],
    },
  },
  {
    files: ['**/*.js', '**/*.mjs'],
    languageOptions: { globals: globals.node },
  },
);
