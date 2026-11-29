(() => {
    // GoatCounter receives only fixed event names and public route identifiers.
    const STATS_URL = "https://bankanalyzer.goatcounter.com/count";
    const STATS_ROUTES = new Set(["/", "/analiz-vypiski/", "/analiz-lichnogo-byudzheta/", "/analiz-rashodov/", "/banks/", "/kak-poluchit-vypisku/"]);
    for (const bank of ["belarusbank", "priorbank", "mtbank", "alfa-bank", "sber-bank", "vtb", "belagroprombank", "belgazprombank", "belinvestbank", "bnb-bank", "reshenie", "paritetbank", "belveb", "bsb-bank", "technobank", "dabrabyt"]) {
      STATS_ROUTES.add("/banks/" + bank + "/");
      STATS_ROUTES.add("/kak-poluchit-vypisku/" + bank + "/");
    }
    const statsGet = key => { try { return sessionStorage.getItem(key); } catch (e) { return null; } };
    const statsSet = (key, value) => { try { sessionStorage.setItem(key, value); } catch (e) { /* storage can be unavailable */ } };

    function statsContext() {
      if (typeof location === "undefined" || location.hostname !== "fernwood.by") return null;
      const test = new URLSearchParams(location.search).get("fernwood-test");
      if (test === "1" || test === "0") statsSet("ba-stat-test", test);
      if (test === "1" || (test !== "0" && statsGet("ba-stat-test") === "1")) return null;
      if (typeof navigator !== "undefined" && (navigator.doNotTrack === "1" || navigator.webdriver)) return null;
      const path = location.pathname === "/index.html" ? "/" : location.pathname;
      if (!STATS_ROUTES.has(path)) return null;
      const ref = document.referrer ? new URL(document.referrer) : null;
      const from = ref && ref.origin === location.origin && STATS_ROUTES.has(ref.pathname) ? ref.pathname : "";
      const host = ref?.hostname || "";
      const channel = !ref ? "direct" : ref.origin === location.origin ? "internal"
        : /^(www\.)?google\.(com|by|ru|com\.by)$/.test(host) ? "google"
        : /^(www\.)?(yandex\.(by|ru|com)|ya\.ru)$/.test(host) ? "yandex" : "other";
      let entry = statsGet("ba-stat-entry");
      let source = statsGet("ba-stat-source");
      if (!STATS_ROUTES.has(entry) || (ref && ref.origin !== location.origin)) {
        entry = from || path;
        source = channel;
        statsSet("ba-stat-entry", entry);
        statsSet("ba-stat-source", source);
      }
      if (!["direct", "internal", "google", "yandex", "other"].includes(source)) source = channel;
      return { path, from, entry, source, ref };
    }

    function statsPing(name, funnel = false) {
      try {
        const ctx = statsContext();
        if (!ctx) return;
        const route = path => path === "/" ? "главная" : path ? path.slice(1, -1).replaceAll("/", "~") : "нет";
        const eventPath = funnel ? [name, route(ctx.entry), route(ctx.from), ctx.source].join("/") : name;
        const once = "ba-stat-" + (eventPath || (ctx.path === "/" ? "visit" : "visit-" + ctx.path));
        if (statsGet(once)) return;
        statsSet(once, "1");
        const q = new URLSearchParams(name
          ? { p: eventPath, e: "true" }
          : { p: ctx.path, r: ctx.ref?.origin || "", s: String(screen.width | 0) });
        const beacon = new Image();
        beacon.referrerPolicy = "no-referrer";
        beacon.src = STATS_URL + "?" + q + "&rnd=" + Math.random().toString(36).slice(2, 8);
      } catch (e) { /* analytics must never interfere with the app */ }
    }
    if (typeof window !== "undefined" && window.addEventListener) window.addEventListener("load", () => statsPing(""));
})();
