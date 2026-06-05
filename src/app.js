const STORAGE_KEY = "personal-app-game-hub:v1";

const templates = {
  clicker: {
    label: "Clicker",
    defaults: { targetScore: 20, duration: 30, targetSize: 86 }
  },
  dodger: {
    label: "Dodger",
    defaults: { duration: 35, hazards: 5, playerSpeed: 5 }
  },
  memory: {
    label: "Memory",
    defaults: { pairs: 6, previewSeconds: 2, moveLimit: 30 }
  }
};

const themePresets = [
  { name: "Candy Arcade", primary: "#ff4f8b", secondary: "#24c6dc", accent: "#ffe156" },
  { name: "Neon Garden", primary: "#30d158", secondary: "#5e5ce6", accent: "#ff9f0a" },
  { name: "Pixel Sunset", primary: "#ff6b35", secondary: "#3a86ff", accent: "#f7d046" },
  { name: "Mint Circuit", primary: "#00b894", secondary: "#0984e3", accent: "#fdcb6e" }
];

const state = {
  items: loadItems(),
  query: "",
  filter: "all",
  view: "library",
  editingId: null,
  playingId: null,
  addKind: "game",
  toast: ""
};

const app = document.querySelector("#app");
let activeGameCleanup = null;

function uid() {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

function now() {
  return new Date().toISOString();
}

function loadItems() {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    return Array.isArray(parsed) && parsed.length ? parsed : seedItems();
  } catch {
    return seedItems();
  }
}

function saveItems() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state.items));
}

function seedItems() {
  const createdAt = now();
  return [
    createGameProject("Button Blitz", "clicker", createdAt),
    {
      id: uid(),
      kind: "web",
      title: "Itch.io Inspiration",
      notes: "A place to collect game ideas and web finds.",
      tags: ["games", "ideas"],
      favorite: true,
      createdAt,
      updatedAt: createdAt,
      url: "https://itch.io"
    },
    {
      id: uid(),
      kind: "local",
      title: "Local Prototype Folder",
      notes: "Replace this with a real path to one of your apps or folders.",
      tags: ["local", "prototype"],
      favorite: false,
      createdAt,
      updatedAt: createdAt,
      path: "/Users/halebowman/Documents",
      pathType: "folder"
    }
  ];
}

function createGameProject(title, template = "clicker", timestamp = now()) {
  const theme = themePresets[Math.floor(Math.random() * themePresets.length)];
  return {
    id: uid(),
    kind: "game",
    title,
    notes: "A playable arcade project.",
    tags: [templates[template].label.toLowerCase()],
    favorite: false,
    createdAt: timestamp,
    updatedAt: timestamp,
    template,
    theme,
    difficulty: "normal",
    winCondition: "score",
    settings: { ...templates[template].defaults }
  };
}

function setView(view) {
  if (activeGameCleanup) {
    activeGameCleanup();
    activeGameCleanup = null;
  }
  state.view = view;
  render();
}

function updateItem(id, patch) {
  state.items = state.items.map((item) =>
    item.id === id ? { ...item, ...patch, updatedAt: now() } : item
  );
  saveItems();
  render();
}

function removeItem(id) {
  state.items = state.items.filter((item) => item.id !== id);
  saveItems();
  showToast("Deleted from your hub.");
}

function duplicateGame(id) {
  const source = state.items.find((item) => item.id === id && item.kind === "game");
  if (!source) return;
  const copy = structuredClone(source);
  copy.id = uid();
  copy.title = `${source.title} Remix`;
  copy.favorite = false;
  copy.createdAt = now();
  copy.updatedAt = copy.createdAt;
  state.items = [copy, ...state.items];
  saveItems();
  showToast("Game duplicated.");
}

function showToast(message) {
  state.toast = message;
  render();
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => {
    state.toast = "";
    render();
  }, 2200);
}

function tagsFromInput(value) {
  return value
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);
}

function filteredItems() {
  const query = state.query.trim().toLowerCase();
  return state.items
    .filter((item) => state.filter === "all" || item.kind === state.filter)
    .filter((item) => {
      const haystack = [item.title, item.notes, item.kind, ...(item.tags || [])]
        .join(" ")
        .toLowerCase();
      return !query || haystack.includes(query);
    })
    .sort((a, b) => Number(b.favorite) - Number(a.favorite) || b.updatedAt.localeCompare(a.updatedAt));
}

function render() {
  app.innerHTML = `
    <main class="shell">
      <header class="hero">
        <div class="heroBrand">
          <div class="heroMark" aria-hidden="true">
            <span class="heroMarkTile tile-app"></span>
            <span class="heroMarkTile tile-web"></span>
            <span class="heroMarkTile tile-game"></span>
          </div>
          <div>
          <p class="eyebrow">Local-first library</p>
          <h1>App And Game Hub</h1>
          <p class="subtitle">Build arcade games, save your projects, and keep useful local paths and web apps in one playful place.</p>
          </div>
        </div>
        <div class="stats" aria-label="Library summary">
          <span><strong>${state.items.length}</strong> items</span>
          <span><strong>${state.items.filter((item) => item.kind === "game").length}</strong> games</span>
          <span><strong>${state.items.filter((item) => item.favorite).length}</strong> favorites</span>
        </div>
      </header>
      ${state.toast ? `<div class="toast" role="status">${escapeHtml(state.toast)}</div>` : ""}
      ${renderNav()}
      ${state.view === "library" ? renderLibrary() : ""}
      ${state.view === "add" ? renderAdd() : ""}
      ${state.view === "edit" ? renderEdit() : ""}
      ${state.view === "play" ? renderPlay() : ""}
    </main>
  `;

  bindGlobalEvents();

  if (state.view === "play") {
    const item = state.items.find((candidate) => candidate.id === state.playingId);
    if (item?.kind === "game") {
      activeGameCleanup = startGame(item);
    }
  }
}

function renderNav() {
  return `
    <nav class="topbar" aria-label="Primary">
      <button class="${state.view === "library" ? "active" : ""}" data-view="library">Library</button>
      <button class="${state.view === "add" ? "active" : ""}" data-view="add">Add Item</button>
    </nav>
  `;
}

function renderLibrary() {
  const items = filteredItems();
  return `
    <section class="toolbar" aria-label="Library tools">
      <label class="search">
        <span>Search</span>
        <input id="searchInput" type="search" value="${escapeAttr(state.query)}" placeholder="Find games, links, paths, tags..." />
      </label>
      <div class="segments" role="group" aria-label="Filter by type">
        ${["all", "game", "web", "local"].map((filter) => `
          <button class="${state.filter === filter ? "active" : ""}" data-filter="${filter}">${filterLabel(filter)}</button>
        `).join("")}
      </div>
    </section>
    <section class="grid" aria-label="Saved items">
      ${items.length ? items.map(renderCard).join("") : `<div class="empty">Nothing matches that search yet.</div>`}
    </section>
  `;
}

function renderCard(item) {
  const meta = item.kind === "game"
    ? `${templates[item.template].label} · ${item.difficulty}`
    : item.kind === "web"
      ? item.url
      : `${item.pathType} · ${item.path}`;
  return `
    <article class="card ${item.kind}" style="${item.kind === "game" ? themeVars(item.theme) : ""}">
      <div class="cardTop">
        <span class="badge">${kindLabel(item.kind)}</span>
        <button class="icon favorite ${item.favorite ? "on" : ""}" title="Favorite" data-favorite="${item.id}" aria-label="Toggle favorite">${item.favorite ? "★" : "☆"}</button>
      </div>
      <h2>${escapeHtml(item.title)}</h2>
      <p class="meta">${escapeHtml(meta)}</p>
      <p>${escapeHtml(item.notes || "No notes yet.")}</p>
      <div class="tags">${(item.tags || []).map((tag) => `<span>${escapeHtml(tag)}</span>`).join("")}</div>
      <div class="actions">
        ${item.kind === "game" ? `<button class="primary" data-play="${item.id}">Play</button>` : ""}
        ${item.kind === "web" ? `<button class="primary" data-open-web="${item.id}">Open</button>` : ""}
        ${item.kind === "local" ? `<button class="primary" data-copy-path="${item.id}">Copy Path</button>` : ""}
        <button data-edit="${item.id}">Edit</button>
        ${item.kind === "game" ? `<button data-duplicate="${item.id}">Duplicate</button>` : ""}
        <button class="danger" data-delete="${item.id}">Delete</button>
      </div>
    </article>
  `;
}

function renderAdd() {
  return `
    <section class="panel">
      <div class="panelHeader">
        <div>
          <p class="eyebrow">Add to hub</p>
          <h2>Create or save something</h2>
        </div>
        <div class="segments">
          ${["game", "web", "local"].map((kind) => `
            <button class="${state.addKind === kind ? "active" : ""}" data-add-kind="${kind}">${kindLabel(kind)}</button>
          `).join("")}
        </div>
      </div>
      <form id="addForm" class="form">
        ${renderCommonFields()}
        ${state.addKind === "game" ? renderGameFields() : ""}
        ${state.addKind === "web" ? renderWebFields() : ""}
        ${state.addKind === "local" ? renderLocalFields() : ""}
        <div class="formActions">
          <button class="primary" type="submit">Save ${kindLabel(state.addKind)}</button>
          <button type="button" data-view="library">Cancel</button>
        </div>
      </form>
    </section>
  `;
}

function renderEdit() {
  const item = state.items.find((candidate) => candidate.id === state.editingId);
  if (!item) return `<section class="panel"><p>Item not found.</p></section>`;
  return `
    <section class="panel">
      <div class="panelHeader">
        <div>
          <p class="eyebrow">Edit ${kindLabel(item.kind)}</p>
          <h2>${escapeHtml(item.title)}</h2>
        </div>
      </div>
      <form id="editForm" class="form" data-id="${item.id}">
        ${renderCommonFields(item)}
        ${item.kind === "game" ? renderGameFields(item) : ""}
        ${item.kind === "web" ? renderWebFields(item) : ""}
        ${item.kind === "local" ? renderLocalFields(item) : ""}
        <label class="check"><input name="favorite" type="checkbox" ${item.favorite ? "checked" : ""} /> Favorite</label>
        <div class="formActions">
          <button class="primary" type="submit">Save Changes</button>
          <button type="button" data-view="library">Back</button>
        </div>
      </form>
    </section>
  `;
}

function renderCommonFields(item = {}) {
  return `
    <label>
      <span>Title</span>
      <input name="title" required maxlength="64" value="${escapeAttr(item.title || "")}" placeholder="My tiny arcade app" />
    </label>
    <label>
      <span>Notes</span>
      <textarea name="notes" rows="3" placeholder="What is this for?">${escapeHtml(item.notes || "")}</textarea>
    </label>
    <label>
      <span>Tags</span>
      <input name="tags" value="${escapeAttr((item.tags || []).join(", "))}" placeholder="arcade, prototype, useful" />
    </label>
  `;
}

function renderGameFields(item = {}) {
  const template = item.template || "clicker";
  const theme = item.theme || themePresets[0];
  const settings = { ...templates[template].defaults, ...(item.settings || {}) };
  return `
    <div class="formGrid">
      <label>
        <span>Template</span>
        <select name="template">
          ${Object.entries(templates).map(([value, config]) => `<option value="${value}" ${template === value ? "selected" : ""}>${config.label}</option>`).join("")}
        </select>
      </label>
      <label>
        <span>Difficulty</span>
        <select name="difficulty">
          ${["easy", "normal", "hard"].map((value) => `<option value="${value}" ${(item.difficulty || "normal") === value ? "selected" : ""}>${capitalize(value)}</option>`).join("")}
        </select>
      </label>
      <label>
        <span>Win condition</span>
        <select name="winCondition">
          ${["score", "survive", "complete"].map((value) => `<option value="${value}" ${(item.winCondition || "score") === value ? "selected" : ""}>${capitalize(value)}</option>`).join("")}
        </select>
      </label>
      <label>
        <span>Theme</span>
        <select name="themeName">
          ${themePresets.map((preset) => `<option value="${preset.name}" ${theme.name === preset.name ? "selected" : ""}>${preset.name}</option>`).join("")}
        </select>
      </label>
    </div>
    <div class="templateSettings">
      ${renderTemplateSettings(template, settings)}
    </div>
  `;
}

function renderTemplateSettings(template, settings) {
  if (template === "clicker") {
    return `
      <label><span>Target score</span><input name="targetScore" type="number" min="5" max="100" value="${settings.targetScore}" /></label>
      <label><span>Duration seconds</span><input name="duration" type="number" min="10" max="120" value="${settings.duration}" /></label>
      <label><span>Target size</span><input name="targetSize" type="number" min="44" max="140" value="${settings.targetSize}" /></label>
    `;
  }
  if (template === "dodger") {
    return `
      <label><span>Duration seconds</span><input name="duration" type="number" min="15" max="120" value="${settings.duration}" /></label>
      <label><span>Hazards</span><input name="hazards" type="number" min="2" max="12" value="${settings.hazards}" /></label>
      <label><span>Player speed</span><input name="playerSpeed" type="number" min="3" max="10" value="${settings.playerSpeed}" /></label>
    `;
  }
  return `
    <label><span>Pairs</span><input name="pairs" type="number" min="3" max="10" value="${settings.pairs}" /></label>
    <label><span>Preview seconds</span><input name="previewSeconds" type="number" min="1" max="8" value="${settings.previewSeconds}" /></label>
    <label><span>Move limit</span><input name="moveLimit" type="number" min="8" max="80" value="${settings.moveLimit}" /></label>
  `;
}

function renderWebFields(item = {}) {
  return `
    <label>
      <span>URL</span>
      <input name="url" type="url" required value="${escapeAttr(item.url || "")}" placeholder="https://example.com/app" />
    </label>
  `;
}

function renderLocalFields(item = {}) {
  return `
    <div class="formGrid">
      <label>
        <span>Path type</span>
        <select name="pathType">
          ${["app", "file", "folder"].map((value) => `<option value="${value}" ${(item.pathType || "app") === value ? "selected" : ""}>${capitalize(value)}</option>`).join("")}
        </select>
      </label>
      <label>
        <span>Local path</span>
        <input name="path" required value="${escapeAttr(item.path || "")}" placeholder="/Applications/My App.app" />
      </label>
    </div>
    <p class="hint">Browsers cannot directly launch arbitrary local files. The hub stores the path and gives you a quick copy button.</p>
  `;
}

function renderPlay() {
  const item = state.items.find((candidate) => candidate.id === state.playingId);
  if (!item || item.kind !== "game") return `<section class="panel">Game not found.</section>`;
  return `
    <section class="playWrap" style="${themeVars(item.theme)}">
      <div class="playHeader">
        <div>
          <p class="eyebrow">${templates[item.template].label}</p>
          <h2>${escapeHtml(item.title)}</h2>
        </div>
        <div class="playActions">
          <button data-restart-game>Restart</button>
          <button data-edit="${item.id}">Edit</button>
          <button data-view="library">Back</button>
        </div>
      </div>
      <div id="gameMount" class="gameMount" tabindex="0" aria-label="Playable game area"></div>
    </section>
  `;
}

function bindGlobalEvents() {
  document.querySelectorAll("[data-view]").forEach((button) => {
    button.addEventListener("click", () => {
      state.editingId = null;
      setView(button.dataset.view);
    });
  });

  document.querySelector("#searchInput")?.addEventListener("input", (event) => {
    state.query = event.target.value;
    render();
  });

  document.querySelectorAll("[data-filter]").forEach((button) => {
    button.addEventListener("click", () => {
      state.filter = button.dataset.filter;
      render();
    });
  });

  document.querySelectorAll("[data-add-kind]").forEach((button) => {
    button.addEventListener("click", () => {
      state.addKind = button.dataset.addKind;
      render();
    });
  });

  document.querySelectorAll("[data-favorite]").forEach((button) => {
    button.addEventListener("click", () => {
      const item = state.items.find((candidate) => candidate.id === button.dataset.favorite);
      updateItem(item.id, { favorite: !item.favorite });
    });
  });

  document.querySelectorAll("[data-delete]").forEach((button) => {
    button.addEventListener("click", () => removeItem(button.dataset.delete));
  });

  document.querySelectorAll("[data-duplicate]").forEach((button) => {
    button.addEventListener("click", () => duplicateGame(button.dataset.duplicate));
  });

  document.querySelectorAll("[data-edit]").forEach((button) => {
    button.addEventListener("click", () => {
      state.editingId = button.dataset.edit;
      setView("edit");
    });
  });

  document.querySelectorAll("[data-play]").forEach((button) => {
    button.addEventListener("click", () => {
      state.playingId = button.dataset.play;
      setView("play");
    });
  });

  document.querySelector("[data-restart-game]")?.addEventListener("click", () => setView("play"));

  document.querySelectorAll("[data-open-web]").forEach((button) => {
    button.addEventListener("click", () => {
      const item = state.items.find((candidate) => candidate.id === button.dataset.openWeb);
      if (item?.url) window.open(item.url, "_blank", "noopener,noreferrer");
    });
  });

  document.querySelectorAll("[data-copy-path]").forEach((button) => {
    button.addEventListener("click", async () => {
      const item = state.items.find((candidate) => candidate.id === button.dataset.copyPath);
      await navigator.clipboard.writeText(item.path);
      showToast("Path copied. Paste it into Finder, Terminal, or your launcher.");
    });
  });

  document.querySelector("#addForm")?.addEventListener("submit", handleAdd);
  document.querySelector("#editForm")?.addEventListener("submit", handleEdit);
  document.querySelector("select[name='template']")?.addEventListener("change", (event) => {
    const settings = document.querySelector(".templateSettings");
    settings.innerHTML = renderTemplateSettings(event.target.value, templates[event.target.value].defaults);
  });
}

function handleAdd(event) {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const common = {
    id: uid(),
    kind: state.addKind,
    title: String(form.get("title")),
    notes: String(form.get("notes") || ""),
    tags: tagsFromInput(String(form.get("tags") || "")),
    favorite: false,
    createdAt: now(),
    updatedAt: now()
  };
  const item = state.addKind === "game"
    ? { ...common, ...gameFieldsFromForm(form) }
    : state.addKind === "web"
      ? { ...common, url: String(form.get("url")) }
      : { ...common, path: String(form.get("path")), pathType: String(form.get("pathType")) };

  state.items = [item, ...state.items];
  saveItems();
  state.view = "library";
  showToast("Added to your hub.");
}

function handleEdit(event) {
  event.preventDefault();
  const form = new FormData(event.currentTarget);
  const id = event.currentTarget.dataset.id;
  const item = state.items.find((candidate) => candidate.id === id);
  const common = {
    title: String(form.get("title")),
    notes: String(form.get("notes") || ""),
    tags: tagsFromInput(String(form.get("tags") || "")),
    favorite: form.get("favorite") === "on"
  };
  const patch = item.kind === "game"
    ? { ...common, ...gameFieldsFromForm(form) }
    : item.kind === "web"
      ? { ...common, url: String(form.get("url")) }
      : { ...common, path: String(form.get("path")), pathType: String(form.get("pathType")) };

  state.view = "library";
  updateItem(id, patch);
  showToast("Changes saved.");
}

function gameFieldsFromForm(form) {
  const template = String(form.get("template") || "clicker");
  const theme = themePresets.find((preset) => preset.name === form.get("themeName")) || themePresets[0];
  return {
    template,
    theme,
    difficulty: String(form.get("difficulty") || "normal"),
    winCondition: String(form.get("winCondition") || "score"),
    settings: readTemplateSettings(template, form)
  };
}

function readTemplateSettings(template, form) {
  if (template === "clicker") {
    return {
      targetScore: Number(form.get("targetScore")),
      duration: Number(form.get("duration")),
      targetSize: Number(form.get("targetSize"))
    };
  }
  if (template === "dodger") {
    return {
      duration: Number(form.get("duration")),
      hazards: Number(form.get("hazards")),
      playerSpeed: Number(form.get("playerSpeed"))
    };
  }
  return {
    pairs: Number(form.get("pairs")),
    previewSeconds: Number(form.get("previewSeconds")),
    moveLimit: Number(form.get("moveLimit"))
  };
}

function startGame(item) {
  const mount = document.querySelector("#gameMount");
  mount.focus();
  if (item.template === "clicker") return startClicker(mount, item);
  if (item.template === "dodger") return startDodger(mount, item);
  return startMemory(mount, item);
}

function startClicker(mount, item) {
  let score = 0;
  let time = item.settings.duration;
  let done = false;
  const button = document.createElement("button");
  button.className = "clickTarget";
  button.textContent = "Hit!";
  button.style.width = `${item.settings.targetSize}px`;
  button.style.height = `${item.settings.targetSize}px`;
  const status = document.createElement("div");
  status.className = "gameStatus";
  mount.append(status, button);

  function move() {
    const bounds = mount.getBoundingClientRect();
    button.style.left = `${Math.max(12, Math.random() * (bounds.width - item.settings.targetSize - 24))}px`;
    button.style.top = `${Math.max(70, Math.random() * (bounds.height - item.settings.targetSize - 24))}px`;
  }
  function paint() {
    status.textContent = done
      ? score >= item.settings.targetScore ? `You won with ${score} clicks.` : `Time. ${score}/${item.settings.targetScore} clicks.`
      : `Score ${score}/${item.settings.targetScore} · ${time}s`;
  }
  button.addEventListener("click", () => {
    if (done) return;
    score += 1;
    if (score >= item.settings.targetScore) done = true;
    move();
    paint();
  });
  move();
  paint();
  const timer = window.setInterval(() => {
    if (done) return paint();
    time -= 1;
    if (time <= 0) done = true;
    paint();
  }, 1000);
  return () => window.clearInterval(timer);
}

function startDodger(mount, item) {
  const canvas = document.createElement("canvas");
  canvas.width = 900;
  canvas.height = 520;
  mount.append(canvas);
  const ctx = canvas.getContext("2d");
  const keys = new Set();
  const player = { x: 430, y: 250, r: 16 };
  const hazardCount = item.settings.hazards + (item.difficulty === "hard" ? 3 : item.difficulty === "easy" ? -1 : 0);
  const hazards = Array.from({ length: Math.max(2, hazardCount) }, () => ({
    x: Math.random() * 860 + 20,
    y: Math.random() * 480 + 20,
    vx: (Math.random() > 0.5 ? 1 : -1) * (2 + Math.random() * 2),
    vy: (Math.random() > 0.5 ? 1 : -1) * (2 + Math.random() * 2),
    r: 14 + Math.random() * 10
  }));
  let start = performance.now();
  let frame = 0;
  let lost = false;

  function keydown(event) { keys.add(event.key); }
  function keyup(event) { keys.delete(event.key); }
  window.addEventListener("keydown", keydown);
  window.addEventListener("keyup", keyup);

  function loop(time) {
    const elapsed = (time - start) / 1000;
    const remaining = Math.max(0, Math.ceil(item.settings.duration - elapsed));
    if (!lost && remaining > 0) {
      const speed = item.settings.playerSpeed;
      if (keys.has("ArrowLeft") || keys.has("a")) player.x -= speed;
      if (keys.has("ArrowRight") || keys.has("d")) player.x += speed;
      if (keys.has("ArrowUp") || keys.has("w")) player.y -= speed;
      if (keys.has("ArrowDown") || keys.has("s")) player.y += speed;
      player.x = clamp(player.x, player.r, canvas.width - player.r);
      player.y = clamp(player.y, player.r, canvas.height - player.r);
      hazards.forEach((hazard) => {
        hazard.x += hazard.vx;
        hazard.y += hazard.vy;
        if (hazard.x < hazard.r || hazard.x > canvas.width - hazard.r) hazard.vx *= -1;
        if (hazard.y < hazard.r || hazard.y > canvas.height - hazard.r) hazard.vy *= -1;
        if (distance(player, hazard) < player.r + hazard.r) lost = true;
      });
    }
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#121826";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = item.theme.accent;
    ctx.font = "700 24px system-ui";
    ctx.fillText(lost ? "Hit! Restart to try again." : remaining <= 0 ? "You survived!" : `Survive ${remaining}s`, 24, 38);
    hazards.forEach((hazard) => circle(ctx, hazard.x, hazard.y, hazard.r, item.theme.primary));
    circle(ctx, player.x, player.y, player.r, item.theme.secondary);
    frame = requestAnimationFrame(loop);
  }
  frame = requestAnimationFrame(loop);
  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener("keydown", keydown);
    window.removeEventListener("keyup", keyup);
  };
}

function startMemory(mount, item) {
  const symbols = ["◆", "●", "■", "▲", "✦", "✚", "★", "☀", "☁", "♣"].slice(0, item.settings.pairs);
  const cards = shuffle([...symbols, ...symbols]).map((symbol, index) => ({ id: index, symbol, open: false, matched: false }));
  let first = null;
  let moves = 0;
  const status = document.createElement("div");
  status.className = "gameStatus";
  const board = document.createElement("div");
  board.className = "memoryBoard";
  mount.append(status, board);

  function paint() {
    const matched = cards.filter((card) => card.matched).length / 2;
    status.textContent = matched === symbols.length
      ? `Complete in ${moves} moves.`
      : moves >= item.settings.moveLimit
        ? `Move limit reached: ${matched}/${symbols.length} pairs.`
        : `${matched}/${symbols.length} pairs · ${moves}/${item.settings.moveLimit} moves`;
    board.innerHTML = cards.map((card) => `
      <button class="memoryCard ${card.open || card.matched ? "open" : ""}" data-card="${card.id}">
        ${card.open || card.matched ? card.symbol : "?"}
      </button>
    `).join("");
    board.querySelectorAll("[data-card]").forEach((button) => {
      button.addEventListener("click", () => flip(Number(button.dataset.card)));
    });
  }
  function flip(id) {
    const card = cards[id];
    if (card.open || card.matched || moves >= item.settings.moveLimit) return;
    card.open = true;
    if (first === null) {
      first = card;
      paint();
      return;
    }
    moves += 1;
    if (first.symbol === card.symbol) {
      first.matched = true;
      card.matched = true;
      first = null;
      paint();
      return;
    }
    const previous = first;
    first = null;
    paint();
    window.setTimeout(() => {
      previous.open = false;
      card.open = false;
      paint();
    }, 650);
  }
  cards.forEach((card) => { card.open = true; });
  paint();
  const preview = window.setTimeout(() => {
    cards.forEach((card) => { card.open = false; });
    paint();
  }, item.settings.previewSeconds * 1000);
  return () => window.clearTimeout(preview);
}

function filterLabel(filter) {
  return filter === "all" ? "All" : kindLabel(filter);
}

function kindLabel(kind) {
  return { game: "Game", web: "Web Link", local: "Local Path" }[kind] || kind;
}

function capitalize(value) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function themeVars(theme) {
  return `--primary:${theme.primary};--secondary:${theme.secondary};--accent:${theme.accent}`;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function escapeAttr(value) {
  return escapeHtml(value);
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function distance(a, b) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

function circle(ctx, x, y, r, fill) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function shuffle(values) {
  return values
    .map((value) => ({ value, sort: Math.random() }))
    .sort((a, b) => a.sort - b.sort)
    .map(({ value }) => value);
}

render();
