(function () {
  "use strict";

  var KEY = "duffliders-mybar-v1";
  var DB = "duffliders-bar";
  var THEMES = {
    hoedown: { paper: "#f3e6cf", ink: "#2a1812", accent: "#7a2a22", accentInk: "#fff8f2" },
    lodge: { paper: "#e7efe4", ink: "#14241a", accent: "#1e4d34", accentInk: "#f4fff7" },
    midnight: { paper: "#12151c", ink: "#f6f0e6", accent: "#e0c48a", accentInk: "#22180c" },
    neon: { paper: "#140814", ink: "#fff5fb", accent: "#ff3d9a", accentInk: "#2a0018" }
  };
  var LIQUIDS = ["#c45a2a", "#e7b15a", "#d24b4b", "#e08a3c", "#f0d48a", "#b5523a"];

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  var DEFAULTS = {
    version: 1,
    kicker: "The Duffliders",
    title: "Welcome to our home",
    subtitle: "What drink would you like?",
    cta: "Pick a drink",
    theme: "hoedown",
    font: "slab",
    colors: clone(THEMES.hoedown),
    confirmPour: true,
    showFinish: true,
    showUnmakeable: true,
    lockMode: "pin",
    pin: "1212",
    machineMode: "simulated",
    wifiBase: "http://mybar.local",
    wifiToken: "",
    pumpCount: 8,
    msPerOz: 10000,
    showCommand: false,
    machineLog: [],
    bottles: [
      { motor: 0, name: "Vodka", demo: true },
      { motor: 1, name: "Tequila", demo: true },
      { motor: 2, name: "Light rum", demo: true },
      { motor: 3, name: "Bourbon", demo: true },
      { motor: 4, name: "Triple sec", demo: true },
      { motor: 5, name: "Lime juice", demo: true },
      { motor: 6, name: "Cranberry juice", demo: true },
      { motor: 7, name: "Simple syrup", demo: true }
    ],
    drinks: null,
    mocktailsSeeded: true,
    sizeMode: "ask"
  };

  var STARTER_LINES = [
    "Margarita | tequila 2, triple sec 1, lime juice 1 || salt the rim, ice in a rocks glass >> lime wedge",
    "Cosmopolitan | vodka 1.5, triple sec 0.5, lime juice 0.5, cranberry juice 1 || chilled coupe >> orange twist",
    "Daiquiri | light rum 2, lime juice 1, simple syrup 0.75 || ice >> lime wedge",
    "Whiskey Sour | bourbon 2, lime juice 1, simple syrup 0.75 || ice in a rocks glass >> cherry, orange slice",
    "Cape Codder | vodka 1.5, cranberry juice 4 || ice in a tall glass >> lime wedge",
    "Sea Breeze | vodka 1.5, cranberry juice 3, top with grapefruit juice 1.5 * || ice in a tall glass >> lime wedge",
    "Lemon Drop | vodka 2, triple sec 0.5, lime juice 0.75, simple syrup 0.5 || sugar the rim, chilled glass >> lime wedge",
    "Moscow Mule | vodka 1.5, lime juice 0.5, top with ginger beer 4 * || ice in a tall glass >> lime wedge",
    "Tequila Sunrise | tequila 2, cranberry juice 3, top with orange juice 2 * || ice >> a splash of grenadine (about ¼ oz), cherry",
    "Rum and Coke | light rum 2, lime juice 0.25, top with cola 4 * || ice in a tall glass >> lime wedge"
  ].join("\n");

  /* Alcohol-free drinks. Everything pumped here is on the default bottles
     (lime juice, cranberry juice, simple syrup); the fizzy part is poured by hand. */
  var MOCKTAIL_LINES = [
    "Ranch Hand Mule | lime juice 0.75, simple syrup 0.25, top with ginger beer 5 * || ice in a tall glass >> lime wedge, mint sprig",
    "Cranberry Kicker | cranberry juice 3, lime juice 0.5, top with ginger beer 3 * || ice in a tall glass >> lime wedge",
    "Dusty Trail Limeade | lime juice 1.5, simple syrup 1.25, top with soda water 4 * || ice in a tall glass >> lime wheel",
    "Sundown Sipper | cranberry juice 2, lime juice 0.25, top with orange juice 3 * || ice in a tall glass >> orange slice, cherry",
    "Cowpoke Shirley Temple | lime juice 0.25, top with ginger ale 5 *, splash grenadine * || ice in a tall glass >> cherries"
  ].join("\n");

  /* Built-in recipes as they shipped before the hand-poured steps had amounts.
     A saved drink that still matches one of these exactly was never edited, so it
     is swapped for the new wording. Anything Kevin changed is left alone. */
  var LEGACY_LINES = [
    "Sea Breeze | vodka 1.5, cranberry juice 3, top with grapefruit juice * || ice in a tall glass >> lime wedge",
    "Moscow Mule | vodka 1.5, lime juice 0.5, top with ginger beer * || ice in a tall glass >> lime wedge",
    "Tequila Sunrise | tequila 2, cranberry juice 3, top with orange juice * || ice >> splash grenadine, cherry",
    "Rum and Coke | light rum 2, lime juice 0.25, top with cola * || ice in a tall glass >> lime wedge",
    "Ranch Hand Mule | lime juice 0.75, simple syrup 0.25, top with ginger beer * || ice in a tall glass >> lime wedge, mint sprig",
    "Cranberry Kicker | cranberry juice 3, lime juice 0.5, top with ginger beer * || ice in a tall glass >> lime wedge",
    "Dusty Trail Limeade | lime juice 1.5, simple syrup 1.25, top with soda water * || ice in a tall glass >> lime wheel",
    "Sundown Sipper | cranberry juice 2, lime juice 0.25, top with orange juice * || ice in a tall glass >> orange slice, cherry",
    "Cowpoke Shirley Temple | lime juice 0.25, top with ginger ale *, splash grenadine * || ice in a tall glass >> cherries"
  ].join("\n");

  /* Plain shots from any bottle. Standard US pour sizes. */
  var SHOTS = [
    { key: "single", label: "Single", oz: 1.5 },
    { key: "double", label: "Double", oz: 3 }
  ];
  var MENU_FILTERS = [
    { key: "all", label: "Everything" },
    { key: "cocktails", label: "Cocktails" },
    { key: "mocktails", label: "Mocktails" },
    { key: "shots", label: "Shots" }
  ];
  var menuFilter = "all";

  /* Short and Tall. The menu recipes are Tall: about 7 ½ oz of liquid for a
     12 oz highball with ice. Short is 60% of everything for an 8 oz rocks glass
     with ice (at most about 4 ½ oz of liquid). Splashes and garnishes stay as they are. */
  var SIZES = {
    "short": { key: "short", label: "Short", glass: "rocks glass", glassNote: "Rocks glass · about 8 oz", factor: 0.6 },
    "tall": { key: "tall", label: "Tall", glass: "tall glass", glassNote: "Highball · about 12 oz", factor: 1 }
  };

  function starterDrinks() {
    var list = DuffRecipes.parseDrinkLines(STARTER_LINES).drinks;
    DuffRecipes.parseDrinkLines(MOCKTAIL_LINES).drinks.forEach(function (drink, i) {
      drink.id = "mocktail-" + i;
      list.push(drink);
    });
    return list;
  }

  function upgradeBuiltIns(drinks) {
    var oldByName = {};
    DuffRecipes.parseDrinkLines(LEGACY_LINES).drinks.forEach(function (drink) {
      oldByName[DuffRecipes.norm(drink.name)] = DuffRecipes.formatDrinkLines([drink]);
    });
    var newByName = {};
    starterDrinks().forEach(function (drink) { newByName[DuffRecipes.norm(drink.name)] = drink; });
    var changed = 0;
    var next = drinks.map(function (drink) {
      var key = DuffRecipes.norm(drink && drink.name);
      if (!oldByName[key] || !newByName[key]) return drink;
      if (DuffRecipes.formatDrinkLines([drink]) !== oldByName[key]) return drink;
      var fresh = clone(newByName[key]);
      fresh.id = drink.id || fresh.id;
      changed++;
      return fresh;
    });
    return { drinks: next, changed: changed };
  }

  var state = loadState();
  if (state.needsSave) {
    delete state.needsSave;
    saveState();
  }
  var photoUrl = "";
  var photoBackup = { data: null, pending: null };
  var BACKUP_APP = "duffliders-mybar";
  var BACKUP_FORMAT = 1;
  var pendingRestore = null;
  var defaultPoster = (function () {
    var img = document.getElementById("poster-img");
    return (img && img.getAttribute("src")) || "assets/hoedown-bg.jpg";
  })();
  var usingUpload = false;
  var pourAbort = null;
  var toastTimer = null;
  var linesDirty = false;

  var app = document.getElementById("app");
  var photo = document.getElementById("photo");
  var toast = document.getElementById("toast");

  function $(id) { return document.getElementById(id); }

  function hostMightBeBoard() {
    var host = location.hostname;
    if (host === "mybar.local" || host === "localhost" || host === "127.0.0.1") return true;
    if (/^10\./.test(host) || /^192\.168\./.test(host)) return true;
    if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(host)) return true;
    return false;
  }

  function loadState() {
    var base = clone(DEFAULTS);
    base.drinks = starterDrinks();
    try {
      var raw = localStorage.getItem(KEY);
      if (!raw) return base;
      var saved = JSON.parse(raw);
      var next = Object.assign(base, saved);
      next.colors = Object.assign(clone(THEMES[next.theme] || THEMES.hoedown), saved.colors || {});
      var count = Number(next.pumpCount);
      if (!isFinite(count) || count < 1 || count > 9) count = 8;
      next.pumpCount = count;
      // An empty base means "this page's own board"; keep it on the board's page.
      if (!next.wifiBase && !(next.wifiBase === "" && hostMightBeBoard())) next.wifiBase = "http://mybar.local";
      if (next.wifiToken == null) next.wifiToken = "";
      next.bottles = normalizeBottles(saved.bottles || base.bottles, count);
      next.drinks = (Array.isArray(saved.drinks) && saved.drinks.length ? saved.drinks : base.drinks).map(function (drink) {
        if (!Array.isArray(drink.before)) drink.before = [];
        if (!Array.isArray(drink.after)) drink.after = Array.isArray(drink.finish) ? drink.finish.slice() : [];
        return drink;
      });
      if (Array.isArray(saved.drinks) && saved.drinks.length && !saved.mocktailsSeeded) {
        // Menus saved before the mocktails existed get them once. Deleting one later sticks.
        var have = next.drinks.map(function (drink) { return DuffRecipes.norm(drink.name); });
        starterDrinks().filter(function (drink) { return /^mocktail-/.test(drink.id); }).forEach(function (drink) {
          if (have.indexOf(DuffRecipes.norm(drink.name)) < 0) next.drinks.push(drink);
        });
        next.needsSave = true;
      }
      next.mocktailsSeeded = true;
      var upgraded = upgradeBuiltIns(next.drinks);
      if (upgraded.changed) {
        next.drinks = upgraded.drinks;
        next.needsSave = true;
      }
      if (typeof next.showFinish !== "boolean") next.showFinish = true;
      if (["ask", "tall", "short"].indexOf(next.sizeMode) < 0) next.sizeMode = "ask";
      next.machineLog = Array.isArray(saved.machineLog) ? saved.machineLog.slice(-40) : [];
      if (!/^\d{4,6}$/.test(String(next.pin || ""))) next.pin = "1212";
      return next;
    } catch (err) {
      return base;
    }
  }

  function saveState() {
    var copy = clone(state);
    try {
      localStorage.setItem(KEY, JSON.stringify(copy));
    } catch (err) {
      showToast("This browser would not store the settings. Try hosting the page instead of opening the file directly.");
    }
  }

  function normalizeBottles(list, count) {
    var n = Number(count);
    if (!isFinite(n) || n < 1) n = 8;
    if (n > 9) n = 9;
    var next = [];
    for (var motor = 0; motor < n; motor++) {
      var found = (list || []).filter(function (b) { return Number(b.motor) === motor; })[0];
      next.push({
        motor: motor,
        name: found && found.name ? String(found.name) : "",
        demo: found ? !!found.demo : true
      });
    }
    return next;
  }

  function showToast(text) {
    toast.textContent = text;
    toast.classList.add("is-on");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toast.classList.remove("is-on"); }, 3200);
  }

  function showScreen(id) {
    document.querySelectorAll(".screen").forEach(function (screen) {
      var on = screen.id === id;
      screen.classList.toggle("is-on", on);
      screen.hidden = !on;
    });
    document.body.dataset.screen = id.replace("screen-", "");
  }

  function applyLook() {
    var colors = state.colors || THEMES.hoedown;
    app.dataset.font = state.font || "slab";
    app.style.setProperty("--paper", colors.paper);
    app.style.setProperty("--ink", colors.ink);
    app.style.setProperty("--accent", colors.accent);
    app.style.setProperty("--accent-ink", colors.accentInk || "#fff8f2");
    app.style.setProperty("--field", mix(colors.paper, colors.ink, 0.06));
    app.style.setProperty("--card", mix(colors.paper, "#fffaf3", state.theme === "midnight" || state.theme === "neon" ? 0.04 : 0.35));
    app.style.setProperty("--muted", mix(colors.ink, colors.paper, 0.35));
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", colors.accent);
    document.querySelectorAll("#theme-row button").forEach(function (button) {
      button.classList.toggle("is-on", button.dataset.theme === state.theme);
    });
  }

  function mix(a, b, t) {
    function hex(c) {
      var n = c.replace("#", "");
      if (n.length === 3) n = n[0] + n[0] + n[1] + n[1] + n[2] + n[2];
      return [parseInt(n.slice(0, 2), 16), parseInt(n.slice(2, 4), 16), parseInt(n.slice(4, 6), 16)];
    }
    var ca = hex(a);
    var cb = hex(b);
    var out = ca.map(function (channel, i) {
      return Math.round(channel + (cb[i] - channel) * t);
    });
    return "rgb(" + out.join(",") + ")";
  }

  function renderWelcome() {
    $("welcome-kicker").textContent = state.kicker || "";
    $("welcome-kicker").hidden = !state.kicker;
    $("welcome-title").textContent = state.title || "";
    $("welcome-sub").textContent = state.subtitle || "";
    $("welcome-go").textContent = state.cta || "Pick a drink";
    var chip = $("mode-chip");
    var label = "Practice mode";
    if (state.machineMode === "wifi") label = "Wi-Fi";
    else if (state.machineMode === "ble") label = MyBarControl.connected() ? "MyBar connected" : "Not connected";
    chip.textContent = label;
    chip.classList.toggle("is-live", state.machineMode === "wifi" || (state.machineMode === "ble" && MyBarControl.connected()));
  }

  function plans() {
    return state.drinks.map(function (drink) {
      return { drink: drink, plan: DuffRecipes.planDrink(drink, state.bottles, state.msPerOz) };
    });
  }

  function renderMenuTabs() {
    var row = $("menu-tabs");
    if (!row) return;
    row.replaceChildren();
    MENU_FILTERS.forEach(function (item) {
      var button = document.createElement("button");
      button.type = "button";
      button.className = "menu-tab" + (menuFilter === item.key ? " is-on" : "");
      button.textContent = item.label;
      button.setAttribute("aria-pressed", menuFilter === item.key ? "true" : "false");
      button.addEventListener("click", function () {
        menuFilter = item.key;
        renderDrinks();
        var scroller = document.scrollingElement || document.documentElement;
        if (scroller) scroller.scrollTop = 0;
      });
      row.appendChild(button);
    });
  }

  function sectionHead(grid, title, note) {
    var head = document.createElement("div");
    head.className = "menu-section";
    var h = document.createElement("h3");
    h.textContent = title;
    head.appendChild(h);
    if (note) {
      var p = document.createElement("p");
      p.textContent = note;
      head.appendChild(p);
    }
    grid.appendChild(head);
  }

  function emptyNote(grid, text) {
    var empty = document.createElement("p");
    empty.className = "empty";
    empty.textContent = text;
    grid.appendChild(empty);
  }

  function drinkCard(row) {
    var button = document.createElement("button");
    button.type = "button";
    button.className = "drink" + (row.plan.ok ? "" : " is-out") + (row.mocktail ? " is-mocktail" : "");
    if (row.mocktail) {
      var badge = document.createElement("span");
      badge.className = "drink-badge";
      badge.textContent = "Mocktail · no alcohol";
      button.appendChild(badge);
    }
    var name = document.createElement("span");
    name.className = "drink-name";
    name.textContent = row.drink.name;
    var recipe = document.createElement("span");
    recipe.className = "drink-recipe";
    (row.drink.ingredients || []).forEach(function (ing) {
      var bit = document.createElement("span");
      bit.className = "ing-bit";
      bit.textContent = ing.manual ? handText(ing) : ing.name + " " + formatOz(ing.oz);
      recipe.appendChild(bit);
    });
    button.append(name, recipe);
    if (!row.plan.ok) {
      var miss = document.createElement("span");
      miss.className = "drink-missing";
      miss.textContent = row.plan.missing.length ? "Needs " + row.plan.missing.join(" and ") : "Add an ingredient with an amount";
      button.appendChild(miss);
    }
    button.addEventListener("click", function () { pickSize(row); });
    return button;
  }

  function shotBottles() {
    var seen = [];
    return state.bottles.filter(function (bottle) {
      var key = DuffRecipes.norm(bottle.name);
      if (!key || seen.indexOf(key) >= 0) return false;
      seen.push(key);
      return true;
    });
  }

  function shotRow(bottle, size) {
    var drink = {
      id: "shot-" + bottle.motor + "-" + size.key,
      name: bottle.name + " · " + size.label.toLowerCase() + " shot",
      ingredients: [{ name: bottle.name, oz: size.oz, manual: false }],
      before: [],
      after: [],
      shot: true
    };
    return { drink: drink, plan: DuffRecipes.planDrink(drink, state.bottles, state.msPerOz), shot: true };
  }

  function shotCard(bottle) {
    var card = document.createElement("div");
    card.className = "drink shot-card";
    var name = document.createElement("span");
    name.className = "drink-name";
    name.textContent = bottle.name;
    var meta = document.createElement("span");
    meta.className = "drink-recipe";
    meta.textContent = "Pump " + (bottle.motor + 1) + (DuffRecipes.isSoftIngredient(bottle.name) ? " · no alcohol" : "");
    var buttons = document.createElement("div");
    buttons.className = "shot-buttons";
    SHOTS.forEach(function (size) {
      var button = document.createElement("button");
      button.type = "button";
      button.className = "shot-btn shot-" + size.key;
      button.setAttribute("aria-label", size.label + " shot of " + bottle.name + ", " + formatOz(size.oz));
      var big = document.createElement("strong");
      big.textContent = size.label;
      var small = document.createElement("small");
      small.textContent = formatOz(size.oz);
      button.append(big, small);
      button.addEventListener("click", function () { chooseDrink(shotRow(bottle, size)); });
      buttons.appendChild(button);
    });
    card.append(name, meta, buttons);
    return card;
  }

  function renderDrinks() {
    var grid = $("drink-grid");
    grid.replaceChildren();
    renderMenuTabs();
    var rows = plans();
    rows.forEach(function (row) { row.mocktail = DuffRecipes.isMocktail(row.drink); });
    var shown = rows.filter(function (row) {
      return state.showUnmakeable || row.plan.ok;
    });
    var makeable = rows.filter(function (row) { return row.plan.ok; }).length;
    $("drink-count").textContent = makeable + " ready" + (state.showUnmakeable ? " · " + (rows.length - makeable) + " short a bottle" : "");
    var anyDemo = state.bottles.some(function (b) { return b.demo && b.name; });
    var banner = $("demo-banner");
    banner.hidden = !anyDemo;
    banner.textContent = "Demo bottle set. These pumps are pretend until the MyBar is on the bench. Practice mode will not run a motor.";
    var cocktails = shown.filter(function (row) { return !row.mocktail; });
    var mocktails = shown.filter(function (row) { return row.mocktail; });
    var all = menuFilter === "all";
    grid.dataset.filter = menuFilter;

    if (all || menuFilter === "cocktails") {
      if (all) sectionHead(grid, "Cocktails");
      if (cocktails.length) cocktails.forEach(function (row) { grid.appendChild(drinkCard(row)); });
      else emptyNote(grid, "Nothing on the menu matches the bottles. Add a bottle in settings, or show every drink.");
    }
    if (all || menuFilter === "mocktails") {
      sectionHead(grid, "Mocktails", "No alcohol. The fizz goes in by hand.");
      if (mocktails.length) mocktails.forEach(function (row) { grid.appendChild(drinkCard(row)); });
      else emptyNote(grid, "No mocktails ready with these bottles. Lime juice, cranberry juice, or simple syrup on a pump opens them up.");
    }
    if (all || menuFilter === "shots") {
      sectionHead(grid, "Shots", "A single is " + formatOz(SHOTS[0].oz) + ", a double is " + formatOz(SHOTS[1].oz) + ". Pour one on its own or on top of a drink you just made.");
      var bottles = shotBottles();
      if (bottles.length) bottles.forEach(function (bottle) { grid.appendChild(shotCard(bottle)); });
      else emptyNote(grid, "No bottles are set up yet. Name a pump in settings.");
    }
  }

  function recipeLine(drink) {
    return (drink.ingredients || []).map(function (ing) {
      if (ing.manual) return handText(ing);
      return ing.name + " " + formatOz(ing.oz);
    }).join(" · ");
  }

  function handText(ing) {
    return DuffRecipes.handStepText(ing, formatOz);
  }

  function sentence(text) {
    text = String(text || "");
    return text.charAt(0).toUpperCase() + text.slice(1);
  }

  function formatOz(oz) {
    var n = Number(oz);
    if (!isFinite(n)) return "";
    var fractions = [[0.125, "⅛"], [0.25, "¼"], [0.333, "⅓"], [0.5, "½"], [0.667, "⅔"], [0.75, "¾"]];
    var whole = Math.floor(n + 1e-6);
    var frac = n - whole;
    var fracTxt = "";
    fractions.forEach(function (pair) {
      if (!fracTxt && Math.abs(frac - pair[0]) < 0.04) fracTxt = pair[1];
    });
    if (!fracTxt && frac > 0.02) return (Math.round(n * 100) / 100) + " oz";
    var head = whole ? String(whole) : "";
    var body = (head + (fracTxt ? (head ? " " : "") + fracTxt : "")).trim() || "0";
    return body + " oz";
  }

  function quarterOz(oz) {
    return Math.max(0.25, Math.round(Number(oz) * 4) / 4);
  }

  function showOz(oz) {
    return formatOz(quarterOz(oz));
  }

  function glassify(steps, size) {
    var label = SIZES[size].glass;
    var mentioned = false;
    var out = (steps || []).map(function (tip) {
      var next = String(tip)
        .replace(/\b(?:tall|rocks|highball|short|wine|martini|collins|old fashioned)\s+glass\b/gi, label)
        .replace(/\bcoupe\b/gi, label)
        .replace(/\bchilled glass\b/gi, "chilled " + label);
      if (next.indexOf(label) >= 0) mentioned = true;
      return next;
    });
    return { steps: out, mentioned: mentioned };
  }

  /* A copy of a menu drink at one size. Pumped amounts scale exactly; the
     amounts a person pours by hand round to the nearest ¼ oz. */
  function sizedRow(row, sizeKey) {
    var size = SIZES[sizeKey] || SIZES.tall;
    var drink = clone(row.drink);
    drink.baseName = row.drink.name;
    drink.size = size.key;
    drink.name = row.drink.name + " · " + size.label;
    drink.ingredients = (drink.ingredients || []).map(function (ing) {
      var next = clone(ing);
      var oz = Number(ing.oz);
      if (oz > 0 && size.factor !== 1) {
        next.oz = ing.manual ? quarterOz(oz * size.factor) : Math.round(oz * size.factor * 1000) / 1000;
      }
      return next;
    });
    var before = glassify(drink.before, size.key);
    drink.before = before.mentioned ? before.steps : ["Use a " + size.glass].concat(before.steps);
    drink.after = glassify(drink.after || drink.finish || [], size.key).steps;
    return { drink: drink, plan: DuffRecipes.planDrink(drink, state.bottles, state.msPerOz), mocktail: row.mocktail, size: size.key };
  }

  function sizeTotal(row, sizeKey) {
    var factor = (SIZES[sizeKey] || SIZES.tall).factor;
    var total = 0;
    (row.drink.ingredients || []).forEach(function (ing) {
      if (Number(ing.oz) > 0) total += Number(ing.oz) * factor;
    });
    return total;
  }

  function pickSize(row) {
    if (!row.plan.ok) {
      chooseDrink(row);
      return;
    }
    if (state.sizeMode === "tall" || state.sizeMode === "short") {
      chooseDrink(sizedRow(row, state.sizeMode));
      return;
    }
    $("size-name").textContent = row.drink.name;
    ["short", "tall"].forEach(function (key) {
      var button = $("size-" + key);
      button.querySelector(".size-note").textContent = SIZES[key].glassNote;
      button.querySelector(".size-amount").textContent = "about " + showOz(sizeTotal(row, key)) + " of drink";
      button.onclick = function (event) {
        event.stopPropagation();
        closeSize();
        chooseDrink(sizedRow(row, key));
      };
    });
    var layer = $("size-layer");
    layer.hidden = false;
    layer.classList.add("is-on");
  }

  function closeSize() {
    var layer = $("size-layer");
    if (!layer) return;
    layer.classList.remove("is-on");
    layer.hidden = true;
  }

  function chooseDrink(row) {
    if (!row.plan.ok) {
      showToast(row.plan.missing.length ? "That one needs " + row.plan.missing.join(" and ") + "." : "That drink has nothing for the pumps.");
      return;
    }
    if (state.machineMode === "ble" && !MyBarControl.connected()) {
      showToast("Live Bluetooth is selected, but the MyBar is not connected. Use practice mode, Wi-Fi, or connect in settings.");
      return;
    }
    var before = state.showFinish === false ? [] : (row.drink.before || []);
    if (before.length) openPrep(row);
    else if (state.confirmPour) openConfirm(row);
    else startPour(row);
  }

  function openPrep(row) {
    $("prep-name").textContent = row.drink.name;
    var list = $("prep-list");
    list.replaceChildren();
    (row.drink.before || []).forEach(function (tip) {
      var li = document.createElement("li");
      li.textContent = tip;
      list.appendChild(li);
    });
    $("prep-yes").onclick = function (event) {
      event.stopPropagation();
      closePrep();
      startPour(row);
    };
    var layer = $("prep-card");
    layer.hidden = false;
    layer.classList.add("is-on");
  }

  function closePrep() {
    var layer = $("prep-card");
    layer.classList.remove("is-on");
    layer.hidden = true;
  }

  function openConfirm(row) {
    $("confirm-title").textContent = row.drink.name;
    $("confirm-kicker").textContent = state.machineMode === "ble"
      ? "This will ask the machine to pump"
      : (state.machineMode === "wifi" ? "This will ask the board over Wi-Fi" : "Practice pour");
    var list = $("confirm-list");
    list.replaceChildren();
    row.plan.steps.forEach(function (step) {
      var li = document.createElement("li");
      li.textContent = step.name + " · " + showOz(step.oz) + " · pump " + step.pump;
      list.appendChild(li);
    });
    row.plan.manual.forEach(function (ing) {
      var li = document.createElement("li");
      li.textContent = "You add: " + sentence(handText(ing));
      list.appendChild(li);
    });
    $("confirm-yes").onclick = function () {
      closeConfirm();
      startPour(row);
    };
    var layer = $("confirm-layer");
    layer.hidden = false;
    layer.classList.add("is-on");
  }

  function closeConfirm() {
    var layer = $("confirm-layer");
    layer.classList.remove("is-on");
    layer.hidden = true;
  }

  function startPour(row) {
    if (pourAbort) pourAbort.abort();
    pourAbort = new AbortController();
    var signal = pourAbort.signal;
    showScreen("screen-pour");
    $("pour-name").textContent = row.drink.name;
    $("pour-kicker").textContent = state.machineMode === "ble" ? "Sending to MyBar" : (state.machineMode === "wifi" ? "Sending over Wi-Fi" : "Practice pour");
    $("pour-cancel").hidden = false;
    $("pour-again").hidden = true;
    $("pour-home").hidden = true;
    $("pour-shot").hidden = true;
    var list = $("pour-list");
    list.replaceChildren();
    row.plan.steps.forEach(function (step, index) {
      var li = document.createElement("li");
      li.dataset.index = String(index);
      var left = document.createElement("span");
      left.textContent = step.name + " " + showOz(step.oz);
      var right = document.createElement("span");
      right.textContent = "pump " + step.pump + (state.showCommand ? " · " + step.motor + "-f-" + step.ms : "");
      li.append(left, right);
      list.appendChild(li);
    });
    row.plan.manual.forEach(function (ing) {
      var li = document.createElement("li");
      li.textContent = "You add: " + sentence(handText(ing));
      list.appendChild(li);
    });
    setFill(0);
    $("streams").classList.add("go");
    var timeout = row.plan.steps.reduce(function (sum, step) { return sum + step.ms; }, 0) + 20000;
    var sawNoGlass = false;
    var visual = playVisual(row.plan, signal);
    var machine = MyBarControl.run(state.machineMode, row.plan.writes, {
      signal: signal,
      timeoutMs: timeout,
      stepMs: prefersReduced() ? 200 : 1050,
      onEvent: function (event) {
        if (event.type === "write" && (state.showCommand || state.machineMode !== "simulated")) {
          logLine((event.simulated ? "practice " : "sent ") + event.command);
        }
        if (event.type === "notify") logLine("board " + event.message);
        if (event.message === "noGlass" || event.type === "noGlass") sawNoGlass = true;
      }
    });
    Promise.all([visual, machine]).then(function (both) {
      if (signal.aborted) return;
      var result = both[1];
      if (sawNoGlass || (result && result.reason === "noGlass")) {
        failPour("The board does not see a glass. Set one under the sensor. Nothing should be pumping.");
        return;
      }
      if (result && !result.ok && result.reason === "disconnected") {
        failPour("Bluetooth dropped. The pour may have stopped.");
        return;
      }
      if (result && !result.ok && result.reason === "timeout") {
        failPour("The board never said it was finished. Check the glass, then use Stop pumps in settings if a motor is still running.");
        return;
      }
      if (result && !result.ok && result.reason !== "cancelled") {
        failPour("The pour stopped (" + result.reason + ").");
        return;
      }
      if (both[0] === "done" && result && result.ok) finishPour(row);
    }).catch(function (err) {
      if (signal.aborted || (err && err.name === "AbortError")) return;
      failPour(err && err.message ? err.message : "The pour stopped.");
    });
  }

  function playVisual(plan, signal) {
    var steps = plan.steps;
    var total = Math.max(steps.length, 1);
    return steps.reduce(function (chain, step, index) {
      return chain.then(function (status) {
        if (status !== "go" || signal.aborted) return "stop";
        document.querySelectorAll("#pour-list li").forEach(function (li, i) {
          li.classList.toggle("is-now", i === index);
          li.classList.toggle("is-done", i < index);
        });
        $("pour-step").textContent = "Pouring " + step.name;
        var color = LIQUIDS[index % LIQUIDS.length];
        $("liquid-b").setAttribute("stop-color", color);
        document.documentElement.style.setProperty("--stream", color);
        setFill((index + 1) / total);
        return wait(prefersReduced() ? 180 : 1050, signal).then(function () { return "go"; });
      });
    }, Promise.resolve("go")).then(function (status) {
      if (status !== "go" || signal.aborted) return "stop";
      if (plan.manual.length) {
        $("pour-step").textContent = "Your turn: " + plan.manual.map(function (ing) { return handText(ing); }).join(", ");
        return wait(prefersReduced() ? 200 : 800, signal).then(function () {
          if (state.machineMode !== "simulated") $("pour-step").textContent = "Waiting for the board to finish.";
          return "done";
        });
      }
      if (state.machineMode !== "simulated") $("pour-step").textContent = "Waiting for the board to finish.";
      return "done";
    }).catch(function () { return "stop"; });
  }

  function setFill(amount) {
    var y = 170 - Math.round(130 * Math.max(0, Math.min(1, amount)));
    $("liquid").setAttribute("y", String(y));
    $("pour-fill").style.width = Math.round(amount * 100) + "%";
  }

  var finishTimer = null;

  function finishTips(row) {
    var tips = [];
    (row.drink.after || row.drink.finish || []).forEach(function (tip) {
      if (tip && tips.indexOf(tip) < 0) tips.push(tip);
    });
    (row.plan.manual || []).forEach(function (ing) {
      var text = sentence(handText(ing));
      if (ing.name && tips.indexOf(text) < 0) tips.push(text);
    });
    return tips;
  }

  function hideFinishCard() {
    clearTimeout(finishTimer);
    var card = $("finish-card");
    if (!card) return;
    card.classList.remove("is-on");
    card.hidden = true;
  }

  function showFinishCard(row) {
    var tips = finishTips(row);
    if (!state.showFinish || !tips.length) return;
    $("finish-name").textContent = row.drink.name;
    var list = $("finish-list");
    list.replaceChildren();
    tips.forEach(function (tip) {
      var li = document.createElement("li");
      li.textContent = tip;
      list.appendChild(li);
    });
    var card = $("finish-card");
    card.hidden = false;
    card.classList.add("is-on");
    clearTimeout(finishTimer);
    finishTimer = setTimeout(hideFinishCard, 20000);
  }

  function finishPour(row) {
    $("streams").classList.remove("go");
    $("pour-step").textContent = "It's ready.";
    $("pour-cancel").hidden = true;
    $("pour-again").hidden = false;
    $("pour-home").hidden = false;
    $("pour-shot").hidden = !shotBottles().length;
    setFill(1);
    renderWelcome();
    if (row) showFinishCard(row);
  }

  function failPour(message) {
    if (pourAbort) pourAbort.abort();
    $("streams").classList.remove("go");
    $("pour-kicker").textContent = "Stopped";
    $("pour-step").textContent = message;
    $("pour-cancel").hidden = true;
    $("pour-again").hidden = false;
    $("pour-home").hidden = false;
  }

  function wait(ms, signal) {
    return new Promise(function (resolve, reject) {
      var timer = setTimeout(resolve, ms);
      if (signal) {
        signal.addEventListener("abort", function () {
          clearTimeout(timer);
          reject(new DOMException("aborted", "AbortError"));
        }, { once: true });
      }
    });
  }

  function prefersReduced() {
    return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function logLine(text) {
    var stamp = new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit", second: "2-digit" });
    state.machineLog.push(stamp + "  " + text);
    state.machineLog = state.machineLog.slice(-40);
    saveState();
    var log = $("machine-log");
    if (log) log.textContent = state.machineLog.join("\n");
  }

  function fillSettings() {
    $("set-kicker").value = state.kicker || "";
    $("set-title").value = state.title || "";
    $("set-sub").value = state.subtitle || "";
    $("set-cta").value = state.cta || "";
    $("set-font").value = state.font || "slab";
    $("color-accent").value = toHex(state.colors.accent);
    $("color-ink").value = toHex(state.colors.ink);
    $("color-paper").value = toHex(state.colors.paper);
    $("set-show-all").checked = !!state.showUnmakeable;
    $("set-confirm").checked = !!state.confirmPour;
    $("set-finish").checked = state.showFinish !== false;
    $("set-size").value = state.sizeMode || "ask";
    $("set-lock").value = state.lockMode;
    $("set-pin").value = state.pin;
    $("set-ms").value = state.msPerOz;
    $("set-debug").checked = !!state.showCommand;
    $("mode-sim").classList.toggle("is-on", state.machineMode === "simulated");
    $("mode-wifi").classList.toggle("is-on", state.machineMode === "wifi");
    $("mode-ble").classList.toggle("is-on", state.machineMode === "ble");
    $("set-wifi-base").value = state.wifiBase || "http://mybar.local";
    $("set-wifi-token").value = state.wifiToken || "";
    $("set-pumps").value = state.pumpCount || 8;
    MyBarControl.configure({ base: state.wifiBase, token: state.wifiToken });
    $("machine-help").textContent = "Practice mode sends nothing. Wi-Fi talks to the 1.97-wifi board at the address below. Live Bluetooth uses the same commands as stock 1.96. None of the live paths have been tried on this PCB.";
    $("ble-help").textContent = MyBarControl.bluetoothAvailable()
      ? "This browser can request Bluetooth. Pick the device named MyBar. A glass has to sit under the sensor or the board answers noGlass. iPad Safari cannot do this. The Bluefy browser on iPad can. Still untested on the real board."
      : "This browser has no Web Bluetooth. Stock iPad Safari is in that group. The Bluefy browser on iPad does support it. Wi-Fi mode is the path Safari can use once the board is on the house network.";
    $("ble-connect").disabled = !MyBarControl.bluetoothAvailable();
    $("bottle-help").textContent = "Pump 1 on the screen is motor 0. This machine defaults to 8 pumps. Stock firmware 1.96 has no separate 8-pump sketch; it always builds nine driver slots, and this build leaves the ninth off unless you raise the count. A star on a drink, or a line that says top with, is poured by hand.";
    $("machine-log").textContent = (state.machineLog || []).join("\n");
    $("photo-preview").style.backgroundImage = photo.style.backgroundImage || "";
    $("backup-status").textContent = "";
    $("backup-link").hidden = true;
    renderEditors();
    if (!linesDirty) $("drink-lines").value = DuffRecipes.formatDrinkLines(state.drinks);
    applyLook();
  }

  function renderEditors() {
    var drinks = $("drink-editor");
    drinks.replaceChildren();
    state.drinks.forEach(function (drink, index) {
      var box = document.createElement("article");
      box.className = "edit-drink";
      var head = document.createElement("header");
      var name = document.createElement("input");
      name.type = "text";
      name.value = drink.name;
      name.setAttribute("aria-label", "Drink name");
      name.addEventListener("input", function () {
        drink.name = name.value;
        syncFromCards();
      });
      var up = smallButton("Up", function () { moveDrink(index, -1); });
      var down = smallButton("Down", function () { moveDrink(index, 1); });
      var remove = smallButton("Remove", function () {
        state.drinks.splice(index, 1);
        syncFromCards();
        renderEditors();
      });
      head.append(name, up, down, remove);
      box.appendChild(head);
      (drink.ingredients || []).forEach(function (ing, ingIndex) {
        var row = document.createElement("div");
        row.className = "ing-row";
        var iname = document.createElement("input");
        iname.type = "text";
        iname.value = ing.name;
        iname.setAttribute("aria-label", "Ingredient");
        iname.addEventListener("input", function () { ing.name = iname.value; syncFromCards(); });
        var oz = document.createElement("input");
        oz.type = "number";
        oz.min = "0";
        oz.step = "0.25";
        oz.value = ing.manual && !(Number(ing.oz) > 0) ? "" : String(ing.oz);
        if (ing.manual) oz.placeholder = "oz";
        oz.setAttribute("aria-label", "Ounces");
        oz.addEventListener("input", function () { ing.oz = Number(oz.value); syncFromCards(); });
        var manual = document.createElement("label");
        manual.className = "check";
        var boxIn = document.createElement("input");
        boxIn.type = "checkbox";
        boxIn.checked = !!ing.manual;
        boxIn.addEventListener("change", function () {
          ing.manual = boxIn.checked;
          if (ing.manual && !(Number(ing.oz) > 0)) ing.oz = 0;
          syncFromCards();
          renderEditors();
        });
        manual.append(boxIn, document.createTextNode("By hand"));
        var del = smallButton("✕", function () {
          drink.ingredients.splice(ingIndex, 1);
          syncFromCards();
          renderEditors();
        });
        del.setAttribute("aria-label", "Remove ingredient");
        row.append(iname, oz, manual, del);
        box.appendChild(row);
      });
      var addIng = smallButton("Add ingredient", function () {
        drink.ingredients = drink.ingredients || [];
        drink.ingredients.push({ name: state.bottles[0] ? state.bottles[0].name : "", oz: 1, manual: false });
        syncFromCards();
        renderEditors();
      });
      box.appendChild(addIng);
      var finishLabel = document.createElement("label");
      finishLabel.className = "field";
      var beforeCaption = document.createElement("span");
      beforeCaption.textContent = "Before the pour, one step per line";
      var beforeBox = document.createElement("textarea");
      beforeBox.rows = 3;
      beforeBox.value = (drink.before || []).join("\n");
      beforeBox.setAttribute("aria-label", "Before steps for " + drink.name);
      beforeBox.addEventListener("input", function () {
        drink.before = beforeBox.value.split("\n").map(function (tip) { return tip.trim(); }).filter(Boolean);
        syncFromCards();
      });
      finishLabel.append(beforeCaption, beforeBox);
      var afterCaption = document.createElement("span");
      afterCaption.textContent = "After the pour, one step per line";
      var afterBox = document.createElement("textarea");
      afterBox.rows = 3;
      afterBox.value = (drink.after || drink.finish || []).join("\n");
      afterBox.setAttribute("aria-label", "Finish steps for " + drink.name);
      afterBox.addEventListener("input", function () {
        drink.after = afterBox.value.split("\n").map(function (tip) { return tip.trim(); }).filter(Boolean);
        syncFromCards();
      });
      finishLabel.append(afterCaption, afterBox);
      box.appendChild(finishLabel);
      drinks.appendChild(box);
    });

    var bottles = $("bottle-editor");
    bottles.replaceChildren();
    state.bottles.forEach(function (bottle) {
      var row = document.createElement("div");
      row.className = "ing-row";
      var label = document.createElement("span");
      label.textContent = "Pump " + (bottle.motor + 1) + " · motor " + bottle.motor;
      var name = document.createElement("input");
      name.type = "text";
      name.value = bottle.name;
      name.setAttribute("aria-label", "Pump " + (bottle.motor + 1) + " bottle");
      name.addEventListener("input", function () {
        bottle.name = name.value;
        saveState();
        renderDrinks();
      });
      var demo = document.createElement("label");
      demo.className = "check";
      var box = document.createElement("input");
      box.type = "checkbox";
      box.checked = !!bottle.demo;
      box.addEventListener("change", function () {
        bottle.demo = box.checked;
        saveState();
        renderDrinks();
      });
      demo.append(box, document.createTextNode("Demo"));
      row.append(label, name, demo);
      bottles.appendChild(row);
    });
  }

  function smallButton(text, onClick) {
    var button = document.createElement("button");
    button.type = "button";
    button.className = "tiny";
    button.textContent = text;
    button.addEventListener("click", onClick);
    return button;
  }

  function syncFromCards() {
    saveState();
    if (document.activeElement !== $("drink-lines")) {
      $("drink-lines").value = DuffRecipes.formatDrinkLines(state.drinks);
      linesDirty = false;
    }
    renderDrinks();
    renderWelcome();
  }

  function moveDrink(index, delta) {
    var next = index + delta;
    if (next < 0 || next >= state.drinks.length) return;
    var item = state.drinks.splice(index, 1)[0];
    state.drinks.splice(next, 0, item);
    syncFromCards();
    renderEditors();
  }

  function toHex(color) {
    if (!color) return "#000000";
    if (color.charAt(0) === "#" && (color.length === 7 || color.length === 4)) {
      if (color.length === 4) return "#" + color[1] + color[1] + color[2] + color[2] + color[3] + color[3];
      return color;
    }
    var found = String(color).match(/\d+/g);
    if (!found || found.length < 3) return "#000000";
    return "#" + found.slice(0, 3).map(function (n) {
      var hex = Number(n).toString(16);
      return hex.length === 1 ? "0" + hex : hex;
    }).join("");
  }

  function openSettings() {
    closePin();
    linesDirty = false;
    fillSettings();
    showScreen("screen-settings");
  }

  function openPin() {
    entered = "";
    renderPinDots();
    var layer = $("pin-layer");
    layer.hidden = false;
    layer.classList.add("is-on");
    document.body.classList.add("pin-open");
  }

  function closePin() {
    var layer = $("pin-layer");
    layer.classList.remove("is-on");
    layer.hidden = true;
    document.body.classList.remove("pin-open");
    entered = "";
  }

  var entered = "";
  function renderPinDots() {
    var dots = "";
    for (var i = 0; i < state.pin.length; i++) dots += i < entered.length ? "●" : "○";
    $("pin-dots").textContent = dots || "○○○○";
  }

  function buildPinPad() {
    var pad = $("pin-keys");
    ["1", "2", "3", "4", "5", "6", "7", "8", "9", "⌫", "0", "C"].forEach(function (key) {
      var button = document.createElement("button");
      button.type = "button";
      button.textContent = key;
      button.addEventListener("click", function () { pressPin(key); });
      pad.appendChild(button);
    });
  }

  function pressPin(key) {
    if (key === "C" || key === "⌫") {
      entered = key === "C" ? "" : entered.slice(0, -1);
      renderPinDots();
      return;
    }
    if (entered.length >= state.pin.length) return;
    entered += key;
    renderPinDots();
    if (entered.length === state.pin.length) {
      if (entered === String(state.pin)) openSettings();
      else {
        $("pin-card").classList.remove("shake");
        void $("pin-card").offsetWidth;
        $("pin-card").classList.add("shake");
        entered = "";
        renderPinDots();
        showToast("That PIN did not match.");
      }
    }
  }

  function onGearClick() {
    if (state.lockMode === "hold") {
      if (!gearHeld) showToast("Hold the gear for a moment.");
      gearHeld = false;
      return;
    }
    if (state.lockMode === "pin") openPin();
    else openSettings();
  }

  var gearHeld = false;
  var gearTimer = null;
  function bindGear(gear) {
    gear.addEventListener("pointerdown", function () {
      if (state.lockMode !== "hold") return;
      gearHeld = false;
      gear.classList.add("is-holding");
      clearTimeout(gearTimer);
      gearTimer = setTimeout(function () {
        gearHeld = true;
        gear.classList.remove("is-holding");
        openSettings();
      }, 800);
    });
    function endHold() {
      clearTimeout(gearTimer);
      gear.classList.remove("is-holding");
    }
    gear.addEventListener("pointerup", endHold);
    gear.addEventListener("pointerleave", endHold);
    gear.addEventListener("pointercancel", endHold);
    gear.addEventListener("click", onGearClick);
  }

  function bindSettings() {
    function words() {
      state.kicker = $("set-kicker").value;
      state.title = $("set-title").value;
      state.subtitle = $("set-sub").value;
      state.cta = $("set-cta").value;
      saveState();
      renderWelcome();
    }
    ["set-kicker", "set-title", "set-sub", "set-cta"].forEach(function (id) {
      $(id).addEventListener("input", words);
    });
    $("set-font").addEventListener("change", function () {
      state.font = $("set-font").value;
      saveState();
      applyLook();
    });
    $("theme-row").addEventListener("click", function (event) {
      var button = event.target.closest("button");
      if (!button) return;
      state.theme = button.dataset.theme;
      state.colors = clone(THEMES[state.theme]);
      saveState();
      fillSettings();
    });
    function colors() {
      state.colors.accent = $("color-accent").value;
      state.colors.ink = $("color-ink").value;
      state.colors.paper = $("color-paper").value;
      state.colors.accentInk = contrastInk(state.colors.accent);
      saveState();
      applyLook();
    }
    ["color-accent", "color-ink", "color-paper"].forEach(function (id) {
      $(id).addEventListener("input", colors);
    });
    $("set-show-all").addEventListener("change", function () {
      state.showUnmakeable = $("set-show-all").checked;
      saveState();
      renderDrinks();
    });
    $("set-confirm").addEventListener("change", function () {
      state.confirmPour = $("set-confirm").checked;
      saveState();
    });
    $("set-finish").addEventListener("change", function () {
      state.showFinish = $("set-finish").checked;
      saveState();
    });
    $("set-size").addEventListener("change", function () {
      state.sizeMode = $("set-size").value;
      saveState();
    });
    $("set-lock").addEventListener("change", function () {
      state.lockMode = $("set-lock").value;
      saveState();
    });
    $("set-pin").addEventListener("change", function () {
      var pin = $("set-pin").value.trim();
      if (!/^\d{4,6}$/.test(pin)) {
        showToast("Use 4 to 6 digits.");
        $("set-pin").value = state.pin;
        return;
      }
      state.pin = pin;
      saveState();
    });
    $("set-ms").addEventListener("change", function () {
      var ms = Number($("set-ms").value);
      if (!isFinite(ms) || ms < 100 || ms > 60000) {
        showToast("Use a number between 100 and 60000.");
        $("set-ms").value = state.msPerOz;
        return;
      }
      state.msPerOz = Math.round(ms);
      saveState();
    });
    $("set-debug").addEventListener("change", function () {
      state.showCommand = $("set-debug").checked;
      saveState();
    });
    $("add-drink").addEventListener("click", function () {
      state.drinks.push({ id: "drink-" + Date.now(), name: "New drink", ingredients: [{ name: state.bottles[0] ? state.bottles[0].name : "Vodka", oz: 2, manual: false }], before: [], after: [] });
      syncFromCards();
      renderEditors();
    });
    $("drink-lines").addEventListener("input", function () { linesDirty = true; });
    $("apply-lines").addEventListener("click", function () {
      var parsed = DuffRecipes.parseDrinkLines($("drink-lines").value);
      $("line-status").textContent = parsed.errors.length ? parsed.errors.join(" ") : parsed.drinks.length + " drinks on the menu.";
      if (parsed.errors.length) return;
      if (!parsed.drinks.length) {
        showToast("Keep at least one drink, or reset the party setup.");
        return;
      }
      state.drinks = parsed.drinks;
      linesDirty = false;
      saveState();
      renderEditors();
      renderDrinks();
      showToast("Menu updated.");
    });
    function setMode(mode) {
      state.machineMode = mode;
      saveState();
      fillSettings();
      renderWelcome();
    }
    $("mode-sim").addEventListener("click", function () { setMode("simulated"); });
    $("mode-wifi").addEventListener("click", function () { setMode("wifi"); });
    $("mode-ble").addEventListener("click", function () { setMode("ble"); });
    $("set-wifi-base").addEventListener("change", function () {
      state.wifiBase = $("set-wifi-base").value.trim() || "http://mybar.local";
      saveState();
      MyBarControl.configure({ base: state.wifiBase, token: state.wifiToken });
    });
    $("set-wifi-token").addEventListener("change", function () {
      state.wifiToken = $("set-wifi-token").value.trim();
      saveState();
      MyBarControl.configure({ base: state.wifiBase, token: state.wifiToken });
    });
    $("set-pumps").addEventListener("change", function () {
      var n = Number($("set-pumps").value);
      if (!isFinite(n) || n < 1 || n > 9) {
        showToast("Use 1 to 9 pumps. This machine starts at 8.");
        $("set-pumps").value = state.pumpCount;
        return;
      }
      state.pumpCount = n;
      state.bottles = normalizeBottles(state.bottles, n);
      saveState();
      renderEditors();
      renderDrinks();
    });
    function wifiJob(path, body, label) {
      if (state.machineMode !== "wifi") {
        showToast("Switch to Wi-Fi mode first. Practice mode will not run a pump.");
        return;
      }
      if (!window.confirm(label)) return;
      MyBarControl.configure({ base: state.wifiBase, token: state.wifiToken });
      fetch(String(state.wifiBase).replace(/\/$/, "") + path, {
        method: "POST",
        headers: Object.assign({ "Content-Type": "application/json" }, state.wifiToken ? { "X-MyBar-Token": state.wifiToken } : {}),
        body: JSON.stringify(body),
        mode: "cors"
      }).then(function (res) { return res.text().then(function (text) { return { ok: res.ok, text: text }; }); })
        .then(function (result) {
          logLine(path + " " + result.text);
          showToast(result.ok ? "The board accepted it." : "The board refused it.");
        }).catch(function (err) {
          showToast(err && err.message ? err.message : "Could not reach the board.");
        });
    }
    $("wifi-prime").addEventListener("click", function () {
      wifiJob("/api/prime", { ms: 6000 }, "Run every connected pump forward for 6 seconds? That number is a guess, not a factory prime time.");
    });
    $("wifi-clean").addEventListener("click", function () {
      wifiJob("/api/clean", { ms: 10000 }, "Run every connected pump backward for 10 seconds? Put a glass or a bucket under the nozzles. This is a simple reverse flush, not a stock clean cycle.");
    });
    $("ble-connect").addEventListener("click", function () {
      MyBarControl.connect().then(function (info) {
        logLine("connected " + (info.name || "MyBar"));
        showToast("Connected to " + (info.name || "MyBar") + ". This path is untested on the real board.");
        fillSettings();
        renderWelcome();
      }).catch(function (err) {
        showToast(err && err.message ? err.message : "Bluetooth did not connect.");
      });
    });
    $("ble-disconnect").addEventListener("click", function () {
      MyBarControl.disconnect();
      logLine("disconnected");
      fillSettings();
      renderWelcome();
    });
    $("direct-commands").parentElement.addEventListener("click", function (event) {
      var button = event.target.closest("[data-cmd]");
      if (!button) return;
      var command = button.dataset.cmd;
      if ((command === "distanceSensorOff" || command === "distanceSensorOn") && state.machineMode !== "simulated") {
        var verb = command === "distanceSensorOff" ? "turn the glass sensor OFF" : "turn the glass sensor on";
        if (!window.confirm("Send " + command + " and " + verb + " on the board?")) return;
      }
      MyBarControl.send(state.machineMode, command).then(function (result) {
        logLine((result.simulated ? "practice " : "sent ") + command + (result.reply ? " → " + result.reply : ""));
        fillSettings();
      }).catch(function (err) {
        showToast(err && err.message ? err.message : "Command failed.");
      });
    });
    $("photo-file").addEventListener("change", function () {
      var file = $("photo-file").files && $("photo-file").files[0];
      $("photo-file").value = "";
      if (!file) return;
      compressImage(file).then(function (blob) {
        return saveImage(blob).then(function () { return blob; });
      }).then(function (blob) {
        applyPhotoBlob(blob);
        showToast("Photo saved on this iPad.");
      }).catch(function () {
        showToast("That photo did not open. On iPad, pick it again from Photos.");
      });
    });
    $("photo-reset").addEventListener("click", function () {
      clearImage().then(function () {
        usingUpload = false;
        document.body.classList.remove("has-upload");
        if (photoUrl) URL.revokeObjectURL(photoUrl);
        photoUrl = "";
        showPoster("");
        showToast("Back to the Hoedown poster.");
      });
    });
    $("reset-all").addEventListener("click", function () {
      if (!window.confirm("Reset words, drinks, bottles, colors, and the photo?")) return;
      localStorage.removeItem(KEY);
      clearImage().then(function () {
        state = loadState();
        usingUpload = false;
        document.body.classList.remove("has-upload");
        if (photoUrl) URL.revokeObjectURL(photoUrl);
        photoUrl = "";
        showPoster("");
        applyLook();
        renderWelcome();
        renderDrinks();
        fillSettings();
        showToast("Back to the Hoedown defaults.");
      });
    });
    $("close-settings").addEventListener("click", function () {
      showScreen("screen-welcome");
      renderWelcome();
    });
  }

  function contrastInk(hex) {
    var n = toHex(hex).replace("#", "");
    var r = parseInt(n.slice(0, 2), 16);
    var g = parseInt(n.slice(2, 4), 16);
    var b = parseInt(n.slice(4, 6), 16);
    var y = (r * 299 + g * 587 + b * 114) / 1000;
    return y > 150 ? "#2a1812" : "#fff8f2";
  }

  function compressImage(file) {
    return loadBitmap(file).then(function (img) {
      return blobFromImage(img, 1600, 0.72).then(function (blob) {
        if (blob.size > 900000) return blobFromImage(img, 1280, 0.6);
        return blob;
      });
    });
  }

  function loadBitmap(file) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        URL.revokeObjectURL(url);
        resolve(img);
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        reject(new Error("photo"));
      };
      img.src = url;
    });
  }

  function blobFromImage(img, maxEdge, quality) {
    var scale = Math.min(1, maxEdge / Math.max(img.width, img.height));
    var canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.width * scale));
    canvas.height = Math.max(1, Math.round(img.height * scale));
    canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
    return new Promise(function (resolve, reject) {
      canvas.toBlob(function (blob) {
        if (!blob) reject(new Error("compress"));
        else resolve(blob);
      }, "image/jpeg", quality);
    });
  }

  function idb() {
    return new Promise(function (resolve, reject) {
      var request = indexedDB.open(DB, 1);
      request.onupgradeneeded = function () {
        request.result.createObjectStore("files");
      };
      request.onsuccess = function () { resolve(request.result); };
      request.onerror = function () { reject(request.error); };
    });
  }

  function saveImage(blob) {
    return idb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction("files", "readwrite");
        tx.objectStore("files").put(blob, "background");
        tx.oncomplete = function () { resolve(); };
        tx.onerror = function () { reject(tx.error); };
      });
    }).catch(function () {
      return blobToData(blob).then(function (dataUrl) {
        try {
          localStorage.setItem(KEY + "-photo", dataUrl);
        } catch (err) {
          throw new Error("quota");
        }
      });
    });
  }

  function loadImage() {
    return idb().then(function (db) {
      return new Promise(function (resolve, reject) {
        var tx = db.transaction("files", "readonly");
        var request = tx.objectStore("files").get("background");
        request.onsuccess = function () { resolve(request.result || null); };
        request.onerror = function () { reject(request.error); };
      });
    }).catch(function () { return null; }).then(function (blob) {
      if (blob) return blob;
      var dataUrl = localStorage.getItem(KEY + "-photo");
      return dataUrl || null;
    });
  }

  function clearImage() {
    localStorage.removeItem(KEY + "-photo");
    return idb().then(function (db) {
      return new Promise(function (resolve) {
        var tx = db.transaction("files", "readwrite");
        tx.objectStore("files").delete("background");
        tx.oncomplete = function () { resolve(); };
        tx.onerror = function () { resolve(); };
      });
    }).catch(function () {});
  }

  function blobToData(blob) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onload = function () { resolve(reader.result); };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  function showPoster(url) {
    var img = $("poster-img");
    var blur = $("poster-blur");
    var quoted = url ? 'url("' + url + '")' : "";
    if (!url) rememberPhotoForBackup(null);
    if (img) img.src = url || defaultPoster;
    if (blur) blur.style.backgroundImage = url ? quoted : 'url("' + defaultPoster + '")';
    if (photo) photo.style.backgroundImage = quoted;
    var preview = $("photo-preview");
    if (preview) preview.style.backgroundImage = quoted;
  }

  function rememberPhotoForBackup(source) {
    if (!source) {
      photoBackup = { data: null, pending: null };
      return;
    }
    if (typeof source === "string") {
      photoBackup = { data: source, pending: null };
      return;
    }
    var job = blobToData(source).then(function (dataUrl) {
      if (photoBackup.pending === job) photoBackup = { data: dataUrl, pending: null };
      return dataUrl;
    }).catch(function () {
      if (photoBackup.pending === job) photoBackup = { data: null, pending: null };
      return null;
    });
    photoBackup = { data: null, pending: job };
  }

  function applyPhotoBlob(blob) {
    rememberPhotoForBackup(blob);
    if (photoUrl) URL.revokeObjectURL(photoUrl);
    photoUrl = URL.createObjectURL(blob);
    usingUpload = true;
    document.body.classList.add("has-upload");
    showPoster(photoUrl);
  }

  function applyPhotoData(dataUrl) {
    rememberPhotoForBackup(dataUrl);
    usingUpload = true;
    document.body.classList.add("has-upload");
    showPoster(dataUrl);
  }

  /* ---------- Backup and restore ---------- */

  function todayStamp() {
    var d = new Date();
    function two(n) { return (n < 10 ? "0" : "") + n; }
    return d.getFullYear() + "-" + two(d.getMonth() + 1) + "-" + two(d.getDate());
  }

  function currentSettings() {
    saveState();
    try {
      var raw = localStorage.getItem(KEY);
      if (raw) return JSON.parse(raw);
    } catch (err) {}
    return clone(state);
  }

  function buildBackup(photoData) {
    var payload = {
      app: BACKUP_APP,
      kind: "settings-backup",
      format: BACKUP_FORMAT,
      savedAt: new Date().toISOString(),
      savedFrom: location.protocol === "file:" ? "file" : location.origin,
      storageKey: KEY,
      settings: currentSettings(),
      photo: photoData ? { type: (photoData.match(/^data:([^;,]+)/) || [])[1] || "image/jpeg", dataUrl: photoData } : null
    };
    var text = JSON.stringify(payload);
    var name = "mybar-backup-" + todayStamp() + ".json";
    return { name: name, text: text, payload: payload };
  }

  function backupFile(backup) {
    var blob = new Blob([backup.text], { type: "application/json" });
    var file = null;
    try { file = new File([blob], backup.name, { type: "application/json" }); } catch (err) {}
    return { blob: blob, file: file };
  }

  function offerDownload(backup, blob) {
    var link = $("backup-link");
    if (link.dataset.url) URL.revokeObjectURL(link.dataset.url);
    var url = URL.createObjectURL(blob);
    link.dataset.url = url;
    link.href = url;
    link.download = backup.name;
    link.textContent = "Download " + backup.name;
    link.hidden = false;
    return link;
  }

  function backupSummary(payload) {
    var s = payload.settings || {};
    var drinks = Array.isArray(s.drinks) ? s.drinks.length : 0;
    var bottles = Array.isArray(s.bottles) ? s.bottles.filter(function (b) { return b && b.name; }).length : 0;
    return drinks + " drinks, " + bottles + " bottles" + (payload.photo ? ", and your photo" : ", no photo (the Hoedown poster is built in)");
  }

  function saveBackup() {
    var status = $("backup-status");
    function finish(photoData) {
      var backup = buildBackup(photoData);
      var made = backupFile(backup);
      var link = offerDownload(backup, made.blob);
      status.textContent = "Backup ready: " + backupSummary(backup.payload) + ".";
      var canShare = made.file && navigator.share && navigator.canShare && navigator.canShare({ files: [made.file] });
      if (canShare) {
        navigator.share({ files: [made.file], title: backup.name }).then(function () {
          status.textContent = "Backup saved: " + backupSummary(backup.payload) + ".";
        }).catch(function (err) {
          if (err && err.name === "AbortError") {
            status.textContent = "Backup not saved. Tap Save a backup to try again, or use the download link.";
          } else {
            status.textContent = "Sharing did not open. Tap the download link below to save " + backup.name + ".";
          }
        });
      } else {
        link.click();
        status.textContent = "Backup downloaded as " + backup.name + ": " + backupSummary(backup.payload) + ". If nothing saved, tap the link below.";
      }
    }
    if (photoBackup.pending) {
      // The photo is still being read. This loses the tap, so share falls back to the link.
      status.textContent = "Reading the photo…";
      photoBackup.pending.then(function (data) { finish(data); });
      return;
    }
    finish(photoBackup.data);
  }

  function validateBackup(text) {
    var data;
    try { data = JSON.parse(text); } catch (err) { return { error: "That file is not a MyBar backup (it is not JSON)." }; }
    if (!data || typeof data !== "object" || data.app !== BACKUP_APP || data.kind !== "settings-backup") {
      return { error: "That file is not a MyBar backup." };
    }
    if (typeof data.format !== "number" || data.format > BACKUP_FORMAT) {
      return { error: "That backup came from a newer version of the app. Update the app, then try again." };
    }
    var s = data.settings;
    if (!s || typeof s !== "object" || Array.isArray(s)) return { error: "That backup has no settings inside." };
    if (s.drinks != null && !Array.isArray(s.drinks)) return { error: "The drinks in that backup are damaged." };
    if (Array.isArray(s.drinks) && s.drinks.some(function (d) { return !d || typeof d.name !== "string" || (d.ingredients != null && !Array.isArray(d.ingredients)); })) {
      return { error: "The drinks in that backup are damaged." };
    }
    if (s.bottles != null && (!Array.isArray(s.bottles) || s.bottles.some(function (b) { return !b || typeof b !== "object"; }))) {
      return { error: "The bottles in that backup are damaged." };
    }
    if (data.photo != null) {
      if (typeof data.photo !== "object" || typeof data.photo.dataUrl !== "string" || !/^data:image\/[a-z0-9.+-]+;base64,/i.test(data.photo.dataUrl)) {
        return { error: "The photo in that backup is damaged." };
      }
    }
    return { data: data };
  }

  function dataUrlToBlob(dataUrl) {
    var comma = dataUrl.indexOf(",");
    var type = (dataUrl.slice(5, comma).split(";")[0]) || "image/jpeg";
    var bin = atob(dataUrl.slice(comma + 1));
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type: type });
  }

  /* Machine options depend on where the page is open. On the board's own page
     (mybar.local or a LAN address) the board is the same origin, so Wi-Fi mode
     with an empty base is right, not a github.io-era address. */
  function adaptMachineOptions(settings, boardStatus) {
    var next = clone(settings);
    if (boardStatus && boardStatus.firmware) {
      next.machineMode = "wifi";
      next.wifiBase = "";
    } else if (hostMightBeBoard() && next.machineMode === "wifi") {
      next.wifiBase = "";
    } else if (!hostMightBeBoard() && next.wifiBase === "") {
      next.wifiBase = "http://mybar.local";
    }
    return next;
  }

  function probeBoard() {
    if (!hostMightBeBoard() || location.protocol === "file:") return Promise.resolve(null);
    return fetch("/api/status", { cache: "no-store" }).then(function (res) {
      var kind = res.headers.get("content-type") || "";
      if (!res.ok || kind.indexOf("json") < 0) return null;
      return res.json();
    }).catch(function () { return null; });
  }

  function openRestore(data, fileName) {
    pendingRestore = data;
    var list = $("restore-list");
    list.replaceChildren();
    var when = new Date(data.savedAt);
    var lines = [
      "File: " + fileName,
      "Saved " + (isNaN(when) ? "at an unknown time" : when.toLocaleString([], { dateStyle: "medium", timeStyle: "short" })) + (data.savedFrom && data.savedFrom !== "file" ? " on " + data.savedFrom.replace(/^https?:\/\//, "") : ""),
      "Has " + backupSummary(data)
    ];
    if (data.settings.pin && data.settings.pin !== state.pin) lines.push("The settings PIN will change to the one in the backup.");
    if (hostMightBeBoard()) lines.push("Machine: this is the MyBar's own page, so it will talk to this board over Wi-Fi.");
    lines.forEach(function (text) {
      var li = document.createElement("li");
      li.textContent = text;
      list.appendChild(li);
    });
    var layer = $("restore-layer");
    layer.hidden = false;
    layer.classList.add("is-on");
  }

  function closeRestore() {
    pendingRestore = null;
    var layer = $("restore-layer");
    layer.classList.remove("is-on");
    layer.hidden = true;
  }

  function applyRestore() {
    var data = pendingRestore;
    if (!data) return;
    var button = $("restore-yes");
    button.disabled = true;
    probeBoard().then(function (status) {
      var settings = adaptMachineOptions(data.settings, status);
      var photoStep = data.photo ? saveImage(dataUrlToBlob(data.photo.dataUrl)) : clearImage();
      return photoStep.catch(function () {
        showToast("The photo would not fit on this iPad. Everything else is restored.");
      }).then(function () {
        // Clear the fallback copy when IndexedDB took the photo.
        if (data.photo) {
          return loadImage().then(function (stored) {
            if (stored && typeof stored !== "string") localStorage.removeItem(KEY + "-photo");
          });
        }
      }).then(function () {
        localStorage.setItem(KEY, JSON.stringify(settings));
        try { sessionStorage.setItem(KEY + "-restored", "1"); } catch (err) {}
        location.reload();
      });
    }).catch(function () {
      button.disabled = false;
      showToast("That backup could not be written on this iPad. Nothing was changed.");
    });
  }

  function bindBackup() {
    $("backup-save").addEventListener("click", saveBackup);
    $("restore-file").addEventListener("change", function () {
      var input = $("restore-file");
      var file = input.files && input.files[0];
      input.value = "";
      if (!file) return;
      if (file.size > 30 * 1024 * 1024) {
        showToast("That file is too big to be a MyBar backup.");
        return;
      }
      var reader = new FileReader();
      reader.onload = function () {
        var checked = validateBackup(String(reader.result || ""));
        if (checked.error) {
          $("backup-status").textContent = checked.error;
          showToast(checked.error);
          return;
        }
        openRestore(checked.data, file.name);
      };
      reader.onerror = function () { showToast("That file did not open. Pick it again from Files."); };
      reader.readAsText(file);
    });
    $("restore-no").addEventListener("click", closeRestore);
    $("restore-yes").addEventListener("click", applyRestore);
    $("restore-layer").addEventListener("click", function (event) {
      if (event.target === $("restore-layer")) closeRestore();
    });
    try {
      if (sessionStorage.getItem(KEY + "-restored")) {
        sessionStorage.removeItem(KEY + "-restored");
        setTimeout(function () { showToast("Backup restored. Your drinks, bottles and settings are back."); }, 300);
      }
    } catch (err) {}
  }

  function bindNav() {
    $("welcome-go").addEventListener("click", function () {
      menuFilter = "all";
      renderDrinks();
      showScreen("screen-drinks");
    });
    $("back-home").addEventListener("click", function () { showScreen("screen-welcome"); });
    $("mode-chip").addEventListener("click", function () {
      var note = "Practice mode. Nothing is pumped.";
      if (state.machineMode === "wifi") note = "Wi-Fi mode. Pours go to " + (state.wifiBase || "http://mybar.local") + ". Untested on the real board.";
      else if (state.machineMode === "ble") note = MyBarControl.connected()
        ? "Bluetooth is connected. This path has not been tried on the real board yet."
        : "Bluetooth is selected and not connected.";
      showToast(note);
    });
    $("confirm-no").addEventListener("click", closeConfirm);
    $("confirm-layer").addEventListener("click", function (event) {
      if (event.target === $("confirm-layer")) closeConfirm();
    });
    $("pour-cancel").addEventListener("click", function () {
      if (pourAbort) pourAbort.abort();
      if (state.machineMode === "wifi" || (state.machineMode === "ble" && MyBarControl.connected())) {
        MyBarControl.stop(state.machineMode).catch(function () {});
      }
      logLine("cancelled");
      hideFinishCard();
      $("streams").classList.remove("go");
      showScreen("screen-drinks");
    });
    $("pour-home").addEventListener("click", function () { hideFinishCard(); showScreen("screen-welcome"); });
    $("pour-again").addEventListener("click", function () {
      hideFinishCard();
      renderDrinks();
      showScreen("screen-drinks");
    });
    $("pour-shot").addEventListener("click", function () {
      hideFinishCard();
      menuFilter = "shots";
      renderDrinks();
      showScreen("screen-drinks");
      var scroller = document.scrollingElement || document.documentElement;
      if (scroller) scroller.scrollTop = 0;
    });
    $("finish-card").addEventListener("click", hideFinishCard);
    $("prep-no").addEventListener("click", closePrep);
    $("size-no").addEventListener("click", closeSize);
    $("size-layer").addEventListener("click", function (event) {
      if (event.target === $("size-layer")) closeSize();
    });
    $("prep-card").addEventListener("click", function (event) {
      if (event.target === $("prep-card")) closePrep();
    });
    $("pin-cancel").addEventListener("click", closePin);
    var hintTimer = null;
    $("pin-hint").addEventListener("pointerdown", function () {
      hintTimer = setTimeout(function () {
        state.pin = "1212";
        saveState();
        entered = "";
        renderPinDots();
        showToast("PIN is 1212 again.");
      }, 8000);
    });
    ["pointerup", "pointerleave", "pointercancel"].forEach(function (type) {
      $("pin-hint").addEventListener(type, function () { clearTimeout(hintTimer); });
    });
    document.addEventListener("keydown", function (event) {
      if (event.key === "Escape") {
        closeConfirm();
        closePin();
        closeRestore();
        closeSize();
      }
    });
  }

  function bootFromQuery() {
    var params = new URLSearchParams(location.search);
    var view = params.get("view");
    if (!view) document.body.dataset.screen = "welcome";
    if (view === "drinks" || view === "shots" || view === "mocktails") {
      if (view !== "drinks") menuFilter = view;
      renderDrinks();
      showScreen("screen-drinks");
    } else if (view === "settings" && params.get("host") === "1") {
      openSettings();
    } else if (view === "pour" && params.get("host") === "1") {
      var row = plans().filter(function (item) { return item.plan.ok; })[0];
      if (row) startPour(row);
    }
  }

  function registerWorker() {
    var params = new URLSearchParams(location.search);
    if (params.get("nosw") === "1") return;
    if (location.protocol !== "http:" && location.protocol !== "https:") return;
    if (!("serviceWorker" in navigator)) return;
    if (!document.querySelector('link[rel="manifest"]')) return;
    var hadController = !!navigator.serviceWorker.controller;
    var reloaded = false;
    navigator.serviceWorker.addEventListener("controllerchange", function () {
      // A new version took over. Reload once, but never in the middle of a pour or in settings.
      if (!hadController || reloaded) return;
      if (document.body.dataset.screen !== "welcome") return;
      reloaded = true;
      location.reload();
    });
    navigator.serviceWorker.register("sw.js").catch(function () {});
  }

  buildPinPad();
  bindGear($("gear"));
  bindGear($("card-gear"));
  bindSettings();
  bindBackup();
  bindNav();
  MyBarControl.configure({ base: state.wifiBase, token: state.wifiToken });
  applyLook();
  renderWelcome();
  if ($("poster-blur") && !$("poster-blur").style.backgroundImage) {
    $("poster-blur").style.backgroundImage = 'url("' + defaultPoster + '")';
  }
  if (hostMightBeBoard() && !localStorage.getItem(KEY)) {
    fetch("/api/status", { cache: "no-store" }).then(function (res) {
      var kind = res.headers.get("content-type") || "";
      if (!res.ok || kind.indexOf("json") < 0) return null;
      return res.json();
    }).then(function (status) {
      if (!status || !status.firmware) return;
      state.machineMode = "wifi";
      state.wifiBase = "";
      MyBarControl.configure({ base: "", token: state.wifiToken || "" });
      saveState();
      renderWelcome();
    }).catch(function () {});
  }
  renderDrinks();
  loadImage().then(function (stored) {
    if (!stored) return;
    if (typeof stored === "string") applyPhotoData(stored);
    else applyPhotoBlob(stored);
  }).catch(function () {});
  bootFromQuery();
  registerWorker();
})();
