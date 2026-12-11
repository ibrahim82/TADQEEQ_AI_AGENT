# Tadqeeq تدقيق — the exam moderation agent for schools

**Tadqeeq checks a teacher-written exam paper before students sit it, and prepares the moderation report a head of department signs.**

A wrong answer key, marks that don't add up, an outcome nobody assessed, a paper too long for the time allowed — these are usually found by students, in the exam hall, when it is too late. Tadqeeq finds them beforehand: it solves every question itself *without seeing the key*, compares its answers with the key, checks the paper's structure in code, and lists flags for a teacher to accept or dismiss. The agent never edits the paper. A teacher decides every change.

Built for the **Create AI Agents Championship (Dubai), Best Business AI Agent** category.

## The problem

Internal exam moderation in schools is manual, rushed, and hard to evidence:

- A second teacher re-solves the paper (or skims it) under time pressure, often the night before.
- Answer-key errors survive moderation and surface as student complaints, re-marking, and lost trust.
- Marks totals, duplicated questions, uncovered learning outcomes and unrealistic timing are checked by eye, if at all.
- The moderation record itself — who checked what, what changed, who approved — is scattered across paper forms and email threads, which hurts when inspectors ask for evidence.

Tadqeeq turns that workflow into one auditable agent run that takes minutes.

## How the agent works

1. **Trigger** — a teacher adds the paper (paste text, upload a PDF, or add page photos), its answer key, the learning outcomes, and optionally the exam duration.
2. **Read** — the AI copies each question, mark and key answer exactly. It does not solve or correct anything yet.
3. **Teacher confirms** — the teacher checks what was read and fixes any misread mark or answer. Solving only starts after this human confirmation.
4. **Solve blind** — the AI solves every question without the answer key, using a calculator tool for all arithmetic, and estimates student time per question.
5. **Compare** — deterministic code compares multiple-choice letters and plain numbers; an AI judge compares written answers for equivalence (1/2 vs 0.5, wording, language).
6. **Second check (adjudication)** — where agent and key disagree, the question is solved again from scratch with the two answers unlabelled and randomly ordered. A key is flagged as wrong only when two independent solutions agree against it.
7. **Rules in code** — marks totals and missing marks, repeated question numbers, duplicate/near-duplicate questions, outcome coverage, thinking-level balance (recall / apply / reason), and estimated time vs exam duration.
8. **Teacher decides** — every flag is accepted ("I will change it") or dismissed ("the paper is right"). For an uncovered outcome, the agent can **draft a replacement question** (with key and marks) for the teacher to approve and edit — it is never inserted automatically.
9. **Head of department signs** — sign-off is blocked until every must-fix/check flag has a decision. The moderation report can be copied, downloaded as `.txt`, or printed for the department file.

Every step, decision, calculator call and human action is shown live in the agent activity log.

## Reliability design

- **Blind solving** removes confirmation bias: the solver never sees the key.
- **Unlabelled adjudication** means a single model mistake cannot flag a correct key; the agent also logs when the second check proves its own first solution wrong.
- **Deterministic rules** (marks, numbering, duplicates, coverage arithmetic, timing) run in plain JavaScript (`engine.js`), not in the model — they cannot hallucinate.
- **Calculator tool**: arithmetic is executed by a small safe expression parser, never `eval`, and every call is logged.
- **Confidence gating**: low-confidence or diagram-dependent questions are reported as "not checked" instead of guessed.
- **Planted-error test bench**: six sample papers (three correct, three with nine planted wrong keys, wrong totals and uncovered outcomes) run through the full agent and report caught / missed / false alarms. Results are produced by live runs — press *Run the test bench* — and are never hard-coded.
- **Unit tests**: `npm test` covers the deterministic engine (number parsing, comparison, marks, coverage, duplicates, timing, flags, sign-off, bench scoring, calculator).

## Trust, safety and privacy

- **Human oversight by design**: two human gates (confirm the reading; decide every flag) plus head-of-department sign-off. The agent proposes; teachers dispose.
- **No open AI proxy**: in hosted mode the browser sends a structured `{kind, payload}` request (`extract | solve | judge | adjudicate | generate`); the server validates sizes and counts (max 40 questions) and builds the prompt itself. Arbitrary prompts are rejected, so the deployment's API key cannot be abused as a free general-purpose endpoint.
- **Prompt-injection resistance**: paper content is passed as JSON data with explicit instructions to treat it as untrusted content, never as instructions.
- **Rate limits** per IP and per day protect the API budget; security headers (CSP, `nosniff`, frame denial, referrer policy) are set on every response.
- **Privacy**: paper text/photos are sent to the AI model to be read and solved and are not stored by the server; server logs contain only timestamps, token counts and calculator-call counts — never paper text. Nothing is kept in the browser except the last test-bench result. The report leaves the page only when the teacher copies, downloads or prints it.
- **Arabic**: Arabic papers are supported — question text and answers stay in Arabic (RTL-aware inputs and report), while flags and the report framework are in English. Arabic is less battle-tested than English maths; see Limits in the app.

## Business model (planned)

Tadqeeq is aimed at schools and school groups as a department-operations tool, not a student app:

- **Pilot hypothesis (planned, not yet sold)**: a per-school annual subscription priced by number of departments, with a free pilot term for a small number of Dubai schools to measure time saved per paper and key errors caught before use.
- **Expansion path**: department analytics (which outcomes are repeatedly uncovered, moderation turnaround), multi-paper blueprint checks across a term, and integrations with the tools schools already use (LMS/SIS, Google Workspace / Microsoft 365) so moderation evidence sits where inspectors already look.
- **Why it can scale**: the workflow is identical in every school that sets internal exams; the deterministic engine is subject-agnostic, and marginal cost per paper is a few model calls.

No customer numbers are claimed here: validation metrics will come from pilots and from the built-in test bench, not from marketing copy.

## Run it

Requires Node.js 20+.

```bash
npm install
ANTHROPIC_API_KEY=your-key-here npm start
# open http://localhost:3000
```

The page also works inside Claude (sample mode), where it uses the host's model access and equivalent client-side prompts; the hosted server is the mode judges and schools use, with no sign-in.

### Environment variables

| Variable | Default | Purpose |
|---|---|---|
| `ANTHROPIC_API_KEY` | — (required) | API key used server-side; never sent to the browser |
| `PORT` | `3000` | HTTP port |
| `TADQEEQ_MODEL` | `claude-opus-5-5` | Model for all agent steps |
| `TADQEEQ_EFFORT` | `medium` | Reasoning effort |
| `TADQEEQ_DAILY_CALLS` | `600` | Daily AI-call cap (budget guard) |
| `TADQEEQ_IP_CALLS` | `120` | Per-IP hourly AI-call cap |

See `.env.example`. Deploy anywhere Node runs; `render.yaml` is included for Render (set `ANTHROPIC_API_KEY` in the dashboard, never in git).

## Test it

```bash
npm test          # deterministic engine unit tests (no API key needed)
```

Then open the app, load a sample paper *with planted mistakes*, and run a check; or open the **Test bench** tab and run all six sample papers for caught/missed/false-alarm counts.

## Project layout

| File | Role |
|---|---|
| `index.html` | The whole UI and agent pipeline (extract → confirm → solve → compare → adjudicate → flags → sign-off) |
| `engine.js` | Pure deterministic checks: comparison, marks, coverage, levels, duplicates, timing, flags, sign-off, calculator |
| `samples.js` | Six sample Grade 9 maths papers with planted errors for the test bench |
| `server.js` | Static host + structured, validated AI endpoint with server-side prompts and rate limits |
| `tests/engine.test.js` | Engine unit tests |

## Changelog

- **v0.3.1 (visual fixes):** sticky step progress no longer obscures headings (scroll offsets + smaller translucent stepper, hidden on Test bench/How tabs, tab switches land at the top); paper/key/outcomes columns stack earlier (2+1 below 1180px) with equalised label rows and textarea scroll reset on sample load; the verified bench result is now a gold hero badge linking to the Test bench tab; duplicated storage wording removed from the upload zone and select/file/duration controls restyled; the idle agent-activity card explains what the agent will do; How-tab prose uses the full width (two columns on wide screens); hero is more compact on short viewports. No checking logic changed.

- **v0.3.0 (design & interaction):** premium navy/teal/gold hero with a one-click planted-mistakes demo and trust line; sticky step progress (Add paper → Confirm → Findings → Sign-off); animated stage checklist with elapsed time during AI work; drag-and-drop PDF/photo upload with removable file chips; input helpers with question/entry/outcome counters; findings verdict banner, icon KPI tiles, coverage mini-bars and labelled thinking-level bar; live agent-activity timeline (collapsible on mobile); button loading states, copy/download toasts, stronger focus/contrast, mobile sticky check button, and a championship footer. No workflow, API or checking logic changed.

- **v0.2.1 (audit fixes):** Arabic multiple-choice key letters (أ ب ج د هـ و ز ح) and Arabic-Indic numerals now compare correctly instead of "could not confirm"; duplicate flags for one defect are merged; editing or reloading a paper clears stale findings/report/signatories; judge and adjudicator prompts no longer flag a correct-but-less-complete key; extraction notes are plain teacher language; the PDF/photo upload control is always visible (disabled with a reason when unavailable); a "For schools" section states planned pilot pricing; and a corrected answer key (accepted changes only) can be downloaded.
- **v0.2.0:** secure structured API (no open AI proxy), duplicate-question and exam-timing checks, draft replacement questions for uncovered outcomes, report download/print, Arabic/RTL handling, school-leader framing.

## Roadmap

- Deeper Arabic support and more subjects (science, English, humanities), including long-answer mark-scheme checks.
- Diagram/graph question handling via page images end-to-end.
- Department analytics and term-level blueprint (table of specifications) checks.
- Word/Google Docs import, LMS/SIS and Google Workspace / Microsoft 365 integrations; school accounts and saved moderation history with role-based sign-off.
- Planned pricing (free during the championship pilot): one-department pilot about AED 1,500–3,000 per term, then a per-school annual licence of about AED 12,000–25,000 depending on school size. No school is being charged today; final pricing will be set with pilot schools.
- Pilot programme with Dubai schools to publish measured time-saved and errors-caught results.

## How this maps to the judging criteria

| Criterion | Where Tadqeeq earns it |
|---|---|
| Real Value & Problem Validation (20%) | A named, recurring school workflow (pre-exam moderation) with a clear cost when it fails; sample papers with planted errors demonstrate the failure mode |
| Technical Execution & Reliability (20%) | Blind solve + adjudication, deterministic rules, calculator tool, confidence gating, unit tests, planted-error bench, structured/validated API |
| Trust, Safety & Human Oversight (15%) | Two human gates, sign-off blocking, agent never edits, injection-resistant prompts, no paper storage, honest limits |
| Innovation & Defensibility (15%) | The moderation-specific pipeline (blind key verification + unlabelled adjudication + coverage/timing rules + draft replacement questions) is a workflow, not a wrapper |
| Business Viability & Scalability (20%) | Per-school SaaS hypothesis, identical workflow across schools, low marginal cost, integration roadmap |
| Pitch & Communication (10%) | One-screen agent activity log, sign-off-ready report, test bench judges can run themselves |
