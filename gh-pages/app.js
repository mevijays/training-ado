/* AZ-401 self-assessment simulator. Plain JavaScript, no dependencies, no network calls. */
(function () {
  "use strict";

  const EXAM_MINUTES = 120; // simulator setting, not an official exam duration
  const PASS_SCORE = 700;
  const SESSION_KEY = "az401-sim-session-v1";
  const HISTORY_KEY = "az401-sim-history-v1";
  const MODULES = {
    process: "1, 3 and 4",
    source: "2",
    pipelines: "5 to 9",
    security: "10",
    monitor: "11"
  };

  const byId = new Map(QUESTIONS.map((q) => [q.id, q]));
  const app = document.getElementById("app");
  const timerEl = document.getElementById("timer");
  const announcer = document.getElementById("announcer");

  let session = null; // the attempt in progress, or the one just submitted
  let tickHandle = null;

  /* ---------- helpers ---------- */

  function el(tag, props, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props || {})) {
      if (value === undefined || value === null || value === false) continue;
      if (key === "class") node.className = value;
      else if (key.startsWith("on")) node.addEventListener(key.slice(2), value);
      else node.setAttribute(key, value === true ? "" : value);
    }
    for (const child of children.flat()) {
      if (child === null || child === undefined || child === false) continue;
      node.append(child instanceof Node ? child : String(child));
    }
    return node;
  }

  // Renders `code` and **bold** without ever using innerHTML.
  function rich(text) {
    return text.split(/(`[^`]+`|\*\*[^*]+\*\*)/).filter(Boolean).map((part) => {
      if (part.startsWith("`")) return el("code", null, part.slice(1, -1));
      if (part.startsWith("**")) return el("strong", null, part.slice(2, -2));
      return part;
    });
  }

  function optionContent(question, index) {
    const text = question.options[index];
    return question.codeOptions ? el("pre", null, text) : el("span", null, rich(text));
  }

  function shuffle(list) {
    const copy = list.slice();
    for (let i = copy.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function range(n) {
    return Array.from({ length: n }, (_, i) => i);
  }

  // Browser storage can be unavailable (private windows, blocked site data).
  function load(key) {
    try {
      return JSON.parse(localStorage.getItem(key));
    } catch (e) {
      return null;
    }
  }

  function store(key, value) {
    try {
      if (value === null) localStorage.removeItem(key);
      else localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      /* progress is simply not saved */
    }
  }

  function save() {
    if (session && !session.submittedAt) store(SESSION_KEY, session);
  }

  function savedSession() {
    const s = load(SESSION_KEY);
    const valid =
      s && Array.isArray(s.ids) && s.ids.length > 0 && s.answers && s.orders &&
      s.ids.every((id) => byId.has(id) && Array.isArray(s.orders[id]) &&
        s.orders[id].length === byId.get(id).options.length);
    return valid ? s : null;
  }

  function formatTime(ms) {
    const total = Math.max(0, Math.round(ms / 1000));
    const h = Math.floor(total / 3600);
    const m = String(Math.floor((total % 3600) / 60)).padStart(2, "0");
    const s = String(total % 60).padStart(2, "0");
    return h ? `${h}:${m}:${s}` : `${m}:${s}`;
  }

  function show(...nodes) {
    app.replaceChildren(...nodes.flat().filter(Boolean));
  }

  function goTop() {
    window.scrollTo(0, 0);
    app.focus({ preventScroll: true });
  }

  /* ---------- answers and scoring ---------- */

  function isAnswered(id) {
    const a = session.answers[id];
    return Array.isArray(a) && a.length > 0;
  }

  // A multiple-answer or ordering question must be completely right; there is no partial credit.
  function isCorrect(id) {
    if (!isAnswered(id)) return false;
    const q = byId.get(id);
    const given = session.answers[id];
    if (q.type === "order") return given.every((value, i) => value === i);
    return given.length === q.answer.length && q.answer.every((i) => given.includes(i));
  }

  /* ---------- session ---------- */

  function startSession(mode, ids) {
    const orders = {};
    for (const id of ids) {
      const q = byId.get(id);
      let order = shuffle(range(q.options.length));
      // never present an ordering question already solved
      if (q.type === "order" && order.every((v, i) => v === i)) order.reverse();
      orders[id] = order;
    }
    const now = Date.now();
    session = {
      mode,
      ids: shuffle(ids),
      orders,
      answers: {},
      flags: {},
      checked: {},
      index: 0,
      startedAt: now,
      endAt: mode === "exam" ? now + EXAM_MINUTES * 60000 : null,
      submittedAt: null
    };
    save();
    startTimer();
    renderQuestion();
    goTop();
  }

  function startTimer() {
    stopTimer();
    if (!session || !session.endAt || session.submittedAt) return;
    timerEl.hidden = false;
    const tick = () => {
      const left = session.endAt - Date.now();
      timerEl.textContent = formatTime(left);
      timerEl.setAttribute("aria-label", `Time remaining ${formatTime(left)}`);
      timerEl.classList.toggle("low", left <= 10 * 60000);
      if (left <= 0) {
        announcer.textContent = "Time is up. Your exam was submitted.";
        submit(true);
      }
    };
    tickHandle = setInterval(tick, 1000);
    tick();
  }

  function stopTimer() {
    if (tickHandle) clearInterval(tickHandle);
    tickHandle = null;
    timerEl.hidden = true;
  }

  function submit(timedOut) {
    stopTimer();
    session.submittedAt = timedOut && session.endAt ? session.endAt : Date.now();
    session.timedOut = Boolean(timedOut);
    store(SESSION_KEY, null);

    const correct = session.ids.filter(isCorrect).length;
    const history = Array.isArray(load(HISTORY_KEY)) ? load(HISTORY_KEY) : [];
    history.unshift({
      date: session.submittedAt,
      mode: session.mode,
      correct,
      total: session.ids.length
    });
    store(HISTORY_KEY, history.slice(0, 10));
    renderResults("all");
    goTop();
  }

  /* ---------- home ---------- */

  function renderHome() {
    stopTimer();
    session = null;
    const saved = savedSession();
    const counts = {};
    for (const q of QUESTIONS) counts[q.domain] = (counts[q.domain] || 0) + 1;

    // Starting over replaces a saved attempt, so ask for a second click.
    function guarded(button, action) {
      let armed = false;
      button.addEventListener("click", () => {
        if (saved && !armed) {
          armed = true;
          button.textContent = "Click again to discard the saved attempt";
          return;
        }
        action();
      });
      return button;
    }

    const domainBoxes = Object.keys(DOMAINS).map((key) =>
      el("label", null,
        el("input", { type: "checkbox", value: key, checked: true }),
        el("span", null, `${DOMAINS[key].name} (${counts[key]})`)));
    const checks = el("fieldset", { class: "checks" },
      el("legend", { class: "sr-only" }, "Skill areas to practice"), domainBoxes);

    const practiceButton = el("button", { type: "button", class: "primary" }, "Start practice");
    const updatePractice = () => {
      practiceButton.disabled = !checks.querySelector("input:checked");
    };
    checks.addEventListener("change", updatePractice);

    guarded(practiceButton, () => {
      const chosen = Array.from(checks.querySelectorAll("input:checked"), (i) => i.value);
      startSession("practice", QUESTIONS.filter((q) => chosen.includes(q.domain)).map((q) => q.id));
    });

    const examButton = guarded(
      el("button", { type: "button", class: "primary" }, "Start exam"),
      () => startSession("exam", QUESTIONS.map((q) => q.id)));

    const history = load(HISTORY_KEY);

    show(
      el("section", { class: "card" },
        el("h1", null, "AZ-401 Self-Assessment Simulator"),
        el("p", null, "Designing and Implementing Microsoft Agentic DevOps Solutions. Test yourself with ",
          el("strong", null, `${QUESTIONS.length} original practice questions`),
          ", then see which skill areas need more study."),
        el("p", { class: "muted small" }, "No sign-in needed. Your progress and scores stay in this browser only.")),

      saved && el("section", { class: "card" },
        el("h2", null, "You have an attempt in progress"),
        el("p", null, `${saved.mode === "exam" ? "Exam" : "Practice"} mode, ` +
          `${Object.values(saved.answers).filter((a) => a.length).length} of ${saved.ids.length} answered.` +
          (saved.endAt ? ` ${saved.endAt > Date.now() ? `${formatTime(saved.endAt - Date.now())} left. The clock keeps running.` : "Time has expired, so resuming will submit it."}` : "")),
        el("button", {
          type: "button",
          class: "primary",
          onclick: () => {
            session = saved;
            if (session.endAt && session.endAt <= Date.now()) return submit(true);
            startTimer();
            renderQuestion();
            goTop();
          }
        }, "Resume attempt")),

      el("div", { class: "grid-2" },
        el("section", { class: "card" },
          el("h2", null, "Exam mode"),
          el("p", null, `All ${QUESTIONS.length} questions in random order with a ${EXAM_MINUTES}-minute timer. Move between questions, flag them for review, and see answers only after you submit.`),
          el("p", { class: "muted small" }, "The time limit and scoring are settings of this simulator. They are not official exam rules."),
          examButton),
        el("section", { class: "card" },
          el("h2", null, "Practice mode"),
          el("p", null, "No timer. Check each answer immediately and read the explanation. Choose the skill areas:"),
          checks,
          el("div", { class: "actions" }, practiceButton))),

      el("section", { class: "card" },
        el("h2", null, "Coverage"),
        el("div", { class: "table-scroll" },
          el("table", null,
            el("thead", null, el("tr", null, el("th", null, "Skill area"), el("th", null, "Study guide weight"), el("th", null, "Questions here"))),
            el("tbody", null, Object.keys(DOMAINS).map((key) =>
              el("tr", null, el("td", null, DOMAINS[key].name), el("td", null, DOMAINS[key].weight), el("td", null, counts[key]))))))),

      Array.isArray(history) && history.length > 0 && el("section", { class: "card" },
        el("h2", null, "Your recent attempts"),
        el("div", { class: "table-scroll" },
          el("table", null,
            el("thead", null, el("tr", null, el("th", null, "Date"), el("th", null, "Mode"), el("th", null, "Correct"), el("th", null, "Percent"))),
            el("tbody", null, history.map((h) =>
              el("tr", null,
                el("td", null, new Date(h.date).toLocaleString()),
                el("td", null, h.mode === "exam" ? "Exam" : "Practice"),
                el("td", null, `${h.correct} / ${h.total}`),
                el("td", null, `${Math.round((h.correct / h.total) * 100)}%`)))))),
        el("div", { class: "actions" },
          el("button", { type: "button", onclick: () => { store(HISTORY_KEY, null); renderHome(); } }, "Clear history"))));
  }

  /* ---------- question screen ---------- */

  function navigatorGrid() {
    return el("div", { class: "navigator" }, session.ids.map((id, i) => {
      const classes = [];
      const state = [];
      if (session.checked[id]) {
        classes.push(isCorrect(id) ? "right" : "wrong");
        state.push(isCorrect(id) ? "correct" : "incorrect");
      } else if (isAnswered(id)) {
        classes.push("answered");
        state.push("answered");
      } else state.push("not answered");
      if (session.flags[id]) { classes.push("flag"); state.push("flagged"); }
      if (i === session.index) classes.push("current");
      return el("button", {
        type: "button",
        class: classes.join(" "),
        "aria-label": `Question ${i + 1}, ${state.join(", ")}`,
        "aria-current": i === session.index ? "true" : undefined,
        onclick: () => jump(i)
      }, i + 1);
    }));
  }

  function jump(i) {
    session.index = Math.min(Math.max(i, 0), session.ids.length - 1);
    save();
    renderQuestion();
    goTop();
  }

  // Re-render after an interaction and keep keyboard focus on the same control.
  function refresh(focusKey) {
    save();
    renderQuestion();
    if (!focusKey) return;
    const target = app.querySelector(`[data-focus="${focusKey}"]`);
    if (target && !target.disabled) target.focus({ preventScroll: true });
    else if (target) target.closest("li").querySelector("button:not(:disabled)").focus({ preventScroll: true });
  }

  function choiceInputs(q, id, locked) {
    const given = session.answers[id] || [];
    const multi = q.type === "multi";
    return session.orders[id].map((index) => {
      const selected = given.includes(index);
      const right = locked && q.answer.includes(index);
      const wrong = locked && selected && !right;
      const input = el("input", {
        type: multi ? "checkbox" : "radio",
        name: `q-${id}`,
        "data-focus": `option-${index}`,
        checked: selected,
        disabled: locked,
        onchange: (event) => {
          if (!multi) session.answers[id] = [index];
          else {
            let next = (session.answers[id] || []).filter((v) => v !== index);
            if (event.target.checked) {
              if (next.length >= q.answer.length) {
                event.target.checked = false;
                announcer.textContent = `Select only ${q.answer.length}. Clear one choice first.`;
                return;
              }
              next = next.concat(index);
            }
            session.answers[id] = next;
          }
          refresh(`option-${index}`);
        }
      });
      const classes = ["option", selected && !locked && "selected", right && "correct", wrong && "wrong", locked && "locked"];
      return el("label", { class: classes.filter(Boolean).join(" ") },
        input,
        optionContent(q, index),
        right && el("span", { class: "tag" }, selected ? "✓ Your answer" : "✓ Correct answer"),
        wrong && el("span", { class: "tag" }, "✗ Your answer"));
    });
  }

  function orderInputs(q, id, locked) {
    const current = isAnswered(id) ? session.answers[id] : session.orders[id];
    const move = (from, to, focusKey) => {
      const next = current.slice();
      [next[from], next[to]] = [next[to], next[from]];
      session.answers[id] = next;
      announcer.textContent = `Moved to position ${to + 1}.`;
      refresh(focusKey);
    };
    return [
      el("ol", { class: "order-list" }, current.map((index, pos) =>
        el("li", null,
          el("span", { class: "text" }, rich(q.options[index])),
          !locked && el("button", {
            type: "button", "data-focus": `up-${index}`, disabled: pos === 0,
            "aria-label": `Move up: ${q.options[index].replace(/`/g, "")}`,
            onclick: () => move(pos, pos - 1, `up-${index}`)
          }, "↑"),
          !locked && el("button", {
            type: "button", "data-focus": `down-${index}`, disabled: pos === current.length - 1,
            "aria-label": `Move down: ${q.options[index].replace(/`/g, "")}`,
            onclick: () => move(pos, pos + 1, `down-${index}`)
          }, "↓")))),
      !locked && !isAnswered(id) && el("div", { class: "actions" },
        el("button", {
          type: "button",
          onclick: () => { session.answers[id] = current.slice(); refresh(); }
        }, "Keep this order as my answer"),
        el("span", { class: "muted small" }, "Not answered yet."))
    ];
  }

  function explanation(q) {
    return [
      q.type === "order" && el("div", null,
        el("p", null, el("strong", null, "Correct order:")),
        el("ol", null, q.options.map((text) => el("li", null, rich(text))))),
      el("p", null, rich(q.why)),
      el("p", null, el("a", { href: q.ref, target: "_blank", rel: "noopener" }, "Read the documentation"))
    ];
  }

  function kindLabel(q) {
    if (q.type === "multi") return `Select ${q.answer.length}`;
    if (q.type === "order") return "Put in order";
    return "Select one";
  }

  function renderQuestion() {
    const id = session.ids[session.index];
    const q = byId.get(id);
    const practice = session.mode === "practice";
    const locked = Boolean(session.checked[id]);
    const last = session.index === session.ids.length - 1;
    const complete = q.type === "multi"
      ? (session.answers[id] || []).length === q.answer.length
      : isAnswered(id);

    const card = el("section", { class: "card" },
      el("div", { class: "meta" },
        el("span", { class: "pill" }, `Question ${session.index + 1} of ${session.ids.length}`),
        el("span", { class: "pill" }, DOMAINS[q.domain].name),
        el("span", { class: "pill kind" }, kindLabel(q))),
      el("fieldset", { class: "question" },
        el("legend", null, rich(q.q)),
        q.code && el("pre", { class: "question-code" }, q.code),
        q.type === "order" ? orderInputs(q, id, locked) : choiceInputs(q, id, locked)),
      locked && el("div", { class: `feedback ${isCorrect(id) ? "good" : "bad"}`, role: "status" },
        el("p", null, el("strong", null, isCorrect(id) ? "Correct" : "Not correct")),
        explanation(q)),
      el("div", { class: "actions" },
        el("button", { type: "button", disabled: session.index === 0, onclick: () => jump(session.index - 1) }, "Previous"),
        el("button", {
          type: "button",
          class: session.flags[id] ? "flagged" : "",
          "aria-pressed": session.flags[id] ? "true" : "false",
          "data-focus": "flag",
          onclick: () => { session.flags[id] = !session.flags[id]; refresh("flag"); }
        }, session.flags[id] ? "Flagged for review" : "Flag for review"),
        el("span", { class: "spacer" }),
        practice && !locked && el("button", {
          type: "button", class: "primary", disabled: !complete,
          onclick: () => { session.checked[id] = true; refresh(); }
        }, "Check answer"),
        !last && el("button", {
          type: "button", class: !practice || locked ? "primary" : "",
          onclick: () => jump(session.index + 1)
        }, "Next"),
        last && el("button", { type: "button", class: "primary", onclick: () => { renderSummary(); goTop(); } }, "Review and submit")));

    const side = el("aside", { class: "card side", "aria-label": "Question navigator" },
      el("h2", null, "Questions"),
      navigatorGrid(),
      el("div", { class: "legend muted small" },
        el("span", null, practice ? "Green: correct. Red: incorrect." : "Shaded: answered."),
        el("span", null, "Dot: flagged for review.")),
      el("div", { class: "actions" },
        el("button", { type: "button", onclick: () => { renderSummary(); goTop(); } }, "Review and submit"),
        el("button", { type: "button", onclick: () => { save(); renderHome(); goTop(); } }, "Save and exit")));

    show(el("div", { class: "exam-layout" }, card, side));
  }

  function renderSummary() {
    const total = session.ids.length;
    const unanswered = session.ids.filter((id) => !isAnswered(id)).length;
    const flagged = session.ids.filter((id) => session.flags[id]).length;
    show(el("section", { class: "card" },
      el("h1", null, "Review before you submit"),
      el("p", null, `Answered: ${total - unanswered} of ${total}. Unanswered: ${unanswered}. Flagged: ${flagged}.`),
      el("p", { class: "muted" }, "Select a number to go back to that question. Unanswered questions count as incorrect. You cannot change answers after you submit."),
      navigatorGrid(),
      el("div", { class: "actions" },
        el("button", { type: "button", onclick: () => { renderQuestion(); goTop(); } }, "Back to questions"),
        el("span", { class: "spacer" }),
        el("button", { type: "button", class: "primary", onclick: () => submit(false) }, "Submit and see my score"))));
  }

  /* ---------- results ---------- */

  function renderResults(filter) {
    const total = session.ids.length;
    const correct = session.ids.filter(isCorrect).length;
    const score = Math.round((correct / total) * 1000);
    // compare without rounding, so 69.96% cannot round up into a pass
    const passed = correct * 1000 >= PASS_SCORE * total;

    const rows = Object.keys(DOMAINS).map((key) => {
      const ids = session.ids.filter((id) => byId.get(id).domain === key);
      if (!ids.length) return null;
      const right = ids.filter(isCorrect).length;
      return { key, right, total: ids.length, pct: Math.round((right / ids.length) * 100) };
    }).filter(Boolean);
    const weak = rows.filter((r) => r.pct < 70).sort((a, b) => a.pct - b.pct);

    const filters = {
      all: ["All", () => true],
      wrong: ["Incorrect or unanswered", (id) => !isCorrect(id)],
      flagged: ["Flagged", (id) => Boolean(session.flags[id])]
    };
    const listed = session.ids.map((id, i) => ({ id, number: i + 1 })).filter((x) => filters[filter][1](x.id));
    const missed = session.ids.filter((id) => !isCorrect(id));

    show(
      el("section", { class: "card" },
        el("h1", null, session.mode === "exam" ? "Exam result" : "Practice result"),
        session.timedOut && el("p", null, el("strong", null, "Time expired. The exam was submitted automatically.")),
        el("div", { class: "score" }, `${score} / 1000`),
        el("p", null, el("span", { class: `verdict ${passed ? "pass" : "fail"}` }, passed ? "Pass" : "Keep studying")),
        el("p", null, `${correct} of ${total} correct. Time used: ${formatTime(session.submittedAt - session.startedAt)}.`),
        el("p", { class: "muted small" }, `This score is simply the percentage correct on a 1000-point scale, with ${PASS_SCORE} as the pass mark. Microsoft uses scaled scoring, so this is not a prediction of your exam score.`),
        el("div", { class: "actions" },
          el("button", { type: "button", class: "primary", onclick: () => { renderHome(); goTop(); } }, "Back to start"),
          missed.length > 0 && el("button", { type: "button", onclick: () => startSession("practice", missed) }, `Practice the ${missed.length} missed`),
          el("button", { type: "button", onclick: () => window.print() }, "Print report"))),

      el("section", { class: "card" },
        el("h2", null, "Score by skill area"),
        el("div", { class: "table-scroll" },
          el("table", null,
            el("thead", null, el("tr", null, el("th", null, "Skill area"), el("th", null, "Correct"), el("th", null, "Percent"))),
            el("tbody", null, rows.map((r) => {
              const fill = el("i", { class: r.pct < 70 ? "weak" : "" });
              fill.style.width = `${r.pct}%`;
              return el("tr", null,
                el("td", null, DOMAINS[r.key].name),
                el("td", null, `${r.right} / ${r.total}`),
                el("td", null, `${r.pct}%`, el("div", { class: "bar", "aria-hidden": "true" }, fill)));
            })))),
        weak.length
          ? el("div", null,
              el("p", null, el("strong", null, "Study next (below 70%):")),
              el("ul", null, weak.map((r) => el("li", null, `${DOMAINS[r.key].name}: training modules ${MODULES[r.key]}`))))
          : el("p", null, "Every skill area in this attempt is at 70% or higher.")),

      el("section", { class: "card" },
        el("h2", null, "Answer review"),
        el("div", { class: "filters" }, Object.entries(filters).map(([key, [label]]) =>
          el("button", {
            type: "button",
            "aria-pressed": key === filter ? "true" : "false",
            "data-focus": `filter-${key}`,
            onclick: () => {
              renderResults(key);
              app.querySelector(`[data-focus="filter-${key}"]`).focus();
            }
          }, label))),
        listed.length === 0 && el("p", { class: "muted" }, "No questions match this filter.")),

      listed.map(({ id, number }) => reviewCard(id, number)));
  }

  function reviewCard(id, number) {
    const q = byId.get(id);
    const given = session.answers[id] || [];
    const ok = isCorrect(id);
    let body;
    if (q.type === "order") {
      body = el("div", null,
        el("p", null, el("strong", null, "Your order:"), isAnswered(id) ? "" : " not answered"),
        isAnswered(id) && el("ol", null, given.map((i) => el("li", null, rich(q.options[i])))));
    } else {
      body = session.orders[id].map((index) => {
        const right = q.answer.includes(index);
        const chosen = given.includes(index);
        return el("div", { class: ["option", "locked", right && "correct", chosen && !right && "wrong"].filter(Boolean).join(" ") },
          optionContent(q, index),
          right && el("span", { class: "tag" }, chosen ? "✓ Your answer" : "✓ Correct answer"),
          chosen && !right && el("span", { class: "tag" }, "✗ Your answer"));
      });
    }
    return el("article", { class: "card" },
      el("div", { class: "meta" },
        el("span", { class: "pill" }, `Question ${number}`),
        el("span", { class: "pill" }, DOMAINS[q.domain].name),
        session.flags[id] && el("span", { class: "pill" }, "Flagged")),
      el("p", null, el("strong", null, rich(q.q))),
      q.code && el("pre", { class: "question-code" }, q.code),
      body,
      el("div", { class: `feedback ${ok ? "good" : "bad"}` },
        el("p", null, el("strong", null, ok ? "Correct" : isAnswered(id) ? "Not correct" : "Not answered")),
        explanation(q)));
  }

  renderHome();
})();
