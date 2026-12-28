(() => {
  const PATHS = {
    later: "M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20m0 1.500a8.500 8.500 0 1 1 0 17 8.500 8.500 0 0 1 0-17M9.750 7.700v8.600L16.500 12z",
    check: "m9.500 18.300-6-6 1.100-1.100 4.900 4.900L19.900 5.700 21 6.800z",
  };
  // Covers YouTube's current and older thumbnail markup.
  const THUMBS = "a.ytLockupViewModelContentImage, a.yt-lockup-view-model__content-image, a#thumbnail, a.ytd-thumbnail";
  let saved = new Set(), hovered = null;
  const busy = new Set();

  const idFrom = (href) => { const url = new URL(href, location.origin); return url.pathname === "/watch" ? url.searchParams.get("v") : null; };
  function icon(name) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"), path = document.createElementNS(svg.namespaceURI, "path");
    svg.setAttribute("viewBox", "0 0 24 24"); svg.setAttribute("aria-hidden", "true");
    path.setAttribute("fill-rule", "evenodd"); path.setAttribute("d", PATHS[name]);
    svg.append(path); return svg;
  }
  function button(className) {
    const el = document.createElement("button");
    el.type = "button"; el.className = className;
    el.addEventListener("click", (event) => { event.preventDefault(); event.stopPropagation(); if (el.dataset.id) toggle(el.dataset.id); });
    return el;
  }
  function paint(el, id, text) {
    const on = saved.has(id), state = `${id}|${on}|${busy.has(id)}`;
    if (el.dataset.state === state) return;
    el.dataset.state = state; el.dataset.id = id; el.disabled = busy.has(id);
    el.title = on ? "Remove from McLuhanTube" : "Save to McLuhanTube";
    el.setAttribute("aria-label", el.title); el.setAttribute("aria-pressed", on);
    el.replaceChildren(icon(on ? "check" : "later"), ...(text ? [on ? "Saved" : "Later"] : []));
  }
  function toast(text) {
    document.querySelector(".latertube-toast")?.remove();
    const el = document.createElement("div");
    el.className = "latertube-toast"; el.setAttribute("role", "status"); el.textContent = text;
    document.body.append(el); setTimeout(() => el.remove(), 4000);
  }
  async function send(message) {
    try { return await chrome.runtime.sendMessage(message); }
    catch { return { ok: false, error: "McLuhanTube was updated. Reload this page." }; }
  }
  async function toggle(id) {
    if (busy.has(id)) return;
    const on = !saved.has(id), meta = {};
    const video = document.querySelector("#movie_player:not(.ad-showing) video");
    if (id === idFrom(location.href) && Number.isFinite(video?.duration)) meta.duration = Math.round(video.duration);
    else if (id === hovered?.id) { // YouTube prints the length on the thumbnail
      const time = hovered.link.textContent.match(/(?:\d+:)?\d{1,2}:\d{2}/)?.[0];
      if (time) meta.duration = time.split(":").reduce((total, part) => total * 60 + Number(part), 0);
    }
    busy.add(id); refresh();
    const result = await send({ type: "toggle", id, on, meta });
    busy.delete(id);
    if (result.ok) saved = new Set(result.ids);
    toast(result.ok ? (on ? "Saved to McLuhanTube" : "Removed from McLuhanTube") : result.error);
    refresh();
  }

  // Watch page: sits beside Like and Share, sized from its neighbour.
  const action = button("latertube-action"), hover = button("latertube-hover");
  function refresh() {
    const id = idFrom(location.href), bar = document.querySelector("ytd-watch-metadata #top-level-buttons-computed");
    if (id && bar) {
      if (action.parentElement !== bar) {
        bar.append(action);
      }
      const height = bar.querySelector("yt-button-view-model button, ytd-button-renderer button")?.offsetHeight;
      if (height) Object.assign(action.style, { height: `${height}px`, lineHeight: `${height}px`, borderRadius: `${height / 2}px` });
      paint(action, id, true);
    } else action.remove();
    if (hovered) paint(hover, hovered.id, false);
  }

  // Thumbnails: one floating button, so YouTube's inline preview can't cover it.
  function hide() { hovered = null; hover.classList.remove("show"); }
  document.addEventListener("mouseover", (event) => {
    if (event.target === hover || hover.contains(event.target)) return;
    const link = event.target.closest?.(THUMBS), id = link && idFrom(link.href);
    if (id) {
      const box = link.getBoundingClientRect();
      if (box.width < 100) return;
      hovered = { id, link };
      Object.assign(hover.style, { left: `${box.left + 8}px`, top: `${box.top + 8}px` });
      if (!hover.isConnected) document.body.append(hover);
      paint(hover, id, false); hover.classList.add("show");
    } else if (hovered) {
      const box = hovered.link.getBoundingClientRect();
      const inside = event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
      if (!inside) hide();
    }
  }, true);
  addEventListener("scroll", hide, { passive: true, capture: true });

  let scheduled = false;
  new MutationObserver(() => {
    if (scheduled) return;
    scheduled = true; setTimeout(() => { scheduled = false; refresh(); }, 250);
  }).observe(document.body, { childList: true, subtree: true });
  document.addEventListener("yt-navigate-finish", () => { hide(); refresh(); });
  chrome.runtime.onMessage.addListener((message) => { if (message.type === "saved") { saved = new Set(message.ids); refresh(); } });
  send({ type: "status" }).then((result) => { if (result.ok) saved = new Set(result.ids); refresh(); });
})();
