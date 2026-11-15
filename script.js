(function () {
  // lightbox for the reference letters, opened from the "Enlarge" buttons ([data-letter])
  const box = document.getElementById("letter-box");
  const closeButton = document.getElementById("letter-close");
  if (!box || !closeButton) {
    return;
  }

  const big = box.querySelector("img");
  let opener = null;

  function open(src, alt, trigger) {
    big.src = src;
    big.alt = alt;
    opener = trigger;
    box.hidden = false;
    closeButton.focus();
  }

  function close() {
    box.hidden = true;
    if (opener) {
      opener.focus();
    }
  }

  document.querySelectorAll("[data-letter]").forEach(function (button) {
    button.addEventListener("click", function () {
      open(
        button.getAttribute("data-letter"),
        button.getAttribute("data-alt") || "",
        button,
      );
    });
  });

  closeButton.addEventListener("click", close);
  box.addEventListener("click", function (pointerEvent) {
    if (pointerEvent.target === box) {
      close();
    }
  });
  document.addEventListener("keydown", function (keyboardEvent) {
    if (keyboardEvent.key === "Escape" && !box.hidden) {
      close();
    }
  });
})();

(function () {
  const route = document.querySelector(".route");
  if (!route || !document.createElementNS) {
    return;
  }

  const NS = "http://www.w3.org/2000/svg";
  const isMotionOk =
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: no-preference)").matches;
  let segments = [];
  let pieces = [];
  let total = 0;
  let plane = null;
  let cur = 0;
  let target = 0;
  let raf = null;

  function createElement(name, attributeKeys) {
    const element = document.createElementNS(NS, name);
    for (let attributeKey in attributeKeys) {
      element.setAttribute(attributeKey, attributeKeys[attributeKey]);
    }

    return element;
  }

  // a different random shape for each stretch, picked once per visit: bumps, plus none, one or two loops
  let seeds = [];

  function shape(i, w) {
    const seed =
      seeds[i] ||
      (seeds[i] = {
        n: Math.random(),
        c1: Math.random(),
        c2: Math.random(),
        r: Math.random(),
        a1: Math.random(),
        a2: Math.random(),
        a3: Math.random(),
        sq: Math.random(),
      });
    const y0 = 36;
    const k = 0.5523;
    let x = 14;
    let d = "M14 " + y0;
    const loops = seed.n < 0.18 ? 0 : seed.n > 0.6 && w > 230 ? 2 : 1;
    const amps = [
      (seed.a1 * 2 - 1) * 12,
      (seed.a2 * 2 - 1) * 12,
      (seed.a3 * 2 - 1) * 12,
    ];

    function bump(toX, amp) {
      const L = toX - x;
      if (L < 24) {
        d += " L " + toX + " " + y0;
        x = toX;
        return;
      }

      const ym = y0 + amp;

      d +=
        " C " +
        (x + 0.25 * L) +
        " " +
        y0 +
        ", " +
        (x + 0.25 * L) +
        " " +
        ym +
        ", " +
        (x + 0.5 * L) +
        " " +
        ym +
        " C " +
        (x + 0.75 * L) +
        " " +
        ym +
        ", " +
        (x + 0.75 * L) +
        " " +
        y0 +
        ", " +
        toX +
        " " +
        y0;
      x = toX;
    }

    const centres =
      loops === 2
        ? [w * (0.22 + 0.12 * seed.c1), w * (0.62 + 0.14 * seed.c2)]
        : loops === 1
          ? [w * (0.3 + 0.4 * seed.c1)]
          : [];
    centres.forEach(function (centerX, j) {
      const R = Math.min(
        15,
        (loops === 2 ? 8 : 10) + 6 * seed.r * (j ? 0.7 : 1),
      );
      const Rx = R * (1.05 + 0.5 * seed.sq);

      centerX = Math.min(w - Rx - 16, Math.max(x + Rx + 16, centerX));
      bump(centerX, amps[j]);
      d +=
        " C " +
        (centerX + k * Rx) +
        " " +
        y0 +
        ", " +
        (centerX + Rx) +
        " " +
        (y0 - R + k * R) +
        ", " +
        (centerX + Rx) +
        " " +
        (y0 - R) +
        " C " +
        (centerX + Rx) +
        " " +
        (y0 - R - k * R) +
        ", " +
        (centerX + k * Rx) +
        " " +
        (y0 - 2 * R) +
        ", " +
        centerX +
        " " +
        (y0 - 2 * R) +
        " C " +
        (centerX - k * Rx) +
        " " +
        (y0 - 2 * R) +
        ", " +
        (centerX - Rx) +
        " " +
        (y0 - R - k * R) +
        ", " +
        (centerX - Rx) +
        " " +
        (y0 - R) +
        " C " +
        (centerX - Rx) +
        " " +
        (y0 - R + k * R) +
        ", " +
        (centerX - k * Rx) +
        " " +
        y0 +
        ", " +
        centerX +
        " " +
        y0;
    });

    if (!loops) {
      bump(14 + (w - 14) * (0.4 + 0.2 * seed.c1), amps[0] >= 0 ? 13 : -13);
      bump(w, amps[0] >= 0 ? -13 : 13);
    } else {
      bump(w, amps[centres.length]);
    }

    return d;
  }

  function abs(seg, l) {
    const point = seg.path.getPointAtLength(l);
    return {
      x: seg.li.offsetLeft + point.x,
      y: seg.li.offsetTop - 37 + point.y,
    };
  }

  function build() {
    route.querySelectorAll("svg.swirl").forEach(function (s) {
      s.remove();
    });

    segments = [];
    pieces = [];
    total = 0;

    route.querySelectorAll("li").forEach(function (listElement, i) {
      const width = Math.round(listElement.getBoundingClientRect().width);
      if (width < 60) {
        return;
      }

      const svg = createElement("svg", {
        class: "swirl",
        width: width,
        height: 56,
        viewBox: "0 0 " + width + " 56",
        "aria-hidden": "true",
        focusable: "false",
      });
      const d = shape(i, width);
      const future = i === 3; // past Montreal: never flown

      if (future) {
        svg.setAttribute("class", "swirl swirl-last");
      }
      if (!isMotionOk) {
        route.classList.add("future-on");
      }

      const trail = createElement("path", {
        d: d,
        fill: "none",
        "stroke-width": "2.5",
        "stroke-linecap": "round",
        "stroke-dasharray": "3 7",
        class: i >= 2 ? "swirl-future" : "swirl-past",
      });

      listElement.appendChild(svg);

      if (future || !isMotionOk) {
        svg.appendChild(trail);
        return;
      }

      const id = "swirl-mask-" + i;
      const mask = createElement("mask", {
        id: id,
        maskUnits: "userSpaceOnUse",
        x: 0,
        y: 0,
        width: width,
        height: 56,
      });
      const reveal = createElement("path", {
        d: d,
        fill: "none",
        stroke: "#fff",
        "stroke-width": "9",
        "stroke-linecap": "round",
      });

      mask.appendChild(reveal);
      svg.appendChild(mask);
      trail.setAttribute("mask", "url(#" + id + ")");
      svg.appendChild(trail);

      let len;
      try {
        len = reveal.getTotalLength();
      } catch (e) {
        len = 0;
      }

      if (!len) {
        return;
      }

      const total = Math.ceil(len) + 12;
      reveal.style.strokeDasharray = total + "px";
      reveal.style.strokeDashoffset = total + "px";

      if (i === 2) {
        reveal.style.transition = "stroke-dashoffset .9s ease";
      }

      segments.push({
        li: listElement,
        path: reveal,
        len: len,
        total: total,
        pink: i === 2,
      });
    });

    route.classList.add("swirled");

    if (!isMotionOk || segments.length < 2) {
      return;
    }

    // the flight: every dark line in order, with a straight glide between rows where the layout wraps
    let previous = null;

    segments.forEach(function (segment) {
      if (previous) {
        const a = abs(previous, previous.len),
          b = abs(segment, 0);
        const gap = Math.sqrt(
          (b.x - a.x) * (b.x - a.x) + (b.y - a.y) * (b.y - a.y),
        );

        if (gap > 30) {
          const hl = Math.min(gap, 260);
          pieces.push({ hop: true, a: a, b: b, len: hl, start: total });
          total += hl;
        }
      }

      pieces.push({ seg: segment, len: segment.len, start: total });
      total += segment.len;
      previous = segment;
    });

    if (!plane) {
      plane = document.createElement("div");
      plane.className = "plane";
      plane.setAttribute("aria-hidden", "true");
      plane.innerHTML =
        '<svg viewBox="0 0 64 64">' +
        '<path d="M11 27L6 13c4-1.4 8-.2 10.200 3l5.300 8z" fill="#F17A7E" stroke="#33474A" stroke-width="2.4" stroke-linejoin="round"/>' +
        '<path d="M8 34c0-9 9-14 22-14h10c10 0 16 5 16 12s-7 11-17 11H20c-8 0-12-3-12-9z" fill="#FFC94B" stroke="#33474A" stroke-width="2.4"/>' +
        '<path d="M13 38.500c3 2.600 7 3.600 11 3.600h16c6 0 10.500-1.800 13.500-4.600" fill="none" stroke="#F9A66C" stroke-width="3" stroke-linecap="round"/>' +
        '<path d="M26 36c-2 6-5 11-7 14 5 1.200 10 .2 13-3l8-11z" fill="#F17A7E" stroke="#33474A" stroke-width="2.4" stroke-linejoin="round"/>' +
        '<circle cx="38" cy="29.500" r="8.600" fill="#EAF4F4" stroke="#33474A" stroke-width="2.4"/>' +
        '<circle cx="38" cy="31.400" r="5.700" fill="#C98F62"/>' +
        '<path d="M31.700 30.800c-.7-5.700 2.600-9.200 6.700-9.200 3.900 0 6.500 2.700 6.500 6.800-2.800.3-5.300-.8-6.800-2.900-1.100 2.700-3.400 4.500-6.400 5.300z" fill="#2B1B14"/>' +
        '<circle cx="36.300" cy="32" r=".85" fill="#2B1B14"/><circle cx="40.100" cy="32" r=".85" fill="#2B1B14"/>' +
        '<circle cx="34.900" cy="33.800" r="1.100" fill="#F17A7E" opacity=".75"/><circle cx="41.500" cy="33.800" r="1.100" fill="#F17A7E" opacity=".75"/>' +
        '<path d="M36.700 34.200c.9 1 2.200 1 3.100 0" fill="none" stroke="#2B1B14" stroke-width=".95" stroke-linecap="round"/>' +
        '<ellipse class="prop" cx="58" cy="32" rx="1.700" ry="9.500" fill="#33474A" opacity=".6"/>' +
        '<circle cx="56.600" cy="32" r="2.300" fill="#33474A"/>' +
        "</svg>";

      route.appendChild(plane);
    }

    if (!plane.querySelector("img")) {
      plane.innerHTML =
        '<img src="plane-sharu.webp" alt="" width="420" height="368" loading="eager" decoding="async">';
    }

    target = progress();
    render(cur);
    kick();
  }

  function progress() {
    const rect = route.getBoundingClientRect();
    const innerHeight = window.innerHeight || 800;
    const scrollTop =
      window.pageYOffset || document.documentElement.scrollTop || 0;
    const last = route.querySelector("li.next");
    const start = Math.min(0.9 * innerHeight, rect.top + scrollTop); // where the timeline is before any scrolling, or near the bottom of the screen
    const end = 0.1 * innerHeight - (last ? last.offsetTop : 0); // finish just before the Montreal stop leaves the top of the screen
    const range = Math.max(240, start - end);

    return Math.max(0, Math.min(1, (start - rect.top) / range));
  }

  function render(p) {
    if (!plane || !pieces.length) {
      return;
    }

    const dist = p * total;
    let x = 0;
    let y = 0;
    let angle = 0;
    let flip = false;

    for (let i = 0; i < pieces.length; i++) {
      const piece = pieces[i],
        local = Math.max(0, Math.min(piece.len, dist - piece.start));
      if (piece.seg && piece.seg.pink) {
        // the future: hidden until the plane reaches Montpellier, then the rest of the route appears in pink
        const arrived = dist >= piece.start - 0.5;

        piece.seg.path.style.strokeDashoffset =
          (arrived ? 0 : piece.seg.total) + "px";
        route.classList.toggle("future-on", arrived);
      } else if (piece.seg) {
        piece.seg.path.style.strokeDashoffset =
          piece.seg.total * (1 - local / piece.len) + "px";
      }

      const here =
        (dist >= piece.start && dist <= piece.start + piece.len) ||
        (i === pieces.length - 1 && dist > piece.start + piece.len);
      if (!here) {
        continue;
      }

      if (piece.hop) {
        const k = local / piece.len;
        const e = k * k * (3 - 2 * k);

        x = piece.a.x + (piece.b.x - piece.a.x) * e;
        y = piece.a.y + (piece.b.y - piece.a.y) * e;
        angle =
          (Math.atan2(piece.b.y - piece.a.y, piece.b.x - piece.a.x) * 180) /
          Math.PI;
        flip = Math.abs(angle) > 90;
      } else {
        const a = abs(piece.seg, local);
        const b = abs(piece.seg, Math.min(piece.len, local + 3));
        const c = abs(piece.seg, Math.max(0, local - 3));

        x = a.x;
        y = a.y;
        angle = (Math.atan2(b.y - c.y, b.x - c.x) * 180) / Math.PI;
      }
    }

    if (p >= 0.999 || p <= 0.001) {
      angle = 0;
      flip = false;
    }

    // the illustration stays upright: it only tilts gently with the slope, and turns round when gliding back to the left
    const offsetWidth = plane.offsetWidth || 96;
    const offsetHeight = plane.offsetHeight || 84;
    const tilt = flip ? 0 : Math.sin((angle * Math.PI) / 180) * 22;

    plane.style.transform =
      "translate(" +
      (x - offsetWidth * 0.5) +
      "px," +
      (y - offsetHeight * 0.86) +
      "px) rotate(" +
      tilt +
      "deg)" +
      (flip ? " scaleX(-1)" : "");
    plane.style.opacity = 1;
  }

  function tick() {
    cur += (target - cur) * 0.07;
    if (Math.abs(target - cur) < 0.0006) {
      cur = target;
    }

    render(cur);
    raf = cur !== target ? requestAnimationFrame(tick) : null;
  }

  function kick() {
    if (!raf) {
      raf = requestAnimationFrame(tick);
    }
  }

  function onScroll() {
    target = progress();
    kick();
  }

  build();

  if (isMotionOk) {
    window.addEventListener("scroll", onScroll, { passive: true });
  }

  let t;
  window.addEventListener("resize", function () {
    clearTimeout(t);
    t = setTimeout(build, 200);
  });
})();

(function () {
  document.querySelectorAll(".refcard").forEach(function (card) {
    const front = card.querySelector(".ref-front");
    const back = card.querySelector(".ref-back");

    function set(flipped, focus) {
      card.classList.toggle("flipped", flipped);
      front.inert = flipped;
      back.inert = !flipped;

      if (focus)
        setTimeout(function () {
          const b = (flipped ? back : front).querySelector("[data-refflip]");
          if (b) {
            b.focus({ preventScroll: true });
          }
        }, 420);
    }

    card.querySelectorAll("[data-refflip]").forEach(function (flipElement) {
      flipElement.addEventListener("click", function (e) {
        e.stopPropagation();
        set(!card.classList.contains("flipped"), true);
      });
    });
    front.addEventListener("click", function () {
      set(true, true);
    });
    set(false, false);
  });
})();

(function () {
  const cards = document.querySelectorAll("#work-grid .card");

  const buttons = document.querySelectorAll(".filters button");
  buttons.forEach(function (button) {
    button.addEventListener("click", function () {
      const f = button.getAttribute("data-filter");

      buttons.forEach(function (otherButton) {
        otherButton.setAttribute(
          "aria-pressed",
          otherButton === button ? "true" : "false",
        );
      });
      cards.forEach(function (card) {
        const tags = card.getAttribute("data-tags").split(" ");

        card.hidden = !(f === "all" || tags.indexOf(f) !== -1);
        if (!card.hidden) {
          card.classList.remove("pop", "reveal-wait");
          void card.offsetWidth;
          card.classList.add("pop");
        }
      });
    });
  });

  // scroll reveal: elements below the fold slide up into place as they enter
  const isMotionOk =
    window.matchMedia &&
    window.matchMedia("(prefers-reduced-motion: no-preference)").matches;
  if (isMotionOk && "IntersectionObserver" in window) {
    const targets = document.querySelectorAll(
      ".card, .sec-head h2, .xp li, .about .bio, .facts > div, .contact h2, .reach",
    );
    const intersectionObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) {
            return;
          }

          const target = entry.target;
          target.classList.remove("reveal-wait");
          intersectionObserver.unobserve(target);
          target.addEventListener(
            "transitionend",
            function () {
              target.style.transitionDelay = "";
            },
            { once: true },
          );
        });
      },
      { rootMargin: "0px 0px -8% 0px" },
    );

    targets.forEach(function (element, index) {
      if (element.getBoundingClientRect().top < window.innerHeight) {
        return;
      }

      element.classList.add("reveal", "reveal-wait");
      element.style.transitionDelay = (index % 2) * 90 + "ms";

      intersectionObserver.observe(element);
    });
  }

  const copyButton = document.getElementById("copy-email");
  const emailElement = document.getElementById("email");

  function selectEmail() {
    const r = document.createRange();
    r.selectNodeContents(emailElement);

    const s = window.getSelection();
    s.removeAllRanges();
    s.addRange(r);
  }

  copyButton.addEventListener("click", function () {
    const done = function () {
      copyButton.textContent = "Copied";
      setTimeout(function () {
        copyButton.textContent = "Copy email";
      }, 1800);
    };
    const fallback = function () {
      selectEmail();
      copyButton.textContent = "Selected, press copy";
    };

    try {
      navigator.clipboard
        .writeText(emailElement.textContent)
        .then(done, fallback);
    } catch (e) {
      fallback();
    }
  });
})();
