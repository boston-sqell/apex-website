/* ============================================================
   Apex Logistics — tracking console (front-end demo)
   ISO 6346 validation + input auto-detection + mock timelines.
   No paid API is ever called; validation runs before any lookup,
   mirroring the "client-side + server-side before paid call" rule.
   ============================================================ */
(function () {
  "use strict";

  /* ---- ISO 6346 check-digit validation ---- */
  // Letter values: A=10, incrementing, skipping every multiple of 11.
  var LETTER_VALUES = (function () {
    var map = {}, v = 10;
    for (var i = 0; i < 26; i++) {
      if (v % 11 === 0) v++;            // skip 11, 22, 33
      map[String.fromCharCode(65 + i)] = v;
      v++;
    }
    return map;
  })();

  function isValidContainer(raw) {
    var s = (raw || "").toUpperCase().replace(/\s+/g, "");
    if (!/^[A-Z]{4}\d{7}$/.test(s)) return false;
    var sum = 0;
    for (var i = 0; i < 10; i++) {
      var ch = s[i];
      var val = /[A-Z]/.test(ch) ? LETTER_VALUES[ch] : parseInt(ch, 10);
      sum += val * Math.pow(2, i);
    }
    var check = sum % 11;
    if (check === 10) check = 0;
    return check === parseInt(s[10], 10);
  }

  // Auto-detect the reference type.
  function detectType(raw) {
    var s = (raw || "").toUpperCase().replace(/\s+/g, "");
    if (s.length === 0) return { type: "empty" };
    if (/^[A-Z]{4}\d{7}$/.test(s)) {
      return { type: "container", valid: isValidContainer(s), value: s };
    }
    // B/L & booking refs vary by carrier; treat 6–17 char alphanumerics as a reference.
    if (/^[A-Z]{2,4}[A-Z0-9]{4,14}$/.test(s)) return { type: "bl", value: s };
    if (/^[A-Z0-9]{6,17}$/.test(s)) return { type: "booking", value: s };
    return { type: "unknown", value: s };
  }

  /* ---- Mock demo shipments (stand-in for the normalized event store) ---- */
  var MOCK = {
    MSCU1234566: {
      ref: "MSCU1234566", kind: "Container · 40′ HC",
      carrier: "MSC", status: "In transit", delayed: false,
      updatedMin: 47, staleMin: 47,
      origin: "Rotterdam (NLRTM)", dest: "Singapore (SGSIN)", transship: "Tanger Med (MAPTM)",
      eta: "2026-08-02 14:00 SGT", etaWas: "2026-07-31 09:00 SGT",
      vessel: "MSC ISABELLA / voyage 431W",
      events: [
        { t: "ACT", when: "Jul 09, 08:12", what: "Empty gate-out to shipper", where: "Rotterdam" },
        { t: "ACT", when: "Jul 12, 15:40", what: "Gate-in full at terminal", where: "Rotterdam · ECT Delta" },
        { t: "ACT", when: "Jul 14, 03:20", what: "Loaded on vessel", where: "Rotterdam" },
        { t: "ACT", when: "Jul 18, 22:05", what: "Vessel departed", where: "Rotterdam" },
        { t: "EST", when: "Jul 24, ~11:00", what: "Transshipment discharge", where: "Tanger Med" },
        { t: "PLN", when: "Aug 02, 14:00", what: "Arrival at destination", where: "Singapore" }
      ]
    },
    MAEU765432190: {
      ref: "MAEU765432190", kind: "Bill of Lading · 2 containers",
      carrier: "Maersk", status: "Delayed", delayed: true,
      updatedMin: 12, staleMin: 118,
      origin: "Los Angeles (USLAX)", dest: "Yokohama (JPYOK)", transship: "—",
      eta: "2026-07-29 06:30 JST", etaWas: "2026-07-26 06:30 JST",
      vessel: "MAERSK EINDHOVEN / voyage 118E",
      events: [
        { t: "ACT", when: "Jul 05, 10:00", what: "Booking confirmed", where: "Los Angeles" },
        { t: "ACT", when: "Jul 10, 19:30", what: "Loaded on vessel", where: "Los Angeles · Pier 400" },
        { t: "ACT", when: "Jul 11, 04:15", what: "Vessel departed", where: "Los Angeles" },
        { t: "EST", when: "Jul 29, ~06:30", what: "Arrival (revised +3d)", where: "Yokohama" }
      ]
    }
  };

  // Expose a tiny API for main.js and any future server swap.
  window.ApexTracking = {
    detectType: detectType,
    isValidContainer: isValidContainer,
    lookup: function (ref) {
      var key = (ref || "").toUpperCase().replace(/\s+/g, "");
      return MOCK[key] || null;
    }
  };
})();
