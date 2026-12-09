/* Tadqeeq checking engine. Pure functions: no AI, no network.
   The AI reads and solves; this code decides what counts as a flag. */
(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.TadqeeqEngine = factory();
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  function num(v) {
    if (v === null || v === undefined || v === "") return null;
    if (typeof v === "number") return isFinite(v) ? v : null;
    var n = parseFloat(String(v).replace(/[, ]/g, ""));
    return isFinite(n) ? n : null;
  }

  /* Reads an answer that is one plain number: "6", "x = 8", "3/2", "50%", "AED 47", "−3".
     Returns null for anything else (two values, units that matter, algebra, words). */
  function parseSingleNumber(s) {
    if (s === null || s === undefined) return null;
    var t = String(s).trim().replace(/[−–]/g, "-").replace(/ /g, " ");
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

  function letter(s) {
    if (s === null || s === undefined) return null;
    var m = /^\s*\(?([A-Ha-h])\)?[\s.):]*$/.exec(String(s)) || /^\s*\(?([A-Ha-h])[).:\s]/.exec(String(s));
    return m ? m[1].toUpperCase() : null;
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
      if (s.ambiguity) add({ kind: "wording", severity: "check", item: it.n, title: "Question " + it.n + ": wording may confuse students", detail: s.ambiguity, working: "", fix: "Reword question " + it.n + "." });
      if (s.other_correct_options && s.other_correct_options.length) add({ kind: "options", severity: "fix", item: it.n, title: "Question " + it.n + ": more than one option may be correct", detail: "The agent also accepts option(s): " + s.other_correct_options.join(", ") + ".", working: s.working || "", fix: "Change the options so only one is correct." });
    });

    var mk = input.marks;
    if (mk.missing.length) add({ kind: "marks_missing", severity: "fix", ref: "missing", title: "Marks missing", detail: "No marks shown for question(s): " + mk.missing.join(", ") + ".", working: "", fix: "Add marks to these questions." });
    if (mk.totalKnown && mk.statedTotal !== mk.sum) add({ kind: "marks_total", severity: "fix", ref: "total", title: "Marks do not add up", detail: "The paper says " + mk.statedTotal + " marks. The questions add up to " + mk.sum + ".", working: "", fix: "Change the stated total to " + mk.sum + ", or adjust the question marks." });
    if (!mk.totalKnown && mk.sum > 0) add({ kind: "marks_nototal", severity: "note", ref: "nototal", title: "No total shown on the paper", detail: "The questions add up to " + mk.sum + " marks.", working: "", fix: "Print the total (" + mk.sum + ") on the paper." });

    if (input.numbering.duplicates.length) add({ kind: "numbering", severity: "fix", ref: "dup", title: "Question numbers repeat", detail: "Repeated number(s): " + input.numbering.duplicates.join(", ") + ".", working: "", fix: "Renumber the questions." });

    input.coverage.uncovered.forEach(function (o) { add({ kind: "uncovered", severity: "check", ref: "o" + o.index, title: "Outcome " + o.index + " is not assessed", detail: "No question tests: " + o.text, working: "", fix: "Add a question for this outcome, or remove it from the list for this paper." }); });
    if (input.coverage.unmapped.length) add({ kind: "unmapped", severity: "check", ref: "unmapped", title: "Questions outside the listed outcomes", detail: "Question(s) " + input.coverage.unmapped.join(", ") + " do not match any listed outcome.", working: "", fix: "Confirm these questions were taught, or replace them." });

    var lv = input.levels;
    if (lv.total > 0 && lv.pct.recall > 70) add({ kind: "level_recall", severity: "note", ref: "recall", title: "Mostly recall", detail: lv.pct.recall + "% of the marks only ask students to recall or carry out one routine step.", working: "", fix: "Replace one or two recall questions with questions that need reasoning." });
    if (lv.total > 0 && lv.pct.reason === 0) add({ kind: "level_noreason", severity: "note", ref: "noreason", title: "No reasoning questions", detail: "No marks go to questions that need students to reason, explain or solve an unfamiliar problem.", working: "", fix: "Add at least one reasoning question." });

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

  return { calc: calc, num: num, parseSingleNumber: parseSingleNumber, letter: letter, quickCompare: quickCompare, marksCheck: marksCheck, numbering: numbering, coverage: coverage, levels: levels, buildFlags: buildFlags, signoffState: signoffState, scoreRun: scoreRun };
});
