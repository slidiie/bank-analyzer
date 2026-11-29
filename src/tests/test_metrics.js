const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const script = fs.readFileSync(path.join(__dirname, "../app/00-metrics.js"), "utf8");
const site = "https://fernwood.by";
const storage = new Map();
const requests = [];

function page(route, referrer = "", navigator = {}) {
  let onLoad;
  const context = vm.createContext({
    location: new URL(route, site),
    document: { referrer },
    navigator,
    screen: { width: 390 },
    window: { addEventListener: (event, callback) => { if (event === "load") onLoad = callback; } },
    sessionStorage: {
      getItem: key => storage.get(key) ?? null,
      setItem: (key, value) => storage.set(key, value),
    },
    URL,
    URLSearchParams,
    Image: class {
      set src(value) { requests.push({ url: new URL(value), referrerPolicy: this.referrerPolicy }); }
    },
  });
  vm.runInContext(script, context);
  onLoad();
  return name => vm.runInContext("statsPing(" + JSON.stringify(name) + ", true)", context);
}

const guide = "/kak-poluchit-vypisku/belarusbank/";
page(guide + "?marker=query", "https://www.google.by/search?q=secret");
assert.equal(requests[0].url.searchParams.get("p"), guide);
assert.equal(requests[0].url.searchParams.get("r"), "https://www.google.by");
assert.equal(requests[0].referrerPolicy, "no-referrer");

page("/banks/belarusbank/", site + guide + "?marker=query");
const ping = page("/#demo", site + "/banks/belarusbank/?marker=query");
ping("показан-результат");
ping("показан-результат");
const event = requests.at(-1).url.searchParams;
assert.equal(event.get("p"), "показан-результат/kak-poluchit-vypisku~belarusbank/banks~belarusbank/google");
assert.equal(event.get("e"), "true");
assert.equal(requests.length, 4);
assert(requests.every(({ url }) => !/marker|secret/.test(url.href)));

page("/analiz-rashodov/?fernwood-test=1");
page("/?marker=test")("ошибка-импорта");
assert.equal(requests.length, 4);
page("/?fernwood-test=0", "", { doNotTrack: "1" })("ошибка-импорта");
page("/", "", { webdriver: true })("ошибка-импорта");
page("/not-a-public-page/")("ошибка-импорта");
assert.equal(requests.length, 4);
console.log("Все проверки пройдены.");
