/* Duffliders bar — machine control layer.
   BLE commands match diybar/mybar_firmware 1.96 (commit dfb6a9e).
   Wi-Fi mode talks to the 1.97-wifi build at http://mybar.local.
   Practice mode is the default and sends nothing.
   See CONTROL.md and FLASHING.md. Untested on the real board. */
(function (root) {
  "use strict";

  var SERVICE_UUID = "6e400001-b5a3-f393-e0a9-e50e24dcca9e";
  var RX_UUID = "6e400002-b5a3-f393-e0a9-e50e24dcca9e";
  var TX_UUID = "6e400003-b5a3-f393-e0a9-e50e24dcca9e";

  var ble = {
    device: null,
    rx: null,
    tx: null,
    connected: false,
    onNotify: null
  };
  var wifiSettings = { base: "http://mybar.local", token: "" };

  function configure(opts) {
    if (!opts) return;
    if (Object.prototype.hasOwnProperty.call(opts, "base")) {
      wifiSettings.base = String(opts.base).replace(/\/$/, "");
    }
    if (opts.token != null) wifiSettings.token = String(opts.token);
  }

  function wifiHeaders(extra) {
    var headers = extra || {};
    if (wifiSettings.token) headers["X-MyBar-Token"] = wifiSettings.token;
    return headers;
  }

  async function wifiFetch(path, options) {
    var opts = options || {};
    var res = await fetch(wifiSettings.base + path, {
      method: opts.method || "GET",
      headers: wifiHeaders(opts.headers),
      body: opts.body,
      mode: "cors"
    });
    return res;
  }

  function writesToSteps(writes) {
    return (writes || []).filter(function (w) { return w !== "lockOn"; }).map(function (w) {
      var parts = String(w).split("-");
      return { motor: Number(parts[0]), direction: parts[1] || "f", ms: Number(parts[2]) };
    });
  }

  function ouncesToMs(oz, msPerOz) {
    var ms = Math.round(Number(oz) * Number(msPerOz));
    if (!isFinite(ms) || ms <= 0) return 0;
    return ms;
  }

  /* One firmware write is one string. The board does not stitch pieces
     back together, and a default BLE packet holds about 20 bytes.
     A whole cocktail batch is longer than that, so live mode sends
     each short "motor-direction-ms" write on its own, then "lockOn".
     "lockOn" is what makes firmware 1.96 notify "finish" at the end.
     The batch string is still built, because that is the single-write
     form the firmware also accepts when the packet is large enough. */
  function buildWrites(steps) {
    if (!steps || !steps.length) {
      throw new Error("Nothing to pour.");
    }
    var singles = steps.map(function (step) {
      var motor = Number(step.motor);
      var dir = step.direction || "f";
      var ms = Math.round(Number(step.ms));
      if (!isFinite(motor) || motor < 0 || motor > 49 || Math.floor(motor) !== motor) {
        throw new Error("That pump number is not one the firmware accepts.");
      }
      if (dir !== "f" && dir !== "b" && dir !== "s") {
        throw new Error("Direction has to be f, b, or s.");
      }
      if (!isFinite(ms) || ms < 0 || ms > 600000) {
        throw new Error("Pour time has to be between 0 and 10 minutes.");
      }
      return motor + "-" + dir + "-" + ms;
    });
    return {
      singles: singles,
      batch: singles.join("-") + "-lockOn",
      writes: singles.concat(["lockOn"])
    };
  }

  function delay(ms, signal) {
    return new Promise(function (resolve, reject) {
      var timer = setTimeout(function () {
        if (signal) signal.removeEventListener("abort", onAbort);
        resolve();
      }, ms);
      function onAbort() {
        clearTimeout(timer);
        reject(new DOMException("aborted", "AbortError"));
      }
      if (signal) {
        if (signal.aborted) onAbort();
        else signal.addEventListener("abort", onAbort, { once: true });
      }
    });
  }

  function bluetoothAvailable() {
    return typeof navigator !== "undefined" && !!navigator.bluetooth;
  }

  function decodeNote(view) {
    var text = new TextDecoder().decode(view || new DataView(new ArrayBuffer(0)));
    return text.replace(/\u0000/g, "").trim();
  }

  async function connect() {
    if (!bluetoothAvailable()) {
      throw new Error("This browser has no Bluetooth. iPad Safari is in that group.");
    }
    if (location.protocol !== "https:" && location.hostname !== "localhost" && location.hostname !== "127.0.0.1") {
      throw new Error("Live Bluetooth needs a secure page (https) or localhost.");
    }
    var device = await navigator.bluetooth.requestDevice({
      filters: [{ namePrefix: "MyBar" }, { services: [SERVICE_UUID] }],
      optionalServices: [SERVICE_UUID]
    });
    var server = await device.gatt.connect();
    var service = await server.getPrimaryService(SERVICE_UUID);
    var rx = await service.getCharacteristic(RX_UUID);
    var tx = await service.getCharacteristic(TX_UUID);
    ble.device = device;
    ble.rx = rx;
    ble.tx = tx;
    ble.connected = true;
    device.addEventListener("gattserverdisconnected", function () {
      ble.connected = false;
      if (ble.onNotify) ble.onNotify("__disconnected__");
    });
    tx.addEventListener("characteristicvaluechanged", function (event) {
      if (ble.onNotify) ble.onNotify(decodeNote(event.target.value));
    });
    await tx.startNotifications();
    return { name: device.name || "MyBar" };
  }

  function disconnect() {
    ble.onNotify = null;
    if (ble.device && ble.device.gatt && ble.device.gatt.connected) {
      ble.device.gatt.disconnect();
    }
    ble.connected = false;
  }

  async function writeCommand(text) {
    if (!ble.connected || !ble.rx) throw new Error("Not connected.");
    var data = new TextEncoder().encode(text);
    if (ble.rx.writeValueWithResponse) await ble.rx.writeValueWithResponse(data);
    else await ble.rx.writeValue(data);
  }

  async function runSim(writes, options) {
    var opts = options || {};
    var onEvent = opts.onEvent || function () {};
    var stepMs = opts.stepMs == null ? 1000 : opts.stepMs;
    var steps = writes.filter(function (w) { return w !== "lockOn"; });
    onEvent({ type: "accepted", simulated: true, writes: writes });
    for (var i = 0; i < steps.length; i++) {
      if (opts.signal && opts.signal.aborted) {
        onEvent({ type: "cancelled" });
        return { ok: false, reason: "cancelled", simulated: true };
      }
      onEvent({ type: "write", command: steps[i], index: i, simulated: true });
      onEvent({ type: "step", index: i, command: steps[i], simulated: true });
      await delay(stepMs, opts.signal);
    }
    onEvent({ type: "write", command: "lockOn", simulated: true });
    onEvent({ type: "finish", simulated: true });
    return { ok: true, simulated: true, writes: writes };
  }

  async function runBle(writes, options) {
    var opts = options || {};
    var onEvent = opts.onEvent || function () {};
    if (!ble.connected) {
      return { ok: false, reason: "disconnected" };
    }
    var finished = false;
    var failed = null;
    var notes = [];
    ble.onNotify = function (msg) {
      notes.push(msg);
      onEvent({ type: "notify", message: msg });
      if (msg === "noGlass") failed = "noGlass";
      if (msg === "motorsStp") failed = "stopped";
      if (msg === "finish") finished = true;
      if (msg === "__disconnected__") failed = "disconnected";
      if (msg === "lockOn") onEvent({ type: "busy" });
    };
    try {
      for (var i = 0; i < writes.length; i++) {
        if (opts.signal && opts.signal.aborted) {
          try { await writeCommand("stopMotors"); } catch (ignore) {}
          return { ok: false, reason: "cancelled", notes: notes };
        }
        if (failed === "noGlass" || failed === "disconnected") break;
        if (writes[i] === "lockOn" && failed) break;
        onEvent({ type: "write", command: writes[i], index: i, simulated: false });
        await writeCommand(writes[i]);
        if (writes[i] !== "lockOn") onEvent({ type: "step", index: i, command: writes[i] });
      }
      if (failed === "noGlass") {
        try { await writeCommand("stopMotors"); } catch (ignore2) {}
        return { ok: false, reason: "noGlass", notes: notes };
      }
      var timeoutMs = opts.timeoutMs || 120000;
      var start = Date.now();
      while (!finished && !failed) {
        if (opts.signal && opts.signal.aborted) {
          try { await writeCommand("stopMotors"); } catch (ignore3) {}
          return { ok: false, reason: "cancelled", notes: notes };
        }
        if (Date.now() - start > timeoutMs) {
          return { ok: false, reason: "timeout", notes: notes };
        }
        await delay(200, opts.signal);
      }
      if (failed) return { ok: false, reason: failed, notes: notes };
      onEvent({ type: "finish" });
      return { ok: true, simulated: false, notes: notes };
    } finally {
      ble.onNotify = null;
    }
  }

  async function runWifi(writes, options) {
    var opts = options || {};
    var onEvent = opts.onEvent || function () {};
    var steps = writesToSteps(writes);
    onEvent({ type: "accepted", simulated: false, writes: writes });
    var res = await wifiFetch("/api/pour", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ steps: steps })
    });
    var body = {};
    try { body = await res.json(); } catch (err) { body = {}; }
    (body.notes || []).forEach(function (msg) { onEvent({ type: "notify", message: msg }); });
    if (!res.ok || body.ok === false) {
      return { ok: false, reason: body.error || "http", notes: body.notes || [] };
    }
    if ((body.notes || []).indexOf("noGlass") >= 0) {
      return { ok: false, reason: "noGlass", notes: body.notes };
    }
    steps.forEach(function (step, i) {
      onEvent({ type: "write", command: writes[i], index: i, simulated: false });
      onEvent({ type: "step", index: i, command: writes[i] });
    });
    var start = Date.now();
    var timeoutMs = opts.timeoutMs || 180000;
    while (Date.now() - start < timeoutMs) {
      if (opts.signal && opts.signal.aborted) {
        try { await wifiFetch("/api/stop", { method: "POST" }); } catch (ignore) {}
        return { ok: false, reason: "cancelled" };
      }
      await delay(2000, opts.signal);
      var statusRes = await wifiFetch("/api/status");
      var status = {};
      try { status = await statusRes.json(); } catch (err2) { status = {}; }
      onEvent({ type: "status", status: status });
      if (status && !status.inProgress && !status.motorsRunning) {
        onEvent({ type: "finish" });
        return { ok: true, simulated: false, notes: body.notes || [] };
      }
    }
    return { ok: false, reason: "timeout" };
  }

  async function run(mode, writes, options) {
    if (mode === "ble") return runBle(writes, options);
    if (mode === "wifi") return runWifi(writes, options);
    return runSim(writes, options);
  }

  async function stop(mode) {
    if (mode === "wifi") {
      var res = await wifiFetch("/api/stop", { method: "POST" });
      return { ok: res.ok, simulated: false };
    }
    if (mode === "ble") return send("ble", "stopMotors");
    return { ok: true, simulated: true };
  }

  async function send(mode, command) {
    if (mode === "wifi") {
      var res = await wifiFetch("/api/command", {
        method: "POST",
        headers: { "Content-Type": "text/plain" },
        body: command
      });
      var reply = await res.text();
      return { ok: res.ok, simulated: false, command: command, reply: reply };
    }
    if (mode !== "ble") {
      return { ok: true, simulated: true, command: command, reply: "Practice mode. Nothing was sent." };
    }
    if (!ble.connected) throw new Error("Not connected.");
    var reply = null;
    var waiter = new Promise(function (resolve) {
      var timer = setTimeout(function () {
        ble.onNotify = null;
        resolve(reply);
      }, 2500);
      ble.onNotify = function (msg) {
        reply = msg;
        clearTimeout(timer);
        ble.onNotify = null;
        resolve(msg);
      };
    });
    await writeCommand(command);
    var heard = await waiter;
    return { ok: true, simulated: false, command: command, reply: heard };
  }

  function connected() {
    return !!ble.connected;
  }

  function _selfTest() {
    function eq(a, b, msg) {
      if (a !== b) throw new Error((msg || "assert") + ": " + a + " !== " + b);
    }
    var one = buildWrites([{ motor: 0, direction: "f", ms: 20000 }]);
    eq(one.batch, "0-f-20000-lockOn");
    eq(one.writes.join("|"), "0-f-20000|lockOn");
    var three = buildWrites([
      { motor: 0, ms: 15000 },
      { motor: 6, ms: 40000 },
      { motor: 7, ms: 5000 }
    ]);
    eq(three.batch, "0-f-15000-6-f-40000-7-f-5000-lockOn");
    three.singles.forEach(function (cmd) {
      if (cmd.length > 20) throw new Error("single write longer than a 20-byte BLE payload: " + cmd);
    });
    /* Same splitter as processNotification in MyBar_1.96.ino when the
       text ends in -lockOn. Every third dash closes one motor command. */
    function firmwareSplit(batch) {
      var last = batch.slice(batch.lastIndexOf("-") + 1);
      if (batch === "lockOn" || last !== "lockOn") return null;
      var count = 0;
      var start = 0;
      var cmds = [];
      for (var i = 0; i <= batch.length; i++) {
        if (batch.charAt(i) === "-") {
          count++;
          if (count % 3 === 0) {
            cmds.push(batch.slice(start, i));
            start = i + 1;
          }
        }
      }
      return cmds;
    }
    var split = firmwareSplit(three.batch);
    eq(split.join("|"), three.singles.join("|"), "firmware split");
    var bad = false;
    try { buildWrites([{ motor: -1, ms: 10 }]); } catch (err) { bad = true; }
    if (!bad) throw new Error("negative motor should throw");
    eq(ouncesToMs(2, 10000), 20000);
    eq(ouncesToMs(0.25, 10000), 2500);
    eq(ouncesToMs(0, 10000), 0);
    return "ok";
  }

  root.MyBarControl = {
    SERVICE_UUID: SERVICE_UUID,
    RX_UUID: RX_UUID,
    TX_UUID: TX_UUID,
    ouncesToMs: ouncesToMs,
    buildWrites: buildWrites,
    bluetoothAvailable: bluetoothAvailable,
    configure: configure,
    connect: connect,
    disconnect: disconnect,
    connected: connected,
    run: run,
    stop: stop,
    send: send,
    _selfTest: _selfTest
  };
})(typeof globalThis !== "undefined" ? globalThis : this);
