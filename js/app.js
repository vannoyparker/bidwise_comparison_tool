(function (global) {
  "use strict";

  const tabs = Array.from(document.querySelectorAll("[role='tab'][data-tab]"));
  const panels = Array.from(document.querySelectorAll("[role='tabpanel'][data-panel]"));
  const glossary = document.getElementById("glossary");
  const glossaryScrim = document.getElementById("glossary-scrim");
  const glossaryOpen = document.getElementById("glossary-open");
  const glossaryClose = document.getElementById("glossary-close");

  const state = {
    project: global.BidWise.storage.createEmptyProject(),
    activeTab: "designer"
  };

  global.BidWise.sheet.mountDesigner(state.project, { document: document });

  function activateTab(tab, moveFocus) {
    const selectedTab = tab.dataset.tab;
    state.activeTab = selectedTab;

    tabs.forEach(function (item) {
      const isSelected = item === tab;
      item.classList.toggle("is-active", isSelected);
      item.setAttribute("aria-selected", String(isSelected));
      item.tabIndex = isSelected ? 0 : -1;
      if (isSelected && moveFocus) item.focus();
    });

    panels.forEach(function (panel) {
      panel.hidden = panel.dataset.panel !== selectedTab;
    });
  }

  function setGlossaryOpen(isOpen) {
    glossary.hidden = !isOpen;
    glossaryScrim.hidden = !isOpen;
    glossary.setAttribute("aria-hidden", String(!isOpen));
    glossaryOpen.setAttribute("aria-expanded", String(isOpen));
    if (isOpen) glossaryClose.focus();
    else glossaryOpen.focus();
  }

  tabs.forEach(function (tab, index) {
    tab.addEventListener("click", function () {
      activateTab(tab, false);
    });

    tab.addEventListener("keydown", function (event) {
      let nextIndex = index;
      if (event.key === "ArrowRight") nextIndex = (index + 1) % tabs.length;
      else if (event.key === "ArrowLeft") nextIndex = (index - 1 + tabs.length) % tabs.length;
      else if (event.key === "Home") nextIndex = 0;
      else if (event.key === "End") nextIndex = tabs.length - 1;
      else return;

      event.preventDefault();
      activateTab(tabs[nextIndex], true);
    });
  });

  glossaryOpen.addEventListener("click", function () {
    setGlossaryOpen(true);
  });
  glossaryClose.addEventListener("click", function () {
    setGlossaryOpen(false);
  });
  glossaryScrim.addEventListener("click", function () {
    setGlossaryOpen(false);
  });
  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape" && !glossary.hidden) setGlossaryOpen(false);
  });

  global.BidWise = global.BidWise || {};
  global.BidWise.state = state;
})(window);
