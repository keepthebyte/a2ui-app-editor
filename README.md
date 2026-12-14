# App editor for Experience Workspace (A2UI)

Edit a native app's screens in AEM Experience Workspace, next to the website, and send them to the app as
[A2UI](https://a2ui.org) messages.

Content changes reach most apps without an app release. Layout changes usually don't: the layout is built
into the app, so a new layout waits for a release, and older versions stay installed for months. With A2UI the
app ships a **catalog** of its own native components once, and the screen is sent as data: which components,
in which order, with which words and pictures. Authors change the layout and the words here, per cohort.
The app draws them with its own components.

![The editor: cohorts on the left, the phone in the middle, the sections on the right, as cards like Experience Workspace's page editor](docs/editor.png)

- **One screen per cohort.** Each cohort, such as new users, regulars or deal seekers, has its own document.
- **Reuse the website.** A section can point at a block on a web page. Pictures, titles and prices are read
  from that page, so changes on the website reach the app too.
- **Words and layout change separately.** Editing a headline sends one `updateDataModel`. Moving, adding or
  removing a section sends `updateComponents`. Turn on the developer view to see each message.
- **Saved and published like a page.** Screens are ordinary documents on the site. Saving and publishing use
  the author's own Experience Workspace session.
- **Laid out like Experience Workspace's page editor.** Cohorts and content sit in side panels that close
  from their own header; the toolbar holds the back link, phone preview, more actions and Publish, with the
  same Spectrum 2 icons the page editor uses. Apps can't add to the workspace's header bar, so these stay on
  the toolbar.
- **Back to the site's files.** "‹ home" on the toolbar opens the screen's folder in Experience Workspace's
  file browser, saving any edits first. Links stay on the host the editor was opened from: `author.aem.live`
  or `da.live` (`author.aem.live` when it can't tell).

This is a first version, meant as a starting point. The phone draws the screen with a **sample catalog** in
the browser. A real app replaces it with its own renderer (SwiftUI, Jetpack Compose, Flutter) and its own
components.

## Use it

The editor is an [Experience Workspace app](https://www.aem.live/docs/ew/developing/apps-plugins). Open it
for your site:

```
https://author.aem.live/app/keepthebyte/a2ui-app-editor/tools/app-editor?site={org}/{site}
```

To list it on your site's Apps page, add a row to the **apps** sheet in your site's config
(`https://author.aem.live/config#/{org}/{site}/`):

| title | description | path |
|---|---|---|
| App editor | Edit the app's screens per cohort | `https://author.aem.live/app/keepthebyte/a2ui-app-editor/tools/app-editor?site={org}/{site}` |

Or copy `tools/app-editor.html` and `tools/app-editor/` into your site's own code. The editor then works on
the site it is served from, with no `?site=`.

### Reading your web pages

The editor reads a page's blocks from `https://main--{site}--{org}.preview.da.live/{path}.plain.html`. That's the
previewed site, which any origin may read, so the editor works wherever it is hosted. Pictures and links in
the screen keep the site's own `aem.page` URLs. If a page can't be read that way, the editor reads its
source through your session instead, and marks the section "unpublished source".

## Settings

Put an optional sheet at `/app/editor.json` on your site (`?config=/other/path.json` to move it). Without it,
the editor uses one cohort, *Everyone*, and the defaults below. See [`examples/editor.json`](examples/editor.json).

**settings** (key, value)

| key | default | what it does |
|---|---|---|
| `name` | Your app | the app's name, in the editor and on the phone |
| `logo` | (initial letter) | the app bar's logo URL |
| `surface` | `home` | the A2UI surface id |
| `folder` | `/app/home` | where the cohort documents live |
| `publish` | `live` | `live` publishes to aem.live; `preview` stops at aem.page |
| `tabs` | Home, Search, Lists, Account | the tab bar, up to five |
| `catalog` | (sample) | URL of your own catalog module (see below) |
| `store` | (detected) | `da` or `sourcebus` |
| `primary`, `primary-dark`, `accent`, `ink`, `soft`, `background`, `font`, `display-font` | | the sample catalog's theme |

**cohorts** (key, label, rule, color, doc)

`rule` is a note for authors. Matching people to cohorts happens in the app or at the edge, not here.
`doc` defaults to `{folder}/{key}`.

**starter** (cohort, type, heading, text, button, action, source, block, layout, show, count, tone, progress)

The first composition of a cohort that has no document yet. `cohort` is a key, a comma-separated list or `*`.

## The screen document

Each cohort's screen is a document with one block per section, and the author sees key | value rows:

| block | rows |
|---|---|
| `app-hero` | Heading, Text, Button, Action, Source, Block |
| `app-cards` | Heading, Text, Button, Action, Layout (`tabs`, `stack`, `list`), Show (`images`, `rows`), Count, Source, Block |
| `app-banner` | Heading, Text, Button, Action, Tone (`plain`, `accent`, `dark`), Progress (`640/800` or `0.8`) |

**Source** is a page path and **Block** is a block name on that page. Words typed into a section override the
words from the page.

Items are read from the block's rows:
- a row with a picture becomes a card: its heading, text, price, and a label when there is a text cell before it;
- a row of text with a price becomes a line, with a struck-through price as the old price.

## A2UI

The editor builds A2UI v1.0 messages:

```json
{ "version": "1.0", "createSurface": { "surfaceId": "home", "catalogId": "…/catalogs/sample/v1" } }
{ "version": "1.0", "updateComponents": { "surfaceId": "home", "components": [ { "id": "root", "component": "Screen", "children": ["s0", "s1"] }, { "id": "s0", "component": "Hero", "headline": { "@path": "/sections/0/heading" } } ] } }
{ "version": "1.0", "updateDataModel": { "surfaceId": "home", "path": "/", "value": { "sections": [ … ] } } }
```

Your app (or a service in front of it) reads the published document, builds the same messages with
`tools/app-editor/model.js` (`fromDoc`, `resolve`, `messages`), and draws them. A tap comes back as an A2UI
action naming what was tapped, for example `{ "name": "add_to_cart", "context": { "item": "…" } }`.

### Your own catalog

Set `catalog` to the URL of an ES module that exports `catalog`: an A2UI `Catalog` from `@a2ui/web_core`
with these components. The editor sends its `id` in `createSurface`.

| component | properties |
|---|---|
| `Screen` | `children` |
| `Hero` | `headline`, `text`, `button`, `image`, `alt`, `price`, `actionName`, `section` |
| `Tabs`, `Stack`, `List` | `headline`, `text`, `button`, `items`, `actionName`, `section` |
| `Banner` | `headline`, `text`, `button`, `tone`, `progress`, `actionName`, `section` |

Each item has `title`, `text`, `meta`, `image`, `alt`, `price`, `was`, `note`, `label` and `link`.
[`tools/app-editor/catalog.js`](tools/app-editor/catalog.js) is the sample to start from. A native app
implements the same names and properties in its own UI toolkit.

### Versions of the app

A2UI lets the app tell the server which catalogs it supports. A new component goes into a new catalog
version. Older app versions keep receiving screens built only from the components they have. This first
version edits against one catalog and doesn't yet keep one screen per catalog version.

## Develop

```
node dev.mjs {org}/{site} [--port 3000] [--config ./editor.json]
open "http://localhost:3000/tools/app-editor.html?site={org}/{site}&origin=http://localhost:3000"
```

`dev.mjs` serves this repo and passes every other path to the site's aem.page, so you can try a local
`--config` sheet. Outside Experience Workspace the editor isn't signed in, so it shows published screens and lets
you try edits, but it can't save. Test a branch in Experience Workspace with
`https://author.aem.live/app/keepthebyte/a2ui-app-editor/tools/app-editor?ref={branch}&site={org}/{site}`.

No build and no dependencies: plain ES modules. The A2UI renderer (`@a2ui/web_core`, `@a2ui/lit`) loads from
esm.sh.

## License

Apache 2.0
