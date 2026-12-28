import { videoId } from "./lib/library.js";
import { DEFAULT_REPO } from "./lib/github.js";

const view = document.querySelector("#view");
const send = (message) => chrome.runtime.sendMessage(message);
const make = (tag, props = {}, ...children) => { const el = Object.assign(document.createElement(tag), props); el.append(...children); return el; };

function setup() {
  const error = make("p", { className: "error" }), button = make("button", { textContent: "Connect" });
  const repo = make("input", { name: "repo", value: DEFAULT_REPO }), token = make("input", { name: "token", type: "password", placeholder: "github_pat_..." });
  const form = make("form", {}, make("p", { textContent: "Connect your private library repo to start saving." }),
    make("ol", {}, make("li", {}, make("a", { href: "https://github.com/settings/personal-access-tokens/new", target: "_blank", textContent: "Create a fine-grained token" })),
      make("li", { textContent: "Give it access to only your library repo." }), make("li", { textContent: "Set Contents to Read and write." })),
    make("label", {}, "Library repo", repo), make("label", {}, "Token", token), error, button);
  form.onsubmit = async (event) => {
    event.preventDefault(); button.disabled = true; error.textContent = "";
    const result = await send({ type: "connect", token: token.value.trim(), repo: repo.value.trim() });
    if (result.ok) return render();
    error.textContent = result.error; button.disabled = false;
  };
  view.replaceChildren(form);
}

async function render() {
  const status = await send({ type: "status" });
  if (!status.connected) return setup();
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const id = videoId(tab?.url);
  const disconnect = make("button", { className: "link", textContent: "Disconnect library", onclick: async () => { await send({ type: "disconnect" }); setup(); } });
  if (!id) return view.replaceChildren(make("p", { textContent: "Open a YouTube video to save it here." }), disconnect);
  let on = status.ids.includes(id);
  const error = make("p", { className: "error" }), button = make("button");
  const paint = () => { button.textContent = on ? "Saved. Click to remove" : "Save to McLuhanTube"; button.className = on ? "on" : ""; };
  button.onclick = async () => {
    button.disabled = true; error.textContent = "";
    const result = await send({ type: "toggle", id, on: !on });
    if (result.ok) on = result.ids.includes(id); else error.textContent = result.error;
    button.disabled = false; paint();
  };
  paint();
  view.replaceChildren(make("img", { className: "thumb", alt: "", src: `https://i.ytimg.com/vi/${id}/mqdefault.jpg` }),
    make("h1", { textContent: tab.title.replace(/^\(\d+\)\s*/, "").replace(/ - YouTube$/, "") }), error, button, disconnect);
}
render();
