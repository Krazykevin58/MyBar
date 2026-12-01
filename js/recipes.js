/* Drink lines, bottle matching, and the pour plan.
   A line looks like:
   Hoedown Mule | vodka 1.5, ginger beer 4, lime juice 0.75, mint *
   A trailing * is a garnish. The machine does not pump it.
   Ingredient names have to match a bottle name, ignoring case and extra spaces. */
(function (root) {
  "use strict";

  function norm(value) {
    return String(value || "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, " ")
      .trim();
  }

  function trimNum(n) {
    var rounded = Math.round(Number(n) * 1000) / 1000;
    if (!isFinite(rounded)) return "";
    return String(rounded);
  }

  function slug(name, index) {
    var base = norm(name).replace(/\s+/g, "-");
    return (base || "drink") + "-" + index;
  }

  function parseDrinkLines(text) {
    var drinks = [];
    var errors = [];
    String(text || "").split(/\n/).forEach(function (raw, lineNo) {
      var line = raw.trim();
      if (!line || line.charAt(0) === "#") return;
      var bar = line.indexOf("|");
      var name = (bar === -1 ? line : line.slice(0, bar)).trim();
      var rest = bar === -1 ? "" : line.slice(bar + 1);
      var before = [];
      var after = [];
      var finishAt = rest.indexOf("||");
      if (finishAt >= 0) {
        var block = rest.slice(finishAt + 2);
        rest = rest.slice(0, finishAt);
        var arrow = block.indexOf(">>");
        var chunks = function (text) {
          return text.split(",").map(function (tip) { return tip.trim(); }).filter(Boolean);
        };
        if (arrow >= 0) {
          before = chunks(block.slice(0, arrow));
          after = chunks(block.slice(arrow + 2));
        } else {
          after = chunks(block);
        }
      }
      if (!name) {
        errors.push("Line " + (lineNo + 1) + " needs a name.");
        return;
      }
      var ingredients = [];
      if (rest.trim()) {
        rest.split(",").forEach(function (piece) {
          var token = piece.trim();
          if (!token) return;
          var manual = false;
          if (token.charAt(token.length - 1) === "*") {
            manual = true;
            token = token.slice(0, -1).trim();
          }
          var match = token.match(/^(.*?)(?:\s+(\d*\.?\d+))?$/);
          var iname = (match && match[1] ? match[1] : token).trim();
          if (!iname) return;
          if (manual) {
            // A hand-poured step may carry an amount: "top with ginger beer 4 *".
            ingredients.push({ name: iname, oz: match && match[2] ? Number(match[2]) : 0, manual: true });
            return;
          }
          if (!match || !match[2]) {
            errors.push("Line " + (lineNo + 1) + ': "' + iname + '" needs an amount in ounces.');
            return;
          }
          ingredients.push({ name: iname, oz: Number(match[2]), manual: false });
        });
      }
      drinks.push({ id: slug(name, drinks.length), name: name, ingredients: ingredients, before: before, after: after });
    });
    return { drinks: drinks, errors: errors };
  }

  function formatDrinkLines(drinks) {
    return (drinks || []).map(function (drink) {
      var parts = (drink.ingredients || []).map(function (ing) {
        if (ing.manual) return ing.name + (Number(ing.oz) > 0 ? " " + trimNum(ing.oz) : "") + " *";
        return ing.name + " " + trimNum(ing.oz);
      });
      var line = drink.name + " | " + parts.join(", ");
      var before = drink.before || [];
      var after = drink.after || drink.finish || [];
      if (before.length || after.length) {
        line += " || " + before.join(", ") + " >> " + after.join(", ");
      }
      return line;
    }).join("\n");
  }

  function bottleMap(bottles) {
    var map = new Map();
    (bottles || []).forEach(function (bottle) {
      var key = norm(bottle.name);
      if (!key || map.has(key)) return;
      map.set(key, bottle);
    });
    return map;
  }

  function planDrink(drink, bottles, msPerOz) {
    var map = bottleMap(bottles);
    var missing = [];
    var steps = [];
    var manual = [];
    (drink.ingredients || []).forEach(function (ing) {
      if (!ing || !ing.name) return;
      if (ing.manual) {
        manual.push(ing);
        return;
      }
      var bottle = map.get(norm(ing.name));
      if (!bottle) {
        missing.push(ing.name);
        return;
      }
      var ms = root.MyBarControl.ouncesToMs(ing.oz, msPerOz);
      if (ms <= 0) return;
      steps.push({
        motor: bottle.motor,
        pump: bottle.motor + 1,
        direction: "f",
        ms: ms,
        name: ing.name,
        oz: Number(ing.oz)
      });
    });
    var built = null;
    if (!missing.length && steps.length) {
      built = root.MyBarControl.buildWrites(steps);
    }
    return {
      ok: missing.length === 0 && steps.length > 0,
      missing: missing,
      manual: manual,
      steps: steps,
      batch: built ? built.batch : "",
      writes: built ? built.writes : [],
      empty: !missing.length && !steps.length
    };
  }

  /* A drink counts as a mocktail when every ingredient is something known to be
     alcohol-free (juice, syrup, soda, ginger beer, garnish...) and nothing names a
     spirit. Unknown ingredients keep it off the mocktail list, so a cocktail is
     never labeled alcohol-free by accident. */
  var BOOZE = ["vodka", "tequila", "rum", "gin", "bourbon", "whiskey", "whisky", "scotch", "rye", "brandy",
    "cognac", "mezcal", "sec", "liqueur", "schnapps", "wine", "champagne", "prosecco", "vermouth", "bitters",
    "amaretto", "kahlua", "baileys", "aperol", "campari", "cointreau", "curacao", "chambord", "fireball",
    "malibu", "jagermeister", "sake", "soju", "absinthe", "hard", "spiked", "spirit", "liquor", "moonshine",
    "everclear", "grand marnier", "sloe", "port", "sherry", "ale", "lager", "cider"];
  var SOFT = ["juice", "syrup", "soda", "soda water", "club soda", "sparkling water", "water", "tonic", "ginger beer",
    "ginger ale", "root beer", "cola", "coke", "sprite", "lemon lime", "lemonade", "limeade", "grenadine", "nectar",
    "puree", "honey", "agave", "orgeat", "milk", "cream", "tea", "coffee", "mint", "cherry", "cherries", "lime",
    "lemon", "orange", "wedge", "wheel", "slice", "twist", "peel", "sugar", "salt", "ice", "garnish", "cranberries",
    "seltzer", "sparkling cider", "apple cider", "na", "non alcoholic", "zero proof", "virgin", "mocktail"];

  function hasWord(text, word) {
    return (" " + text + " ").indexOf(" " + word + " ") >= 0;
  }

  function isSoftIngredient(name) {
    var text = norm(name);
    if (!text) return false;
    var safe = text
      .replace(/\b(ginger|root) (beer|ale)\b/g, "softbeer")
      .replace(/\b(sparkling|apple) cider\b/g, "softcider")
      .replace(/\b(soda|sparkling|mineral) water\b/g, "water")
      .replace(/\bnon alcoholic\b|\bzero proof\b|\bna\b/g, "softna");
    var softMarked = /softbeer|softcider|softna/.test(safe);
    if (BOOZE.some(function (word) { return hasWord(safe, word); })) return false;
    if (/\bbeer\b/.test(safe)) return false;
    if (softMarked) return true;
    return SOFT.some(function (word) { return hasWord(text, word); });
  }

  function isMocktail(drink) {
    var list = (drink && drink.ingredients) || [];
    if (!list.length) return false;
    return list.every(function (ing) { return ing && isSoftIngredient(ing.name); });
  }

  /* Words for a hand-poured step, with its amount when it has one.
     "top with ginger beer" + 4 -> "top with 4 oz ginger beer"
     "splash grenadine"         -> "a splash of grenadine (about ¼ oz)" */
  function handStepText(ing, formatOz) {
    var name = String((ing && ing.name) || "").trim();
    var oz = Number(ing && ing.oz);
    var fmt = formatOz || function (n) { return trimNum(n) + " oz"; };
    var splash = name.match(/^(?:a\s+)?splash(?:\s+of)?\s+(.+)$/i);
    if (splash && !(oz > 0)) {
      var what = splash[1].replace(/\s*\(about[^)]*\)\s*$/i, "");
      return "a splash of " + what + " (about ¼ oz)";
    }
    if (!(oz > 0)) return name;
    var top = name.match(/^(top(?:\s+it)?(?:\s+off)?\s+with)\s+(.+)$/i);
    if (top) return top[1] + " " + fmt(oz) + " " + top[2];
    return fmt(oz) + " " + name;
  }

  function _selfTest() {
    function eq(a, b, msg) {
      if (a !== b) throw new Error((msg || "assert") + ": " + JSON.stringify(a) + " !== " + JSON.stringify(b));
    }
    var parsed = parseDrinkLines(
      "# comment\nCampfire Old Fashioned | bourbon 2, simple syrup 0.25, orange peel *\nMargarita | tequila 2, triple sec 1, lime juice 1\n"
    );
    if (parsed.errors.length) throw new Error(parsed.errors.join("; "));
    eq(parsed.drinks.length, 2);
    eq(parsed.drinks[0].ingredients[2].manual, true);
    eq(formatDrinkLines(parsed.drinks).indexOf("orange peel *") > -1, true);
    var finished = parseDrinkLines("Margarita | tequila 2, lime juice 1 || salt rim, ice >> lime wedge");
    eq(finished.drinks[0].before.join("|"), "salt rim|ice");
    eq(finished.drinks[0].after.join("|"), "lime wedge");
    eq(formatDrinkLines(finished.drinks).indexOf("|| salt rim, ice >> lime wedge") > -1, true);
    var bottles = [
      { motor: 0, name: "Bourbon" },
      { motor: 7, name: "Lime juice" },
      { motor: 8, name: "Simple syrup" }
    ];
    var oldF = planDrink(parsed.drinks[0], bottles, 10000);
    eq(oldF.ok, true, "old fashioned");
    eq(oldF.steps.length, 2);
    eq(oldF.steps[0].ms, 20000);
    eq(oldF.manual.length, 1);
    eq(oldF.batch, "0-f-20000-8-f-2500-lockOn");
    var marg = planDrink(parsed.drinks[1], bottles, 10000);
    eq(marg.ok, false);
    eq(marg.missing.join(","), "tequila,triple sec");
    var mocks = parseDrinkLines(
      "Ranch Hand Mule | lime juice 0.75, simple syrup 0.25, top with ginger beer *\n" +
      "Moscow Mule | vodka 1.5, lime juice 0.5, top with ginger beer *\n" +
      "Margarita | tequila 2, triple sec 1, lime juice 1\n" +
      "Hard Lemonade | lemonade 4, hard cider 2\n" +
      "Beer Shandy | lemonade 3, top with beer *\n" +
      "Mystery | lime juice 1, house special 1\n" +
      "Cowpoke Shirley Temple | lime juice 0.25, top with ginger ale *, grenadine *"
    ).drinks;
    eq(isMocktail(mocks[0]), true, "virgin mule");
    eq(isMocktail(mocks[1]), false, "moscow mule");
    eq(isMocktail(mocks[2]), false, "margarita");
    eq(isMocktail(mocks[3]), false, "hard lemonade");
    eq(isMocktail(mocks[4]), false, "shandy");
    eq(isMocktail(mocks[5]), false, "unknown ingredient");
    eq(isMocktail(mocks[6]), true, "shirley temple");
    var topped = parseDrinkLines("Mule | vodka 1.5, top with ginger beer 4 *, splash grenadine *, mint *").drinks[0];
    eq(topped.ingredients[1].oz, 4, "top amount parsed");
    eq(topped.ingredients[1].manual, true);
    eq(topped.ingredients[1].name, "top with ginger beer");
    eq(formatDrinkLines([topped]), "Mule | vodka 1.5, top with ginger beer 4 *, splash grenadine *, mint *");
    eq(handStepText(topped.ingredients[1]), "top with 4 oz ginger beer");
    eq(handStepText(topped.ingredients[2]), "a splash of grenadine (about ¼ oz)");
    eq(handStepText(topped.ingredients[3]), "mint");
    eq(planDrink(topped, [{ motor: 0, name: "Vodka" }], 10000).steps.length, 1, "hand steps are not pumped");
    var bad = parseDrinkLines("Nope | vodka");
    if (!bad.errors.length) throw new Error("missing amount should error");
    return "ok";
  }

  root.DuffRecipes = {
    norm: norm,
    trimNum: trimNum,
    parseDrinkLines: parseDrinkLines,
    formatDrinkLines: formatDrinkLines,
    planDrink: planDrink,
    isMocktail: isMocktail,
    handStepText: handStepText,
    isSoftIngredient: isSoftIngredient,
    _selfTest: _selfTest
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
