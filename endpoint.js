// <stdin>
import { __wrapSdkCall, initRuntime } from "./__zite-runtime__.js";

// ../../node_modules/zitejs/dist/esm/internal/sdkCall.js
var SDK_NOT_INITIALIZED_MESSAGE = "Zite SDK runtime not initialized. Endpoints must run inside the Zite worker.";
function getSdkCall() {
  const fn = globalThis.__wrapSdkCall;
  if (!fn) {
    throw new Error(SDK_NOT_INITIALIZED_MESSAGE);
  }
  return fn;
}

// ../../node_modules/zitejs/dist/esm/internal/reservedIds.js
var RESERVED_INTEGRATION_IDS = {
  connections: "__connections__",
  meta: "__meta__",
  pdf: "__pdf__",
  schedules: "__schedules__"
};

// ../../node_modules/zitejs/dist/esm/integrations/client.js
var INTEGRATIONS_SDK_INTEGRATION_ID = RESERVED_INTEGRATION_IDS.connections;
var INTEGRATIONS_CLASS_NAME = "Connections";
function createIntegrationsClient() {
  return {
    get(name) {
      return getSdkCall()(INTEGRATIONS_SDK_INTEGRATION_ID, INTEGRATIONS_CLASS_NAME, "get", { name });
    }
  };
}

// .zite/integrations/index.ts
var integrations = createIntegrationsClient();

// <stdin>
import fs from "node:fs";
import path from "node:path";
globalThis.__wrapSdkCall = __wrapSdkCall;
initRuntime();
async function execute() {
  const { accessToken } = await integrations.get("github");
  const R = "https://api.github.com/repos/134547/one-ai";
  const h = { Authorization: `Bearer ${accessToken}`, "User-Agent": "zite", Accept: "application/vnd.github+json", "Content-Type": "application/json" };
  const gh = async (p, m = "GET", b) => {
    const r = await fetch(R + p, { method: m, headers: h, body: b ? JSON.stringify(b) : void 0 });
    const t2 = await r.text();
    if (!r.ok && r.status !== 404 && r.status !== 409) throw new Error(`${m} ${p} ${r.status} ${t2.slice(0, 200)}`);
    return { status: r.status, j: t2 ? JSON.parse(t2) : {} };
  };
  const root = process.cwd();
  const files = [];
  const walk = (d) => {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      if (["node_modules", "dist", ".git"].includes(e.name)) continue;
      const f = path.join(d, e.name);
      e.isDirectory() ? walk(f) : files.push(f);
    }
  };
  walk(root);
  if (!files.length) return { error: "no files", root };
  let ref = await gh("/git/ref/heads/main");
  if (ref.status !== 200) {
    await gh("/contents/README.md", "PUT", { message: "Initial commit", content: btoa("# ONE AI\n\nYour AI. Your Friend. Your Everything.\n") });
    ref = await gh("/git/ref/heads/main");
  }
  const parent = ref.j.object.sha;
  const tree = [];
  for (const f of files) {
    const buf = fs.readFileSync(f);
    const blob = await gh("/git/blobs", "POST", { content: buf.toString("base64"), encoding: "base64" });
    tree.push({ path: path.relative(root, f).split(path.sep).join("/"), mode: "100644", type: "blob", sha: blob.j.sha });
  }
  const t = await gh("/git/trees", "POST", { tree });
  const c = await gh("/git/commits", "POST", { message: "ONE AI \u2014 upload from Zite", tree: t.j.sha, parents: [parent] });
  await gh("/git/refs/heads/main", "PATCH", { sha: c.j.sha, force: true });
  return { pushed: tree.length, root, commit: c.j.html_url, sample: tree.slice(0, 8).map((x) => x.path) };
}
export {
  execute
};

globalThis.__endpoint = { execute };
