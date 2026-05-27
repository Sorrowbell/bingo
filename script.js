const STORAGE_KEY = "bingoNightKitStateV1";
const LETTERS = ["B", "I", "N", "G", "O"];
const COLUMN_RANGES = [
  [1, 15],
  [16, 30],
  [31, 45],
  [46, 60],
  [61, 75],
];

const PATTERNS = {
  standard: {
    label: "Standard Bingo",
    description: "Any full row, column, or diagonal wins.",
  },
  corners: {
    label: "Four Corners",
    description: "The four corner spaces win.",
  },
  blackout: {
    label: "Blackout",
    description: "Every space on the card is marked.",
  },
  stamp: {
    label: "Postage Stamp",
    description: "Any 2x2 block in one of the four corners wins.",
  },
  x: {
    label: "X Pattern",
    description: "Both diagonals must be marked.",
  },
  frame: {
    label: "Outside Frame",
    description: "Every outer-edge space must be marked.",
  },
};

const defaultSections = {
  setup: true,
  caller: true,
  patterns: true,
  cards: true,
  winners: true,
};

let state = createFreshState();
let printMode = "all";
let selectedPrintCards = new Set();
let previousWinnerIds = new Set();

const els = {};

document.addEventListener("DOMContentLoaded", () => {
  cacheElements();
  populatePatternSelect();
  const restored = loadState();
  setupEventListeners();
  renderAll();
  if (restored) showStatus("Saved game restored.");
});

function createFreshState() {
  return {
    cards: [],
    calledNumbers: [],
    selectedPattern: "standard",
    compactMode: false,
    markingMode: false,
    collapsedSections: { ...defaultSections },
    winners: [],
  };
}

function cacheElements() {
  els.body = document.body;
  els.statusMessage = document.getElementById("statusMessage");
  els.generateForm = document.getElementById("generateForm");
  els.cardCount = document.getElementById("cardCount");
  els.markingModeToggle = document.getElementById("markingModeToggle");
  els.compactModeToggle = document.getElementById("compactModeToggle");
  els.newGameButton = document.getElementById("newGameButton");
  els.drawButton = document.getElementById("drawButton");
  els.undoDrawButton = document.getElementById("undoDrawButton");
  els.resetCalledButton = document.getElementById("resetCalledButton");
  els.currentBall = document.getElementById("currentBall");
  els.remainingCount = document.getElementById("remainingCount");
  els.callHistory = document.getElementById("callHistory");
  els.callerBoard = document.getElementById("callerBoard");
  els.patternSelect = document.getElementById("patternSelect");
  els.selectedPatternTitle = document.getElementById("selectedPatternTitle");
  els.selectedPatternDescription = document.getElementById("selectedPatternDescription");
  els.patternPreview = document.getElementById("patternPreview");
  els.checkWinnersButton = document.getElementById("checkWinnersButton");
  els.winnersPanel = document.getElementById("winnersPanel");
  els.winnerCount = document.getElementById("winnerCount");
  els.winnerList = document.getElementById("winnerList");
  els.markingHint = document.getElementById("markingHint");
  els.cardsEmptyState = document.getElementById("cardsEmptyState");
  els.cardsGrid = document.getElementById("cardsGrid");
  els.selectAllButton = document.getElementById("selectAllButton");
  els.clearSelectionButton = document.getElementById("clearSelectionButton");
  els.printSelectedButton = document.getElementById("printSelectedButton");
  els.printAllButton = document.getElementById("printAllButton");
  els.confettiLayer = document.getElementById("confettiLayer");
}

function setupEventListeners() {
  els.generateForm.addEventListener("submit", handleGenerateCards);
  els.markingModeToggle.addEventListener("change", () => {
    state.markingMode = els.markingModeToggle.checked;
    saveState();
    renderModeToggles();
    renderCards();
  });
  els.compactModeToggle.addEventListener("change", () => {
    state.compactMode = els.compactModeToggle.checked;
    saveState();
    renderModeToggles();
  });
  els.newGameButton.addEventListener("click", clearAll);
  els.drawButton.addEventListener("click", drawNextNumber);
  els.undoDrawButton.addEventListener("click", undoLastDraw);
  els.resetCalledButton.addEventListener("click", resetCalledNumbers);
  els.patternSelect.addEventListener("change", () => {
    state.selectedPattern = els.patternSelect.value;
    recalculateWinners(true);
    saveState();
    renderPatterns();
    renderWinners();
    renderCards();
  });
  els.checkWinnersButton.addEventListener("click", () => {
    recalculateWinners(false);
    saveState();
    renderWinners();
    renderCards();
    if (state.winners.length) focusWinners();
  });
  els.selectAllButton.addEventListener("click", selectAllPrintCards);
  els.clearSelectionButton.addEventListener("click", clearPrintSelection);
  els.printSelectedButton.addEventListener("click", () => printCards("selected"));
  els.printAllButton.addEventListener("click", () => printCards("all"));
  document.querySelectorAll(".panel").forEach((panel) => {
    const section = panel.dataset.section;
    const toggle = panel.querySelector(".section-toggle");
    if (!toggle) return;
    toggle.addEventListener("click", () => {
      state.collapsedSections[section] = !state.collapsedSections[section];
      saveState();
      renderSections();
    });
  });
  window.addEventListener("afterprint", () => {
    printMode = "all";
    renderCards();
  });
}

function populatePatternSelect() {
  Object.entries(PATTERNS).forEach(([value, pattern]) => {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = pattern.label;
    els.patternSelect.appendChild(option);
  });
}

function handleGenerateCards(event) {
  event.preventDefault();
  const count = Number(els.cardCount.value);
  if (!Number.isInteger(count) || count < 1 || count > 50) {
    showStatus("Choose between 1 and 50 cards.");
    return;
  }
  if (state.cards.length) {
    const confirmed = window.confirm("Generate a new card set? This replaces existing cards, marks, and current winners. Called numbers will stay.");
    if (!confirmed) return;
  }
  state.cards = generateCards(count);
  state.winners = [];
  selectedPrintCards.clear();
  previousWinnerIds = new Set();
  state.collapsedSections.setup = false;
  state.collapsedSections.cards = true;
  saveState();
  renderAll();
  showStatus(`Generated ${count} card${count === 1 ? "" : "s"}.`);
}

function generateCards(count) {
  const cards = [];
  const seenLayouts = new Set();
  while (cards.length < count) {
    const grid = buildSingleCardGrid();
    const layoutKey = grid.flat().join("-");
    if (seenLayouts.has(layoutKey)) continue;
    seenLayouts.add(layoutKey);
    cards.push({
      id: cards.length + 1,
      grid,
      marks: createFreeOnlyMarks(),
    });
  }
  return cards;
}

function buildSingleCardGrid() {
  const grid = Array.from({ length: 5 }, () => Array(5).fill(null));
  COLUMN_RANGES.forEach(([min, max], column) => {
    const values = shuffle(range(min, max)).slice(0, 5);
    values.forEach((value, row) => {
      grid[row][column] = row === 2 && column === 2 ? "FREE" : value;
    });
  });
  return grid;
}

function createFreeOnlyMarks() {
  return Array.from({ length: 5 }, (_, row) =>
    Array.from({ length: 5 }, (_, column) => row === 2 && column === 2)
  );
}

function drawNextNumber() {
  const remaining = range(1, 75).filter((number) => !state.calledNumbers.includes(number));
  if (!remaining.length) {
    showStatus("All 75 balls have been called.");
    return;
  }
  const next = remaining[Math.floor(Math.random() * remaining.length)];
  state.calledNumbers.push(next);
  saveState();
  renderCaller(true);
}

function undoLastDraw() {
  state.calledNumbers.pop();
  saveState();
  renderCaller();
}

function resetCalledNumbers() {
  if (state.calledNumbers.length && !window.confirm("Reset called numbers? Cards and marks will stay.")) return;
  state.calledNumbers = [];
  saveState();
  renderCaller();
}

function toggleCalledNumber(number) {
  const index = state.calledNumbers.indexOf(number);
  if (index >= 0) {
    state.calledNumbers.splice(index, 1);
  } else {
    state.calledNumbers.push(number);
  }
  saveState();
  renderCaller(true);
}

function toggleCardMark(cardId, row, column) {
  if (!state.markingMode) return;
  if (row === 2 && column === 2) return;
  const card = state.cards.find((item) => item.id === cardId);
  if (!card) return;
  card.marks[row][column] = !card.marks[row][column];
  recalculateWinners(true);
  saveState();
  renderCards();
  renderWinners();
}

function recalculateWinners(allowCelebration) {
  const oldWinnerIds = new Set(state.winners.map((winner) => winner.cardId));
  state.winners = state.cards
    .map((card) => {
      const winningCells = findWinningCells(card.marks, state.selectedPattern);
      return winningCells.size
        ? { cardId: card.id, cells: Array.from(winningCells) }
        : null;
    })
    .filter(Boolean);

  const newWinnerIds = state.winners.filter((winner) => !oldWinnerIds.has(winner.cardId));
  previousWinnerIds = new Set(state.winners.map((winner) => winner.cardId));
  if (allowCelebration && newWinnerIds.length) {
    state.collapsedSections.winners = true;
    renderSections();
    focusWinners();
    celebrate();
  }
}

function findWinningCells(marks, patternName) {
  const winningCells = new Set();
  const addIfComplete = (cells) => {
    if (cells.every(([row, column]) => isMarked(marks, row, column))) {
      cells.forEach(([row, column]) => winningCells.add(cellKey(row, column)));
    }
  };

  if (patternName === "standard") {
    for (let row = 0; row < 5; row += 1) addIfComplete([0, 1, 2, 3, 4].map((column) => [row, column]));
    for (let column = 0; column < 5; column += 1) addIfComplete([0, 1, 2, 3, 4].map((row) => [row, column]));
    addIfComplete([0, 1, 2, 3, 4].map((index) => [index, index]));
    addIfComplete([0, 1, 2, 3, 4].map((index) => [index, 4 - index]));
  }

  if (patternName === "corners") {
    addIfComplete([[0, 0], [0, 4], [4, 0], [4, 4]]);
  }

  if (patternName === "blackout") {
    addIfComplete(allCells());
  }

  if (patternName === "stamp") {
    [
      [[0, 0], [0, 1], [1, 0], [1, 1]],
      [[0, 3], [0, 4], [1, 3], [1, 4]],
      [[3, 0], [3, 1], [4, 0], [4, 1]],
      [[3, 3], [3, 4], [4, 3], [4, 4]],
    ].forEach(addIfComplete);
  }

  if (patternName === "x") {
    addIfComplete([
      [0, 0], [1, 1], [2, 2], [3, 3], [4, 4],
      [0, 4], [1, 3], [3, 1], [4, 0],
    ]);
  }

  if (patternName === "frame") {
    addIfComplete(allCells().filter(([row, column]) => row === 0 || row === 4 || column === 0 || column === 4));
  }

  return winningCells;
}

function renderAll() {
  recalculateWinners(false);
  renderModeToggles();
  renderSections();
  renderCaller();
  renderPatterns();
  renderWinners();
  renderCards();
}

function renderModeToggles() {
  els.markingModeToggle.checked = state.markingMode;
  els.compactModeToggle.checked = state.compactMode;
  els.body.classList.toggle("compact-mode", state.compactMode);
  els.body.classList.toggle("marking-enabled", state.markingMode);
  els.markingHint.textContent = state.markingMode
    ? "Marking Mode is on. Card spaces can be marked or unmarked."
    : "Turn on Marking Mode before clicking card spaces.";
}

function renderSections() {
  const cardsExist = state.cards.length > 0;
  document.querySelectorAll(".panel").forEach((panel) => {
    const section = panel.dataset.section;
    const shouldOpen = section === "setup" && !cardsExist
      ? true
      : state.collapsedSections[section] !== false;
    panel.classList.toggle("is-collapsed", !shouldOpen);
    const toggle = panel.querySelector(".section-toggle");
    if (toggle) toggle.setAttribute("aria-expanded", String(shouldOpen));
  });
}

function renderCaller(animate = false) {
  const calledSet = new Set(state.calledNumbers);
  const current = state.calledNumbers[state.calledNumbers.length - 1];
  els.currentBall.textContent = current ? formatBall(current) : "--";
  els.currentBall.classList.toggle("drawn", animate && Boolean(current));
  if (animate) {
    window.setTimeout(() => els.currentBall.classList.remove("drawn"), 350);
  }
  els.remainingCount.textContent = `${75 - state.calledNumbers.length} ball${75 - state.calledNumbers.length === 1 ? "" : "s"} remaining`;
  els.undoDrawButton.disabled = state.calledNumbers.length === 0;
  els.drawButton.disabled = state.calledNumbers.length === 75;
  els.callHistory.innerHTML = "";
  state.calledNumbers.slice().reverse().forEach((number) => {
    const item = document.createElement("li");
    item.textContent = formatBall(number);
    els.callHistory.appendChild(item);
  });

  els.callerBoard.innerHTML = "";
  LETTERS.forEach((letter, column) => {
    const row = document.createElement("div");
    row.className = "caller-row";
    const label = document.createElement("div");
    label.className = "caller-letter";
    label.textContent = letter;
    row.appendChild(label);
    const [min, max] = COLUMN_RANGES[column];
    range(min, max).forEach((number) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "caller-number";
      button.classList.toggle("is-called", calledSet.has(number));
      button.textContent = number;
      button.setAttribute("aria-pressed", String(calledSet.has(number)));
      button.setAttribute("aria-label", `${formatBall(number)} ${calledSet.has(number) ? "called" : "not called"}`);
      button.addEventListener("click", () => toggleCalledNumber(number));
      row.appendChild(button);
    });
    els.callerBoard.appendChild(row);
  });
}

function renderPatterns() {
  const pattern = PATTERNS[state.selectedPattern] || PATTERNS.standard;
  els.patternSelect.value = state.selectedPattern;
  els.selectedPatternTitle.textContent = pattern.label;
  els.selectedPatternDescription.textContent = pattern.description;
  renderPatternPreview();
}

function renderPatternPreview() {
  els.patternPreview.innerHTML = "";
  const previewCells = getPreviewCells(state.selectedPattern);
  for (let row = 0; row < 5; row += 1) {
    for (let column = 0; column < 5; column += 1) {
      const cell = document.createElement("div");
      cell.className = "preview-cell";
      cell.classList.toggle("is-pattern", previewCells.has(cellKey(row, column)));
      cell.textContent = row === 2 && column === 2 ? "F" : "";
      els.patternPreview.appendChild(cell);
    }
  }
}

function getPreviewCells(patternName) {
  const marks = Array.from({ length: 5 }, () => Array(5).fill(true));
  if (patternName === "standard") {
    return new Set([0, 1, 2, 3, 4].map((column) => cellKey(2, column)));
  }
  return findWinningCells(marks, patternName);
}

function renderWinners() {
  els.winnersPanel.classList.toggle("has-winners", state.winners.length > 0);
  els.winnerCount.textContent = `${state.winners.length} winner${state.winners.length === 1 ? "" : "s"}`;
  els.winnerList.innerHTML = "";
  if (!state.winners.length) {
    const item = document.createElement("li");
    item.textContent = "No current winners";
    els.winnerList.appendChild(item);
    return;
  }
  state.winners.forEach((winner) => {
    const item = document.createElement("li");
    item.textContent = `Card ${winner.cardId}`;
    els.winnerList.appendChild(item);
  });
}

function renderCards() {
  const winnerMap = new Map(state.winners.map((winner) => [winner.cardId, new Set(winner.cells)]));
  els.cardsEmptyState.hidden = state.cards.length > 0;
  els.cardsGrid.hidden = state.cards.length === 0;
  els.cardsGrid.innerHTML = "";

  state.cards.forEach((card) => {
    const winningCells = winnerMap.get(card.id) || new Set();
    const article = document.createElement("article");
    article.className = "bingo-card";
    article.classList.toggle("is-winner", winningCells.size > 0);
    const hiddenForPrint = printMode === "selected" && !selectedPrintCards.has(card.id);
    article.classList.toggle("print-hidden", hiddenForPrint);

    const header = document.createElement("div");
    header.className = "card-header";
    const title = document.createElement("div");
    title.className = "card-title";
    title.textContent = `Card ${card.id}`;
    header.appendChild(title);

    const selectLabel = document.createElement("label");
    selectLabel.className = "print-select no-print";
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = selectedPrintCards.has(card.id);
    checkbox.setAttribute("aria-label", `Select card ${card.id} for printing`);
    checkbox.addEventListener("change", () => {
      if (checkbox.checked) selectedPrintCards.add(card.id);
      else selectedPrintCards.delete(card.id);
    });
    selectLabel.append(checkbox, "Print");
    header.appendChild(selectLabel);
    article.appendChild(header);

    const grid = document.createElement("div");
    grid.className = "card-grid";
    LETTERS.forEach((letter) => {
      const letterCell = document.createElement("div");
      letterCell.className = "card-letter";
      letterCell.textContent = letter;
      grid.appendChild(letterCell);
    });

    card.grid.forEach((rowValues, row) => {
      rowValues.forEach((value, column) => {
        const cell = document.createElement("button");
        const isFree = row === 2 && column === 2;
        const marked = isFree || Boolean(card.marks[row][column]);
        const key = cellKey(row, column);
        cell.type = "button";
        cell.className = "card-cell";
        cell.classList.toggle("is-free", isFree);
        cell.classList.toggle("is-marked", marked);
        cell.classList.toggle("is-winning-cell", winningCells.has(key));
        cell.textContent = isFree ? "FREE" : value;
        cell.disabled = !state.markingMode || isFree;
        cell.setAttribute("aria-pressed", String(marked));
        cell.setAttribute("aria-label", buildCellLabel(card.id, row, column, value, marked, isFree));
        cell.addEventListener("click", () => toggleCardMark(card.id, row, column));
        grid.appendChild(cell);
      });
    });
    article.appendChild(grid);
    els.cardsGrid.appendChild(article);
  });
  updatePrintBreaks();
}

function buildCellLabel(cardId, row, column, value, marked, isFree) {
  const columnLetter = LETTERS[column];
  if (isFree) return `Card ${cardId}, FREE space, always marked`;
  return `Card ${cardId}, ${columnLetter} ${value}, ${marked ? "marked" : "unmarked"}`;
}

function selectAllPrintCards() {
  selectedPrintCards = new Set(state.cards.map((card) => card.id));
  renderCards();
}

function clearPrintSelection() {
  selectedPrintCards.clear();
  renderCards();
}

function printCards(mode) {
  if (!state.cards.length) {
    showStatus("Generate cards before printing.");
    return;
  }
  if (mode === "selected" && selectedPrintCards.size === 0) {
    showStatus("Select at least one card to print.");
    return;
  }
  printMode = mode;
  renderCards();
  window.setTimeout(() => window.print(), 50);
}

function updatePrintBreaks() {
  const printableCards = Array.from(els.cardsGrid.querySelectorAll(".bingo-card"))
    .filter((card) => !card.classList.contains("print-hidden"));
  printableCards.forEach((card, index) => {
    card.classList.toggle("print-page-break", (index + 1) % 2 === 0);
  });
}

function focusWinners() {
  state.collapsedSections.winners = true;
  renderSections();
  els.winnersPanel.scrollIntoView({ behavior: "smooth", block: "start" });
  window.setTimeout(() => els.winnersPanel.focus({ preventScroll: true }), 250);
}

function celebrate() {
  els.confettiLayer.innerHTML = "";
  const colors = ["#096b72", "#e9b44c", "#3f8d46", "#a83b36"];
  for (let index = 0; index < 34; index += 1) {
    const piece = document.createElement("span");
    piece.className = "confetti-piece";
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.background = colors[index % colors.length];
    piece.style.animationDelay = `${Math.random() * 0.35}s`;
    piece.style.transform = `rotate(${Math.random() * 180}deg)`;
    els.confettiLayer.appendChild(piece);
  }
  window.setTimeout(() => {
    els.confettiLayer.innerHTML = "";
  }, 2200);
}

function clearAll() {
  const confirmed = window.confirm("Clear the entire game, including cards, marks, called numbers, settings, and saved data?");
  if (!confirmed) return;
  state = createFreshState();
  selectedPrintCards.clear();
  previousWinnerIds = new Set();
  localStorage.removeItem(STORAGE_KEY);
  renderAll();
  showStatus("Game cleared.");
}

function saveState() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (error) {
    showStatus("Could not save this game in the browser.");
  }
}

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return false;
    const parsed = JSON.parse(raw);
    if (!isValidState(parsed)) throw new Error("Invalid saved state");
    state = {
      ...createFreshState(),
      ...parsed,
      collapsedSections: { ...defaultSections, ...parsed.collapsedSections },
      markingMode: false,
    };
    state.cards.forEach((card) => {
      card.marks[2][2] = true;
    });
    previousWinnerIds = new Set(state.winners.map((winner) => winner.cardId));
    return true;
  } catch (error) {
    localStorage.removeItem(STORAGE_KEY);
    state = createFreshState();
    return false;
  }
}

function isValidState(value) {
  if (!value || typeof value !== "object") return false;
  if (!Array.isArray(value.cards) || !Array.isArray(value.calledNumbers)) return false;
  if (!PATTERNS[value.selectedPattern]) return false;
  if (!value.calledNumbers.every((number) => Number.isInteger(number) && number >= 1 && number <= 75)) return false;
  return value.cards.every((card, index) => {
    if (!card || card.id !== index + 1) return false;
    if (!Array.isArray(card.grid) || card.grid.length !== 5) return false;
    if (!Array.isArray(card.marks) || card.marks.length !== 5) return false;
    return card.grid.every((row) => Array.isArray(row) && row.length === 5)
      && card.marks.every((row) => Array.isArray(row) && row.length === 5);
  });
}

function showStatus(message) {
  els.statusMessage.textContent = message;
  els.statusMessage.hidden = false;
  window.clearTimeout(showStatus.timer);
  showStatus.timer = window.setTimeout(() => {
    els.statusMessage.hidden = true;
  }, 3600);
}

function range(min, max) {
  return Array.from({ length: max - min + 1 }, (_, index) => min + index);
}

function shuffle(values) {
  const copy = [...values];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [copy[index], copy[swapIndex]] = [copy[swapIndex], copy[index]];
  }
  return copy;
}

function allCells() {
  const cells = [];
  for (let row = 0; row < 5; row += 1) {
    for (let column = 0; column < 5; column += 1) {
      cells.push([row, column]);
    }
  }
  return cells;
}

function isMarked(marks, row, column) {
  return row === 2 && column === 2 ? true : Boolean(marks[row][column]);
}

function cellKey(row, column) {
  return `${row}-${column}`;
}

function formatBall(number) {
  if (!number) return "--";
  const column = Math.floor((number - 1) / 15);
  return `${LETTERS[column]}-${number}`;
}
