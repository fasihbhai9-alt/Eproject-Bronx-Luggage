/* =========================================================
   Bronx Luggage — Home page
   ========================================================= */
BL.pageInit = function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- hero: campaign carousel of photos + videos (auto-advances every 1.5 s) ---------- */
  var INTERVAL = 1500;
  var heroEl = document.getElementById("heroCarousel");
  var hero = document.getElementById("hero");
  var items = heroEl.querySelectorAll(".carousel-item");
  // one entry per slide: its <video>, or null for photo slides
  var videos = Array.prototype.map.call(items, function (item) { return item.querySelector("video"); });
  var dots = document.querySelectorAll("#heroProgress button");
  var carousel = bootstrap.Carousel.getOrCreateInstance(heroEl, {
    interval: INTERVAL, ride: false, pause: false, touch: true, keyboard: true, wrap: true
  });
  var playing = !reduceMotion;
  var started = false;   // true once the loader has lifted
  hero.style.setProperty("--hero-interval", INTERVAL / 1000 + "s");

  function play(video) {
    if (!video || !playing) return;
    var p = video.play();
    if (p && p.catch) p.catch(function () { /* autoplay blocked: poster frame stays visible */ });
  }
  function stop(video) {
    if (video) video.pause();
  }

  function setScene(index) {
    Array.prototype.forEach.call(dots, function (d, i) {
      d.classList.toggle("done", i < index);
      d.classList.remove("active");
      if (i === index) d.setAttribute("aria-current", "true"); else d.removeAttribute("aria-current");
    });
    // restart the progress line of the current scene
    void dots[index].offsetWidth;
    dots[index].classList.add("active");

    var caption = document.getElementById("heroCaption");
    caption.textContent = items[index].getAttribute("data-caption");
    caption.classList.remove("swap");
    void caption.offsetWidth;
    caption.classList.add("swap");
    document.getElementById("heroNum").textContent = ("0" + (index + 1)).slice(-2);
  }

  heroEl.addEventListener("slide.bs.carousel", function (e) {
    play(videos[e.to]);
    setScene(e.to);
  });
  heroEl.addEventListener("slid.bs.carousel", function (e) {
    // keep only the visible scene decoding to save battery
    videos.forEach(function (v, i) { if (i !== e.to) stop(v); });
    // Bootstrap restarts cycling after a slide that began before a pause; honour the pause
    if (!playing || hero.classList.contains("is-offscreen")) { carousel.pause(); stop(videos[e.to]); }
  });

  function setPlaying(on) {
    playing = on;
    hero.classList.toggle("is-paused", !on);
    var btn = document.getElementById("heroToggle");
    btn.setAttribute("aria-label", on ? "Pause slideshow" : "Play slideshow");
    btn.innerHTML = '<i class="bi ' + (on ? "bi-pause-fill" : "bi-play-fill") + '"></i>';
    var current = Array.prototype.indexOf.call(items, heroEl.querySelector(".carousel-item.active"));
    if (on) { play(videos[current]); carousel.cycle(); }
    else { carousel.pause(); stop(videos[current]); }
  }
  $("#heroToggle").on("click", function () { setPlaying(!playing); });

  // pause the slideshow when the hero is scrolled out of view, resume when it returns
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (entries) {
      hero.classList.toggle("is-offscreen", !entries[0].isIntersecting);
      if (!playing || !started) return;
      var current = Array.prototype.indexOf.call(items, heroEl.querySelector(".carousel-item.active"));
      if (entries[0].isIntersecting) { play(videos[current]); carousel.cycle(); }
      else { carousel.pause(); stop(videos[current]); }
    }, { threshold: 0.2 }).observe(hero);
  }

  setScene(0);
  if (reduceMotion) {
    setPlaying(false);
  } else {
    hero.classList.add("is-paused");      // hold the first progress bar until the loader lifts
    play(videos[0]);
    $(document).one("bl:ready", function () {
      started = true;
      hero.classList.remove("is-paused");
      setScene(0);
      carousel.cycle();
    });
  }

  /* ---------- brand marquee ---------- */
  var marks = BL.brands.map(function (b) {
    return '<a href="shop.html?brand=' + b.id + '" aria-label="Shop ' + BL.escape(b.name) + '">' + BL.brandLogo(b) + '</a>';
  }).join("");
  // two copies of the list (twice each) make the loop seamless
  $("#brandMarquee").html(marks + marks + marks + marks);
  $("#brandMarquee a").slice(BL.brands.length * 2).attr({ "aria-hidden": "true", tabindex: "-1" });

  /* ---------- category tiles ---------- */
  $("#catGrid").html(BL.categories.map(function (c) {
    var n = BL.products.filter(function (p) { return p.category === c.id; }).length;
    return '<a class="cat-tile reveal" href="shop.html?cat=' + c.id + '">' +
      '<div><span class="cat-count">' + n + ' products</span><h3>' + c.name + '</h3><p>' + c.blurb + '</p></div>' +
      '<span class="cat-go"><i class="bi bi-arrow-up-right"></i></span>' +
      '<img src="' + BL.art.uri(c.art, c.color) + '" alt="" loading="lazy" data-art-fallback="' + c.art + '|' + c.color + '">' +
    '</a>';
  }).join(""));

  /* ---------- featured products ---------- */
  var featured = BL.products.filter(function (p) { return p.featured; });
  var scroller = document.getElementById("featScroller");
  scroller.innerHTML = featured.map(BL.productCard).join("");

  function updateArrows() {
    var max = scroller.scrollWidth - scroller.clientWidth - 2;
    $("#featPrev").prop("disabled", scroller.scrollLeft <= 2);
    $("#featNext").prop("disabled", scroller.scrollLeft >= max);
  }
  function step() {
    var card = scroller.querySelector(".product-card");
    return card ? (card.offsetWidth + 24) * 2 : 600;
  }
  $("#featPrev").on("click", function () { scroller.scrollBy({ left: -step(), behavior: "smooth" }); });
  $("#featNext").on("click", function () { scroller.scrollBy({ left: step(), behavior: "smooth" }); });
  scroller.addEventListener("scroll", updateArrows, { passive: true });
  window.addEventListener("resize", updateArrows);
  updateArrows();

  /* ---------- statement: words light up while scrolling ---------- */
  var statement = document.getElementById("statementText");
  var goldWords = ["remarkable", "authentic,", "handed", "down."];
  statement.innerHTML = statement.textContent.trim().split(/\s+/).map(function (w) {
    return '<span class="w' + (goldWords.indexOf(w) >= 0 ? " gold" : "") + '">' + BL.escape(w) + '</span>';
  }).join(" ");
  var words = statement.querySelectorAll(".w");
  var ticking = false;

  function lightWords() {
    var rect = statement.getBoundingClientRect();
    var vh = window.innerHeight;
    // 0 when the text enters at the bottom, 1 when it reaches the upper third
    var progress = (vh * 0.9 - rect.top) / (rect.height + vh * 0.45);
    progress = Math.max(0, Math.min(1, progress));
    var lit = Math.round(progress * words.length);
    for (var i = 0; i < words.length; i++) words[i].classList.toggle("lit", i < lit);
    ticking = false;
  }
  if (reduceMotion) {
    Array.prototype.forEach.call(words, function (w) { w.classList.add("lit"); });
  } else {
    window.addEventListener("scroll", function () {
      if (!ticking) { requestAnimationFrame(lightWords); ticking = true; }
    }, { passive: true });
    lightWords();
  }
};
