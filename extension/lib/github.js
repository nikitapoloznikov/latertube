// Reads and writes library.json in a private GitHub repo.
import { applyOps, emptyLibrary } from "./library.js";

export const DEFAULT_REPO = "nikitapoloznikov/latertube-library";
const FILE = "library.json";

const encode = (text) => {
  let binary = "";
  for (const byte of new TextEncoder().encode(text)) binary += String.fromCharCode(byte);
  return btoa(binary);
};
const decode = (base64) =>
  new TextDecoder().decode(Uint8Array.from(atob(base64.replace(/\s/g, "")), (c) => c.charCodeAt(0)));

export class GitHubLibrary {
  constructor({ token, repo = DEFAULT_REPO, fetch = (...args) => globalThis.fetch(...args), wait = 400 }) {
    Object.assign(this, { token, repo, fetch, wait });
  }

  async request(path, options = {}) {
    let response;
    try {
      response = await this.fetch(`https://api.github.com/repos/${this.repo}${path}`, {
        cache: "no-store",
        ...options,
        headers: { Accept: "application/vnd.github+json", Authorization: `Bearer ${this.token}` },
      });
    } catch {
      throw Object.assign(new Error("Can't reach GitHub. Check your connection."), { status: 0 });
    }
    if (response.ok) return response.json();
    const message = {
      401: "GitHub rejected the token. It may have expired.",
      403: "The token can't write to the library, or GitHub's rate limit was hit.",
      404: `The token can't see ${this.repo}.`,
    }[response.status] ?? `GitHub returned an error (${response.status}).`;
    throw Object.assign(new Error(message), { status: response.status });
  }

  async load() {
    // Ask about the repo first: a 404 on the file alone means "no library yet".
    let file;
    try {
      file = await this.request(`/contents/${FILE}`);
    } catch (error) {
      if (error.status !== 404) throw error;
      await this.request("");
      return { library: emptyLibrary(), sha: undefined };
    }
    // The contents API leaves out the body of files over 1 MB.
    const content = file.content || (await this.request(`/git/blobs/${file.sha}`)).content;
    return { library: JSON.parse(decode(content)), sha: file.sha };
  }

  /** Applies ops to the newest remote copy; retries if another device wrote first. */
  async commit(ops, message = "Update library") {
    for (let attempt = 0; ; attempt++) {
      const { library, sha } = await this.load();
      const next = applyOps(library, ops);
      if (JSON.stringify(next) === JSON.stringify(library)) return library;
      try {
        await this.request(`/contents/${FILE}`, {
          method: "PUT",
          body: JSON.stringify({ message, sha, content: encode(JSON.stringify(next, null, 1) + "\n") }),
        });
        return next;
      } catch (error) {
        if (![409, 422].includes(error.status) || attempt >= 4) throw error;
        await new Promise((resolve) => setTimeout(resolve, this.wait * (attempt + 1)));
      }
    }
  }
}
