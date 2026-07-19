/* ============================================================
   Apex Logistics — scroll voyage orchestration
   GSAP ScrollTrigger + Lenis. Degrades gracefully:
   - no JS  -> static content (noscript handles reveals)
   - reduced motion -> no scrub, plain scroll, instant reveals
   ============================================================ */
(function () {
  "use strict";

  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var hasGSAP = typeof window.gsap !== "undefined";

  document.querySelectorAll("[data-year]").forEach(function (el) {
    el.textContent = new Date().getFullYear();
  });

  /* ---------------- Smooth scroll (Lenis) ---------------- */
  var lenis = null;
  if (!reduce && typeof window.Lenis !== "undefined") {
    lenis = new window.Lenis({ lerp: 0.09, wheelMultiplier: 1 });
    function raf(time) { lenis.raf(time); requestAnimationFrame(raf); }
    requestAnimationFrame(raf);
    document.documentElement.classList.add("lenis");
  }

  /* ---------------- Anchor jumps ---------------- */
  document.querySelectorAll('a[href^="#"]').forEach(function (a) {
    a.addEventListener("click", function (e) {
      var id = a.getAttribute("href");
      if (id.length < 2) return;
      var target = document.querySelector(id);
      if (!target) return;
      e.preventDefault();
      if (lenis) lenis.scrollTo(target, { offset: 0, duration: 1.2 });
      else target.scrollIntoView({ behavior: reduce ? "auto" : "smooth" });
      history.replaceState(null, "", id);
    });
  });

  /* ---------------- Reveals ---------------- */
  var reveals = document.querySelectorAll(".reveal");
  if (reduce) {
    reveals.forEach(function (el) { el.classList.add("is-in"); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add("is-in"); io.unobserve(en.target); }
      });
    }, { threshold: 0.15, rootMargin: "0px 0px -8% 0px" });
    reveals.forEach(function (el) { io.observe(el); });
  }

  /* ---------------- Nav solid + current link ---------------- */
  var nav = document.querySelector("[data-nav]");
  var sections = ["home", "about", "services", "contact", "tracking"].map(function (id) {
    return document.getElementById(id);
  });
  var links = document.querySelectorAll(".nav__links a[data-link]");
  var railFill = document.querySelector("[data-rail-fill]");
  var railNodes = document.querySelectorAll(".voyage-rail__nodes li");
  var sky = document.querySelector("[data-sky]");
  var scenes = document.querySelectorAll(".scene");

  // Sky gradient keyframes per journey progress (dawn -> day -> dusk -> arrival -> delivered)
  var SKY = [
    "radial-gradient(120% 80% at 70% 12%, #244a70 0%, #12314f 45%, #071a30 100%)", // port / dawn
    "radial-gradient(120% 80% at 60% 10%, #1c4368 0%, #0f2e4d 50%, #071a30 100%)", // depart
    "radial-gradient(120% 80% at 50% 18%, #16597a 0%, #0d3a5c 45%, #06223b 100%)", // ocean / day
    "radial-gradient(120% 80% at 30% 14%, #3a3f6b 0%, #1a2c52 45%, #0a1730 100%)", // arrival / dusk
    "radial-gradient(120% 80% at 50% 20%, #123a5c 0%, #0c2542 45%, #071a30 100%)"  // delivered
  ];

  function setScene(i) {
    scenes.forEach(function (s, idx) { s.classList.toggle("is-active", idx === i); });
    railNodes.forEach(function (n, idx) { n.classList.toggle("is-on", idx <= i); });
    links.forEach(function (l) { l.classList.toggle("is-current", +l.dataset.link === i); });
    if (sky) sky.style.background = SKY[i];
  }

  function currentStation() {
    var mid = window.scrollY + window.innerHeight * 0.5;
    var idx = 0;
    sections.forEach(function (sec, i) { if (sec && sec.offsetTop <= mid) idx = i; });
    return idx;
  }

  var lastStation = -1;
  function onScroll() {
    var y = window.scrollY;
    var docH = document.documentElement.scrollHeight - window.innerHeight;
    var p = docH > 0 ? y / docH : 0;
    if (nav) nav.classList.toggle("is-solid", y > 40);
    if (railFill) railFill.style.height = (p * 100) + "%";
    var st = currentStation();
    if (st !== lastStation) { setScene(st); lastStation = st; }
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("resize", onScroll);
  onScroll();

  /* ---------------- Ambient scene motion (GSAP, motion-safe) ---------------- */
  if (hasGSAP && !reduce) {
    if (window.ScrollTrigger) window.gsap.registerPlugin(window.ScrollTrigger);
    var g = window.gsap;
    g.to("[data-vessel]", { y: "+=10", duration: 3.2, repeat: -1, yoyo: true, ease: "sine.inOut" });
    g.to(".scene--port [data-lift]", { y: -34, duration: 2.4, repeat: -1, yoyo: true, ease: "sine.inOut" });
    g.to(".truck", { x: 24, duration: 2.8, repeat: -1, yoyo: true, ease: "sine.inOut" });
    g.fromTo(".tick", { scale: 0.6, opacity: 0, transformOrigin: "900px 250px" },
      { scale: 1, opacity: 1, duration: 0.8, ease: "back.out(2)", repeat: -1, repeatDelay: 2.6, yoyo: true });
    // parallax on the stage relative to scroll
    g.utils.toArray(".parallax").forEach(function (layer) {
      var depth = parseFloat(layer.getAttribute("data-depth")) || 0.1;
      g.to(layer, {
        y: function () { return -window.innerHeight * depth; },
        ease: "none",
        scrollTrigger: { trigger: "body", start: "top top", end: "bottom bottom", scrub: true }
      });
    });
    // animated counters
    g.utils.toArray("[data-count]").forEach(function (el) {
      var end = parseFloat(el.getAttribute("data-count"));
      var dec = parseInt(el.getAttribute("data-decimals") || "0", 10);
      var suf = el.getAttribute("data-suffix") || "";
      var obj = { v: 0 };
      window.ScrollTrigger.create({
        trigger: el, start: "top 85%", once: true,
        onEnter: function () {
          g.to(obj, {
            v: end, duration: 1.6, ease: "power2.out",
            onUpdate: function () { el.textContent = fmt(obj.v, dec) + suf; },
            onComplete: function () { el.textContent = fmt(end, dec) + suf; }
          });
        }
      });
    });
  } else {
    // reduced motion: show final counter values immediately
    document.querySelectorAll("[data-count]").forEach(function (el) {
      var end = parseFloat(el.getAttribute("data-count"));
      var dec = parseInt(el.getAttribute("data-decimals") || "0", 10);
      el.textContent = fmt(end, dec) + (el.getAttribute("data-suffix") || "");
    });
  }

  function fmt(n, dec) {
    if (dec > 0) return n.toFixed(dec);
    return Math.round(n).toLocaleString("en-US");
  }

  /* ---------------- Contact form ---------------- */
  var cform = document.querySelector("[data-contact]");
  if (cform) {
    var note = cform.querySelector("[data-contact-note]");
    cform.addEventListener("submit", function (e) {
      e.preventDefault();
      var name = cform.name.value.trim();
      var email = cform.email.value.trim();
      var msg = cform.message.value.trim();
      var hp = cform.company_url.value; // honeypot
      var bad = [];
      toggleInvalid(cform.name, !name);
      toggleInvalid(cform.email, !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email));
      toggleInvalid(cform.message, msg.length < 5);
      if (!name) bad.push("name");
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) bad.push("email");
      if (msg.length < 5) bad.push("message");
      if (hp) { note.textContent = "Message sent."; note.className = "form-note ok"; return; } // silently drop bots
      if (bad.length) {
        note.textContent = "Please check the highlighted field" + (bad.length > 1 ? "s." : ".");
        note.className = "form-note err";
        return;
      }
      note.textContent = "Thanks — this is a front-end demo, so nothing was transmitted. Wire to /api/contact for production.";
      note.className = "form-note ok";
      cform.reset();
    });
  }
  function toggleInvalid(el, isBad) {
    el.classList.toggle("invalid", isBad);
    el.setAttribute("aria-invalid", isBad ? "true" : "false");
  }

  /* ---------------- Tracker ---------------- */
  var tracker = document.querySelector("[data-tracker]");
  if (tracker && window.ApexTracking) {
    var refInput = tracker.querySelector("#trk-ref");
    var detectEl = tracker.querySelector("[data-detect]");
    var carrierSel = tracker.querySelector("[data-carrier]");
    var hint = tracker.querySelector("[data-track-hint]");
    var result = document.querySelector("[data-result]");
    var API = window.ApexTracking;

    function updateDetect() {
      var d = API.detectType(refInput.value);
      detectEl.className = "tracker__detect";
      if (d.type === "empty") { detectEl.textContent = ""; return; }
      if (d.type === "container") {
        detectEl.textContent = d.valid ? "✓ Container" : "✕ Check digit";
        detectEl.classList.add(d.valid ? "ok" : "bad");
      } else if (d.type === "bl") { detectEl.textContent = "B/L"; }
      else if (d.type === "booking") { detectEl.textContent = "Booking"; }
      else { detectEl.textContent = "Reference"; }
    }
    refInput.addEventListener("input", updateDetect);

    tracker.querySelectorAll("[data-demo]").forEach(function (b) {
      b.addEventListener("click", function () {
        refInput.value = b.getAttribute("data-demo");
        updateDetect();
        tracker.requestSubmit();
      });
    });

    tracker.addEventListener("submit", function (e) {
      e.preventDefault();
      var raw = refInput.value.trim();
      if (!raw) { showError("Enter a container, B/L, or booking reference to continue."); return; }
      var d = API.detectType(raw);

      // ISO 6346 gate BEFORE any (mock) lookup — mirrors production rule.
      if (d.type === "container" && !d.valid) {
        showError("That container number fails ISO 6346 check-digit validation. Please re-check the 11 characters.");
        return;
      }
      hint.textContent = "Searching…";
      // simulate async provider/normalization lookup
      setTimeout(function () {
        var data = API.lookup(raw);
        hint.innerHTML = 'Try the demo references: <button type="button" class="linkbtn" data-demo="MSCU1234566">MSCU1234566</button> · <button type="button" class="linkbtn" data-demo="MAEU765432190">B/L MAEU765432190</button>';
        rebindDemo();
        if (!data) {
          // generic message — no enumeration of valid vs invalid references
          showError("We couldn't find status for that reference yet. It may be a house B/L, the wrong carrier, or the carrier's history may have expired. Try selecting the carrier and searching again.");
          return;
        }
        renderResult(data);
      }, 480);
    });

    function rebindDemo() {
      tracker.querySelectorAll("[data-demo]").forEach(function (b) {
        b.addEventListener("click", function () {
          refInput.value = b.getAttribute("data-demo"); updateDetect(); tracker.requestSubmit();
        });
      });
    }

    function showError(msg) {
      result.hidden = false;
      result.className = "result err";
      result.innerHTML = "<strong>No result.</strong> " + msg;
      focusResult();
    }

    function renderResult(d) {
      var statusClass = d.delayed ? "delayed" : "status";
      var events = d.events.map(function (ev) {
        var cls = ev.t === "ACT" ? "act" : (ev.t === "EST" ? "est" : "");
        return '<li class="' + cls + '"><span class="t-when">' + ev.when + '</span>' +
          '<div class="t-what">' + ev.what + '<span class="t-tag ' + ev.t + '">' + ev.t + '</span></div>' +
          '<div class="t-where">' + ev.where + '</div></li>';
      }).join("");

      result.hidden = false;
      result.className = "result";
      result.innerHTML =
        '<div class="result__head">' +
          '<span class="result__ref">' + d.ref + '</span>' +
          '<span class="result__pill">' + d.kind + '</span>' +
          '<span class="result__pill">' + d.carrier + '</span>' +
          '<span class="result__pill ' + statusClass + '">' + d.status + '</span>' +
          '<span class="result__updated">Last updated ' + rel(d.updatedMin) + '</span>' +
        '</div>' +
        '<div class="result__body">' +
          '<div>' +
            '<dl class="result__meta">' +
              meta("Origin", d.origin) + meta("Destination", d.dest) +
              meta("Transshipment", d.transship) + meta("Vessel / voyage", d.vessel) +
              meta("Carrier ETA", d.eta) + meta("Previous ETA", d.etaWas) +
            '</dl>' +
            '<ol class="timeline">' + events + '</ol>' +
          '</div>' +
          '<div class="result__map">' +
            '<span class="stale">AIS position ' + rel(d.staleMin) + '</span>' +
            mapSVG() +
          '</div>' +
        '</div>' +
        '<div class="result__foot">' +
          '<span>Source: normalized event store (demo) · planned / estimated / actual distinguished</span>' +
          '<a class="linkbtn" href="#tracking" onclick="return false">Open full view → /track/' + d.ref + '</a>' +
        '</div>';
      focusResult();
    }

    function meta(k, v) { return '<div><dt>' + k + '</dt><dd>' + v + '</dd></div>'; }
    function rel(min) {
      if (min < 60) return min + " min ago";
      var h = Math.floor(min / 60);
      return h + (h === 1 ? " hr" : " hrs") + " ago";
    }
    function mapSVG() {
      return '<svg class="mapline" viewBox="0 0 400 220" preserveAspectRatio="none">' +
        '<path d="M30 170 C 120 120, 200 150, 280 90 S 360 60, 380 70" fill="none" stroke="rgba(34,211,238,.7)" stroke-width="2.5" stroke-dasharray="6 8"/>' +
        '<circle cx="30" cy="170" r="5" fill="#2dd4a8"/>' +
        '<circle cx="380" cy="70" r="5" fill="#f5a524"/>' +
        '<g transform="translate(250,104)"><path d="M-14 0 L14 0 L9 9 L-9 9 Z" fill="#eaf2fb"/><rect x="-11" y="-8" width="22" height="8" fill="#22d3ee"/></g>' +
        '</svg>';
    }
    function focusResult() {
      if (lenis) lenis.scrollTo(result, { offset: -90, duration: 1 });
      else result.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "nearest" });
    }
  }
})();
