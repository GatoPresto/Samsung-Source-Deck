// DLNA / UPnP media servers: finding them (subnet probe), browsing their folders (SOAP Browse), playing files.
import { byId, message } from "./dom.js";
import { state, tv, demo, dlnaFound } from "./state.js";
import { makeRow } from "./templates.js";
import { focusSel } from "./cursor.js";
import { populate } from "./render.js";
import { open } from "./playback.js";
import { syncRing } from "./glass.js";
import { t } from "./i18n.js";
import { doubleBack, guardBack } from "./backkeys.js";

const text = (node, tag) => node.getElementsByTagName(tag)[0]?.textContent || "";

// ---- Discovery. Web apps cannot send SSDP multicast, so probe the local /24 for common UPnP description URLs. ----
const PROBES = [[8200, "/rootDesc.xml"], [50001, "/desc/device.xml"], [32469, "/DeviceDescription.xml"],
  [49152, "/description.xml"], [5001, "/description.xml"], [9000, "/DeviceDescription.xml"]];
let scanRun = 0;

function probe(host, [port, path]) {
  return new Promise(resolve => {
    const base = "http://" + host + ":" + port;
    const xhr = new XMLHttpRequest();
    xhr.open("GET", base + path);
    xhr.timeout = 1000;
    xhr.onload = () => {
      try {
        if (xhr.status !== 200 || !/MediaServer/.test(xhr.responseText)) return resolve(null);
        const doc = new DOMParser().parseFromString(xhr.responseText, "text/xml");
        const service = [...doc.getElementsByTagName("service")].find(n => /ContentDirectory/.test(text(n, "serviceType")));
        if (!service) return resolve(null);
        const urlBase = text(doc, "URLBase").replace(/\/$/, "") || base;
        const control = text(service, "controlURL");
        resolve({name: text(doc, "friendlyName") || host, control: /^https?:/.test(control) ? control : urlBase + (control[0] === "/" ? "" : "/") + control});
      } catch (error) { resolve(null); }
    };
    xhr.onerror = xhr.ontimeout = () => resolve(null);
    xhr.send();
  });
}

export function scanStatus(label, busy) {
  const el = byId("scan");
  el.textContent = label;
  el.classList.toggle("busy", !!busy);
}

export async function scanDlna() {
  if (demo) return;
  const run = ++scanRun; // a newer refresh cancels any scan still running
  let ip;
  try { ip = webapis.network.getIp(); } catch (error) { scanStatus(t("Network scan unavailable")); return; }
  const prefix = ip.split(".").slice(0, 3).join(".");
  const jobs = [];
  for (let n = 254; n >= 1; n--) for (const p of PROBES) jobs.push([prefix + "." + n, p]);
  const total = jobs.length;
  scanStatus(t("Looking for media servers… {pct}%", {pct: 0}), true);
  async function worker() {
    while (jobs.length && run === scanRun) {
      const [host, p] = jobs.pop();
      const server = await probe(host, p);
      if (run !== scanRun) return;
      if (server && !dlnaFound.some(f => f.dlna === server.control)) {
        dlnaFound.push({id: "dlna:" + server.control, name: server.name, dlna: server.control});
        populate(state.lastSources);
      }
      if (jobs.length % 25 === 0) scanStatus(t("Looking for media servers… {pct}%", {pct: Math.round(100 * (1 - jobs.length / total))}), true);
    }
  }
  await Promise.all(Array.from({length: 16}, worker));
  if (run !== scanRun) return;
  const net = prefix + ".x";
  scanStatus(dlnaFound.length ? t("Media servers found: {n}", {n: dlnaFound.length}) : t("No media servers found on {net}", {net}));
}

// ---- Browsing a server's folders ----
export const browser = {server: null, stack: [], cursor: 0};

/** UPnP Browse. mode "av" (default) lists folders + audio/video files; mode "images" lists folders + pictures (full-size url and a small thumbnail). */
function soap(control, objectId, mode = "av") {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", control);
    xhr.timeout = 8000;
    xhr.setRequestHeader("Content-Type", 'text/xml; charset="utf-8"');
    xhr.setRequestHeader("SOAPAction", '"urn:schemas-upnp-org:service:ContentDirectory:1#Browse"');
    xhr.onload = () => {
      if (xhr.status !== 200) return reject(new Error("HTTP " + xhr.status));
      try {
        const body = new DOMParser().parseFromString(xhr.responseText, "text/xml");
        const didl = new DOMParser().parseFromString(text(body, "Result"), "text/xml");
        const out = [];
        for (const node of didl.documentElement.children) {
          const title = text(node, "dc:title") || node.getElementsByTagName("title")[0]?.textContent || "?";
          if (node.localName === "container") out.push({folder: true, id: node.getAttribute("id"), title});
          else if (mode === "images") {
            if (!/imageItem/.test(text(node, "upnp:class"))) continue;
            // every <res> is one size of the picture: biggest = the picture, smallest = the thumbnail
            const sizes = [...node.getElementsByTagName("res")].map(r => {
              const m = /(\d+)x(\d+)/.exec(r.getAttribute("resolution") || "");
              return {url: r.textContent.trim(), px: m ? m[1] * m[2] : 0};
            }).filter(r => r.url).sort((a, b) => b.px - a.px);
            if (sizes.length) out.push({title, url: sizes[0].url, thumb: sizes[sizes.length - 1].url});
          } else {
            const kind = (text(node, "upnp:class") || "").split(".")[1] || "";
            const res = [...node.getElementsByTagName("res")].find(r => /video|audio/.test(r.getAttribute("protocolInfo") || kind));
            if (res && kind !== "imageItem") out.push({title, url: res.textContent.trim(), mime: (res.getAttribute("protocolInfo") || "").split(":")[2] || null});
          }
        }
        resolve(out);
      } catch (error) { reject(error); }
    };
    xhr.onerror = () => reject(new Error("network error"));
    xhr.ontimeout = () => reject(new Error("timeout"));
    xhr.send('<?xml version="1.0"?><s:Envelope xmlns:s="http://schemas.xmlsoap.org/soap/envelope/" s:encodingStyle="http://schemas.xmlsoap.org/soap/encoding/"><s:Body><u:Browse xmlns:u="urn:schemas-upnp-org:service:ContentDirectory:1"><ObjectID>' + objectId + '</ObjectID><BrowseFlag>BrowseDirectChildren</BrowseFlag><Filter>*</Filter><StartingIndex>0</StartingIndex><RequestedCount>300</RequestedCount><SortCriteria></SortCriteria></u:Browse></s:Body></s:Envelope>');
  });
}

function drawBrowserCursor() {
  const buttons = [...byId("blist").querySelectorAll("button")];
  browser.cursor = Math.max(0, Math.min(browser.cursor || 0, buttons.length - 1));
  buttons.forEach((b, i) => b.classList.toggle("cur", i === browser.cursor));
  buttons[browser.cursor]?.scrollIntoView({block: "nearest"});
  syncRing();
}

export function showBrowser() {
  byId("browser").hidden = false;
  drawBrowserCursor();
}

/** Pictures mode of the UPnP browse, for the background picker. */
export const soapBrowse = (control, objectId, mode) => soap(control, objectId, mode);

async function loadFolder(id, title) {
  byId("bpath").textContent = browser.server.name + " › " + title;
  byId("bhint").textContent = t("↑↓ choose · OK open/play · Back up") + (browser.stack.length ? " · " + t("Back ×2: back to slides") : "");
  byId("blist").textContent = t("Loading…");
  let items;
  try { items = await soap(browser.server.dlna, id); }
  catch (error) { byId("blist").textContent = t("Could not read the media server: {why}", {why: error.message}); return; }
  byId("blist").textContent = "";
  browser.cursor = 0;
  if (!items.length) byId("blist").textContent = t("Nothing playable here.");
  items.sort((a, b) => (b.folder ? 1 : 0) - (a.folder ? 1 : 0) || a.title.localeCompare(b.title));
  for (const item of items) {
    const row = makeRow((item.folder ? "📁 " : "▶ ") + item.title);
    row.onclick = () => {
      if (item.folder) { browser.stack.push({id, title}); loadFolder(item.id, item.title); }
      else playNative(item);
    };
    byId("blist").appendChild(row);
  }
  showBrowser();
}

export function openBrowser(server) {
  browser.server = server;
  browser.stack = [];
  loadFolder("0", "Library");
}

function closeBrowser() {
  guardBack();
  browser.server = null;
  byId("browser").hidden = true;
  focusSel();
}

export function browserKey(event) {
  if (doubleBack(event)) { event.preventDefault(); closeBrowser(); return; }   // two quick Backs: from any folder depth straight to the Home Screen
  const buttons = [...byId("blist").querySelectorAll("button")];
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    event.preventDefault();
    if (buttons.length) {
      browser.cursor = (browser.cursor + (event.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length;
      drawBrowserCursor();
    }
  } else if (event.key === "Enter") {
    event.preventDefault();
    buttons[browser.cursor]?.click();
  } else if (event.key === "ArrowLeft" || event.keyCode === 10009 || event.key === "Escape") {
    event.preventDefault();
    const parent = browser.stack.pop();
    if (parent) loadFolder(parent.id, parent.title); else closeBrowser();
  }
}

// ---- Playing a file: hand it to the TV's native player, fall back to AVPlay inside the app ----
const PLAYERS = ["org.tizen.video-player-tv", "org.tizen.mycontent-video-player-tv"];
function playNative(item, attempt = 0) {
  const inApp = why => { message(t("{why} Playing inside Source Deck.", {why})); open({name: item.title, url: item.url}); };
  if (!tv?.application || attempt >= PLAYERS.length) { inApp(t("TV player unavailable.")); return; }
  try {
    const control = new tv.ApplicationControl("http://tizen.org/appcontrol/operation/view", item.url, item.mime, null, null);
    tv.application.launchAppControl(control, PLAYERS[attempt], () => {}, () => playNative(item, attempt + 1));
  } catch (error) { playNative(item, attempt + 1); }
}
