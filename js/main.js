(function () {
  var root = document.documentElement;
  var body = document.body;

  function syncBody() {
    body.classList.toggle("dark", root.classList.contains("dark"));
    body.classList.toggle(
      "code-theme-inverse",
      root.classList.contains("code-theme-inverse")
    );
  }

  function setTheme(dark) {
    root.classList.toggle("dark", dark);
    localStorage.setItem("theme", dark ? "dark" : "light");
    syncBody();
  }

  function setCodeInverse(inverse) {
    root.classList.toggle("code-theme-inverse", inverse);
    localStorage.setItem("code-theme", inverse ? "enabled" : "disabled");
    syncBody();
  }

  var mode = document.getElementById("mode");
  if (mode) {
    mode.addEventListener("click", function () {
      setTheme(!root.classList.contains("dark"));
    });
  }

  var codeMode = document.getElementById("code-mode");
  if (codeMode) {
    codeMode.addEventListener("click", function () {
      setCodeInverse(!root.classList.contains("code-theme-inverse"));
    });
  }

  var copyLink = document.getElementById("copy-link");
  if (copyLink) {
    copyLink.addEventListener("click", function () {
      var url = window.location.href;
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).catch(function () {});
      }
    });
  }

  trackContents();
  trackXEmbeds();
  trackLanguages();
  syncBody();

  function trackContents() {
    var links = Array.prototype.slice.call(
      document.querySelectorAll(".contents-mobile a, .contents-desktop a")
    );
    if (!links.length) return;

    var headings = [];
    var seen = {};
    links.forEach(function (link) {
      var id = decodeURIComponent((link.getAttribute("href") || "").replace(/^#/, ""));
      if (!id || seen[id]) return;
      var heading = document.getElementById(id);
      if (!heading) return;
      seen[id] = true;
      headings.push(heading);
    });
    if (!headings.length) return;

    var currentId = null;
    var ticking = false;

    function setCurrent(id) {
      if (id === currentId) return;
      currentId = id;
      links.forEach(function (link) {
        var linkId = decodeURIComponent((link.getAttribute("href") || "").replace(/^#/, ""));
        var current = linkId === id;
        link.classList.toggle("is-current", current);
        if (current) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      });
      if (!id) return;
      var desktopLink = document.querySelector('.contents-desktop a[href="#' + CSS.escape(id) + '"]');
      if (desktopLink) revealInContents(desktopLink);
    }

    function revealInContents(link) {
      var toc = link.closest(".contents-desktop");
      if (!toc) return;
      var linkBox = link.getBoundingClientRect();
      var tocBox = toc.getBoundingClientRect();
      if (linkBox.top < tocBox.top) toc.scrollTop -= tocBox.top - linkBox.top;
      else if (linkBox.bottom > tocBox.bottom) toc.scrollTop += linkBox.bottom - tocBox.bottom;
    }

    function update() {
      ticking = false;
      // A heading becomes current once it reaches the upper band of the viewport.
      var mark = 48;
      var current = null;
      for (var i = 0; i < headings.length; i++) {
        if (headings[i].getBoundingClientRect().top <= mark) current = headings[i];
        else break;
      }
      var atBottom =
        window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
      if (atBottom) current = headings[headings.length - 1];
      setCurrent(current ? current.id : null);
    }

    function onScroll() {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(update);
    }

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    update();
  }

  function trackLanguages() {
    var nav = document.querySelector(".post-languages");
    if (!nav) return;

    var current = (nav.getAttribute("data-current-lang") || "en").toLowerCase();
    var browserLanguages =
      navigator.languages && navigator.languages.length
        ? Array.prototype.slice.call(navigator.languages)
        : [navigator.language || ""];
    var links = Array.prototype.slice.call(nav.querySelectorAll("[data-lang]"));

    function matches(lang) {
      var code = String(lang || "").toLowerCase();
      if (!code || code === "en") return false;
      return browserLanguages.some(function (tag) {
        var value = String(tag || "").toLowerCase();
        return value === code || value.indexOf(code + "-") === 0;
      });
    }

    var translationMatched = links.some(function (link) {
      return matches(link.getAttribute("data-lang"));
    });
    if (!translationMatched) return;

    var shown = false;
    links.forEach(function (link) {
      var lang = String(link.getAttribute("data-lang") || "").toLowerCase();
      var show =
        lang !== current && (lang === "en" ? current !== "en" : matches(lang));
      link.hidden = !show;
      if (show) shown = true;
    });
    if (shown) nav.hidden = false;
  }

  function trackXEmbeds() {
    var links = Array.prototype.slice.call(document.querySelectorAll(".x-expand-link"));
    if (!links.length) return;

    var widgetsPromise = null;

    function loadWidgets() {
      if (window.twttr && window.twttr.widgets) {
        return Promise.resolve(window.twttr);
      }
      if (widgetsPromise) return widgetsPromise;
      widgetsPromise = new Promise(function (resolve, reject) {
        var script = document.createElement("script");
        script.src = "https://platform.twitter.com/widgets.js";
        script.async = true;
        script.charset = "utf-8";
        script.onload = function () {
          if (window.twttr && typeof window.twttr.ready === "function") {
            window.twttr.ready(function (twttr) {
              resolve(twttr);
            });
          } else {
            resolve(window.twttr);
          }
        };
        script.onerror = function () {
          widgetsPromise = null;
          reject(new Error("widgets.js failed to load"));
        };
        document.head.appendChild(script);
      });
      return widgetsPromise;
    }

    function embedTheme() {
      return root.classList.contains("dark") ? "dark" : "light";
    }

    links.forEach(function (link) {
      link.addEventListener("click", function (event) {
        var id = link.getAttribute("aria-controls");
        var panel = id ? document.getElementById(id) : null;
        if (!panel) return;
        event.preventDefault();
        var expanded = link.getAttribute("aria-expanded") === "true";
        if (expanded) {
          panel.hidden = true;
          link.setAttribute("aria-expanded", "false");
          link.textContent = link.getAttribute("data-show") || "expand";
          return;
        }
        panel.hidden = false;
        link.setAttribute("aria-expanded", "true");
        link.textContent = link.getAttribute("data-hide") || "hide";
        var quote = panel.querySelector("blockquote.twitter-tweet");
        if (quote) quote.setAttribute("data-theme", embedTheme());
        loadWidgets()
          .then(function (twttr) {
            if (twttr && twttr.widgets && typeof twttr.widgets.load === "function") {
              twttr.widgets.load(panel);
            }
          })
          .catch(function () {});
      });
    });
  }
})();
