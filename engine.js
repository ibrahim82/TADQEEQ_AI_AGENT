/* Tadqeeq checking engine. Pure functions: no AI, no network.
   The AI reads and solves; this code decides what counts as a flag. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.TadqeeqEngine = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  /* Arabic-Indic (٠١٢٣٤٥٦٧٨٩) and Eastern Arabic (۰۱۲۳۴۵۶۷۸۹) digits to Latin. */
  function latinDigits(s) {
    return String(s)
      .replace(/[\u0660-\u0669]/g, function (c) { return String(c.charCodeAt(0) - 0x0660); })
      .replace(/[\u06f0-\u06f9]/g, function (c) { return String(c.charCodeAt(0) - 0x06f0); });
  }

  function num(v) {
    if (v === null || v === undefined || v === "") return null;
    if (typeof v === "number") return isFinite(v) ? v : null;
    var n = parseFloat(latinDigits(v).replace(/\u066b/g, ".").replace(/[, \u066c]/g, ""));
    return isFinite(n) ? n : null;
  }

  /* Reads an answer that is one plain number: "6", "x = 8", "3/2", "50%", "AED 47", "−3".
     Returns null for anything else (two values, units that matter, algebra, words). */
  function parseSingleNumber(s) {
    if (s === null || s === undefined) return null;
    var t = String(s).trim().replace(/[−–]/g, "-").replace(/ /g, " ");
    t = latinDigits(t).replace(/\u066a/g, "%").replace(/\u066b/g, ".").replace(/\u066c/g, ","); // Arabic percent, decimal, thousands
    t = t.replace(/^[a-zA-Z]\s*=\s*/, "");            // "x = 8"
    t = t.replace(/^(aed|dhs?|usd|\$)\s*/i, "");       // leading currency
    t = t.replace(/(\d),(?=\d{3}\b)/g, "$1");          // 500,000
    var m;
    if ((m = /^(-?\d+(?:\.\d+)?)\s*\/\s*(-?\d+(?:\.\d+)?)$/.exec(t))) {
      var d = parseFloat(m[2]);
      return d === 0 ? null : parseFloat(m[1]) / d;
    }
    if ((m = /^(-?\d+(?:\.\d+)?)\s*%$/.exec(t))) return parseFloat(m[1]) / 100;
    if ((m = /^(-?\d+(?:\.\d+)?)$/.exec(t))) return parseFloat(m[1]);
    return null;
  }

  /* Multiple-choice option letter, Latin or Arabic. Arabic papers label
     options أ ب ج د هـ و ز ح for A B C D E F G H; a key copied exactly from
     an Arabic paper (e.g. "ج") must compare equal to the solver's "C". */
  var ARABIC_OPTION_LETTERS = { "أ": "A", "ا": "A", "إ": "A", "آ": "A", "ب": "B", "ج": "C", "د": "D", "ه": "E", "و": "F", "ز": "G", "ح": "H" };
  function letter(s) {
    if (s === null || s === undefined) return null;
    var t = String(s).replace(/[\u064b-\u0652\u0640]/g, ""); // strip diacritics and tatweel (هـ -> ه)
    var m = /^\s*\(?([A-Ha-hأإآابجدهوزح])\)?[\s.):،\-]*$/.exec(t) || /^\s*\(?([A-Ha-hأإآابجدهوزح])[).:\s،\-]/.exec(t);
    if (!m) return null;
    return ARABIC_OPTION_LETTERS[m[1]] || m[1].toUpperCase();
  }

  /* Quick comparison done in code. Returns "same", "different" or "ask" (needs the AI judge).
     Code only says "different" for multiple-choice letters; numbers that differ may still be
     the same answer in another unit or form, so they go to the judge. */
  function quickCompare(item, solved) {
    var key = item.key;
    if (key === null || key === undefined || String(key).trim() === "") return "no_key";
    if (item.options && item.options.length) {
      var k = letter(key), a = letter(solved.mcq_letter || solved.answer);
      if (k && a) return k === a ? "same" : "different";
      return "ask";
    }
    var kn = parseSingleNumber(key), an = parseSingleNumber(solved.answer);
    if (kn !== null && an !== null && Math.abs(kn - an) <= 1e-6 * Math.max(1, Math.abs(kn))) return "same";
    return "ask";
  }

  function marksCheck(items, statedTotal) {
    var sum = 0, missing = [];
    items.forEach(function (it) {
      var m = num(it.marks);
      if (m === null || m <= 0) missing.push(it.n); else sum += m;
    });
    var st = num(statedTotal);
    return { sum: sum, statedTotal: st, missing: missing, ok: missing.length === 0 && (st === null || st === sum), totalKnown: st !== null };
  }

  function numbering(items) {
    var seen = {}, dup = [];
    items.forEach(function (it) { var k = String(it.n); if (seen[k]) dup.push(k); seen[k] = true; });
    return { duplicates: dup };
  }

  /* outcomes: array of strings. solvedByN: { n: {outcomes: [index, ...]} } or legacy {outcome: index|null} (1-based). A question can assess several outcomes. */
  function coverage(items, outcomes, solvedByN) {
    var per = outcomes.map(function (t, i) { return { index: i + 1, text: t, items: [], marks: 0 }; });
    var unmapped = [];
    items.forEach(function (it) {
      var s = solvedByN[it.n] || {};
      var list = [].concat(Array.isArray(s.outcomes) ? s.outcomes : [], s.outcome === undefined ? [] : s.outcome), hit = false;
      list.map(num).forEach(function (o, i, all) {
        if (o === null || o < 1 || o > per.length || all.indexOf(o) !== i) return;
        per[o - 1].items.push(it.n); per[o - 1].marks += num(it.marks) || 0; hit = true;
      });
      if (!hit) unmapped.push(it.n);
    });
    return { perOutcome: per, uncovered: per.filter(function (p) { return p.items.length === 0; }), unmapped: outcomes.length ? unmapped : [] };
  }

  function levels(items, solvedByN) {
    var by = { recall: 0, apply: 0, reason: 0 }, total = 0;
    items.forEach(function (it) {
      var m = num(it.marks) || 0, l = (solvedByN[it.n] || {}).level;
      if (by[l] === undefined) return;
      by[l] += m; total += m;
    });
    var pct = {};
    Object.keys(by).forEach(function (k) { pct[k] = total ? Math.round(by[k] / total * 100) : 0; });
    return { marks: by, pct: pct, total: total };
  }

  /* Duplicate-question detection. Exact = same normalized text (and options).
     Near = very high token overlap AND the same numbers, so "Solve 3x-7=11"
     vs "Solve 4x-7=11" (different questions) is never called a duplicate. */
  function normalizeQuestionText(text) {
    return String(text === null || text === undefined ? "" : text)
      .toLowerCase().replace(/[\u064b-\u0652\u0640]/g, "")
      .replace(/[^\p{L}\p{N}]+/gu, " ").trim().replace(/\s+/g, " ");
  }
  function questionTokens(text) {
    var t = normalizeQuestionText(text);
    return t ? t.split(" ") : [];
  }
  function duplicateQuestions(items) {
    var out = [], prepared = (items || []).map(function (it) {
      var full = String(it.text || "") + " " + ((it.options || []).join(" "));
      var toks = questionTokens(full);
      return { n: it.n, norm: normalizeQuestionText(full), toks: toks,
        set: new Set(toks), nums: toks.filter(function (t) { return /\d/.test(t); }).sort().join(",") };
    });
    for (var i = 0; i < prepared.length; i++) for (var j = i + 1; j < prepared.length; j++) {
      var a = prepared[i], b = prepared[j];
      if (!a.norm || !b.norm) continue;
      if (a.norm === b.norm) { out.push({ a: a.n, b: b.n, kind: "exact", similarity: 1 }); continue; }
      if (a.nums !== b.nums) continue;
      var inter = 0; a.set.forEach(function (t) { if (b.set.has(t)) inter++; });
      var union = a.set.size + b.set.size - inter;
      var sim = union ? inter / union : 0;
      if (sim >= 0.8 && Math.min(a.set.size, b.set.size) >= 4)
        out.push({ a: a.n, b: b.n, kind: "near", similarity: Math.round(sim * 100) / 100 });
    }
    return out;
  }

  /* Estimated completion time vs the printed exam duration (minutes).
     solvedByN[n].estimated_minutes comes from the solving step. */
  function timeCheck(items, solvedByN, durationMinutes) {
    var duration = num(durationMinutes), total = 0, missing = [];
    (items || []).forEach(function (it) {
      var m = num(((solvedByN || {})[it.n] || {}).estimated_minutes);
      if (m === null || m < 0) missing.push(it.n); else total += m;
    });
    total = Math.round(total * 10) / 10;
    var known = duration !== null && duration > 0;
    return { duration: known ? duration : null, estimated: total, missing: missing,
      overBy: known ? Math.round((total - duration) * 10) / 10 : null,
      pctOfDuration: known ? Math.round(total / duration * 100) : null,
      tooLong: !!(known && missing.length === 0 && total > duration * 1.1) };
  }

  /* results: { n: {status, agentAnswer, working, reason} }
     status: match | key_error | unresolved | unverified | no_key */
  function buildFlags(input) {
    var items = input.items, flags = [];
    var add = function (f) { f.id = f.kind + ":" + (f.item || f.ref || flags.length); flags.push(f); };

    items.forEach(function (it) {
      var r = input.results[it.n] || { status: "unverified" };
      var s = input.solvedByN[it.n] || {};
      if (r.status === "key_error") add({ kind: "key", severity: "fix", item: it.n, title: "Question " + it.n + ": the answer key looks wrong", detail: "Key says: " + it.key + ". Two separate solutions both give: " + r.agentAnswer + ".", working: r.working || "", fix: "Change the key for question " + it.n + " to: " + r.agentAnswer });
      else if (r.status === "no_key") add({ kind: "nokey", severity: "fix", item: it.n, title: "Question " + it.n + ": no answer in the key", detail: "The answer key has no entry for this question.", working: "", fix: "Add an answer for question " + it.n + (s.answer ? ". The agent's solution: " + s.answer : "") });
      else if (r.status === "unresolved") add({ kind: "dispute", severity: "check", item: it.n, title: "Question " + it.n + ": the agent could not confirm the key", detail: "Key says: " + it.key + ". The agent's solution: " + r.agentAnswer + ". A second check did not settle it." + (r.reason ? " " + r.reason : ""), working: r.working || "", fix: "Solve question " + it.n + " by hand and confirm the key." });
      else if (r.status === "unverified") add({ kind: "unverified", severity: "check", item: it.n, title: "Question " + it.n + ": not checked", detail: r.reason || "The agent could not solve this question reliably.", working: "", fix: "Check the key for question " + it.n + " by hand." });
      var hasOptionsFlag = !!(s.other_correct_options && s.other_correct_options.length);
      // One defect, one flag: "more than one option is correct" already covers
      // the wording problem, so do not also raise a separate wording flag.
      if (s.ambiguity && !hasOptionsFlag) add({ kind: "wording", severity: "check", item: it.n, title: "Question " + it.n + ": wording may confuse students", detail: s.ambiguity, working: "", fix: "Reword question " + it.n + "." });
      if (hasOptionsFlag) add({ kind: "options", severity: "fix", item: it.n, title: "Question " + it.n + ": more than one option may be correct", detail: "The agent also accepts option(s): " + s.other_correct_options.join(", ") + "." + (s.ambiguity ? " " + s.ambiguity : ""), working: s.working || "", fix: "Change the options so only one is correct." });
    });

    var mk = input.marks;
    if (mk.missing.length) add({ kind: "marks_missing", severity: "fix", ref: "missing", title: "Marks missing", detail: "No marks shown for question(s): " + mk.missing.join(", ") + ".", working: "", fix: "Add marks to these questions." });
    if (mk.totalKnown && mk.statedTotal !== mk.sum) add({ kind: "marks_total", severity: "fix", ref: "total", title: "Marks do not add up", detail: "The paper says " + mk.statedTotal + " marks. The questions add up to " + mk.sum + ".", working: "", fix: "Change the stated total to " + mk.sum + ", or adjust the question marks." });
    if (!mk.totalKnown && mk.sum > 0) add({ kind: "marks_nototal", severity: "note", ref: "nototal", title: "No total shown on the paper", detail: "The questions add up to " + mk.sum + " marks.", working: "", fix: "Print the total (" + mk.sum + ") on the paper." });

    if (input.numbering.duplicates.length) add({ kind: "numbering", severity: "fix", ref: "dup", title: "Question numbers repeat", detail: "Repeated number(s): " + input.numbering.duplicates.join(", ") + ".", working: "", fix: "Renumber the questions." });

    input.coverage.uncovered.forEach(function (o) { add({ kind: "uncovered", severity: "check", ref: "o" + o.index, outcome: o.text, outcomeIndex: o.index, title: "Outcome " + o.index + " is not assessed", detail: "No question tests: " + o.text, working: "", fix: "Add a question for this outcome, or remove it from the list for this paper." }); });
    if (input.coverage.unmapped.length) add({ kind: "unmapped", severity: "check", ref: "unmapped", title: "Questions outside the listed outcomes", detail: "Question(s) " + input.coverage.unmapped.join(", ") + " do not match any listed outcome.", working: "", fix: "Confirm these questions were taught, or replace them." });

    var lv = input.levels;
    if (lv.total > 0 && lv.pct.recall > 70) add({ kind: "level_recall", severity: "note", ref: "recall", title: "Mostly recall", detail: lv.pct.recall + "% of the marks only ask students to recall or carry out one routine step.", working: "", fix: "Replace one or two recall questions with questions that need reasoning." });
    if (lv.total > 0 && lv.pct.reason === 0) add({ kind: "level_noreason", severity: "note", ref: "noreason", title: "No reasoning questions", detail: "No marks go to questions that need students to reason, explain or solve an unfamiliar problem.", working: "", fix: "Add at least one reasoning question." });

    (input.duplicates || []).forEach(function (d) {
      add({ kind: "duplicate_question", severity: d.kind === "exact" ? "fix" : "check",
        item: d.a, ref: d.a + "-" + d.b,
        title: "Questions " + d.a + " and " + d.b + (d.kind === "exact" ? " are identical" : " look like duplicates"),
        detail: d.kind === "exact" ? "The two questions (including options) have exactly the same text."
          : "The two questions are " + Math.round((d.similarity || 0) * 100) + "% alike and use the same numbers.",
        working: "", fix: "Replace one of questions " + d.a + " and " + d.b + " with a question on another outcome, or confirm the repetition is deliberate." });
    });

    var tm = input.time;
    if (tm && tm.tooLong) add({ kind: "time_over", severity: "check", ref: "duration",
      title: "Paper may be too long for the time allowed",
      detail: "Estimated completion time is about " + tm.estimated + " minutes, but the exam duration is " + tm.duration + " minutes (" + tm.pctOfDuration + "% of the time allowed). Estimates assume a typical student working steadily.",
      working: "", fix: "Shorten the paper, reduce marks on the longest questions, or extend the duration." });

    // Messy input can generate the same flag twice (e.g. a repeated question
    // number); keep only the first of each kind+item+title.
    var seenFlags = {};
    flags = flags.filter(function (f) {
      var k = f.kind + "|" + (f.item || "") + "|" + f.title;
      if (seenFlags[k]) return false;
      seenFlags[k] = true; return true;
    });
    var order = { fix: 0, check: 1, note: 2 };
    flags.sort(function (a, b) { return order[a.severity] - order[b.severity]; });
    return flags;
  }

  /* decisions: { flagId: "accepted" | "dismissed" } */
  function signoffState(flags, decisions) {
    var open = flags.filter(function (f) { return f.severity !== "note" && !decisions[f.id]; });
    var accepted = flags.filter(function (f) { return decisions[f.id] === "accepted"; });
    return { openCount: open.length, acceptedCount: accepted.length, canSign: open.length === 0, outcome: open.length ? "pending" : (accepted.length ? "approve_after_changes" : "approve") };
  }

  /* Test bench scoring. planted: array of question numbers with a planted wrong key.
     flaggedKey: numbers the agent flagged as key errors (severity fix).
     softFlagged: numbers flagged as "could not confirm" or "not checked". */
  function scoreRun(allNs, planted, flaggedKey, softFlagged) {
    var P = {}, F = {}, S = {};
    planted.forEach(function (n) { P[n] = 1; }); flaggedKey.forEach(function (n) { F[n] = 1; }); softFlagged.forEach(function (n) { S[n] = 1; });
    var caught = 0, softCaught = 0, missed = 0, falseAlarm = 0, softFalse = 0, clean = 0;
    allNs.forEach(function (n) {
      if (P[n]) { if (F[n]) caught++; else if (S[n]) softCaught++; else missed++; }
      else { clean++; if (F[n]) falseAlarm++; else if (S[n]) softFalse++; }
    });
    return { planted: planted.length, caught: caught, softCaught: softCaught, missed: missed, cleanKeys: clean, falseAlarms: falseAlarm, softFalse: softFalse };
  }

  /* Arithmetic for the agent's calc tool. A small parser, never eval. */
function calc(expr) {
  var s = String(expr).replace(/\s+/g, "").replace(/[−–]/g, "-").replace(/×/g, "*").replace(/÷/g, "/"), i = 0;
  function peek() { return s[i]; }
  function number() {
    var m = /^(\d+\.?\d*|\.\d+)/.exec(s.slice(i)); if (!m) throw new Error("number expected at " + i);
    i += m[0].length; return parseFloat(m[0]);
  }
  function atom() {
    if (peek() === "(") { i++; var v = sum(); if (peek() !== ")") throw new Error(") expected"); i++; return v; }
    if (peek() === "-") { i++; return -power(); }
    if (peek() === "+") { i++; return power(); }
    var f = /^(sqrt|abs|pi)/i.exec(s.slice(i));
    if (f) { i += f[0].length; var name = f[0].toLowerCase(); if (name === "pi") return Math.PI; if (peek() !== "(") throw new Error("( expected"); i++; var a = sum(); if (peek() !== ")") throw new Error(") expected"); i++; return name === "sqrt" ? Math.sqrt(a) : Math.abs(a); }
    return number();
  }
  function power() { var b = atom(); if (peek() === "^") { i++; return Math.pow(b, power()); } return b; }
  function product() { var v = power(); while (peek() === "*" || peek() === "/") { var op = s[i++]; var r = power(); v = op === "*" ? v * r : v / r; } return v; }
  function sum() { var v = product(); while (peek() === "+" || peek() === "-") { var op = s[i++]; var r = product(); v = op === "+" ? v + r : v - r; } return v; }
  var out = sum(); if (i !== s.length) throw new Error("unexpected '" + s[i] + "'");
  if (!isFinite(out)) throw new Error("not a finite number");
  return Math.round(out * 1e10) / 1e10;
}

  return { calc: calc, num: num, parseSingleNumber: parseSingleNumber, letter: letter, quickCompare: quickCompare, marksCheck: marksCheck, numbering: numbering, coverage: coverage, levels: levels, duplicateQuestions: duplicateQuestions, normalizeQuestionText: normalizeQuestionText, timeCheck: timeCheck, buildFlags: buildFlags, signoffState: signoffState, scoreRun: scoreRun };
});
