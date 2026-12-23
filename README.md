# CNL CKC Demo

A static browser demo of an executable clinical-guideline knowledge base. SWI-Prolog runs in a
web worker. It combines matching recommendations into answers for seven prepared clinical
questions. The page traces each cited contribution back to its source. A network shows the
clinical concepts of the full guideline. You can also ask a question in your own words. A GPT
model writes that reply. Every part of the reply that the knowledge base supplies comes from a
Prolog query that ran in your browser.

The shipped answers are produced at run time. They are not stored UI fixtures.

## What is included

- A bounded SWI-Prolog/WASM query engine. You can cancel a run. The page starts a new worker
  after a failure.
- One deterministic, cited answer. The page assembles it from every matching Prolog solution. It
  holds no separately written summary. If a solution does not have the expected structure, the
  page shows its source passage word for word.
- A facts row under each answer statement. It shows what the knowledge base marks on the
  statement: the grade of its recommendation in the guideline's own labels, its qualifiers such
  as `carefully`, the option it prefers, and its time bounds and orderings. A Prolog goal reads
  these marks when the answer is ready. The answer lists that goal with the engine's solutions.
- A line under each answer that states the conditions under which the guideline's
  recommendations do not apply. Open it to read each condition and the sentences that state it.
- Superseded statements, struck through, each with the date and the law that superseded it. They
  show under the answer that holds them, in the document list and in the network, and the chat can
  cite them.
- One evaluation date for the whole page. Answers, annotations, proofs and chat queries all use
  it. The date is a premise of the run. With an earlier date, a superseded statement can derive.
- A six-step evidence ladder: live proof, compiled clause, controlled sentence,
  coverage region, aligned source passage, and physical guideline PDF page.
- Explicit projection-loss and `unreviewed` disclosures.
- An interactive network of the clinical concepts in the whole guideline. Each line is a
  relationship that one or more rules state, such as `acute pain` — `should not consider` →
  `opioid therapy`. The line's style names the kind of document that states it:
  recommendation, implementation note, or supporting text.
- Network views for one pain type, one concept, one rule, the full guideline, and the
  conditions under which the recommendations do not apply. Each relationship is also a list
  item and a table row, with the controlled sentence that states it.
- A trace. It opens the network at the rules behind one source of an answer. The rules come from
  the proof that the page just ran.
- A list of every compiled guideline document. Each document opens its source passage and its page
  in the guideline PDF.
- A chat. The model writes Prolog goals. The page runs each goal read-only in its own engine.
  Every part of an answer names its source. **KB** marks a query that ran. The card of that query
  shows the goal and the engine's solutions. **Web** marks a page that the turn's search
  returned. **Model** marks the model's own knowledge. A claimed source that this
  conversation's record does not hold shows as **Unverified**.
- Light and dark themes, responsive layouts and local fonts. Relative asset paths let you host
  the page in a subdirectory.
- An English and Japanese interface. The header toggle switches the interface
  language. The knowledge base does not translate: questions, controlled sentences,
  Prolog answers, document identifiers, and the guideline text stay in English.

## Important limits

- **Do not use this demo to make clinical decisions.** It gives no medical
  advice.
- Every compiled document is labelled `unreviewed`; no human adjudication is
  recorded.
- The seven questions are prepared examples.
- The conditions that the exclusion line lists are the ones the guideline states. If none of them
  fits a patient, that is no proof that the patient belongs to the population of the guideline.
- The network colours its concepts by clinical category. The knowledge base states no categories.
  Two AI coders assigned them for this demo.
- The facts rows appear shortly after the answer is complete, together with the "Prolog goal
  behind these annotations" disclosure. If the page cannot show the annotations of a document, a
  note under the answer says so. If that disclosure shows without such a note, a statement with no
  facts row has no qualifier, preference or time bound in the knowledge base. A grade shows only
  on the first statement of each run of statements from the same documents.
- A **KB** tag shows that the cited query ran, not that the sentence restates its
  result. The wording is the model's. Compare the sentence with the solutions in the
  query's card.
- Model and web answers are not checked against the knowledge base.
- The chat sends your message to OpenAI through a bridge on your computer. It needs the
  `codex` CLI and a ChatGPT login.
- The controlled language is a projection of the guideline text. The evidence ladder shows what
  the projection kept, changed or omitted.

Source: CDC. The Centers for Disease Control and Prevention developed the source
material, which is available on the agency website at no charge. Use does not
imply endorsement by CDC, the Department of Health and Human Services, or the
United States Government.

## Prerequisites

- Node.js 26. pnpm downloads the pinned Node 26 runtime and runs every script on it.
- pnpm 10 or later. pnpm reads the version that `package.json` pins, then downloads and runs
  that version. To install pnpm, see <https://pnpm.io/installation>.
- `chromiumfish` for some browser checks, for example `pnpm smoke` and `pnpm browser:check`.
  Install it with `pnpm add -g chromiumfish`. If pnpm reports that its global bin directory is
  not in `PATH`, run `pnpm setup`, open a new shell, and install it again. To use a copy in a
  different location, set `CHROMIUMFISH_DIR` to its package directory.
- The headless Chromium of Playwright for the other browser checks, for example
  `pnpm network:check`. Install the dependencies of the demo first. Then run this command:

  ```sh
  PLAYWRIGHT_BROWSERS_PATH=node_modules/.cache/ms-playwright pnpm exec playwright install chromium-headless-shell
  ```

## Run locally

```sh
pnpm install --frozen-lockfile
pnpm kb:build
pnpm dev
```

1. Open the URL that Vite prints.
2. Wait until the engine reports ready.
3. Select a question. Then select **Run**.
4. Select a numbered citation to inspect its proof and its source.
5. Select **Find in graph** to open the network at the proof of that source.

To start without an answer, select **Explore the network** in the Graph section. The network
loads only when you select one of these controls.

To evaluate the knowledge base for a date, enter it in **Evaluation date** before you select
**Run**. Leave the field empty for no evaluation date. One example is the question "How should
clinicians treat opioid use disorder?". The knowledge base records three statements about
that treatment as superseded on 29 December 2022. With a date before that day, the page derives
them under their own heading. With that day, a later date or no date, it shows them struck
through.

To read one guideline document without a question, select **Browse every document**.

Each statement shows its facts row: **Qualifier**, **Grade**, **Preferred** and **Time**. The
grade shows on the first statement from each source document. If the annotations from a source
document cannot be shown, a note under the answer says so. Open **Prolog goal behind these
annotations** to read the goal and the engine's solutions.

### Chat

The chat sends your message to a GPT model through a local bridge. The bridge runs the
`codex` CLI under its own home directory, so your personal Codex settings stay out of the
chat. Every Prolog goal that the model writes runs in the page's engine, read-only.

1. Log in once under the chat's home directory:

   ```sh
   mkdir -p ~/.config/cnl-ckc-demo/codex
   CODEX_HOME=~/.config/cnl-ckc-demo/codex codex login
   ```

2. Start the bridge in one terminal. Start the demo in a second terminal:

   ```sh
   pnpm chat:dev
   pnpm dev
   ```

3. Type a question in **Your question**.
4. Select **Send**.
5. Select a **KB** tag to open the query's card.

Without the bridge, the chat reports that the bridge did not respond. The prepared
questions still work.

For a production build:

```sh
pnpm build
pnpm preview
```

## Knowledge base

The knowledge base comes from a release of
[cnl-ckc](https://github.com/eturkes/cnl-ckc) on GitHub. `kb/` holds the release archive, its
checksum file and `kb/release.json`, which names the release. `vendor/cnl-ckc/` holds the
cnl-ckc specification sources and test fixtures at the commit of that release.

To take a new release, run this command with the release tag:

```sh
pnpm kb:fetch kb-2026-10-29-rc.1
```

The command checks the archive against the checksum file of the release and against the
digest that GitHub records, before it writes a file. `pnpm kb:build` refuses an archive that
`kb/release.json` does not name. `pnpm kb:fetch --verify` downloads the named release again and
compares each file with the files in `kb/` and `vendor/cnl-ckc/`.

## Verification

The gate builds the knowledge-base assets from the vendored release. Then it checks those assets,
the engine boundaries, the copy, the contrast, the presentation, the formatting, the lint rules,
the types, the tests and the production bundle:

```sh
pnpm gate
```

The gate writes each step and its result to `.gate-ledger.tsv`. If a step fails, classify the
failure with `pnpm gate:classify product`, `gate`, `flake` or `planted` before you run the gate
again. Until you do, `pnpm gate` stops before its first step.

With `pnpm chat:dev` and `pnpm dev` running, `pnpm chat:live` checks the chat path in a real
browser. `pnpm chat:probe` reports the source labels the model earns on six fixed questions.
Both spend turns on your ChatGPT plan, so no gate runs them. The gate checks the bridge against
a scripted model instead.

The release check runs the gate first. Then it builds the knowledge base twice and compares the
bytes. It drives the production build in a real browser: live answers, the network, cancellation
and the page without a connection. Last, it downloads the knowledge-base release again:

```sh
pnpm release:check
```

The generated runtime files are in `kb/generated/`. Git ignores them. `pnpm kb:reproduce` builds
the tree twice and requires the two manifests to be identical.

[The claim registry](docs/claims.md) lists every durable claim that this repository makes, beside
the command that derives it again. Read a row as a promise and its receipt. If no command derives a
claim again, its row says so.

## Static deployment

The prepared questions need no server-side runtime. Publish `dist/` at any static path. Vite
emits relative URLs. The chat needs the local bridge in `server/`. The bridge runs under
`pnpm chat:dev`. This repository does not deploy it. The CI workflow runs the gate on every push
to `main` and on every pull request. It publishes nothing.

SWI-Prolog/WASM generates JavaScript functions. The app starts a module worker. If your static
host sets CSP headers, start with a policy equivalent to this one:

```text
default-src 'self'; script-src 'self' 'unsafe-eval' 'wasm-unsafe-eval'; worker-src 'self'; connect-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'
```

Validate the exact policy on the host that you choose. This repository adds no CSP meta tag,
because the headers of the deployment are the authoritative boundary.

## Licences

The demo is Apache-2.0 WITH LLVM-exception. `vendor/cnl-ckc/` holds files of cnl-ckc,
which keep their own licence: Apache-2.0 WITH LLVM-exception, with the licence and notice
files in that directory. Atkinson Hyperlegible Next, Atkinson Hyperlegible Mono, Literata, and
BIZ UDPGothic are included under the SIL Open Font License 1.1; their licence texts are
served from `public/licenses/`.

The build bundles third-party JavaScript and removes its licence comments. Each build therefore
writes `licenses/third-party.txt`. That file holds the licence file of each bundled package. The build fails when a bundled package is missing from that file.
