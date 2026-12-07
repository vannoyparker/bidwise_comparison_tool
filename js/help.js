(function (root) {
  "use strict";

  // App settings (theme, walkthrough, field tips). They live in their own localStorage key,
  // separate from project autosaves, so project files and demo controls never touch them.
  const SETTINGS_KEY = "bidwise-app-settings-v1";
  const DEFAULTS = Object.freeze({
    theme: null, // null = follow the computer's light/dark setting
    showWalkthroughOnFirstVisit: true,
    walkthroughSeen: false,
    showFieldTips: true
  });

  function defaultStore() {
    try {
      return typeof localStorage === "undefined" ? null : localStorage;
    } catch (error) {
      return null;
    }
  }

  function normalize(values) {
    const input = values && typeof values === "object" ? values : {};
    return {
      theme: input.theme === "light" || input.theme === "dark" ? input.theme : null,
      showWalkthroughOnFirstVisit: input.showWalkthroughOnFirstVisit !== false,
      walkthroughSeen: input.walkthroughSeen === true,
      showFieldTips: input.showFieldTips !== false
    };
  }

  function load(store) {
    const target = store === undefined ? defaultStore() : store;
    if (!target) return normalize(DEFAULTS);
    try {
      const raw = target.getItem(SETTINGS_KEY);
      return normalize(raw ? JSON.parse(raw) : DEFAULTS);
    } catch (error) {
      return normalize(DEFAULTS);
    }
  }

  function save(values, store) {
    const target = store === undefined ? defaultStore() : store;
    const settings = normalize(Object.assign({}, load(target), values));
    if (target) {
      try {
        target.setItem(SETTINGS_KEY, JSON.stringify(settings));
      } catch (error) {
        // Storage full or blocked: the setting still applies for this visit.
      }
    }
    return settings;
  }

  function resolveTheme(settings, prefersDark) {
    if (settings.theme === "light" || settings.theme === "dark") return settings.theme;
    return prefersDark ? "dark" : "light";
  }

  const WALKTHROUGH_STEPS = Object.freeze([
    {
      tab: null, target: ".tabs",
      title: "Welcome to BidWise",
      text: "BidWise helps you build a bid sheet, collect contractor prices, compare them and document your award. This short tour shows where everything is. Press Next, or Esc to close."
    },
    {
      tab: null, target: ".tabs",
      title: "The tabs follow your workflow",
      text: "Work left to right: Bid Sheet Designer, Bid Entry, Compare, Adjust, Scores, Change Orders and Report. Settings is last. Use the arrow keys to move between tabs."
    },
    {
      tab: "designer", target: ".designer-actions",
      title: "Design the bid sheet",
      text: "Enter the project, bid items (quantity in US units such as CY, TON or LF), alternates and checklist questions. Every sheet also asks each contractor for a total planned duration (calendar days). Save a template revision, then download the Excel sheet. Contractors fill in only the yellow cells."
    },
    {
      tab: "entry", target: "#bid-list",
      title: "Enter and manage bids",
      text: "Import returned sheets (Excel .xlsx or CSV) or type a bid by hand. Every bid in the list can be edited (a reason is required and the original is kept) or removed."
    },
    {
      tab: "compare", target: "#panel-compare .designer-section",
      title: "Compare totals and flags",
      text: "See each bid's total ($), rank and difference from the approved budget. Unit prices more than the flag threshold (%) away from the median bid are flagged."
    },
    {
      tab: "adjust", target: "#panel-adjust .designer-section",
      title: "Adjust without changing bids",
      text: "Try what-if quantities and durations (calendar days), include alternates and level items ($). Original bid prices, quantities and durations never change."
    },
    {
      tab: "scores", target: "#panel-scores .designer-section",
      title: "Score and record the award",
      text: "Set the best-value weights (%), enter safety and experience points (0–100), then record your award decision and its reason. You make the decision, not the app."
    },
    {
      tab: "report", target: ".report-controls",
      title: "Print the report",
      text: "Review the summary and detail sections, print the report, or export comparison, flags and scores CSV files."
    },
    {
      tab: "settings", target: "#panel-settings .designer-section",
      title: "Save your work and change settings",
      text: "Use Save project in the header to download a project file backup. Come back to Settings any time to replay this tour, turn field tips on or off, or switch to dark mode."
    }
  ]);

  // Pure step controller so the walkthrough order can be tested without a page.
  function createWalkthroughController(steps) {
    const list = steps || WALKTHROUGH_STEPS;
    let index = -1;
    function current() {
      if (index < 0) return null;
      return Object.assign({ number: index + 1, total: list.length, first: index === 0, last: index === list.length - 1 }, list[index]);
    }
    return {
      start: function (stepNumber) {
        index = Math.min(Math.max(0, (stepNumber || 1) - 1), list.length - 1);
        return current();
      },
      next: function () {
        if (index < 0) return null;
        if (index >= list.length - 1) {
          index = -1;
          return null;
        }
        index += 1;
        return current();
      },
      back: function () {
        if (index > 0) index -= 1;
        return current();
      },
      close: function () { index = -1; },
      current: current,
      isOpen: function () { return index >= 0; }
    };
  }

  const FIELD_TIPS = Object.freeze([
    ["#project-budget-input", "The owner's approved budget in dollars. Each bid's total is compared to it."],
    ["#flag-threshold-input", "How far (5–50%) a unit price can differ from the median of the other bids before it is flagged."],
    ["#weight-price", "Share of the best-value score from price (%). The four weights must add up to 100%."],
    ["#weight-schedule", "Share of the best-value score from each bid's total planned duration in calendar days (%). Shorter scores higher."],
    ["#weight-safety", "Share of the best-value score from the safety points you enter for each bidder (%)."],
    ["#weight-experience", "Share of the best-value score from the experience points you enter for each bidder (%)."],
    ["#award-reason", "Explain why this bidder was chosen (1–1,000 characters). It is printed in the report."],
    ["#change-order-markup", "Percent added to the cost of new work for overhead and profit."],
    ["#change-order-bond", "Bond premium as a percent of the change-order subtotal."],
    ["#checklist-definitions", "One question per line. Contractors answer Yes or No, for example \"Bid bond included\"."],
    ["#template-id", "Identifies this exact sheet revision. Returned sheets must carry the same ID to be accepted."],
    ["#what-if-rows", "Try other quantities to see whether the low bidder changes. The saved bid-sheet quantities stay the same."],
    ["#daily-time-cost", "Owner's cost for each extra calendar day (for example inspection or rental). Used only for what-if durations."],
    ["#leveling-table", "Signed dollar adjustments that put bids on an equal basis for comparison only."],
    ["#alternate-controls", "Include an alternate to add its price to each bidder's adjusted total."],
    ["#bidder-score-inputs-heading", "Safety and experience points (0–100) that you assign to each bidder."]
  ]);

  let tipSequence = 0;
  function closeAllTips(document, except) {
    document.querySelectorAll(".tip-button[aria-expanded='true']").forEach(function (button) {
      if (button === except) return;
      button.setAttribute("aria-expanded", "false");
      const bubble = document.getElementById(button.getAttribute("aria-controls"));
      if (bubble) bubble.hidden = true;
    });
  }

  function addFieldTips(document) {
    FIELD_TIPS.forEach(function (entry) {
      const field = document.querySelector(entry[0]);
      if (!field || field.dataset.tipAdded) return;
      field.dataset.tipAdded = "true";
      // Inputs get the tip beside their label; tables and lists get it beside their section heading.
      const section = field.closest(".designer-section");
      const heading = /^H[1-6]$/.test(field.tagName) ? field : section && section.querySelector("h3");
      const host = field.closest("label") || field.closest("p") || heading;
      if (!host || !host.parentNode) return;
      tipSequence += 1;
      const id = "field-tip-" + tipSequence;
      const button = document.createElement("button");
      button.type = "button";
      button.className = "tip-button";
      button.textContent = "?";
      const name = (host.firstChild && host.firstChild.textContent || "this field").trim().split("\n")[0];
      button.setAttribute("aria-label", "Tip: " + name.replace(/:$/, ""));
      button.setAttribute("aria-expanded", "false");
      button.setAttribute("aria-controls", id);
      const bubble = document.createElement("span");
      bubble.className = "tip-bubble";
      bubble.id = id;
      bubble.textContent = entry[1];
      bubble.hidden = true;
      let wrapper;
      if (host.tagName === "P") {
        // A sentence such as "Current Template ID: ..." gets the tip inline at its end.
        host.classList.add("tip-inline");
        host.append(button, bubble);
        wrapper = host;
      } else {
        // Labels and headings are wrapped so the tip sits at their top-right without joining the label text.
        wrapper = document.createElement("div");
        wrapper.className = "tip-field";
        ["form-span", "designer-section"].forEach(function (name) {
          if (host.classList.contains(name)) {
            host.classList.remove(name);
            wrapper.classList.add(name);
          }
        });
        host.parentNode.insertBefore(wrapper, host);
        wrapper.append(host, button, bubble);
      }
      const describedBy = (field.getAttribute("aria-describedby") || "").split(/\s+/).filter(Boolean);
      describedBy.push(id);
      field.setAttribute("aria-describedby", describedBy.join(" "));
      button.addEventListener("click", function (event) {
        event.stopPropagation();
        const open = button.getAttribute("aria-expanded") !== "true";
        closeAllTips(document, button);
        button.setAttribute("aria-expanded", String(open));
        bubble.hidden = !open;
      });
    });
  }

  function mount(document, window) {
    const store = defaultStore();
    let settings = load(store);
    const media = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;
    const themeSwitch = document.getElementById("theme-switch");
    const themeStatus = document.getElementById("theme-status");
    const firstVisit = document.getElementById("setting-walkthrough-first-visit");
    const tipsBox = document.getElementById("setting-field-tips");
    const settingsStatus = document.getElementById("settings-status");

    function announce(message) {
      if (settingsStatus) {
        settingsStatus.textContent = message;
        settingsStatus.className = "status-message status-success";
      }
    }

    function applyTheme() {
      const theme = resolveTheme(settings, media && media.matches);
      const changed = document.documentElement.dataset.theme !== theme;
      document.documentElement.dataset.theme = theme;
      const meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute("content", theme === "dark" ? "#0f1c24" : "#183c52");
      if (themeSwitch) {
        themeSwitch.setAttribute("aria-checked", String(theme === "dark"));
        const text = themeSwitch.querySelector(".switch-text");
        if (text) text.textContent = theme === "dark" ? "On" : "Off";
      }
      if (themeStatus) {
        themeStatus.textContent = settings.theme
          ? "Using " + theme + " mode. Choose Match my computer to follow your computer's setting."
          : "Following your computer's setting (currently " + theme + " mode).";
      }
      if (changed) document.dispatchEvent(new window.Event("bidwise:theme-change"));
    }

    function applyTips() {
      document.body.classList.toggle("tips-off", !settings.showFieldTips);
      if (!settings.showFieldTips) closeAllTips(document);
      if (tipsBox) tipsBox.checked = settings.showFieldTips;
    }

    applyTheme();
    if (media) {
      const onSystemChange = function () { if (!settings.theme) applyTheme(); };
      if (media.addEventListener) media.addEventListener("change", onSystemChange);
      else if (media.addListener) media.addListener(onSystemChange);
    }
    addFieldTips(document);
    applyTips();
    if (firstVisit) firstVisit.checked = settings.showWalkthroughOnFirstVisit;

    if (themeSwitch) {
      themeSwitch.addEventListener("click", function () {
        const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
        settings = save({ theme: next }, store);
        applyTheme();
        announce("Dark mode " + (next === "dark" ? "on" : "off") + ". Saved in this browser.");
      });
    }
    const systemButton = document.getElementById("theme-system");
    if (systemButton) {
      systemButton.addEventListener("click", function () {
        settings = save({ theme: null }, store);
        applyTheme();
        announce("Appearance now follows your computer's setting.");
      });
    }
    if (firstVisit) {
      firstVisit.addEventListener("change", function () {
        settings = save({ showWalkthroughOnFirstVisit: firstVisit.checked }, store);
        announce(firstVisit.checked ? "The walkthrough will open the first time the app opens." : "The walkthrough will not open automatically.");
      });
    }
    if (tipsBox) {
      tipsBox.addEventListener("change", function () {
        settings = save({ showFieldTips: tipsBox.checked }, store);
        applyTips();
        announce(tipsBox.checked ? "Field tips are on." : "Field tips are off.");
      });
    }
    document.addEventListener("click", function (event) {
      if (!event.target.closest(".tip-field, .tip-inline")) closeAllTips(document);
    });

    // ---------- Walkthrough overlay ----------
    const overlay = document.getElementById("walkthrough");
    const card = document.getElementById("walkthrough-card");
    const controller = createWalkthroughController();
    let returnFocus = null;
    let highlighted = null;

    function clearHighlight() {
      if (highlighted) highlighted.classList.remove("walkthrough-target");
      highlighted = null;
    }

    function show(step) {
      clearHighlight();
      if (!step) {
        finish();
        return;
      }
      if (step.tab) {
        const tabButton = document.querySelector('.tab[data-tab="' + step.tab + '"]');
        if (tabButton && tabButton.getAttribute("aria-selected") !== "true") tabButton.click();
      }
      highlighted = step.target ? document.querySelector(step.target) : null;
      if (highlighted) {
        highlighted.classList.add("walkthrough-target");
        if (highlighted.scrollIntoView) highlighted.scrollIntoView({ block: "center", behavior: "smooth" });
      }
      document.getElementById("walkthrough-progress").textContent = "Step " + step.number + " of " + step.total;
      document.getElementById("walkthrough-title").textContent = step.title;
      document.getElementById("walkthrough-text").textContent = step.text;
      const back = document.getElementById("walkthrough-back");
      back.disabled = step.first;
      document.getElementById("walkthrough-next").textContent = step.last ? "Finish" : "Next";
      document.getElementById("walkthrough-next").focus();
    }

    function finish() {
      controller.close();
      clearHighlight();
      if (overlay) overlay.hidden = true;
      document.body.classList.remove("walkthrough-open");
      settings = save({ walkthroughSeen: true }, store);
      if (returnFocus && document.contains(returnFocus)) returnFocus.focus();
      returnFocus = null;
    }

    function start() {
      if (!overlay || !card) return;
      returnFocus = document.activeElement;
      overlay.hidden = false;
      document.body.classList.add("walkthrough-open");
      show(controller.start(1));
    }

    if (overlay && card) {
      document.getElementById("walkthrough-next").addEventListener("click", function () { show(controller.next()); });
      document.getElementById("walkthrough-back").addEventListener("click", function () { show(controller.back()); });
      document.getElementById("walkthrough-skip").addEventListener("click", finish);
      overlay.addEventListener("keydown", function (event) {
        if (event.key === "Escape") {
          event.preventDefault();
          finish();
          return;
        }
        if (event.key !== "Tab") return;
        const focusable = Array.from(card.querySelectorAll("button:not([disabled])"));
        if (!focusable.length) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      });
    }
    const startButton = document.getElementById("start-walkthrough");
    if (startButton) startButton.addEventListener("click", start);
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") closeAllTips(document);
    });

    if (settings.showWalkthroughOnFirstVisit && !settings.walkthroughSeen) {
      window.setTimeout(start, 300);
    }

    return {
      startWalkthrough: start,
      closeWalkthrough: finish,
      settings: function () { return Object.assign({}, settings); },
      currentTheme: function () { return document.documentElement.dataset.theme; }
    };
  }

  const api = Object.freeze({
    SETTINGS_KEY: SETTINGS_KEY,
    DEFAULTS: DEFAULTS,
    load: load,
    save: save,
    resolveTheme: resolveTheme,
    steps: WALKTHROUGH_STEPS,
    fieldTips: FIELD_TIPS,
    createWalkthroughController: createWalkthroughController,
    mount: mount
  });
  root.BidWise = root.BidWise || {};
  root.BidWise.help = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})(typeof window === "undefined" ? globalThis : window);
