// Video length from YouTube's embedded player, which reports it before playback. Needs no API key.
export function probeDuration(id, timeout = 12000) {
  return new Promise((resolve) => {
    const frame = document.createElement("iframe");
    const finish = (seconds) => { clearTimeout(timer); removeEventListener("message", onMessage); frame.remove(); resolve(seconds); };
    const onMessage = (event) => {
      if (event.source !== frame.contentWindow || event.origin !== "https://www.youtube.com") return;
      try { const { info } = JSON.parse(event.data); if (info?.duration > 0) finish(Math.round(info.duration)); } catch { /* not a player message */ }
    };
    const timer = setTimeout(finish, timeout, null);
    addEventListener("message", onMessage);
    frame.onload = () => frame.contentWindow?.postMessage(JSON.stringify({ event: "listening", id }), "https://www.youtube.com");
    Object.assign(frame, { width: 480, height: 270, tabIndex: -1, referrerPolicy: "strict-origin-when-cross-origin",
      src: `https://www.youtube.com/embed/${id}?enablejsapi=1&origin=${encodeURIComponent(location.origin)}` });
    frame.setAttribute("aria-hidden", "true");
    frame.style.cssText = "position:fixed;left:-9999px;top:0;border:0";
    document.body.append(frame);
  });
}
