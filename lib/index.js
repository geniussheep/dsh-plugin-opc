var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __knownSymbol = (name2, symbol) => (symbol = Symbol[name2]) ? symbol : /* @__PURE__ */ Symbol.for("Symbol." + name2);
var __typeError = (msg) => {
  throw TypeError(msg);
};
var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });
var __decoratorStart = (base) => [, , , __create(base?.[__knownSymbol("metadata")] ?? null)];
var __decoratorStrings = ["class", "method", "getter", "setter", "accessor", "field", "value", "get", "set"];
var __expectFn = (fn) => fn !== void 0 && typeof fn !== "function" ? __typeError("Function expected") : fn;
var __decoratorContext = (kind, name2, done, metadata, fns) => ({ kind: __decoratorStrings[kind], name: name2, metadata, addInitializer: (fn) => done._ ? __typeError("Already initialized") : fns.push(__expectFn(fn || null)) });
var __decoratorMetadata = (array, target) => __defNormalProp(target, __knownSymbol("metadata"), array[3]);
var __runInitializers = (array, flags, self, value) => {
  for (var i = 0, fns = array[flags >> 1], n = fns && fns.length; i < n; i++) flags & 1 ? fns[i].call(self) : value = fns[i].call(self, value);
  return value;
};
var __decorateElement = (array, flags, name2, decorators, target, extra) => {
  var fn, it, done, ctx, access, k = flags & 7, s = !!(flags & 8), p = !!(flags & 16);
  var j = k > 3 ? array.length + 1 : k ? s ? 1 : 2 : 0, key = __decoratorStrings[k + 5];
  var initializers = k > 3 && (array[j - 1] = []), extraInitializers = array[j] || (array[j] = []);
  var desc = k && (!p && !s && (target = target.prototype), k < 5 && (k > 3 || !p) && __getOwnPropDesc(k < 4 ? target : { get [name2]() {
    return __privateGet(this, extra);
  }, set [name2](x) {
    return __privateSet(this, extra, x);
  } }, name2));
  k ? p && k < 4 && __name(extra, (k > 2 ? "set " : k > 1 ? "get " : "") + name2) : __name(target, name2);
  for (var i = decorators.length - 1; i >= 0; i--) {
    ctx = __decoratorContext(k, name2, done = {}, array[3], extraInitializers);
    if (k) {
      ctx.static = s, ctx.private = p, access = ctx.access = { has: p ? (x) => __privateIn(target, x) : (x) => name2 in x };
      if (k ^ 3) access.get = p ? (x) => (k ^ 1 ? __privateGet : __privateMethod)(x, target, k ^ 4 ? extra : desc.get) : (x) => x[name2];
      if (k > 2) access.set = p ? (x, y) => __privateSet(x, target, y, k ^ 4 ? extra : desc.set) : (x, y) => x[name2] = y;
    }
    it = (0, decorators[i])(k ? k < 4 ? p ? extra : desc[key] : k > 4 ? void 0 : { get: desc.get, set: desc.set } : target, ctx), done._ = 1;
    if (k ^ 4 || it === void 0) __expectFn(it) && (k > 4 ? initializers.unshift(it) : k ? p ? extra = it : desc[key] = it : target = it);
    else if (typeof it !== "object" || it === null) __typeError("Object expected");
    else __expectFn(fn = it.get) && (desc.get = fn), __expectFn(fn = it.set) && (desc.set = fn), __expectFn(fn = it.init) && initializers.unshift(fn);
  }
  return k || __decoratorMetadata(array, target), desc && __defProp(target, name2, desc), p ? k ^ 4 ? extra : desc : target;
};
var __publicField = (obj, key, value) => __defNormalProp(obj, typeof key !== "symbol" ? key + "" : key, value);
var __accessCheck = (obj, member, msg) => member.has(obj) || __typeError("Cannot " + msg);
var __privateIn = (member, obj) => Object(obj) !== obj ? __typeError('Cannot use the "in" operator on this value') : member.has(obj);
var __privateGet = (obj, member, getter) => (__accessCheck(obj, member, "read from private field"), getter ? getter.call(obj) : member.get(obj));
var __privateSet = (obj, member, value, setter) => (__accessCheck(obj, member, "write to private field"), setter ? setter.call(obj, value) : member.set(obj, value), value);
var __privateMethod = (obj, member, method) => (__accessCheck(obj, member, "access private method"), method);

// src/index.ts
import { credentialKey } from "@deepseek-ai/dsh-credentials";
import z2 from "@deepseek-ai/schemastery";
import { resolveDshHome } from "@deepseek-ai/dsh-home-paths";
import open2 from "open";

// src/host/auth.ts
import { createHash as createHash2, randomBytes } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { hostname, platform, arch } from "node:os";
import { join } from "node:path";
import { EventEmitter } from "node:events";

// src/host/context.ts
import { createHash } from "node:crypto";
var OpcError = class extends Error {
  constructor(code, message, requestId, retries) {
    super(message ?? (code === "SYSTEM_ADMIN_ACCOUNT_UNSUPPORTED" ? "\u5F53\u524D\u8D26\u53F7\u662F\u77E5\u8BC6\u5E73\u53F0\u7684\u5168\u5C40\u7BA1\u7406\u5458\uFF0C\u8BF7\u4F7F\u7528\u5DF2\u52A0\u5165\u8BE5\u7A7A\u95F4\u7684\u65E5\u5E38\u8D26\u53F7\u767B\u5F55 OPC\u3002" : code));
    this.code = code;
    this.requestId = requestId;
    this.retries = retries;
    this.name = "OpcError";
  }
  code;
  requestId;
  retries;
};
function contextId(context) {
  return createHash("sha256").update(`${context.issuer}|${context.subject}|${context.tenant}|${context.generation}`).digest("hex").slice(0, 32);
}
function identityHash(context) {
  if (!context.issuer.trim() || !context.subject.trim()) throw new OpcError("INVALID_IDENTITY");
  return createHash("sha256").update(`${context.issuer.trim()}
${context.subject.trim()}`.normalize("NFC")).digest("hex");
}
var ContextStore = class {
  #context = null;
  #epoch = 0;
  #controller = new AbortController();
  #identityEpoch = 0;
  #identityController = new AbortController();
  get applicationContextId() {
    return this.#context && `${identityHash(this.#context)}:${this.#identityEpoch}`;
  }
  captureApplication(expected) {
    const context = this.current;
    if (!context) throw new OpcError("ENTERPRISE_NOT_AUTHENTICATED");
    const id = this.applicationContextId;
    if (expected && id !== expected) throw new OpcError("CONTEXT_CHANGED");
    const signal = this.#identityController.signal;
    return { context, signal, assertCurrent: () => signal.throwIfAborted() };
  }
  get current() {
    return this.#context && structuredClone(this.#context);
  }
  get epoch() {
    return this.#epoch;
  }
  replace(context) {
    if (this.#context?.issuer !== context?.issuer || this.#context?.subject !== context?.subject) {
      this.#identityController.abort(new OpcError("CONTEXT_CHANGED"));
      this.#identityController = new AbortController();
      this.#identityEpoch++;
    }
    this.#controller.abort(new OpcError("CONTEXT_CHANGED"));
    this.#controller = new AbortController();
    this.#context = context && structuredClone(context);
    this.#epoch++;
  }
  capture(expectedId) {
    const context = this.current;
    if (!context) throw new OpcError("ENTERPRISE_NOT_AUTHENTICATED");
    if (expectedId && contextId(context) !== expectedId) throw new OpcError("CONTEXT_CHANGED");
    const epoch = this.#epoch;
    return { context, epoch, signal: this.#controller.signal, assertCurrent: () => {
      if (epoch !== this.#epoch) throw new OpcError("CONTEXT_CHANGED");
    } };
  }
  switchTenant(tenant) {
    const { context } = this.capture();
    if (!context.spaces.includes(tenant)) throw new OpcError("SPACE_FORBIDDEN");
    this.replace({ ...context, tenant, generation: context.generation + 1 });
  }
};

// src/host/http.ts
function parsePlatformBaseUrl(base) {
  let url;
  try {
    url = new URL(base.trim());
  } catch {
    throw new OpcError("INVALID_PLATFORM_URL", "\u5E73\u53F0\u7F51\u5173\u5730\u5740\u683C\u5F0F\u65E0\u6548\uFF0C\u8BF7\u8F93\u5165\u5B8C\u6574\u7684 https:// \u670D\u52A1\u5730\u5740\u3002");
  }
  if (url.username || url.password || url.search || url.hash) {
    throw new OpcError("INVALID_PLATFORM_URL", "\u5E73\u53F0\u7F51\u5173\u5730\u5740\u4E0D\u80FD\u5305\u542B\u7528\u6237\u540D\u3001\u5BC6\u7801\u3001\u67E5\u8BE2\u53C2\u6570\u6216\u951A\u70B9\u3002");
  }
  if (url.protocol !== "https:" && !(url.protocol === "http:" && ["127.0.0.1", "localhost"].includes(url.hostname))) {
    throw new OpcError("INSECURE_PLATFORM_URL", "\u5E73\u53F0\u7F51\u5173\u5730\u5740\u5FC5\u987B\u4F7F\u7528 https://\uFF08\u672C\u673A\u8C03\u8BD5\u53EF\u4F7F\u7528 http://localhost \u6216 http://127.0.0.1\uFF09\u3002");
  }
  return url;
}
var PlatformHttp = class {
  constructor(base, timeoutMs = 15e3, fetcher = fetch) {
    this.timeoutMs = timeoutMs;
    this.fetcher = fetcher;
    this.#base = parsePlatformBaseUrl(base);
  }
  timeoutMs;
  fetcher;
  #base;
  get base() {
    return this.#base;
  }
  setBase(base) {
    this.#base = parsePlatformBaseUrl(base);
    return this.#base;
  }
  async archive(path, token, signal) {
    if (!path.startsWith("/integration/v1/resources/skills/")) throw new OpcError("INVALID_PLATFORM_PATH");
    const response = await this.fetcher(new URL(path, this.base), { redirect: "error", signal: AbortSignal.any([signal, AbortSignal.timeout(12e4)]), headers: { Authorization: `Bearer ${token}`, Accept: "application/zip" } });
    if (response.status !== 200 || !response.body) throw new OpcError(response.status === 409 ? "SKILL_VERSION_CHANGED" : "ARCHIVE_DOWNLOAD_FAILED");
    const chunks = [];
    let size = 0;
    const reader = response.body.getReader();
    try {
      for (; ; ) {
        const part = await reader.read();
        if (part.done) break;
        size += part.value.byteLength;
        if (size > 256 * 1024 * 1024) throw new OpcError("SKILL_PACKAGE_UNSAFE");
        chunks.push(Buffer.from(part.value));
      }
    } finally {
      await reader.cancel();
      reader.releaseLock();
    }
    return { bytes: Buffer.concat(chunks), sha256: response.headers.get("X-SHA256") };
  }
  async request(path, options = {}) {
    if (!path.startsWith("/integration/v1/")) throw new OpcError("INVALID_PLATFORM_PATH");
    const signal = AbortSignal.any([AbortSignal.timeout(options.timeoutMs ?? this.timeoutMs), ...options.signal ? [options.signal] : []]);
    const response = await this.fetcher(new URL(path, this.base), {
      method: options.body === void 0 ? "GET" : "POST",
      redirect: "error",
      signal,
      headers: { Accept: "application/json", ...options.body !== void 0 ? { "Content-Type": "application/json" } : {}, ...options.token ? { Authorization: `Bearer ${options.token}` } : {} },
      body: options.body === void 0 ? void 0 : JSON.stringify(options.body)
    });
    const raw = await response.json();
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new OpcError("INVALID_PLATFORM_RESPONSE");
    return { status: response.status, body: raw, headers: response.headers };
  }
};
var TokenRefresh = class {
  constructor(refresh) {
    this.refresh = refresh;
  }
  refresh;
  #pending;
  run() {
    if (!this.#pending) this.#pending = this.refresh().finally(() => {
      this.#pending = void 0;
    });
    return this.#pending;
  }
};

// src/host/auth.ts
var HARD_REVOCATION_CODES = /* @__PURE__ */ new Set(["REFRESH_REUSE_DETECTED", "SESSION_REVOKED", "SUBJECT_NOT_PROVISIONED"]);
var WRITE_RETRY_DELAYS_MS = [150, 400];
var DEFAULT_RESTORE_RETRY_DELAYS_MS = [5e3, 15e3, 3e4, 6e4];
var DEVICE_ID_PATTERN = /^[0-9a-f]{32}$/;
function seedDeviceId(fallbackHost) {
  return createHash2("sha256").update(`${fallbackHost ?? hostname()}:${platform()}:${arch()}`).digest("hex").slice(0, 32);
}
function resolveStableDeviceId(homeDir, fallbackHost) {
  const seed = seedDeviceId(fallbackHost);
  if (!homeDir) return seed;
  const dir = join(homeDir, "opc");
  const filePath = join(dir, "device-id");
  try {
    const existing = readFileSync(filePath, "utf8").trim();
    if (DEVICE_ID_PATTERN.test(existing)) return existing;
  } catch {
  }
  try {
    mkdirSync(dir, { recursive: true });
    writeFileSync(filePath, `${seed}
`, { mode: 384 });
  } catch {
  }
  return seed;
}
function samePlatformBase(left, right) {
  try {
    return parsePlatformBaseUrl(left).href === parsePlatformBaseUrl(right).href;
  } catch {
    return left === right;
  }
}
function responseErrorCode(response) {
  return text(response.body.error?.code);
}
function sleep(ms) {
  return new Promise((resolve2) => setTimeout(resolve2, ms));
}
function text(value) {
  return typeof value === "string" ? value : "";
}
var LOGIN_ERROR_MESSAGES = {
  SUBJECT_NOT_PROVISIONED: "\u5F53\u524D\u8D26\u53F7\u672A\u540C\u6B65\u5230 OPC \u5E73\u53F0\u6216\u5DF2\u88AB\u7981\u7528\uFF0C\u8BF7\u8054\u7CFB\u7BA1\u7406\u5458\u5728\u7EDF\u4E00\u8D26\u6237\u4E2D\u5FC3\u542F\u7528\u8D26\u53F7\u5E76\u6267\u884C\u5168\u91CF\u540C\u6B65\u540E\u91CD\u8BD5\u3002",
  SUBJECT_CONFLICT: "\u5F53\u524D\u8D26\u53F7\u5B58\u5728\u8EAB\u4EFD\u7ED1\u5B9A\u51B2\u7A81\uFF0C\u8BF7\u8054\u7CFB\u7BA1\u7406\u5458\u5728\u7EDF\u4E00\u8D26\u6237\u4E2D\u5FC3\u6838\u5BF9\u8D26\u53F7\u4FE1\u606F\u3002",
  WECOM_EXCHANGE_FAILED: "\u4F01\u4E1A\u5FAE\u4FE1\u8EAB\u4EFD\u6821\u9A8C\u5931\u8D25\uFF0C\u8BF7\u91CD\u8BD5\uFF1B\u5982\u6301\u7EED\u5931\u8D25\u8BF7\u8054\u7CFB\u7BA1\u7406\u5458\u68C0\u67E5\u4F01\u4E1A\u5FAE\u4FE1\u5E94\u7528\u914D\u7F6E\u3002",
  ACCOUNT_CENTER_UNAVAILABLE: "\u7EDF\u4E00\u8D26\u6237\u4E2D\u5FC3\u6682\u4E0D\u53EF\u7528\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5\uFF1B\u5982\u6301\u7EED\u5931\u8D25\u8BF7\u8054\u7CFB\u7BA1\u7406\u5458\u3002",
  AUTH_STATE_MISMATCH: "\u767B\u5F55\u4F1A\u8BDD\u5DF2\u5931\u6548\u6216\u72B6\u6001\u4E0D\u5339\u914D\uFF0C\u8BF7\u8FD4\u56DE DSH \u91CD\u65B0\u53D1\u8D77\u4F01\u4E1A\u767B\u5F55\u3002",
  AUTH_CODE_REPLAYED: "\u6388\u6743\u7801\u5DF2\u5931\u6548\u6216\u5DF2\u88AB\u4F7F\u7528\uFF0C\u8BF7\u8FD4\u56DE DSH \u91CD\u65B0\u53D1\u8D77\u4F01\u4E1A\u767B\u5F55\u3002",
  INTERNAL_ERROR: "OPC \u5E73\u53F0\u8BA4\u8BC1\u670D\u52A1\u5F02\u5E38\uFF0C\u8BF7\u7A0D\u540E\u91CD\u8BD5\u6216\u8054\u7CFB\u7BA1\u7406\u5458\u3002",
  AUTHORIZATION_DENIED: "\u4F01\u4E1A\u6388\u6743\u672A\u5B8C\u6210\u6216\u672A\u8FD4\u56DE\u6388\u6743\u7801\uFF0C\u8BF7\u91CD\u8BD5\u3002",
  access_denied: "\u4F01\u4E1A\u6388\u6743\u5DF2\u53D6\u6D88\u6216\u672A\u901A\u8FC7\uFF0C\u8BF7\u91CD\u8BD5\u3002",
  INVALID_TOKEN_RESPONSE: "\u5E73\u53F0\u8FD4\u56DE\u7684\u767B\u5F55\u4EE4\u724C\u683C\u5F0F\u65E0\u6548\uFF0C\u8BF7\u91CD\u8BD5\u6216\u8054\u7CFB\u7BA1\u7406\u5458\u3002",
  INVALID_SESSION_RESPONSE: "\u5E73\u53F0\u8FD4\u56DE\u7684\u4F1A\u8BDD\u4FE1\u606F\u65E0\u6548\uFF0C\u8BF7\u91CD\u8BD5\u6216\u8054\u7CFB\u7BA1\u7406\u5458\u3002",
  SESSION_REVOKED: "\u4F01\u4E1A\u767B\u5F55\u4F1A\u8BDD\u5DF2\u5931\u6548\uFF0C\u8BF7\u91CD\u65B0\u767B\u5F55\u3002",
  REFRESH_REUSE_DETECTED: "\u4F01\u4E1A\u767B\u5F55\u51ED\u636E\u5DF2\u5728\u5176\u4ED6\u4F1A\u8BDD\u4E2D\u66F4\u65B0\u6216\u5931\u6548\uFF0C\u8BF7\u91CD\u65B0\u767B\u5F55\u3002",
  PLATFORM_REQUEST_FAILED: "\u5E73\u53F0\u767B\u5F55\u8BF7\u6C42\u5931\u8D25\uFF0C\u8BF7\u68C0\u67E5\u5E73\u53F0\u7F51\u5173\u914D\u7F6E\u540E\u91CD\u8BD5\u3002"
};
function normalizeCallbackErrorCode(rawError) {
  const trimmed = rawError?.trim() ?? "";
  return /^[A-Za-z0-9_.-]{1,64}$/.test(trimmed) ? trimmed : "AUTHORIZATION_DENIED";
}
function describeLoginError(code) {
  return LOGIN_ERROR_MESSAGES[code] ?? LOGIN_ERROR_MESSAGES[code.toUpperCase()] ?? (code === "LOGIN_FAILED" ? "\u4F01\u4E1A\u767B\u5F55\u672A\u5B8C\u6210\uFF0C\u8BF7\u91CD\u8BD5\u3002" : `\u4F01\u4E1A\u767B\u5F55\u672A\u5B8C\u6210\uFF08${code}\uFF09\uFF0C\u8BF7\u91CD\u8BD5\u3002`);
}
function check(response) {
  if (response.status >= 400) {
    const error = response.body.error;
    throw new OpcError(error?.code ?? "PLATFORM_REQUEST_FAILED");
  }
  return response.body;
}
function escapeHtml(text3) {
  return text3.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
function detectHostClientName(options = {}) {
  const env = options.env ?? process.env;
  const explicit = env.WORKOPC_BRAND_NAME?.trim();
  if (explicit === "WorkOPC" || explicit === "DeepSeek Harness") return explicit;
  const probes = [
    options.homeDir ?? "",
    options.execPath ?? process.execPath,
    options.resourcesPath ?? process.resourcesPath ?? "",
    env.DSH_HOME ?? ""
  ];
  for (const probe of probes) {
    if (/(?:^|[\\/])\.workopc(?:[\\/]|$)/i.test(probe) || /workopc/i.test(probe)) {
      return "WorkOPC";
    }
  }
  return "DeepSeek Harness";
}
function renderCallbackHtml(options) {
  const clientName = options.clientName ?? detectHostClientName();
  const escapedClientName = escapeHtml(clientName);
  const returnHref = clientName === "WorkOPC" ? "workopc://open" : "dsh://open";
  const icon = options.ok ? '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>' : '<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>';
  const statusClass = options.ok ? "success" : "error";
  const codeHtml = options.code ? `<span class="error-code">${escapeHtml(options.code)}</span>` : "";
  const footerHtml = options.ok ? `<a class="btn-primary" href="${returnHref}">\u8FD4\u56DE ${escapedClientName}</a><p class="subtle-note">\u82E5\u6D4F\u89C8\u5668\u672A\u81EA\u52A8\u8DF3\u8F6C\uFF0C\u53EF\u70B9\u51FB\u4E0A\u65B9\u6309\u94AE\u6216\u5173\u95ED\u6B64\u6807\u7B7E\u9875\u5207\u56DE\u5BA2\u6237\u7AEF</p>` : `<a class="btn-secondary" href="${returnHref}">\u8FD4\u56DE ${escapedClientName}</a>`;
  const autoOpenScript = options.ok ? `<script>setTimeout(function(){window.location.href='${returnHref}'},180)</script>` : "";
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<title>${escapeHtml(options.title)} - OPC \u5DE5\u4F5C\u53F0</title>
<style>
*{box-sizing:border-box}
body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;font-family:-apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei","Segoe UI",sans-serif;background:radial-gradient(circle at 50% 0%,#eff6ff 0%,#f4f6fa 65%);color:#0f172a}
.card{width:100%;max-width:392px;background:#fff;border:1px solid #e2e8f0;border-radius:18px;box-shadow:0 12px 32px -8px rgba(15,23,42,.08),0 2px 6px rgba(15,23,42,.03);overflow:hidden}
.body{padding:28px 24px 22px;text-align:center}
.circle{width:56px;height:56px;border-radius:50%;margin:0 auto 14px;display:flex;align-items:center;justify-content:center}
.circle.success{background:#ecfdf5;color:#10b981;box-shadow:0 0 0 6px rgba(16,185,129,.1)}
.circle.error{background:#fef2f2;color:#ef4444;box-shadow:0 0 0 6px rgba(239,68,68,.1)}
h1{margin:0 0 8px;font-size:18px;font-weight:700;color:#0f172a}
p{margin:0;font-size:13px;color:#64748b;line-height:1.55}
.error-code{display:inline-block;margin-top:10px;font-family:ui-monospace,SFMono-Regular,Menlo,monospace;font-size:11px;color:#b91c1c;background:#fef2f2;border:1px solid #fecaca;padding:2px 8px;border-radius:6px}
.footer{padding:16px 24px 20px;background:#f8fafc;border-top:1px solid #f1f5f9;display:flex;flex-direction:column;gap:10px}
.btn-primary{width:100%;height:42px;border:0;border-radius:10px;background:linear-gradient(180deg,#2563eb 0%,#1d4ed8 100%);color:#fff;font-size:13.5px;font-weight:600;display:inline-flex;align-items:center;justify-content:center;text-decoration:none;box-shadow:0 4px 12px rgba(37,99,235,.25)}
.btn-primary:hover{background:linear-gradient(180deg,#1d4ed8 0%,#1e40af 100%)}
.btn-secondary{width:100%;height:38px;border:1px solid #e2e8f0;border-radius:9px;background:#fff;color:#475569;font-size:13px;font-weight:500;display:inline-flex;align-items:center;justify-content:center;text-decoration:none}
.btn-secondary:hover{background:#f1f5f9;color:#0f172a}
.subtle-note{font-size:11.5px;color:#64748b;text-align:center}
</style>
</head>
<body>
<div class="card">
  <div class="body">
    <div class="circle ${statusClass}">${icon}</div>
    <h1>${escapeHtml(options.title)}</h1>
    <p>${escapeHtml(options.subtitle)}</p>
    ${codeHtml}
  </div>
  <div class="footer">${footerHtml}</div>
</div>
${autoOpenScript}
</body>
</html>`;
}
var AuthManager = class extends EventEmitter {
  constructor(http, grants, openBrowser, clientId = "work-desktop", hostClientName = detectHostClientName(), options = {}) {
    super();
    this.http = http;
    this.grants = grants;
    this.openBrowser = openBrowser;
    this.clientId = clientId;
    this.hostClientName = hostClientName;
    this.#deviceId = options.deviceId || resolveStableDeviceId(options.homeDir);
    this.#retryDelaysMs = options.retryDelaysMs ?? DEFAULT_RESTORE_RETRY_DELAYS_MS;
    this.#onDiagnostic = options.onDiagnostic;
    this.#refreshFlight = new TokenRefresh(() => this.refresh());
  }
  http;
  grants;
  openBrowser;
  clientId;
  hostClientName;
  contexts = new ContextStore();
  #access = "";
  #refresh = "";
  #expiresAt = 0;
  #revision = 0;
  #sessionRequest = 0;
  #writes = Promise.resolve();
  #login;
  #error;
  #restoreError;
  #lastSignOutReason;
  #authStatus = "signed_out";
  #retryTimer;
  #retryAttempt = 0;
  #disposed = false;
  #refreshFlight;
  #deviceId;
  #retryDelaysMs;
  #onDiagnostic;
  get device() {
    return this.#deviceId;
  }
  get state() {
    return {
      signedIn: this.contexts.current !== null,
      authStatus: this.#authStatus,
      loginInProgress: !!this.#login,
      loginAuthorizeUrl: this.#login?.url,
      loginError: this.#error,
      restoreError: this.#restoreError,
      lastSignOutReason: this.#lastSignOutReason,
      context: this.contexts.current,
      hostClientName: this.hostClientName
    };
  }
  changed() {
    this.emit("change", this.state);
  }
  emitDiagnostic(source, action, code, httpStatus) {
    const event = { source, action, at: (/* @__PURE__ */ new Date()).toISOString(), ...code ? { code } : {}, ...httpStatus !== void 0 ? { httpStatus } : {} };
    this.#onDiagnostic?.(event);
    this.emit("auth-diagnostic", event);
    console.warn(`[dsh-plugin-opc:auth] ${action} source=${source}${code ? ` code=${code}` : ""}${httpStatus !== void 0 ? ` status=${httpStatus}` : ""}`);
  }
  clearRetryTimer() {
    if (this.#retryTimer !== void 0) {
      clearTimeout(this.#retryTimer);
      this.#retryTimer = void 0;
    }
  }
  scheduleRestoreRetry() {
    if (this.#disposed || this.contexts.current !== null || !this.#refresh || this.#retryDelaysMs.length === 0) return;
    this.clearRetryTimer();
    const delay3 = this.#retryDelaysMs[Math.min(this.#retryAttempt, this.#retryDelaysMs.length - 1)];
    this.#retryAttempt++;
    const timer = setTimeout(() => {
      this.#retryTimer = void 0;
      if (this.#disposed || this.contexts.current !== null) return;
      void this.restore().catch(() => {
      });
    }, delay3);
    timer.unref?.();
    this.#retryTimer = timer;
  }
  persist(action) {
    const next = this.#writes.then(action);
    this.#writes = next.catch(() => {
    });
    return next;
  }
  async writeGrantWithRetry(payload, revision) {
    let lastError;
    for (let attempt = 0; attempt <= WRITE_RETRY_DELAYS_MS.length; attempt++) {
      try {
        await this.persist(async () => {
          if (revision !== this.#revision) throw new OpcError("CONTEXT_CHANGED");
          await this.grants.write(payload);
        });
        return;
      } catch (error) {
        if (error instanceof OpcError && error.code === "CONTEXT_CHANGED") throw error;
        lastError = error;
        if (attempt < WRITE_RETRY_DELAYS_MS.length) await sleep(WRITE_RETRY_DELAYS_MS[attempt]);
      }
    }
    throw lastError;
  }
  sessionContext(view, old, newLogin = false) {
    const subject = text(view.subject);
    if (!subject || !Array.isArray(view.spaces) || !view.spaces.every((s) => typeof s === "string")) throw new OpcError("INVALID_SESSION_RESPONSE");
    const spaces = view.spaces;
    const tenant = old?.subject === subject && spaces.includes(old.tenant) ? old.tenant : spaces.includes(text(view.tenant)) ? text(view.tenant) : spaces[0] ?? "";
    return {
      issuer: this.http.base.origin,
      subject,
      tenant,
      spaces,
      generation: newLogin || !old ? this.contexts.epoch + 1 : old.generation + Number(old.tenant !== tenant),
      displayName: text(view.name) || old?.displayName || "",
      email: text(view.email) || old?.email || "",
      wecomId: text(view.wecom_id) || (!newLogin && old?.subject === subject ? old?.wecomId : "") || "",
      spacesDetail: spaces.map((id) => {
        const details = Array.isArray(view.spaces_detail) ? view.spaces_detail : [];
        const detail = details.find((item) => item && typeof item === "object" && item.id === id);
        return { id, name: detail && typeof detail.name === "string" ? detail.name : id };
      })
    };
  }
  async forceRefresh(failedToken) {
    if (failedToken && this.#access && this.#access !== failedToken && Date.now() < this.#expiresAt - 12e4) {
      return this.#access;
    }
    return this.#refreshFlight.run();
  }
  async syncSession() {
    const revision = this.#revision;
    const request = ++this.#sessionRequest;
    let token = await this.token();
    const isCurrent = () => revision === this.#revision && request === this.#sessionRequest && token === this.#access;
    if (!isCurrent()) throw new OpcError("CONTEXT_CHANGED");
    let response = await this.http.request("/integration/v1/session", { token });
    if (!isCurrent()) throw new OpcError("CONTEXT_CHANGED");
    let code = responseErrorCode(response);
    if (HARD_REVOCATION_CODES.has(code)) {
      await this.invalidateSession(code, "syncSession", response.status);
      check(response);
    }
    if (response.status === 401) {
      token = await this.forceRefresh(token);
      if (revision !== this.#revision || request !== this.#sessionRequest) throw new OpcError("CONTEXT_CHANGED");
      response = await this.http.request("/integration/v1/session", { token });
      if (!isCurrent()) throw new OpcError("CONTEXT_CHANGED");
      code = responseErrorCode(response);
      if (response.status === 401 || HARD_REVOCATION_CODES.has(code)) {
        await this.invalidateSession(code || "SESSION_REVOKED", "syncSession", response.status);
      }
    }
    const view = check(response);
    const current = this.contexts.current;
    if (!current || view.subject !== current.subject) throw new OpcError("INVALID_SESSION_RESPONSE");
    const updated = this.sessionContext(view, current);
    if (JSON.stringify(current) !== JSON.stringify(updated)) {
      this.contexts.replace(updated);
      this.changed();
    }
  }
  async prepareTokenResult(body, revision, newLogin) {
    if (revision !== this.#revision) throw new OpcError("CONTEXT_CHANGED");
    const access = text(body.access_token), refresh = text(body.refresh_token);
    if (!access || !refresh || typeof body.expires_in !== "number" || body.expires_in <= 0) throw new OpcError("INVALID_TOKEN_RESPONSE");
    let view = body;
    if (!text(view.subject) || !Array.isArray(view.spaces)) view = { ...body, ...check(await this.http.request("/integration/v1/session", { token: access })) };
    if (revision !== this.#revision) throw new OpcError("CONTEXT_CHANGED");
    const old = this.contexts.current;
    const context = this.sessionContext(view, old, newLogin);
    const grant = {
      refreshToken: refresh,
      platformBaseUrl: this.http.base.href,
      lastContext: context,
      deviceId: this.#deviceId
    };
    return { access, refresh, expiresIn: body.expires_in, old, context, grant };
  }
  commitTokenResult(result) {
    this.clearRetryTimer();
    this.#retryAttempt = 0;
    this.#access = result.access;
    this.#refresh = result.refresh;
    this.#expiresAt = Date.now() + result.expiresIn * 1e3;
    this.#authStatus = "signed_in";
    this.#restoreError = void 0;
    this.#lastSignOutReason = void 0;
    if (!result.old || JSON.stringify(result.old) !== JSON.stringify(result.context)) this.contexts.replace(result.context);
    this.changed();
    return result.access;
  }
  async accept(body, revision, newLogin = false) {
    const prepared = await this.prepareTokenResult(body, revision, newLogin);
    try {
      await this.writeGrantWithRetry(prepared.grant, revision);
    } catch (error) {
      if (error instanceof OpcError && error.code === "CONTEXT_CHANGED") throw error;
      if (newLogin) {
        if (revision === this.#revision) await this.clear("CREDENTIAL_WRITE_FAILED", "accept").catch(() => {
        });
        throw error;
      }
      this.emitDiagnostic("accept", "grant-write-failed", error instanceof OpcError ? error.code : "WRITE_FAILED");
    }
    if (revision !== this.#revision) {
      await this.persist(async () => {
        if ((await this.grants.read())?.refreshToken === prepared.refresh) await this.grants.delete();
      });
      throw new OpcError("CONTEXT_CHANGED");
    }
    return this.commitTokenResult(prepared);
  }
  async syncExternalGrant() {
    if (this.#login) return;
    const stored = await this.grants.read();
    if (this.#login) return;
    if (!stored) {
      if (this.contexts.current !== null || this.#refresh) {
        await this.clear("SESSION_REVOKED", "syncExternalGrant", void 0, { deleteGrant: false });
      }
      return;
    }
    if (!samePlatformBase(stored.platformBaseUrl, this.http.base.href)) return;
    if (stored.deviceId) this.#deviceId = stored.deviceId;
    if (stored.refreshToken && stored.refreshToken !== this.#refresh) {
      this.#refresh = stored.refreshToken;
    }
  }
  async restore() {
    const revision = this.#revision;
    this.clearRetryTimer();
    const stored = await this.grants.read();
    if (revision !== this.#revision) return;
    if (!stored || !samePlatformBase(stored.platformBaseUrl, this.http.base.href)) {
      this.#authStatus = "signed_out";
      this.#restoreError = void 0;
      this.changed();
      return;
    }
    if (stored.deviceId) this.#deviceId = stored.deviceId;
    this.#refresh = stored.refreshToken;
    this.#authStatus = "restoring";
    this.#restoreError = void 0;
    this.changed();
    try {
      await this.#refreshFlight.run();
    } catch (error) {
      if (revision !== this.#revision) throw error;
      if (error instanceof OpcError && HARD_REVOCATION_CODES.has(error.code)) {
        this.#authStatus = "signed_out";
        this.#restoreError = void 0;
        this.clearRetryTimer();
        this.changed();
        throw error;
      }
      if (!this.#refresh) throw error;
      await sleep(1500);
      if (revision !== this.#revision || !this.#refresh) return;
      try {
        await this.#refreshFlight.run();
      } catch (retryError) {
        if (revision !== this.#revision) throw retryError;
        if (retryError instanceof OpcError && HARD_REVOCATION_CODES.has(retryError.code)) {
          this.#authStatus = "signed_out";
          this.#restoreError = void 0;
          this.clearRetryTimer();
          this.changed();
          throw retryError;
        }
        const code = retryError instanceof OpcError ? retryError.code : "NETWORK_ERROR";
        this.#authStatus = "restore_failed";
        this.#restoreError = { code, message: describeLoginError(code) };
        this.emitDiagnostic("restore", "restore-failed-transient", code);
        this.changed();
        this.scheduleRestoreRetry();
        throw retryError;
      }
    }
  }
  async retryRestore() {
    if (this.contexts.current !== null) return;
    this.clearRetryTimer();
    await this.restore();
  }
  async token() {
    this.contexts.capture();
    if (Date.now() >= this.#expiresAt - 12e4) return this.#refreshFlight.run();
    return this.#access;
  }
  async refresh() {
    const revision = this.#revision;
    if (!this.#refresh && !this.grants.runExclusiveRefresh) throw new OpcError("ENTERPRISE_NOT_AUTHENTICATED");
    let revokedCode;
    try {
      if (typeof this.grants.runExclusiveRefresh === "function") {
        const prepared = await this.grants.runExclusiveRefresh(async (current) => {
          if (revision !== this.#revision) throw new OpcError("CONTEXT_CHANGED");
          let activeRefresh = this.#refresh;
          let activeDevice = this.#deviceId;
          if (current === void 0) {
            if (this.contexts.current !== null || this.#access) {
              revokedCode = "SESSION_REVOKED";
            }
            throw new OpcError("ENTERPRISE_NOT_AUTHENTICATED");
          }
          if (!samePlatformBase(current.platformBaseUrl, this.http.base.href)) {
            throw new OpcError("ENTERPRISE_NOT_AUTHENTICATED");
          }
          if (current.deviceId) {
            activeDevice = current.deviceId;
            this.#deviceId = current.deviceId;
          }
          if (current.refreshToken && current.refreshToken !== activeRefresh) {
            activeRefresh = current.refreshToken;
            this.#refresh = current.refreshToken;
          }
          if (!activeRefresh) throw new OpcError("ENTERPRISE_NOT_AUTHENTICATED");
          const body = check(await this.http.request("/integration/v1/auth/refresh", {
            body: { refresh_token: activeRefresh, client_id: this.clientId, device: activeDevice }
          }));
          const next = await this.prepareTokenResult(body, revision, false);
          next.grant.deviceId = activeDevice;
          return { next: next.grant, result: next };
        });
        if (revision !== this.#revision) throw new OpcError("CONTEXT_CHANGED");
        return this.commitTokenResult(prepared);
      }
      return await this.accept(check(await this.http.request("/integration/v1/auth/refresh", { body: { refresh_token: this.#refresh, client_id: this.clientId, device: this.#deviceId } })), revision);
    } catch (error) {
      if (revision === this.#revision) {
        if (revokedCode) {
          await this.clear(revokedCode, "refresh", void 0, { deleteGrant: false });
        } else if (error instanceof OpcError && HARD_REVOCATION_CODES.has(error.code)) {
          await this.clear(error.code, "refresh");
        }
      }
      throw error;
    }
  }
  async clear(reasonCode, source, httpStatus, options) {
    this.clearRetryTimer();
    this.#retryAttempt = 0;
    this.#revision++;
    this.cancelLogin();
    this.#access = "";
    this.#refresh = "";
    this.#expiresAt = 0;
    this.#authStatus = "signed_out";
    this.#restoreError = void 0;
    if (options?.isLogout) {
      this.#lastSignOutReason = void 0;
    } else if (reasonCode) {
      this.#lastSignOutReason = { code: reasonCode, message: describeLoginError(reasonCode), at: (/* @__PURE__ */ new Date()).toISOString() };
      this.emitDiagnostic(source ?? "auth", "session-cleared", reasonCode, httpStatus);
    }
    this.contexts.replace(null);
    this.changed();
    if (options?.deleteGrant !== false) await this.persist(() => this.grants.delete());
  }
  async invalidateSession(reasonCode, source, httpStatus) {
    await this.clear(reasonCode, source, httpStatus);
  }
  async setPlatformBase(baseUrl) {
    const next = parsePlatformBaseUrl(baseUrl);
    if (next.href === this.http.base.href) return false;
    await this.invalidateSession(void 0, "setPlatformBase");
    this.http.setBase(next.href);
    this.changed();
    return true;
  }
  async logout() {
    const refresh = this.#refresh, access = this.#access;
    await this.clear(void 0, "logout", void 0, { isLogout: true });
    if (refresh) {
      try {
        await this.http.request("/integration/v1/auth/logout", { token: access, body: { refresh_token: refresh, client_id: this.clientId } });
      } catch (error) {
        this.emit("logout-remote-failed", error instanceof OpcError ? error.code : "NETWORK_ERROR");
      }
    }
  }
  switchTenant(tenant) {
    this.contexts.switchTenant(tenant);
    this.changed();
  }
  cancelLogin() {
    const login = this.#login;
    if (!login) return;
    this.#revision++;
    this.#login = void 0;
    clearTimeout(login.timer);
    login.controller.abort();
    login.server.close();
    this.changed();
  }
  async startLogin(options = {}) {
    this.clearRetryTimer();
    this.cancelLogin();
    this.#revision++;
    this.#error = void 0;
    const revision = this.#revision;
    const verifier = randomBytes(48).toString("base64url"), state = randomBytes(32).toString("base64url");
    const controller = new AbortController();
    let consumed = false;
    const server = createServer((request, response) => {
      const url = new URL(request.url ?? "/", "http://127.0.0.1");
      if (request.method !== "GET" || url.pathname !== "/callback" || url.searchParams.get("state") !== state || consumed) {
        response.writeHead(400).end("Invalid callback");
        return;
      }
      consumed = true;
      const code = url.searchParams.get("code")?.trim();
      const callbackError = url.searchParams.get("error");
      void (async () => {
        try {
          if (callbackError !== null && callbackError.trim() !== "") {
            const errorCode = normalizeCallbackErrorCode(callbackError);
            throw new OpcError(errorCode, describeLoginError(errorCode));
          }
          if (!code) throw new OpcError("AUTHORIZATION_DENIED", describeLoginError("AUTHORIZATION_DENIED"));
          const result = check(await this.http.request("/integration/v1/auth/token", { signal: controller.signal, body: { grant_type: "authorization_code", client_id: this.clientId, code, code_verifier: verifier, device: this.device, audience: "work" } }));
          if (controller.signal.aborted) throw new OpcError("LOGIN_CANCELLED");
          await this.accept(result, revision, true);
          response.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" }).end(renderCallbackHtml({
            ok: true,
            title: "\u767B\u5F55\u6210\u529F",
            subtitle: `\u5DF2\u6210\u529F\u8FDE\u63A5 OPC \u4F01\u4E1A\u5DE5\u4F5C\u7A7A\u95F4\uFF0C\u6B63\u5728\u4E3A\u60A8\u5524\u8D77 ${this.hostClientName} \u5BA2\u6237\u7AEF\u2026`,
            clientName: this.hostClientName
          }));
        } catch (error) {
          const errorCode = error instanceof OpcError ? error.code : "LOGIN_FAILED";
          const message = describeLoginError(errorCode);
          if (revision === this.#revision) this.#error = { code: errorCode, message };
          response.writeHead(400, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" }).end(renderCallbackHtml({
            ok: false,
            title: "\u6388\u6743\u672A\u5B8C\u6210",
            subtitle: message,
            code: errorCode,
            clientName: this.hostClientName
          }));
        } finally {
          if (this.#login?.server === server) this.cancelLogin();
        }
      })();
    });
    await new Promise((resolve2, reject) => {
      server.once("error", reject);
      server.listen(0, "127.0.0.1", resolve2);
    });
    const address = server.address();
    if (!address || typeof address === "string") {
      server.close();
      throw new OpcError("CALLBACK_LISTEN_FAILED");
    }
    const timer = setTimeout(() => {
      if (this.#login?.server === server) {
        this.#error = { code: "LOGIN_TIMEOUT", message: "\u767B\u5F55\u7B49\u5F85\u8D85\u65F6\uFF0C\u8BF7\u91CD\u8BD5\u3002" };
        this.cancelLogin();
      }
    }, 3e5);
    timer.unref();
    this.#login = { server, controller, timer };
    this.changed();
    try {
      const result = check(await this.http.request("/integration/v1/auth/authorize", { signal: controller.signal, body: { client_id: this.clientId, redirect_uri: `http://127.0.0.1:${address.port}/callback`, state, code_challenge: createHash2("sha256").update(verifier).digest("base64url"), code_challenge_method: "S256", device: this.device } }));
      const url = new URL(text(result.authorize_url), this.http.base);
      if (url.origin !== this.http.base.origin || url.username || url.password) throw new OpcError("INVALID_AUTHORIZATION_URL");
      if (this.#login?.server !== server || revision !== this.#revision) throw new OpcError("LOGIN_CANCELLED");
      this.#login.url = url.href;
      this.changed();
      if (options.openExternal !== false) await this.openBrowser(url.href);
      return { authorizeUrl: url.href };
    } catch (error) {
      if (this.#login?.server === server) this.cancelLogin();
      throw error;
    }
  }
  async dispose() {
    this.#disposed = true;
    this.clearRetryTimer();
    this.#revision++;
    this.cancelLogin();
    this.contexts.replace(null);
    this.removeAllListeners();
  }
};

// src/host/core.ts
import { EventEmitter as EventEmitter2 } from "node:events";

// src/host/authz-cache.ts
function object(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new OpcError("INVALID_PLATFORM_RESPONSE");
  return value;
}
function resourceItem(value) {
  const item = object(value);
  if (typeof item.tenant_id !== "string" || typeof item.name !== "string" || typeof item.availability !== "string") throw new OpcError("INVALID_PLATFORM_RESPONSE");
  return {
    tenant_id: item.tenant_id,
    name: item.name,
    availability: item.availability,
    tenant_name: typeof item.tenant_name === "string" ? item.tenant_name : void 0,
    source_tenant_id: typeof item.source_tenant_id === "string" ? item.source_tenant_id : void 0,
    source_tenant_name: typeof item.source_tenant_name === "string" ? item.source_tenant_name : void 0,
    permission: typeof item.permission === "string" ? item.permission : void 0,
    catalog_id: typeof item.catalog_id === "string" ? item.catalog_id : void 0,
    knowledge_base_id: typeof item.knowledge_base_id === "string" ? item.knowledge_base_id : void 0,
    version: typeof item.version === "string" ? item.version : void 0,
    bundle_sha256: typeof item.bundle_sha256 === "string" ? item.bundle_sha256 : void 0,
    description: typeof item.description === "string" ? item.description : void 0
  };
}
function resourceAccessRank(tenantId, sourceTenantId, permission) {
  if (!sourceTenantId || sourceTenantId === tenantId) return 4;
  if (permission === "admin") return 3;
  if (permission === "editor") return 2;
  if (permission === "viewer") return 1;
  return 0;
}
function dedupeResources(items) {
  const bestIdx = /* @__PURE__ */ new Map();
  const out = [];
  for (const item of items) {
    const owner = item.source_tenant_id || item.tenant_id;
    const resourceId = item.catalog_id ?? item.knowledge_base_id ?? item.name;
    const kind = item.catalog_id ? "skill" : "kb";
    const key = `${kind}\0${owner}\0${resourceId}`;
    const idx = bestIdx.get(key);
    if (idx !== void 0) {
      const cur = out[idx];
      const curRank = resourceAccessRank(cur.tenant_id, cur.source_tenant_id, cur.permission);
      const newRank = resourceAccessRank(item.tenant_id, item.source_tenant_id, item.permission);
      if (newRank > curRank || newRank === curRank && item.tenant_id < cur.tenant_id) {
        out[idx] = item;
      }
      continue;
    }
    bestIdx.set(key, out.length);
    out.push(item);
  }
  return out;
}
var ResourceAuthorization = class {
  constructor(auth, onRevoked) {
    this.auth = auth;
    this.onRevoked = onRevoked;
  }
  auth;
  onRevoked;
  #entries = /* @__PURE__ */ new Map();
  #sessionExpires = 0;
  #sessionInflight;
  #epoch = -1;
  sync() {
    if (this.#epoch === this.auth.contexts.epoch) return;
    this.#entries.clear();
    this.#sessionExpires = 0;
    this.#sessionInflight = void 0;
    this.#epoch = this.auth.contexts.epoch;
  }
  async session() {
    this.sync();
    const captured = this.auth.contexts.capture();
    if (this.#sessionExpires > Date.now()) return;
    if (this.#sessionInflight?.epoch === captured.epoch) return this.#sessionInflight.promise;
    const promise = (async () => {
      let token = await this.auth.token();
      captured.assertCurrent();
      let response = await this.auth.http.request("/integration/v1/session", { token, signal: captured.signal });
      captured.assertCurrent();
      if (response.status !== 200) {
        let code = response.body.error?.code;
        if (code === "SESSION_REVOKED" || code === "SUBJECT_NOT_PROVISIONED") {
          await this.auth.invalidateSession(code, "authz-cache", response.status);
          throw new OpcError(code);
        }
        if (response.status === 401) {
          token = await this.auth.forceRefresh(token);
          captured.assertCurrent();
          response = await this.auth.http.request("/integration/v1/session", { token, signal: captured.signal });
          captured.assertCurrent();
          if (response.status !== 200) {
            code = response.body.error?.code;
            if (response.status === 401 || code === "SESSION_REVOKED" || code === "SUBJECT_NOT_PROVISIONED") {
              await this.auth.invalidateSession(code ?? "SESSION_REVOKED", "authz-cache", response.status);
            }
            throw new OpcError(code ?? "SESSION_NOT_AUTHORIZED");
          }
        } else {
          throw new OpcError(code ?? "SESSION_NOT_AUTHORIZED");
        }
      }
      if (!Array.isArray(response.body.spaces) || response.body.spaces.length === 0) throw new OpcError("SPACE_FORBIDDEN");
      this.#sessionExpires = Date.now() + 6e4;
    })().finally(() => {
      if (this.#sessionInflight?.promise === promise) this.#sessionInflight = void 0;
    });
    this.#sessionInflight = { epoch: captured.epoch, promise };
    return promise;
  }
  async knowledge(tenant, id, list) {
    this.sync();
    const captured = this.auth.contexts.capture();
    if (!captured.context.spaces.includes(tenant)) throw new OpcError("SPACE_FORBIDDEN");
    await this.session();
    captured.assertCurrent();
    const key = JSON.stringify(["knowledge", tenant, id]);
    const cached = this.#entries.get(key);
    if (cached && cached.expires > Date.now()) return cached.item;
    const items = await list();
    captured.assertCurrent();
    const item = items.find((item2) => item2.tenant_id === tenant && item2.knowledge_base_id === id && item2.availability === "available");
    if (!item) {
      this.#entries.delete(key);
      throw new OpcError("RESOURCE_NOT_ACCESSIBLE");
    }
    this.#entries.set(key, { item, expires: Date.now() + 3e4 });
    return item;
  }
  async catalog(tenant, catalog) {
    this.sync();
    const captured = this.auth.contexts.capture();
    if (!captured.context.spaces.includes(tenant)) throw new OpcError("SPACE_FORBIDDEN");
    try {
      await this.session();
    } catch (error) {
      if (error instanceof OpcError && error.code === "SPACE_FORBIDDEN") await this.onRevoked(tenant, catalog);
      throw error;
    }
    captured.assertCurrent();
    const key = JSON.stringify([tenant, catalog]);
    const cached = this.#entries.get(key);
    if (cached && cached.expires > Date.now()) return cached.item;
    const token = await this.auth.token();
    captured.assertCurrent();
    const response = await this.auth.http.request(`/integration/v1/resources/skills/${encodeURIComponent(catalog)}?tenant_id=${encodeURIComponent(tenant)}`, { token, signal: captured.signal });
    captured.assertCurrent();
    if ([403, 404].includes(response.status)) {
      await this.onRevoked(tenant, catalog);
      throw new OpcError("RESOURCE_NOT_ACCESSIBLE");
    }
    if (response.status !== 200) throw new OpcError("RESOURCE_AUTHORIZATION_FAILED");
    const item = resourceItem(response.body.item);
    if (item.tenant_id !== tenant || item.catalog_id !== catalog || item.availability !== "available") throw new OpcError("RESOURCE_NOT_ACCESSIBLE");
    this.#entries.set(key, { item, expires: Date.now() + 3e4 });
    return item;
  }
};

// src/host/installer.ts
import { createHash as createHash3, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, lstat, writeFile, readdir } from "node:fs/promises";
import { join as join2, dirname } from "node:path";
import { fromBuffer } from "yauzl";
import { parse } from "yaml";
var idPattern = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/;
function safeId(id) {
  if (!idPattern.test(id)) throw new OpcError("INVALID_RESOURCE_ID");
  return id;
}
function unsafe() {
  throw new OpcError("SKILL_PACKAGE_UNSAFE");
}
async function extract(bytes, root) {
  const zip = await new Promise((resolve2, reject) => fromBuffer(bytes, { lazyEntries: true, validateEntrySizes: true, strictFileNames: true }, (error, value) => error || !value ? reject(error) : resolve2(value)));
  const names = /* @__PURE__ */ new Set(), skillPaths = [];
  let entries = 0, files = 0, total = 0;
  try {
    await new Promise((resolve2, reject) => {
      const fail = (error) => {
        zip.close();
        reject(error);
      };
      zip.on("error", fail);
      zip.on("end", resolve2);
      zip.on("entry", (entry) => {
        void (async () => {
          const name2 = entry.fileName;
          const segments = name2.replace(/\/$/, "").split("/");
          const mode = entry.externalFileAttributes >>> 16 & 61440;
          if (++entries > 1e5 || name2.startsWith("/") || /[\\:\x00]/.test(name2) || segments.some((s) => s === ".." || s === "." || !s) || names.has(name2.toLowerCase()) || mode !== 0 && mode !== 32768 && mode !== 16384 || entry.generalPurposeBitFlag & 1) unsafe();
          names.add(name2.toLowerCase());
          const destination = join2(root, ...segments);
          if (name2.endsWith("/")) {
            await mkdir(destination, { recursive: true });
            zip.readEntry();
            return;
          }
          if (++files > 2e4 || entry.uncompressedSize > 32 * 1024 * 1024 || total + entry.uncompressedSize > 512 * 1024 * 1024) unsafe();
          const stream = await new Promise((resolveStream, rejectStream) => zip.openReadStream(entry, (error, value) => error || !value ? rejectStream(error) : resolveStream(value)));
          const chunks = [];
          let size = 0;
          for await (const chunk of stream) {
            const buffer = Buffer.from(chunk);
            size += buffer.length;
            total += buffer.length;
            if (size > 32 * 1024 * 1024 || total > 512 * 1024 * 1024) unsafe();
            chunks.push(buffer);
          }
          await mkdir(dirname(destination), { recursive: true });
          await writeFile(destination, Buffer.concat(chunks), { flag: "wx", mode: 384 });
          if (segments.at(-1) === "SKILL.md" && segments.length <= 2) skillPaths.push(segments.slice(0, -1).join("/"));
          zip.readEntry();
        })().catch(fail);
      });
      zip.readEntry();
    });
    if (skillPaths.length !== 1) unsafe();
    return join2(root, skillPaths[0]);
  } finally {
    zip.close();
  }
}
var SkillInstaller = class {
  constructor(home) {
    this.home = home;
  }
  home;
  #locks = /* @__PURE__ */ new Map();
  root(context, catalog, tenant = context.tenant) {
    return join2(this.home, "enterprise-skills", "catalog", identityHash(context), safeId(tenant), safeId(catalog));
  }
  async serialized(key, action) {
    const pending = (this.#locks.get(key) ?? Promise.resolve()).catch(() => {
    }).then(action);
    this.#locks.set(key, pending);
    try {
      return await pending;
    } finally {
      if (this.#locks.get(key) === pending) this.#locks.delete(key);
    }
  }
  async install(context, input, assertCurrent) {
    const tenant = input.tenantId || context.tenant;
    const root = this.root(context, input.catalogId, tenant);
    return this.serialized(root, async () => {
      if (!/^[a-f0-9]{64}$/.test(input.expectedSha256) || input.headerSha256 !== input.expectedSha256 || createHash3("sha256").update(input.bytes).digest("hex") !== input.expectedSha256) throw new OpcError("SKILL_HASH_MISMATCH");
      if (input.bytes.length > 256 * 1024 * 1024) unsafe();
      assertCurrent();
      await mkdir(join2(root, "versions"), { recursive: true });
      const staging = join2(root, `.staging-${randomUUID()}`);
      const pointer = join2(root, `.active-${randomUUID()}.tmp`);
      await mkdir(staging);
      try {
        const skillRoot = await extract(input.bytes, staging).catch(() => unsafe());
        const skill = await this.parseSkill(join2(skillRoot, "SKILL.md"));
        if (skill.name !== input.name) unsafe();
        assertCurrent();
        const version = join2(root, "versions", input.expectedSha256);
        try {
          await rename(skillRoot, version);
        } catch (error) {
          if (!["EEXIST", "ENOTEMPTY"].includes(error.code ?? "")) throw error;
          if (!(await lstat(version)).isDirectory()) unsafe();
        }
        const record2 = { tenant_id: tenant, catalog_id: input.catalogId, name: input.name, version: input.version, active_sha256: input.expectedSha256, enabled: true, identity_hash: identityHash(context), installed_at: Math.floor(Date.now() / 1e3) };
        await writeFile(pointer, JSON.stringify(record2), { flag: "wx", mode: 384 });
        assertCurrent();
        await rename(pointer, join2(root, "active.json"));
        return record2;
      } finally {
        await rm(staging, { recursive: true, force: true });
        await rm(pointer, { force: true });
      }
    });
  }
  async parseSkill(path) {
    const raw = await readFile(path, "utf8");
    const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)([\s\S]*)$/.exec(raw);
    if (!match) unsafe();
    const metadata = parse(match[1], { maxAliasCount: 20 });
    if (!metadata || typeof metadata.name !== "string" || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(metadata.name) || typeof metadata.description !== "string") unsafe();
    return { name: metadata.name, description: metadata.description, content: match[2] };
  }
  async list(context, tenant = context.tenant) {
    const root = dirname(this.root(context, "placeholder", tenant));
    let names;
    try {
      names = await readdir(root);
    } catch (error) {
      if (error.code === "ENOENT") return [];
      throw error;
    }
    const records = [];
    for (const name2 of names) {
      if (!idPattern.test(name2)) continue;
      try {
        const record2 = JSON.parse(await readFile(join2(root, name2, "active.json"), "utf8"));
        if (record2.catalog_id !== name2 || record2.tenant_id !== tenant || record2.identity_hash !== identityHash(context) || !/^[a-f0-9]{64}$/.test(record2.active_sha256) || typeof record2.enabled !== "boolean") unsafe();
        records.push(record2);
      } catch (error) {
        if (error.code !== "ENOENT") throw error;
      }
    }
    return records;
  }
  async listAll(context) {
    const seen = /* @__PURE__ */ new Set();
    const records = [];
    for (const tenant of context.spaces) {
      if (seen.has(tenant)) continue;
      seen.add(tenant);
      records.push(...await this.list(context, tenant));
    }
    return records;
  }
  async remove(context, catalog, tenant = context.tenant) {
    const root = this.root(context, catalog, tenant);
    await this.serialized(root, () => rm(root, { recursive: true, force: true }));
  }
  async setEnabled(context, catalog, enabled, assertCurrent, tenant = context.tenant) {
    const root = this.root(context, catalog, tenant);
    await this.serialized(root, async () => {
      const record2 = (await this.list(context, tenant)).find((r) => r.catalog_id === catalog);
      if (!record2) throw new OpcError("SKILL_NOT_INSTALLED");
      const temp = join2(root, `.active-${randomUUID()}.tmp`);
      try {
        await writeFile(temp, JSON.stringify({ ...record2, enabled }), { flag: "wx", mode: 384 });
        assertCurrent();
        await rename(temp, join2(root, "active.json"));
      } finally {
        await rm(temp, { force: true });
      }
    });
  }
  skillPath(context, record2) {
    if (!/^[a-f0-9]{64}$/.test(record2.active_sha256)) unsafe();
    return join2(this.root(context, record2.catalog_id, record2.tenant_id), "versions", record2.active_sha256, "SKILL.md");
  }
};

// src/host/knowledge-scope.ts
function safeDecode(value) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}
function normalizeKnowledgeBaseRef(raw) {
  const trimmed = raw?.trim();
  if (!trimmed) return {};
  const withoutScheme = (trimmed.startsWith("opc-kb:") ? trimmed.slice(7) : trimmed).trim();
  if (!withoutScheme) return {};
  const triple = /^([a-f0-9]{32})\/([^/]+)\/([^/]+)$/.exec(withoutScheme);
  if (triple) {
    return {
      contextId: triple[1],
      tenantId: safeDecode(triple[2]),
      knowledgeBaseId: safeDecode(triple[3])
    };
  }
  const pair = /^([a-f0-9]{32})\/([^/]+)$/.exec(withoutScheme);
  if (pair) {
    return {
      contextId: pair[1],
      knowledgeBaseId: safeDecode(pair[2])
    };
  }
  return { knowledgeBaseId: withoutScheme };
}
var KnowledgeScopes = class {
  constructor(contexts) {
    this.contexts = contexts;
  }
  contexts;
  #pins = /* @__PURE__ */ new Map();
  #turns = /* @__PURE__ */ new Map();
  #hitTenants = /* @__PURE__ */ new Map();
  #sessionHits = /* @__PURE__ */ new Map();
  pin(session, scope) {
    if (!scope) {
      this.#pins.delete(session);
      return;
    }
    const snapshot = this.contexts.capture(scope.contextId);
    if (!snapshot.context.spaces.includes(scope.tenantId)) throw new OpcError("SCOPE_MISMATCH");
    this.#pins.set(session, { ...scope, epoch: snapshot.epoch });
  }
  pins() {
    return Object.fromEntries([...this.#pins].filter(([, scope]) => scope.epoch === this.contexts.epoch).map(([session, scope]) => [session, scope.knowledgeBaseId]));
  }
  pinDetails() {
    return Object.fromEntries([...this.#pins].filter(([, scope]) => scope.epoch === this.contexts.epoch).map(([session, scope]) => [session, { tenantId: scope.tenantId, knowledgeBaseId: scope.knowledgeBaseId }]));
  }
  begin(session, turn, prompt = "") {
    const pinned = this.#pins.get(session);
    const refs = new Set(Array.from(prompt.matchAll(/\[OPC 知识库\]\(opc-kb:([^)]+)\)/g), (match) => match[1]));
    const parsedScopes = [];
    const seen = /* @__PURE__ */ new Set();
    for (const ref of refs) {
      const triple = /^([a-f0-9]{32})\/([^/]+)\/([^/]+)$/.exec(ref);
      const pair = !triple ? /^([a-f0-9]{32})\/([^/]+)$/.exec(ref) : null;
      if (!triple && !pair) throw new OpcError("INVALID_KNOWLEDGE_REFERENCE");
      const snapshot = triple ? this.contexts.capture() : this.contexts.capture(pair[1]);
      const tenantId = triple ? decodeURIComponent(triple[2]) : snapshot.context.tenant;
      const knowledgeBaseId = decodeURIComponent(triple ? triple[3] : pair[2]);
      if (!snapshot.context.spaces.includes(tenantId)) throw new OpcError("SPACE_FORBIDDEN");
      const key = `${tenantId}\0${knowledgeBaseId}`;
      if (!seen.has(key)) {
        seen.add(key);
        parsedScopes.push({ tenantId, knowledgeBaseId, epoch: snapshot.epoch });
      }
    }
    const scopes = parsedScopes.length > 0 ? parsedScopes : pinned && pinned.epoch === this.contexts.epoch ? [pinned] : [];
    this.#hitTenants.get(session)?.delete(turn);
    if (scopes.length === 0) {
      this.#turns.get(session)?.delete(turn);
      return;
    }
    const turns = this.#turns.get(session) ?? /* @__PURE__ */ new Map();
    turns.set(turn, { scopes, epoch: scopes[0].epoch, hits: /* @__PURE__ */ new Set() });
    this.#turns.set(session, turns);
  }
  scopesOf(session, turn) {
    this.contexts.capture();
    const current = this.#turns.get(session)?.get(turn);
    if (current && current.epoch !== this.contexts.epoch) throw new OpcError("CONTEXT_CHANGED");
    return current ? current.scopes : [];
  }
  scope(session, turn) {
    this.contexts.capture();
    const current = this.#turns.get(session)?.get(turn);
    if (current && current.epoch !== this.contexts.epoch) throw new OpcError("CONTEXT_CHANGED");
    if (!current || current.scopes.length === 0) return void 0;
    return { ...current.scopes[0], hits: current.hits };
  }
  resolveSpaceId(space) {
    const trimmed = space?.trim();
    if (!trimmed) return void 0;
    const detail = this.contexts.capture().context.spacesDetail;
    if (!detail?.length) return trimmed;
    const needle = trimmed.toLowerCase();
    const byId = detail.find((item) => item.id.trim().toLowerCase() === needle);
    if (byId) return byId.id;
    const byName = detail.find((item) => item.name.trim().toLowerCase() === needle);
    return byName ? byName.id : trimmed;
  }
  searchTargets(session, turn, space, knowledgeBaseId) {
    const resolvedSpace = this.resolveSpaceId(space);
    const parsed = normalizeKnowledgeBaseRef(knowledgeBaseId);
    if (parsed.contextId && !parsed.tenantId) this.contexts.capture(parsed.contextId);
    const scopes = this.scopesOf(session, turn);
    if (scopes.length > 0) {
      if (resolvedSpace && parsed.tenantId && resolvedSpace !== parsed.tenantId) {
        throw new OpcError("SCOPE_MISMATCH", "\u672C\u8F6E\u5DF2\u901A\u8FC7 @ \u9501\u5B9A\u77E5\u8BC6\u5E93\u8303\u56F4\uFF0C\u8BF7\u76F4\u63A5\u7701\u7565 space \u548C knowledge_base_id\uFF0C\u4EC5\u4F20 query \u68C0\u7D22\uFF1B\u4E0D\u8981\u8DE8\u7A7A\u95F4\u6216\u8DE8\u77E5\u8BC6\u5E93\u8BD5\u63A2\u3002");
      }
      const targetSpace2 = resolvedSpace ?? parsed.tenantId;
      const targetKbId2 = parsed.knowledgeBaseId;
      const matched = scopes.filter((s) => (!targetSpace2 || s.tenantId === targetSpace2) && (!targetKbId2 || s.knowledgeBaseId === targetKbId2));
      if (matched.length === 0) {
        throw new OpcError("SCOPE_MISMATCH", "\u672C\u8F6E\u5DF2\u901A\u8FC7 @ \u9501\u5B9A\u77E5\u8BC6\u5E93\u8303\u56F4\uFF0C\u8BF7\u76F4\u63A5\u7701\u7565 space \u548C knowledge_base_id\uFF0C\u4EC5\u4F20 query \u68C0\u7D22\uFF1B\u4E0D\u8981\u8DE8\u7A7A\u95F4\u6216\u8DE8\u77E5\u8BC6\u5E93\u8BD5\u63A2\u3002");
      }
      return matched.map((s) => ({ tenant_id: s.tenantId, knowledge_base_id: s.knowledgeBaseId }));
    }
    const targetSpace = resolvedSpace ?? parsed.tenantId;
    const targetKbId = parsed.knowledgeBaseId;
    if (targetSpace || targetKbId) {
      return [{ tenant_id: targetSpace ?? this.contexts.capture().context.tenant, knowledge_base_id: targetKbId }];
    }
    return { all_spaces: true };
  }
  searchParams(session, turn, space, knowledgeBaseId) {
    const targets = this.searchTargets(session, turn, space, knowledgeBaseId);
    if ("all_spaces" in targets) return targets;
    return targets[0];
  }
  recordHits(session, turn, hits) {
    this.contexts.capture();
    const current = this.#turns.get(session)?.get(turn);
    if (current && current.epoch !== this.contexts.epoch) throw new OpcError("CONTEXT_CHANGED");
    let sessionMap = this.#hitTenants.get(session);
    if (!sessionMap) {
      sessionMap = /* @__PURE__ */ new Map();
      this.#hitTenants.set(session, sessionMap);
    }
    let turnMap = sessionMap.get(turn);
    if (!turnMap) {
      turnMap = /* @__PURE__ */ new Map();
      sessionMap.set(turn, turnMap);
    }
    let sessionHitMap = this.#sessionHits.get(session);
    if (!sessionHitMap) {
      sessionHitMap = /* @__PURE__ */ new Map();
      this.#sessionHits.set(session, sessionHitMap);
    }
    const defaultScope = current?.scopes[0];
    for (const hit of hits) {
      const id = typeof hit === "string" ? hit : hit.id;
      current?.hits.add(id);
      const tenantId = (typeof hit !== "string" ? hit.tenantId : void 0) ?? defaultScope?.tenantId;
      const kbId = (typeof hit !== "string" ? hit.knowledgeBaseId : void 0) ?? defaultScope?.knowledgeBaseId;
      if (tenantId) {
        turnMap.set(id, tenantId);
        sessionHitMap.set(id, { tenantId, knowledgeBaseId: kbId, epoch: this.contexts.epoch });
      } else {
        sessionHitMap.set(id, { tenantId: this.contexts.capture().context.tenant, knowledgeBaseId: kbId, epoch: this.contexts.epoch });
      }
    }
  }
  hitTenant(session, turn, id) {
    const fromTurn = this.#hitTenants.get(session)?.get(turn)?.get(id);
    if (fromTurn) return fromTurn;
    const fromSession = this.#sessionHits.get(session)?.get(id);
    if (fromSession && fromSession.epoch === this.contexts.epoch) return fromSession.tenantId;
    return void 0;
  }
  assertReadable(session, turn, id) {
    const scopes = this.scopesOf(session, turn);
    if (scopes.length === 0) return;
    const current = this.#turns.get(session)?.get(turn);
    if (current?.hits.has(id)) return;
    const fromSession = this.#sessionHits.get(session)?.get(id);
    if (fromSession && fromSession.epoch === this.contexts.epoch) {
      const allowed = scopes.some((s) => s.tenantId === fromSession.tenantId && (!fromSession.knowledgeBaseId || s.knowledgeBaseId === fromSession.knowledgeBaseId));
      if (allowed) return;
    }
    if (!current || current.hits.size === 0 || scopes.some((s) => id === s.knowledgeBaseId)) {
      throw new OpcError("SCOPE_MISMATCH", "\u9650\u5B9A\u77E5\u8BC6\u5E93\u6A21\u5F0F\u4E0B\u5FC5\u987B\u5148\u8C03\u7528 opc_knowledge_search \u68C0\u7D22\u5E76\u83B7\u53D6\u547D\u4E2D\u6587\u6863\u7684 knowledge_id\uFF0C\u4E0D\u80FD\u76F4\u63A5\u8C03\u7528 opc_knowledge_read \u6216\u4F20\u5165\u77E5\u8BC6\u5E93 ID");
    }
    throw new OpcError("SCOPE_MISMATCH");
  }
  verifyDocument(session, turn, tenant, knowledgeBaseId) {
    const scopes = this.scopesOf(session, turn);
    if (scopes.length > 0 && !scopes.some((s) => s.tenantId === tenant && s.knowledgeBaseId === knowledgeBaseId)) {
      throw new OpcError("SCOPE_MISMATCH");
    }
  }
  end(session, turn) {
    this.#turns.get(session)?.delete(turn);
    this.#hitTenants.get(session)?.delete(turn);
  }
  clear() {
    this.#pins.clear();
    this.#turns.clear();
    this.#hitTenants.clear();
    this.#sessionHits.clear();
  }
};

// src/host/mcp.ts
import { randomUUID as randomUUID2 } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";

// src/host/mcp-direct.ts
import { createHash as createHash4 } from "node:crypto";
import { Client, SdkHttpError, SSEClientTransport, SseError, StreamableHTTPClientTransport, UnauthorizedError } from "@modelcontextprotocol/client";
var directClientPool = /* @__PURE__ */ new Map();
var DIRECT_CLIENT_IDLE_MS = 6e4;
function poolKeyOf(transportType, endpoint, bearer) {
  const bearerHash = createHash4("sha256").update(bearer ?? "").digest("hex");
  return `${transportType}\0${endpoint.href}\0${bearerHash}`;
}
function clearIdleTimer(entry) {
  if (entry.idleTimer) {
    clearTimeout(entry.idleTimer);
    entry.idleTimer = void 0;
  }
}
function scheduleIdleEviction(key, entry) {
  clearIdleTimer(entry);
  entry.idleTimer = setTimeout(() => {
    if (directClientPool.get(key) === entry && entry.inFlight === 0) {
      directClientPool.delete(key);
      void entry.client.close().catch(() => {
      });
    }
  }, DIRECT_CLIENT_IDLE_MS);
  entry.idleTimer.unref();
}
async function closeDirectMcpClients() {
  const entries = [...directClientPool.values()];
  directClientPool.clear();
  for (const entry of entries) clearIdleTimer(entry);
  await Promise.allSettled(entries.map((entry) => entry.client.close().catch(() => {
  })));
}
function httpStatusOf(error) {
  let current = error;
  for (let depth = 0; depth < 4 && current && typeof current === "object"; depth++) {
    if (current instanceof SdkHttpError) return current.status;
    if (current instanceof SseError && typeof current.code === "number") return current.code;
    current = "cause" in current ? current.cause : void 0;
  }
  return void 0;
}
function networkDetailOf(error) {
  let current = error;
  for (let depth = 0; depth < 4 && current && typeof current === "object"; depth++) {
    const rec = current;
    const code = typeof rec.code === "string" ? rec.code : "";
    const name2 = typeof rec.name === "string" ? rec.name : "";
    if (code === "ENOTFOUND" || code === "EAI_AGAIN") return "\u57DF\u540D\u65E0\u6CD5\u89E3\u6790\uFF0C\u8BF7\u68C0\u67E5\u7F51\u7EDC\u6216\u662F\u5426\u9700\u8981\u8FDE\u63A5\u516C\u53F8\u5185\u7F51/VPN";
    if (code === "ETIMEDOUT" || code === "UND_ERR_CONNECT_TIMEOUT" || code === "EHOSTUNREACH" || code === "ENETUNREACH" || name2 === "TimeoutError") {
      return "\u7F51\u7EDC\u8FDE\u63A5\u8D85\u65F6\u6216\u4E0D\u53EF\u8FBE\uFF0C\u8BF7\u68C0\u67E5\u662F\u5426\u9700\u8981\u8FDE\u63A5\u516C\u53F8\u5185\u7F51/VPN";
    }
    if (code === "ECONNREFUSED") return "\u76EE\u6807\u7AEF\u53E3\u62D2\u7EDD\u8FDE\u63A5\uFF0C\u8BF7\u68C0\u67E5 MCP \u7F51\u5173\u670D\u52A1\u662F\u5426\u5728\u7EBF";
    if (code.startsWith("CERT_") || code.startsWith("ERR_TLS_") || code === "UNABLE_TO_VERIFY_LEAF_SIGNATURE" || code === "DEPTH_ZERO_SELF_SIGNED_CERT") {
      return "HTTPS \u8BC1\u4E66\u6821\u9A8C\u5931\u8D25";
    }
    current = rec.cause;
  }
  return void 0;
}
function assertDirectConnection(connection) {
  const { url, transport_type: transportType } = connection;
  if (typeof url !== "string" || transportType !== "http-streamable" && transportType !== "sse") {
    throw new OpcError("MCP_DIRECT_UNAVAILABLE", "\u6B64 MCP \u6CA1\u6709\u53EF\u76F4\u8FDE\u7684 HTTPS \u5730\u5740\u3002");
  }
  let endpoint;
  try {
    endpoint = new URL(url);
  } catch {
    throw new OpcError("MCP_DIRECT_UNAVAILABLE", "MCP \u5730\u5740\u683C\u5F0F\u65E0\u6548\u3002");
  }
  if (endpoint.protocol !== "https:" || endpoint.username || endpoint.password || endpoint.search || endpoint.hash) {
    throw new OpcError("MCP_DIRECT_UNAVAILABLE", "\u6B64 MCP \u7684\u8FDE\u63A5\u5730\u5740\u4E0D\u53EF\u7528\u3002");
  }
  return { endpoint, transportType };
}
async function callDirectMcp(connection, toolName, args, bearer, signal, fetcher, timeoutMs) {
  const { endpoint, transportType } = assertDirectConnection(connection);
  const key = poolKeyOf(transportType, endpoint, bearer);
  let entry = directClientPool.get(key);
  if (entry && entry.fetcher !== fetcher) {
    directClientPool.delete(key);
    clearIdleTimer(entry);
    void entry.client.close().catch(() => {
    });
    entry = void 0;
  }
  if (!entry) {
    const created = {
      client: new Client({ name: "WorkOPC", version: "1.0.0" }, {
        versionNegotiation: { mode: transportType === "sse" ? "legacy" : "auto" }
      }),
      fetcher,
      connected: false,
      inFlight: 0,
      queue: Promise.resolve()
    };
    entry = created;
    directClientPool.set(key, entry);
  }
  const activeEntry = entry;
  const directFetch = (input, init) => {
    const request = new Request(input, init);
    if (new URL(request.url).origin !== endpoint.origin) {
      throw new OpcError("MCP_DIRECT_ORIGIN_CHANGED", "MCP \u8FD4\u56DE\u4E86\u5176\u4ED6\u57DF\u540D\u7684\u8FDE\u63A5\u5730\u5740\u3002");
    }
    const headers = new Headers(request.headers);
    if (bearer) headers.set("Authorization", `Bearer ${bearer}`);
    const activeSignal = activeEntry.currentSignal ? AbortSignal.any([activeEntry.currentSignal, request.signal]) : request.signal;
    return fetcher(new Request(request, { headers, redirect: "error", signal: activeSignal }));
  };
  clearIdleTimer(activeEntry);
  activeEntry.inFlight += 1;
  const run = async () => {
    let submitted = false;
    activeEntry.currentSignal = signal;
    try {
      if (!activeEntry.connected) {
        const transport = transportType === "sse" ? new SSEClientTransport(endpoint, { fetch: directFetch }) : new StreamableHTTPClientTransport(endpoint, { fetch: directFetch });
        await activeEntry.client.connect(transport, { signal });
        activeEntry.connected = true;
      }
      signal.throwIfAborted();
      submitted = true;
      return await activeEntry.client.callTool({ name: toolName, arguments: args }, { signal, ...timeoutMs !== void 0 ? { timeout: timeoutMs } : {} });
    } catch (error) {
      if (directClientPool.get(key) === activeEntry) directClientPool.delete(key);
      clearIdleTimer(activeEntry);
      await activeEntry.client.close().catch(() => {
      });
      if (error instanceof OpcError) throw error;
      const status = httpStatusOf(error);
      if (error instanceof UnauthorizedError || status === 401 || status === 403) {
        throw new OpcError(
          "MCP_DIRECT_UNAUTHORIZED",
          status === 403 ? "MCP \u7F51\u5173\u62D2\u7EDD\u8BBF\u95EE\uFF08HTTP 403\uFF09\uFF0C\u8BF7\u6838\u5BF9\u5F53\u524D\u8D26\u53F7\u6743\u9650\u6216\u8DEF\u7531\u8BA4\u8BC1\u914D\u7F6E\u3002" : "MCP \u7F51\u5173\u62D2\u7EDD\u4E86\u5F53\u524D\u51ED\u8BC1\uFF08HTTP 401\uFF09\uFF0C\u8BF7\u6838\u5BF9\u8DEF\u7531\u7684 JWT \u5BC6\u94A5\u6216\u8BA4\u8BC1\u914D\u7F6E\u3002"
        );
      }
      if (submitted) {
        if (status !== void 0 && status >= 400 && status < 500) {
          throw new OpcError("MCP_DIRECT_REQUEST_FAILED", `MCP \u7F51\u5173\u62D2\u7EDD\u4E86\u672C\u6B21\u8BF7\u6C42\uFF08HTTP ${status}\uFF09\uFF0C\u8BF7\u68C0\u67E5\u8C03\u7528\u53C2\u6570\u6216\u7F51\u5173\u914D\u7F6E\u3002`);
        }
        throw new OpcError("INVOCATION_UNKNOWN_OUTCOME", "MCP \u8C03\u7528\u5DF2\u53D1\u51FA\u4F46\u672A\u83B7\u5F97\u786E\u8BA4\u7ED3\u679C\uFF0C\u8BF7\u6838\u5B9E\u540E\u518D\u8BD5\u3002");
      }
      if (status !== void 0) {
        throw new OpcError("MCP_DIRECT_CONNECTION_FAILED", `\u65E0\u6CD5\u8FDE\u63A5\u5230 MCP \u670D\u52A1\uFF08HTTP ${status}\uFF09\uFF0C\u8BF7\u68C0\u67E5\u5730\u5740\u6216\u7F51\u5173\u914D\u7F6E\u3002`);
      }
      const detail = networkDetailOf(error);
      throw new OpcError("MCP_DIRECT_CONNECTION_FAILED", detail ? `\u65E0\u6CD5\u8FDE\u63A5\u5230 MCP \u670D\u52A1\uFF08${detail}\uFF09\uFF0C\u8BF7\u68C0\u67E5\u5730\u5740\u6216\u7F51\u5173\u914D\u7F6E\u3002` : "\u65E0\u6CD5\u8FDE\u63A5\u5230 MCP \u670D\u52A1\uFF0C\u8BF7\u68C0\u67E5\u5730\u5740\u6216\u7F51\u5173\u914D\u7F6E\u3002");
    } finally {
      activeEntry.currentSignal = void 0;
      activeEntry.inFlight -= 1;
      if (activeEntry.inFlight === 0 && directClientPool.get(key) === activeEntry) {
        scheduleIdleEviction(key, activeEntry);
      }
    }
  };
  const previous = activeEntry.queue;
  const result = previous.then(run, run);
  activeEntry.queue = result.then(() => void 0, () => void 0);
  return result;
}

// src/host/mcp.ts
function record(value) {
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}
function mcpErrorMessage(code) {
  switch (code) {
    case "MCP_INVOCATION_DENIED":
      return "MCP \u5DE5\u5177\u8C03\u7528\u88AB\u62D2\u7EDD\uFF1A\u8BF7\u786E\u8BA4\u5BA1\u6279\u72B6\u6001\u6216\u5C06\u5E95\u90E8\u6743\u9650\u6A21\u5F0F\u4FDD\u6301\u5728\u201C\u5DE5\u4F5C\u533A\u5185\u4FEE\u6539\u201D\u5E76\u70B9\u51FB\u5141\u8BB8\u3002";
    case "INVOCATION_UNKNOWN_OUTCOME":
      return "MCP \u8C03\u7528\u7ED3\u679C\u672A\u77E5\uFF08\u53EF\u80FD\u5DF2\u8D85\u65F6\u6216\u7F51\u7EDC\u4E2D\u65AD\uFF09\uFF0C\u4E3A\u907F\u514D\u91CD\u590D\u63D0\u4EA4\u5199\u64CD\u4F5C\uFF0C\u8BF7\u5148\u6838\u5B9E\u7ED3\u679C\u540E\u518D\u624B\u52A8\u91CD\u8BD5\u3002";
    case "MCP_INVOCATION_FAILED":
      return "MCP \u5DE5\u5177\u6267\u884C\u5931\u8D25\uFF0C\u8BF7\u68C0\u67E5\u4F20\u5165\u53C2\u6570\u6216\u8054\u7CFB\u7BA1\u7406\u5458\u6392\u67E5\u4E0A\u6E38\u670D\u52A1\u65E5\u5FD7\u3002";
    case "MCP_INVOCATION_CANCELLED":
      return "MCP \u5DE5\u5177\u8C03\u7528\u5DF2\u53D6\u6D88\u3002";
    case "MCP_OAUTH_REQUIRED":
      return "\u8BE5 MCP \u670D\u52A1\u9700\u8981\u989D\u5916\u7684 OAuth \u6388\u6743\uFF0C\u8BF7\u5148\u5728\u5DE5\u4F5C\u53F0\u5B8C\u6210\u6388\u6743\u540E\u518D\u8BD5\u3002";
    case "SPACE_FORBIDDEN":
      return "\u5F53\u524D\u8D26\u53F7\u65E0\u6743\u8BBF\u95EE\u76EE\u6807\u7A7A\u95F4\u7684 MCP \u670D\u52A1\uFF0C\u8BF7\u6838\u5BF9\u6240\u9009\u7A7A\u95F4\u6216\u91CD\u65B0 @ \u9009\u62E9\u670D\u52A1\u3002";
    case "DECISION_CONFLICT":
      return "MCP \u5BA1\u6279\u72B6\u6001\u5DF2\u53D8\u66F4\u6216\u5DF2\u8FC7\u671F\uFF0C\u8BF7\u91CD\u65B0\u53D1\u8D77\u8C03\u7528\u3002";
    default:
      return void 0;
  }
}
function checked(response) {
  if (response.status >= 400) {
    const error = record(response.body.error);
    const code = String(error.code ?? "MCP_REQUEST_FAILED");
    const found = error.request_id ?? response.body.request_id ?? response.headers?.get("x-request-id");
    const requestId = typeof found === "string" && /^[\w-]{1,80}$/u.test(found) ? found : void 0;
    const message = code === "1003" ? `\u627E\u4E0D\u5230 MCP \u670D\u52A1\u6216\u8C03\u7528\u8BB0\u5F55\uFF081003\uFF09\u3002\u8BF7\u6838\u5BF9\u670D\u52A1\u53CA\u6240\u5C5E\u7A7A\u95F4\u3002${requestId ? ` \u8BF7\u6C42\u7F16\u53F7 ${requestId}` : ""}` : mcpErrorMessage(code);
    throw new OpcError(code, message, requestId);
  }
  return response.body;
}
function invocation(body) {
  const data = record(body.data);
  return record(data.invocation).invocation_id ? record(data.invocation) : data.invocation_id ? data : record(body.approval).invocation_id ? record(body.approval) : body;
}
function directToolRequiresApproval(toolEntry) {
  const rec = record(toolEntry);
  if (rec.require_approval === true) return true;
  const risk = typeof rec.risk === "string" ? rec.risk.trim().toLowerCase() : "";
  return Boolean(risk) && risk !== "read" && risk !== "probe";
}
function mcpFailureDetail(current) {
  const raw = typeof current.error === "string" ? current.error : typeof current.error_message === "string" ? current.error_message : "";
  const trimmed = raw.trim();
  if (!trimmed) return mcpErrorMessage("MCP_INVOCATION_FAILED");
  const detail = trimmed.length > 300 ? `${trimmed.slice(0, 297)}...` : trimmed;
  return `${mcpErrorMessage("MCP_INVOCATION_FAILED")}\uFF08${detail}\uFF09`;
}
var McpBridge = class {
  constructor(auth, options = { pollMs: 1e3, timeoutMs: 12e4 }, catalog, fetcher = fetch) {
    this.auth = auth;
    this.options = options;
    this.catalog = catalog;
    this.fetcher = fetcher;
  }
  auth;
  options;
  catalog;
  fetcher;
  async invoke(input, approve, signal) {
    const captured = this.auth.contexts.capture(input.contextId);
    const targetTenant = input.tenantId || captured.context.tenant;
    if (!captured.context.spaces.includes(targetTenant)) throw new OpcError("SPACE_FORBIDDEN", mcpErrorMessage("SPACE_FORBIDDEN"));
    const cancelSignal = AbortSignal.any([captured.signal, ...signal ? [signal] : []]);
    const makeExecSignal = () => AbortSignal.any([captured.signal, AbortSignal.timeout(this.options.timeoutMs), ...signal ? [signal] : []]);
    let phaseSignal = makeExecSignal();
    let catalog = await this.catalog?.();
    captured.assertCurrent();
    phaseSignal.throwIfAborted();
    if (catalog?.direct_mcp === true) {
      const tool = input.toolName.trim();
      const findDirect = (cat) => {
        const services = record(cat?.data).services;
        const service2 = Array.isArray(services) ? services.map(record).find(
          (row) => row.service_id === input.serviceId && row.tenant_id === targetTenant
        ) : void 0;
        const toolEntry2 = service2 && Array.isArray(service2.tools) ? service2.tools.find((item) => item === tool || record(item).name === tool) : void 0;
        return { service: service2, toolEntry: toolEntry2 };
      };
      let { service, toolEntry } = findDirect(catalog);
      if (!service || toolEntry === void 0) {
        catalog = await this.catalog?.(true);
        captured.assertCurrent();
        phaseSignal.throwIfAborted();
        ({ service, toolEntry } = findDirect(catalog));
      }
      if (!service) throw new OpcError("MCP_SERVICE_NOT_FOUND");
      if (toolEntry === void 0) {
        throw new OpcError("MCP_TOOL_NOT_FOUND", "\u8BE5\u5DE5\u5177\u672A\u51FA\u73B0\u5728\u5F53\u524D\u4F01\u4E1A MCP \u76EE\u5F55\u4E2D\u3002");
      }
      const connection = record(service.connection);
      assertDirectConnection(connection);
      const args = structuredClone(input.arguments ?? {});
      if (directToolRequiresApproval(toolEntry)) {
        phaseSignal = cancelSignal;
        let onAbort;
        let outcome;
        try {
          outcome = await Promise.race([
            approve({ serviceId: input.serviceId, toolName: tool, arguments: args, invocationId: randomUUID2(), signal: cancelSignal }),
            new Promise((_, reject) => {
              if (cancelSignal.aborted) reject(cancelSignal.reason);
              else {
                onAbort = () => reject(cancelSignal.reason);
                cancelSignal.addEventListener("abort", onAbort, { once: true });
              }
            })
          ]);
        } catch (error) {
          captured.assertCurrent();
          if (signal?.aborted) throw new OpcError("MCP_INVOCATION_CANCELLED", mcpErrorMessage("MCP_INVOCATION_CANCELLED"));
          throw error;
        } finally {
          if (onAbort) cancelSignal.removeEventListener("abort", onAbort);
        }
        captured.assertCurrent();
        if (signal?.aborted) throw new OpcError("MCP_INVOCATION_CANCELLED", mcpErrorMessage("MCP_INVOCATION_CANCELLED"));
        if (outcome === "rejected") throw new OpcError("MCP_INVOCATION_DENIED", mcpErrorMessage("MCP_INVOCATION_DENIED"));
        if (outcome !== "allowed-once") throw new OpcError("MCP_INVOCATION_CANCELLED", mcpErrorMessage("MCP_INVOCATION_CANCELLED"));
        phaseSignal = makeExecSignal();
      }
      const bearer = connection.work_bearer === true ? await this.auth.token() : void 0;
      captured.assertCurrent();
      phaseSignal.throwIfAborted();
      const result = await callDirectMcp(connection, tool, args, bearer, phaseSignal, this.fetcher, this.options.timeoutMs);
      captured.assertCurrent();
      return result;
    }
    const tenant = encodeURIComponent(targetTenant);
    let submitted = false;
    const request = async (path, activeSignal, body) => {
      activeSignal.throwIfAborted();
      captured.assertCurrent();
      const token = await this.auth.token();
      captured.assertCurrent();
      activeSignal.throwIfAborted();
      return this.auth.http.request(path, { body, token, signal: activeSignal, timeoutMs: this.options.timeoutMs });
    };
    try {
      const args = structuredClone(input.arguments ?? {});
      submitted = true;
      const response = await request("/integration/v1/mcp/invoke", phaseSignal, { service_id: input.serviceId, tool_name: input.toolName, arguments: args, tenant_id: targetTenant, idempotency_key: randomUUID2() });
      captured.assertCurrent();
      const body = checked(response);
      let current = invocation(body);
      let id = current.invocation_id;
      const approvalRequired = body.code === "MCP_APPROVAL_REQUIRED" || record(body.error).code === "MCP_APPROVAL_REQUIRED" || current.status === "waiting_approval";
      if (approvalRequired) {
        if (typeof id !== "string") throw new OpcError("INVALID_APPROVAL_RESPONSE");
        const path = `/integration/v1/mcp/invocations/${encodeURIComponent(id)}`;
        if (!current.args_digest || !current.policy_version) current = invocation(checked(await request(`${path}?tenant=${tenant}`, phaseSignal)));
        if (typeof current.args_digest !== "string" || typeof current.policy_version !== "string") throw new OpcError("INVALID_APPROVAL_RESPONSE");
        const approvedArgsDigest = current.args_digest;
        phaseSignal = cancelSignal;
        let onAbort;
        const outcome = await Promise.race([
          approve({ serviceId: input.serviceId, toolName: input.toolName, arguments: args, invocationId: id, signal: cancelSignal }),
          new Promise((_, reject) => {
            if (cancelSignal.aborted) reject(cancelSignal.reason);
            else {
              onAbort = () => reject(cancelSignal.reason);
              cancelSignal.addEventListener("abort", onAbort, { once: true });
            }
          })
        ]).finally(() => {
          if (onAbort) cancelSignal.removeEventListener("abort", onAbort);
        });
        captured.assertCurrent();
        cancelSignal.throwIfAborted();
        if (outcome !== "allowed-once" && outcome !== "rejected") throw new OpcError("INVOCATION_UNKNOWN_OUTCOME", mcpErrorMessage("INVOCATION_UNKNOWN_OUTCOME"));
        phaseSignal = makeExecSignal();
        if (outcome === "rejected") {
          try {
            checked(await request(`${path}/decision?tenant=${tenant}`, phaseSignal, { decision: "deny", args_digest: current.args_digest, policy_version: current.policy_version }));
          } catch (err) {
            if (!(err instanceof OpcError) || err.code !== "DECISION_CONFLICT" && err.code !== "INVOCATION_EXPIRED") throw err;
          }
          captured.assertCurrent();
          throw new OpcError("MCP_INVOCATION_DENIED", mcpErrorMessage("MCP_INVOCATION_DENIED"));
        }
        try {
          const decided = checked(await request(`${path}/decision?tenant=${tenant}`, phaseSignal, { decision: "approve", args_digest: current.args_digest, policy_version: current.policy_version }));
          captured.assertCurrent();
          current = invocation(decided);
        } catch (err) {
          if (!(err instanceof OpcError) || err.code !== "INVOCATION_EXPIRED" && err.code !== "DECISION_CONFLICT") throw err;
          if (err.code === "DECISION_CONFLICT") {
            const latest = invocation(checked(await request(`${path}?tenant=${tenant}`, phaseSignal)));
            captured.assertCurrent();
            if (latest.status !== "failed" || latest.error !== "expired") throw err;
          }
          const retryResponse = await request("/integration/v1/mcp/invoke", phaseSignal, { service_id: input.serviceId, tool_name: input.toolName, arguments: args, tenant_id: targetTenant, idempotency_key: randomUUID2() });
          captured.assertCurrent();
          const retryBody = checked(retryResponse);
          current = invocation(retryBody);
          id = current.invocation_id;
          if (typeof id !== "string") {
            if (retryResponse.status !== 200) throw new OpcError("INVOCATION_UNKNOWN_OUTCOME", mcpErrorMessage("INVOCATION_UNKNOWN_OUTCOME"));
            return retryBody.result ?? retryBody.data ?? retryBody;
          }
          const retryApprovalRequired = retryBody.code === "MCP_APPROVAL_REQUIRED" || record(retryBody.error).code === "MCP_APPROVAL_REQUIRED" || current.status === "waiting_approval";
          if (retryApprovalRequired) {
            const retryPath = `/integration/v1/mcp/invocations/${encodeURIComponent(id)}`;
            if (!current.args_digest || !current.policy_version) current = invocation(checked(await request(`${retryPath}?tenant=${tenant}`, phaseSignal)));
            if (typeof current.args_digest !== "string" || typeof current.policy_version !== "string") throw new OpcError("INVALID_APPROVAL_RESPONSE");
            if (current.args_digest !== approvedArgsDigest) throw new OpcError("DECISION_CONFLICT", mcpErrorMessage("DECISION_CONFLICT"));
            const retryDecided = checked(await request(`${retryPath}/decision?tenant=${tenant}`, phaseSignal, { decision: "approve", args_digest: current.args_digest, policy_version: current.policy_version }));
            captured.assertCurrent();
            current = invocation(retryDecided);
          }
        }
      }
      if (typeof id !== "string") {
        if (response.status !== 200) throw new OpcError("INVOCATION_UNKNOWN_OUTCOME", mcpErrorMessage("INVOCATION_UNKNOWN_OUTCOME"));
        return body.result ?? body.data ?? body;
      }
      for (; ; ) {
        captured.assertCurrent();
        phaseSignal.throwIfAborted();
        switch (current.status) {
          case "succeeded":
            return current.result;
          case "failed":
            throw new OpcError("MCP_INVOCATION_FAILED", mcpFailureDetail(current));
          case "cancelled":
            throw new OpcError("MCP_INVOCATION_CANCELLED", mcpErrorMessage("MCP_INVOCATION_CANCELLED"));
          case "denied":
            throw new OpcError("MCP_INVOCATION_DENIED", mcpErrorMessage("MCP_INVOCATION_DENIED"));
          case "unknown_outcome":
            throw new OpcError("INVOCATION_UNKNOWN_OUTCOME", mcpErrorMessage("INVOCATION_UNKNOWN_OUTCOME"));
          case "waiting_oauth":
            throw new OpcError("MCP_OAUTH_REQUIRED", mcpErrorMessage("MCP_OAUTH_REQUIRED"));
        }
        await delay(this.options.pollMs, void 0, { signal: phaseSignal });
        current = invocation(checked(await request(`/integration/v1/mcp/invocations/${encodeURIComponent(id)}?tenant=${tenant}`, phaseSignal)));
      }
    } catch (error) {
      if (submitted && (phaseSignal.aborted || !(error instanceof OpcError))) throw new OpcError("INVOCATION_UNKNOWN_OUTCOME", mcpErrorMessage("INVOCATION_UNKNOWN_OUTCOME"));
      throw error;
    }
  }
};

// src/host/core.ts
var OpcCore = class extends EventEmitter2 {
  constructor(auth, home) {
    super();
    this.auth = auth;
    this.installer = new SkillInstaller(home);
    this.authz = new ResourceAuthorization(auth, async (tenant, catalog) => {
      const { context } = auth.contexts.capture();
      if (!context.spaces.includes(tenant)) throw new OpcError("CONTEXT_CHANGED");
      await this.installer.remove(context, catalog, tenant);
      this.emit("skills-changed");
    });
    this.scopes = new KnowledgeScopes(auth.contexts);
    this.mcp = new McpBridge(auth, void 0, (forceRefresh) => this.listMcpServices(forceRefresh));
    let epoch = auth.contexts.epoch;
    auth.on("change", () => {
      if (epoch !== auth.contexts.epoch) {
        epoch = auth.contexts.epoch;
        this.scopes.clear();
        this.#mcpServiceTenants.clear();
        this.#mcpServiceNames.clear();
        this.#mcpServicesCache = void 0;
        this.#mcpServicesInflight = void 0;
        this.#kbDirectoryCache = void 0;
        this.#kbDirectoryInflight = void 0;
        void closeDirectMcpClients();
        this.emit("skills-changed");
      }
      this.emit("change");
    });
  }
  auth;
  installer;
  authz;
  scopes;
  mcp;
  #mcpServiceTenants = /* @__PURE__ */ new Map();
  #mcpServiceNames = /* @__PURE__ */ new Map();
  #mcpServicesCache;
  #mcpServicesInflight;
  #kbDirectoryCache;
  #kbDirectoryInflight;
  resolveMcpServiceTenant(serviceId) {
    return this.#mcpServiceTenants.get(serviceId);
  }
  resolveMcpServiceName(serviceId) {
    return this.#mcpServiceNames.get(serviceId);
  }
  async request(path, body) {
    const captured = this.auth.contexts.capture();
    const token = await this.auth.token();
    captured.assertCurrent();
    const response = await this.auth.http.request(path, { body, token, signal: captured.signal });
    captured.assertCurrent();
    if (response.status >= 400) {
      const error = response.body.error;
      const code = typeof error?.code === "string" ? error.code : "PLATFORM_REQUEST_FAILED";
      const requestId = typeof error?.request_id === "string" && /^[\w-]{1,80}$/.test(error.request_id) ? error.request_id : void 0;
      const retries = typeof error?.retries === "number" && Number.isInteger(error.retries) && error.retries >= 0 && error.retries <= 3 ? error.retries : void 0;
      throw new OpcError(code, void 0, requestId, retries);
    }
    return response.body;
  }
  async catalog(kind, q = "") {
    return (await this.resourceDirectory(kind, q)).items;
  }
  async knowledgeDirectory(q = "") {
    return this.resourceDirectory("knowledge-bases", q);
  }
  async listMcpServices(forceRefresh = false) {
    const captured = this.auth.contexts.capture();
    if (!forceRefresh && this.#mcpServicesCache && this.#mcpServicesCache.epoch === captured.epoch && Date.now() < this.#mcpServicesCache.expiresAt) {
      return this.#mcpServicesCache.payload;
    }
    if (!forceRefresh && this.#mcpServicesInflight?.epoch === captured.epoch) {
      return this.#mcpServicesInflight.promise;
    }
    const promise = (async () => {
      const spaceNames = new Map((captured.context.spacesDetail ?? []).map((item) => [item.id, item.name]));
      const body = await this.request("/integration/v1/mcp/services?include_schema=true&all_spaces=true&include_connection=true");
      captured.assertCurrent();
      const data = body.data;
      const rawServices = Array.isArray(data?.services) ? data.services : Array.isArray(body.services) ? body.services : [];
      const hasTenantInfo = rawServices.length > 0 && rawServices.every((item) => typeof item.tenant_id === "string" && item.tenant_id !== "");
      let merged = rawServices;
      if (rawServices.length > 0 && !hasTenantInfo && captured.context.spaces.length > 1) {
        const collected = [];
        for (const tenant of captured.context.spaces) {
          try {
            const perTenant = await this.request(`/integration/v1/mcp/services?include_schema=true&include_connection=true&tenant=${encodeURIComponent(tenant)}`);
            captured.assertCurrent();
            const perData = perTenant.data;
            const list = Array.isArray(perData?.services) ? perData.services : [];
            for (const svc of list) {
              collected.push({
                ...svc,
                tenant_id: typeof svc.tenant_id === "string" && svc.tenant_id ? svc.tenant_id : tenant,
                tenant_name: typeof svc.tenant_name === "string" && svc.tenant_name ? svc.tenant_name : spaceNames.get(tenant) ?? tenant
              });
            }
          } catch {
            continue;
          }
        }
        merged = collected;
      } else {
        merged = rawServices.map((svc) => {
          const tid = typeof svc.tenant_id === "string" && svc.tenant_id ? svc.tenant_id : captured.context.tenant;
          const tname = typeof svc.tenant_name === "string" && svc.tenant_name ? svc.tenant_name : spaceNames.get(tid) ?? tid;
          return { ...svc, tenant_id: tid, tenant_name: tname };
        });
      }
      const bestIdx = /* @__PURE__ */ new Map();
      const deduped = [];
      for (const svc of merged) {
        const id = String(svc.service_id ?? "");
        if (!id) continue;
        const tid = String(svc.tenant_id ?? captured.context.tenant);
        const sourceTid = typeof svc.source_tenant_id === "string" && svc.source_tenant_id ? svc.source_tenant_id : void 0;
        const perm = typeof svc.permission === "string" ? svc.permission : void 0;
        const owner = sourceTid ?? tid;
        const key = `${owner}\0${id}`;
        const idx = bestIdx.get(key);
        if (idx !== void 0) {
          const cur = deduped[idx];
          const curTid = String(cur.tenant_id ?? "");
          const curSource = typeof cur.source_tenant_id === "string" ? cur.source_tenant_id : void 0;
          const curPerm = typeof cur.permission === "string" ? cur.permission : void 0;
          const curRank = resourceAccessRank(curTid, curSource, curPerm);
          const newRank = resourceAccessRank(tid, sourceTid, perm);
          if (newRank > curRank || newRank === curRank && tid < curTid) {
            deduped[idx] = svc;
          }
          continue;
        }
        bestIdx.set(key, deduped.length);
        deduped.push(svc);
      }
      this.#mcpServiceTenants.clear();
      this.#mcpServiceNames.clear();
      for (const svc of deduped) {
        const id = String(svc.service_id ?? "");
        const tid = String(svc.tenant_id ?? captured.context.tenant);
        const svcName = typeof svc.name === "string" ? svc.name.trim() : "";
        if (id && !this.#mcpServiceTenants.has(id)) this.#mcpServiceTenants.set(id, tid);
        if (id && svcName && !this.#mcpServiceNames.has(id)) this.#mcpServiceNames.set(id, svcName);
      }
      const resultPayload = { ...body, data: { services: deduped } };
      this.#mcpServicesCache = { epoch: captured.epoch, expiresAt: Date.now() + 2e4, payload: resultPayload };
      return resultPayload;
    })().finally(() => {
      if (this.#mcpServicesInflight?.promise === promise) this.#mcpServicesInflight = void 0;
    });
    this.#mcpServicesInflight = { epoch: captured.epoch, promise };
    return promise;
  }
  async resourceDirectory(kind, q) {
    const captured = this.auth.contexts.capture();
    const cacheableKb = kind === "knowledge-bases" && q === "";
    if (cacheableKb && this.#kbDirectoryCache && this.#kbDirectoryCache.epoch === captured.epoch && Date.now() < this.#kbDirectoryCache.expiresAt) {
      return this.#kbDirectoryCache.payload;
    }
    if (cacheableKb && this.#kbDirectoryInflight?.epoch === captured.epoch) {
      return this.#kbDirectoryInflight.promise;
    }
    const load = async () => {
      const spaceNames = new Map((captured.context.spacesDetail ?? []).map((item) => [item.id, item.name]));
      const items = [];
      const sharedQuery = kind === "knowledge-bases" ? "&include_shared=true" : "";
      let offset = 0, complete = true, includesShared = kind === "knowledge-bases";
      for (; ; ) {
        const page = await this.request(`/integration/v1/resources/${kind}?q=${encodeURIComponent(q)}&offset=${offset}&limit=100${sharedQuery}`);
        captured.assertCurrent();
        if (!Array.isArray(page.items) || typeof page.total !== "number") throw new OpcError("INVALID_PLATFORM_RESPONSE");
        complete &&= page.complete === true && (!Array.isArray(page.failures) || page.failures.length === 0);
        includesShared &&= page.includes_shared === true;
        const current = page.items.map((raw) => {
          const parsed = resourceItem(raw);
          if (!parsed.tenant_name) parsed.tenant_name = spaceNames.get(parsed.tenant_id) ?? parsed.tenant_id;
          return parsed;
        });
        if (current.some((item) => !captured.context.spaces.includes(item.tenant_id))) throw new OpcError("SCOPE_MISMATCH");
        items.push(...current);
        offset += current.length;
        if (offset >= page.total || current.length === 0) {
          const deduped = dedupeResources(items);
          if (kind === "skills" && !q && complete && offset >= page.total) {
            for (const record2 of await this.installer.listAll(captured.context)) {
              captured.assertCurrent();
              if (!deduped.some((item) => item.catalog_id === record2.catalog_id && item.tenant_id === record2.tenant_id)) {
                await this.installer.remove(captured.context, record2.catalog_id, record2.tenant_id);
              }
            }
            this.emit("skills-changed");
          }
          if (kind === "knowledge-bases" && !complete) throw new OpcError("RESOURCE_DIRECTORY_INCOMPLETE", "\u77E5\u8BC6\u5E93\u76EE\u5F55\u52A0\u8F7D\u4E0D\u5B8C\u6574\uFF0C\u8BF7\u5237\u65B0\u540E\u91CD\u65B0\u63D0\u95EE\u3002");
          const payload = { items: deduped, includesShared };
          if (cacheableKb) {
            this.#kbDirectoryCache = { epoch: captured.epoch, expiresAt: Date.now() + 3e4, payload };
          }
          return payload;
        }
      }
    };
    if (!cacheableKb) return load();
    const promise = load().finally(() => {
      if (this.#kbDirectoryInflight?.promise === promise) this.#kbDirectoryInflight = void 0;
    });
    this.#kbDirectoryInflight = { epoch: captured.epoch, promise };
    return promise;
  }
  async install(input) {
    const captured = this.auth.contexts.capture(input.contextId);
    const tenant = input.tenantId || captured.context.tenant;
    if (!captured.context.spaces.includes(tenant)) throw new OpcError("SPACE_FORBIDDEN");
    const item = await this.authz.catalog(tenant, input.catalogId);
    captured.assertCurrent();
    if (item.bundle_sha256 !== input.expectedSha256) throw new OpcError("SKILL_VERSION_CHANGED");
    const token = await this.auth.token();
    captured.assertCurrent();
    const archive = await this.auth.http.archive(`/integration/v1/resources/skills/${encodeURIComponent(input.catalogId)}/archive?tenant_id=${encodeURIComponent(tenant)}&expected_sha256=${encodeURIComponent(input.expectedSha256)}`, token, captured.signal);
    captured.assertCurrent();
    await this.installer.install(captured.context, { ...input, tenantId: tenant, name: item.name, version: item.version ?? "", headerSha256: archive.sha256, bytes: archive.bytes }, captured.assertCurrent);
    this.emit("skills-changed");
  }
  async resolveKnowledgeBaseTarget(space, knowledgeBaseId) {
    const captured = this.auth.contexts.capture();
    const resolvedSpace = this.scopes.resolveSpaceId(space);
    if (!knowledgeBaseId) {
      return { tenant_id: resolvedSpace ?? captured.context.tenant };
    }
    const items = await this.catalog("knowledge-bases");
    captured.assertCurrent();
    const spaceNeedle = resolvedSpace?.trim().toLowerCase();
    const matchesSpace = (item, needle2) => [item.tenant_id, item.tenant_name, item.source_tenant_id, item.source_tenant_name].some((value) => typeof value === "string" && value.trim().toLowerCase() === needle2);
    const scoped = spaceNeedle ? items.filter((item) => matchesSpace(item, spaceNeedle)) : items;
    const exactId = scoped.filter((item) => item.knowledge_base_id === knowledgeBaseId);
    if (exactId.length === 1) {
      return { tenant_id: exactId[0].tenant_id, knowledge_base_id: exactId[0].knowledge_base_id };
    }
    if (exactId.length > 1) {
      const names = exactId.map((item) => `${item.name}\uFF08\u7A7A\u95F4 ${item.tenant_name ?? item.tenant_id}\uFF09`).join("\u3001");
      throw new OpcError("SCOPE_MISMATCH", `\u5339\u914D\u5230\u591A\u4E2A\u77E5\u8BC6\u5E93\uFF1A${names}\uFF0C\u8BF7\u6307\u5B9A space\u3002`);
    }
    const needle = knowledgeBaseId.trim().toLowerCase();
    const exactName = scoped.filter((item) => item.name.trim().toLowerCase() === needle);
    const fuzzyName = !exactName.length ? scoped.filter((item) => item.name.toLowerCase().includes(needle)) : [];
    const matches = exactName.length ? exactName : fuzzyName;
    if (matches.length === 1) {
      return { tenant_id: matches[0].tenant_id, knowledge_base_id: matches[0].knowledge_base_id };
    }
    if (matches.length > 1) {
      const names = matches.slice(0, 6).map((item) => `${item.name}\uFF08\u7A7A\u95F4 ${item.tenant_name ?? item.tenant_id}\uFF09`).join("\u3001");
      throw new OpcError("SCOPE_MISMATCH", `\u5339\u914D\u5230\u591A\u4E2A\u77E5\u8BC6\u5E93\uFF1A${names}\uFF0C\u8BF7\u63D0\u4F9B\u66F4\u7CBE\u786E\u7684\u540D\u79F0\u6216\u6307\u5B9A space\u3002`);
    }
    return { tenant_id: resolvedSpace ?? captured.context.tenant, knowledge_base_id: knowledgeBaseId };
  }
  async search(session, turn, query, space, knowledgeBaseId, options) {
    const captured = this.auth.contexts.capture();
    const targets = this.scopes.searchTargets(session, turn, space, knowledgeBaseId);
    const searchAllSpaces = async () => {
      const result = await this.request("/integration/v1/knowledge/search", { query, all_spaces: true, include_shared: true });
      captured.assertCurrent();
      if (!Array.isArray(result.results)) throw new OpcError("INVALID_PLATFORM_RESPONSE");
      const hits = result.results.map((hit) => {
        if (!hit || typeof hit !== "object" || typeof hit.knowledge_id !== "string") throw new OpcError("INVALID_PLATFORM_RESPONSE");
        const hitTenant = String(hit.tenant_id ?? hit.source_tenant ?? "");
        if (!hitTenant || !captured.context.spaces.includes(hitTenant)) throw new OpcError("SCOPE_MISMATCH");
        const kbId = typeof hit.knowledge_base_id === "string" ? hit.knowledge_base_id : void 0;
        return { id: hit.knowledge_id, tenantId: hitTenant, knowledgeBaseId: kbId };
      });
      this.scopes.recordHits(session, turn, hits);
      return result;
    };
    if ("all_spaces" in targets) {
      return searchAllSpaces();
    }
    const turnScopes = this.scopes.scopesOf(session, turn);
    const resolvedTargets = turnScopes.length === 0 && knowledgeBaseId ? [await this.resolveKnowledgeBaseTarget(space, knowledgeBaseId)] : targets;
    const mergedResults = [];
    const seenIds = /* @__PURE__ */ new Set();
    let lastPayload = { results: [] };
    for (const target of resolvedTargets) {
      if (!captured.context.spaces.includes(target.tenant_id)) throw new OpcError("SPACE_FORBIDDEN");
      const scopedItem = target.knowledge_base_id ? await this.authz.knowledge(target.tenant_id, target.knowledge_base_id, () => this.catalog("knowledge-bases")) : void 0;
      captured.assertCurrent();
      const result = await this.request("/integration/v1/knowledge/search", { query, ...target, include_shared: true });
      captured.assertCurrent();
      if (!Array.isArray(result.results)) throw new OpcError("INVALID_PLATFORM_RESPONSE");
      const hits = result.results.map((hit) => {
        if (!hit || typeof hit !== "object" || typeof hit.knowledge_id !== "string") throw new OpcError("INVALID_PLATFORM_RESPONSE");
        if ((hit.tenant_id ?? hit.source_tenant) !== target.tenant_id || scopedItem && (hit.knowledge_base_id !== scopedItem.knowledge_base_id || (hit.source_tenant ?? hit.tenant_id) !== (scopedItem.source_tenant_id ?? scopedItem.tenant_id))) throw new OpcError("SCOPE_MISMATCH");
        return { id: hit.knowledge_id, tenantId: target.tenant_id, knowledgeBaseId: target.knowledge_base_id };
      });
      this.scopes.recordHits(session, turn, hits);
      lastPayload = result;
      for (const hit of result.results) {
        const kid = String(hit.knowledge_id);
        if (!seenIds.has(kid)) {
          seenIds.add(kid);
          mergedResults.push(hit);
        }
      }
    }
    if (mergedResults.length === 0 && options?.allowFallbackAllSpaces) {
      this.scopes.end(session, turn);
      const fallback = await searchAllSpaces();
      return { ...fallback, fallback_all_spaces: true };
    }
    return resolvedTargets.length === 1 ? lastPayload : { ...lastPayload, results: mergedResults };
  }
  async read(session, turn, knowledgeId, explicitTenantId) {
    const captured = this.auth.contexts.capture();
    this.scopes.assertReadable(session, turn, knowledgeId);
    const turnScopes = this.scopes.scopesOf(session, turn);
    const hitTenant = this.scopes.hitTenant(session, turn, knowledgeId);
    const resolvedExplicit = this.scopes.resolveSpaceId(explicitTenantId);
    const matchedScope = turnScopes.length === 1 ? turnScopes[0] : turnScopes.find((s) => s.tenantId === (resolvedExplicit ?? hitTenant)) ?? turnScopes[0];
    const explicitAllowed = resolvedExplicit && captured.context.spaces.includes(resolvedExplicit) ? resolvedExplicit : void 0;
    const hitAllowed = hitTenant && captured.context.spaces.includes(hitTenant) ? hitTenant : void 0;
    const targetTenant = matchedScope?.tenantId ?? explicitAllowed ?? hitAllowed ?? resolvedExplicit ?? hitTenant ?? captured.context.tenant;
    if (!captured.context.spaces.includes(targetTenant)) throw new OpcError("SPACE_FORBIDDEN");
    await this.authz.session();
    captured.assertCurrent();
    const scopedItem = matchedScope ? await this.authz.knowledge(matchedScope.tenantId, matchedScope.knowledgeBaseId, () => this.catalog("knowledge-bases")) : void 0;
    captured.assertCurrent();
    const result = await this.request(`/integration/v1/knowledge/${encodeURIComponent(knowledgeId)}?include_content=true&include_shared=true&tenant=${encodeURIComponent(targetTenant)}${matchedScope ? `&knowledge_base_id=${encodeURIComponent(matchedScope.knowledgeBaseId)}` : ""}`);
    captured.assertCurrent();
    const data = result.data;
    const tenant = result.tenant_id ?? result.source_tenant;
    if (tenant !== targetTenant || !data?.knowledge_base_id) throw new OpcError("SCOPE_MISMATCH");
    this.scopes.verifyDocument(session, turn, tenant, data.knowledge_base_id);
    const item = scopedItem ?? await this.authz.knowledge(tenant, data.knowledge_base_id, () => this.catalog("knowledge-bases"));
    if (result.source_tenant !== (item.source_tenant_id ?? item.tenant_id)) throw new OpcError("SCOPE_MISMATCH");
    captured.assertCurrent();
    if (typeof data?.content !== "string") throw new OpcError("KNOWLEDGE_CONTENT_UNAVAILABLE", "\u5E73\u53F0\u672A\u8FD4\u56DE\u6587\u6863\u6B63\u6587\uFF0C\u9700\u8981\u542F\u7528\u6B63\u6587\u8BFB\u53D6\u63A5\u53E3\u3002");
    return result;
  }
};

// src/host/skill-provider.ts
import { dirname as dirname2 } from "node:path";
var EnterpriseSkillProvider = class {
  constructor(core, control) {
    this.core = core;
    this.control = control;
    const invalidate = () => control.invalidate();
    core.on("skills-changed", invalidate);
    control.signal.addEventListener("abort", () => core.off("skills-changed", invalidate), { once: true });
  }
  core;
  control;
  name = "opc-enterprise";
  async list(options) {
    if (!this.core.auth.contexts.current) return [];
    const captured = this.core.auth.contexts.capture();
    await this.core.authz.session();
    captured.assertCurrent();
    const spaceNames = new Map((captured.context.spacesDetail ?? []).map((item) => [item.id, item.name]));
    const result = [];
    const usedNames = /* @__PURE__ */ new Set();
    for (const record2 of await this.core.installer.listAll(captured.context)) {
      options.signal?.throwIfAborted();
      captured.assertCurrent();
      if (!record2.enabled) continue;
      const path = this.core.installer.skillPath(captured.context, record2);
      const skill = await this.core.installer.parseSkill(path);
      const spaceName = spaceNames.get(record2.tenant_id) ?? record2.tenant_id;
      const spaceTag = captured.context.spaces.length > 1 ? ` \xB7 ${spaceName}` : "";
      const versionTag = record2.version ? ` \xB7 ${record2.version}` : "";
      const suffix = record2.tenant_id.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "space";
      const candidateName = usedNames.has(skill.name) ? `${skill.name}-${suffix}` : skill.name;
      usedNames.add(candidateName);
      result.push({
        name: candidateName,
        description: `[OPC${spaceTag}${versionTag}] ${skill.description}`,
        path,
        invocation: { modelInvocable: true, userInvocable: true },
        source: "opc-enterprise",
        provider: this.name,
        rank: 350,
        resourceBase: { kind: "directory", path: dirname2(path) },
        locator: { tenant: record2.tenant_id, catalog: record2.catalog_id, sha256: record2.active_sha256, identity: identityHash(captured.context), epoch: captured.epoch }
      });
    }
    captured.assertCurrent();
    return result;
  }
  async get(candidate, options) {
    if (!this.core.auth.contexts.current) return void 0;
    const captured = this.core.auth.contexts.capture();
    const locator = candidate.locator;
    if (locator.epoch !== captured.epoch || !captured.context.spaces.includes(locator.tenant) || locator.identity !== identityHash(captured.context)) return void 0;
    await this.core.authz.catalog(locator.tenant, locator.catalog);
    captured.assertCurrent();
    const active = (await this.core.installer.list(captured.context, locator.tenant)).find((record2) => record2.catalog_id === locator.catalog && record2.enabled && record2.active_sha256 === locator.sha256);
    if (!active) {
      this.control.invalidate();
      return void 0;
    }
    options.signal?.throwIfAborted();
    const skill = await this.core.installer.parseSkill(this.core.installer.skillPath(captured.context, active));
    captured.assertCurrent();
    return { ...candidate, content: skill.content };
  }
};

// src/host/mcp-mount.ts
import { createServer as createServer2 } from "node:http";
import { createHash as createHash5, randomBytes as randomBytes2, timingSafeEqual } from "node:crypto";
var MAX_MCP_TOOL_CALL_TIMEOUT_MS = 2147483647;
function mcpMountName(id) {
  return `opc-${createHash5("sha256").update(id).digest("hex").slice(0, 16)}`;
}
var ManagedMcpMounts = class {
  constructor(core, register, approve, options = {}) {
    this.core = core;
    this.register = register;
    this.approve = approve;
    this.autoMountEnabled = options.autoMount ?? false;
    this.#lastEpoch = core.auth.contexts.epoch;
    core.auth.on("change", this.changed);
    if (this.autoMountEnabled && core.auth.contexts.current) {
      void this.autoMount();
    }
  }
  core;
  register;
  approve;
  #mounts = /* @__PURE__ */ new Map();
  #unmountedByUser = /* @__PURE__ */ new Set();
  #lastEpoch;
  autoMountEnabled;
  changed = () => {
    const currentEpoch = this.core.auth.contexts.epoch;
    for (const [id, mount] of this.#mounts) {
      if (mount.epoch !== currentEpoch) this.unmount(id);
    }
    if (this.#lastEpoch !== currentEpoch) {
      this.#lastEpoch = currentEpoch;
      this.#unmountedByUser.clear();
      if (this.autoMountEnabled && this.core.auth.contexts.current) {
        void this.autoMount();
      }
    }
  };
  list() {
    return [...this.#mounts.keys()];
  }
  unmount(id) {
    const mount = this.#mounts.get(id);
    if (!mount) return;
    this.#mounts.delete(id);
    mount.dispose();
    mount.server.closeAllConnections();
    mount.server.close();
    this.core.emit("change");
  }
  unmountByUser(id) {
    this.#unmountedByUser.add(id);
    this.unmount(id);
  }
  clearUnmountedByUser(id) {
    this.#unmountedByUser.delete(id);
  }
  async mount(serviceId, expectedContextId, tenantId) {
    this.#unmountedByUser.delete(serviceId);
    const captured = this.core.auth.contexts.capture(expectedContextId);
    if (this.#mounts.has(serviceId)) return;
    const body = await this.core.listMcpServices();
    captured.assertCurrent();
    const data = body.data;
    const service = data?.services?.find((item) => item.service_id === serviceId && (!tenantId || !item.tenant_id || item.tenant_id === tenantId));
    if (!service || !Array.isArray(service.tools)) throw new OpcError("RESOURCE_NOT_ACCESSIBLE");
    await this.mountSingleService(service, captured);
  }
  async mountSingleService(service, captured) {
    const serviceId = String(service.service_id);
    const serviceTenant = typeof service.tenant_id === "string" && service.tenant_id ? service.tenant_id : captured.context.tenant;
    if (this.#mounts.has(serviceId)) return;
    const tools = service.tools.map((item) => {
      if (typeof item === "string") return { name: item, inputSchema: { type: "object", additionalProperties: true } };
      if (!item || typeof item !== "object" || !("name" in item) || typeof item.name !== "string") throw new OpcError("INVALID_TOOL_CATALOG");
      const tool = item;
      return { name: item.name, description: typeof tool.description === "string" ? tool.description : "", inputSchema: tool.input_schema ?? tool.inputSchema ?? { type: "object", additionalProperties: true } };
    });
    const secret = randomBytes2(32).toString("hex");
    const expected = Buffer.from(`Bearer ${secret}`);
    const expectedContextId = contextId(captured.context);
    const server = createServer2((request, response) => {
      const auth = Buffer.from(request.headers.authorization ?? "");
      if (request.headers.origin || auth.length !== expected.length || !timingSafeEqual(auth, expected)) {
        response.writeHead(401).end();
        return;
      }
      if (request.method !== "POST" || request.url !== "/mcp") {
        response.writeHead(405, { Allow: "POST" }).end();
        return;
      }
      const controller = new AbortController();
      response.on("close", () => {
        if (!response.writableFinished) controller.abort();
      });
      void (async () => {
        let rpc = {};
        try {
          captured.assertCurrent();
          const chunks = [];
          let size = 0;
          for await (const chunk of request) {
            size += chunk.length;
            if (size > 1024 * 1024) throw new OpcError("REQUEST_TOO_LARGE");
            chunks.push(Buffer.from(chunk));
          }
          rpc = JSON.parse(Buffer.concat(chunks).toString("utf8"));
          if (rpc.jsonrpc !== "2.0" || typeof rpc.method !== "string") throw new OpcError("INVALID_REQUEST");
          if (rpc.id === void 0) {
            response.writeHead(202).end();
            return;
          }
          let result;
          const params = rpc.params;
          switch (rpc.method) {
            case "initialize":
              result = { protocolVersion: params?.protocolVersion ?? "2025-03-26", capabilities: { tools: {} }, serverInfo: { name: `opc-${serviceId}`, version: "0.1.0" } };
              break;
            case "ping":
              result = {};
              break;
            case "tools/list":
              result = { tools };
              break;
            case "tools/call": {
              if (!params || typeof params.name !== "string" || !tools.some((tool) => tool.name === params.name)) throw new OpcError("UNKNOWN_TOOL");
              const args = params.arguments ?? {};
              if (!args || typeof args !== "object" || Array.isArray(args)) throw new OpcError("INVALID_ARGUMENTS");
              const output = await this.core.mcp.invoke({ serviceId, toolName: params.name, arguments: args, contextId: expectedContextId, tenantId: serviceTenant }, this.approve, controller.signal);
              result = output && typeof output === "object" && "content" in output && Array.isArray(output.content) ? output : { content: [{ type: "text", text: JSON.stringify(output ?? null) }] };
              break;
            }
            default:
              throw new OpcError("METHOD_NOT_FOUND");
          }
          captured.assertCurrent();
          response.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({ jsonrpc: "2.0", id: rpc.id, result }));
        } catch (error) {
          response.writeHead(200, { "Content-Type": "application/json" }).end(JSON.stringify({ jsonrpc: "2.0", id: rpc.id ?? null, error: { code: -32e3, message: error instanceof OpcError ? error.code : "MCP_REQUEST_FAILED" } }));
        }
      })();
    });
    await new Promise((resolve2, reject) => {
      server.once("error", reject);
      server.listen(0, "127.0.0.1", resolve2);
    });
    try {
      captured.assertCurrent();
      const address = server.address();
      if (!address || typeof address === "string") throw new OpcError("MCP_LISTEN_FAILED");
      if (this.#mounts.has(serviceId)) {
        server.close();
        return;
      }
      const dispose = this.register(mcpMountName(serviceId), { toolCallTimeoutMs: MAX_MCP_TOOL_CALL_TIMEOUT_MS, transport: "streamable-http", url: `http://127.0.0.1:${address.port}/mcp`, headers: { Authorization: `Bearer ${secret}` } });
      this.#mounts.set(serviceId, { server, dispose, epoch: captured.epoch });
      this.core.emit("change");
    } catch (error) {
      server.close();
      throw error;
    }
  }
  async autoMount() {
    try {
      if (!this.core.auth.contexts.current) return;
      const captured = this.core.auth.contexts.capture();
      const body = await this.core.listMcpServices();
      captured.assertCurrent();
      const data = body.data;
      if (!Array.isArray(data?.services)) return;
      for (const service of data.services) {
        if (!service || typeof service !== "object" || !service.service_id) continue;
        const serviceId = String(service.service_id);
        if (this.#unmountedByUser.has(serviceId) || this.#mounts.has(serviceId)) continue;
        if (Array.isArray(service.tools) && service.tools.length > 0) {
          await this.mountSingleService(service, captured).catch(() => {
          });
        }
      }
    } catch {
      return;
    }
  }
  dispose() {
    this.core.auth.off("change", this.changed);
    for (const id of this.list()) this.unmount(id);
  }
};

// src/host/remote-service.ts
import { execFile } from "node:child_process";
import { mkdir as mkdir3, readFile as readFile2, writeFile as writeFile3 } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join as join4 } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import open from "open";
import { Remote, TypertRemoteService } from "@deepseek-ai/dsh-typert-protocol";

// src/host/opc-config.ts
import { randomUUID as randomUUID3 } from "node:crypto";
import { existsSync, readFileSync as readFileSync2 } from "node:fs";
import { mkdir as mkdir2, rename as rename2, writeFile as writeFile2 } from "node:fs/promises";
import { join as join3 } from "node:path";

// src/workbench-config.ts
var DEFAULT_WORKBENCH_NAME = "\u672C\u6765\u5DE5\u4F5C\u53F0";

// src/host/opc-config.ts
var DEFAULT_PLATFORM_BASE = "https://aiwork.benlai.com";
var DEFAULT_APP_DEFAULT_PORT = 8080;
function normalizePlatformBaseUrl(raw) {
  const input = typeof raw === "string" ? raw.trim() : "";
  if (!input) throw new Error("\u5E73\u53F0\u7F51\u5173\u5730\u5740\u4E0D\u80FD\u4E3A\u7A7A");
  return parsePlatformBaseUrl(input).href.replace(/\/+$/, "");
}
function sanitizeDomainRoot(raw) {
  const trimmed = String(raw ?? "").trim().replace(/^https?:\/\//i, "").replace(/\/+$/, "").trim();
  if (trimmed && /[\s/?#]/.test(trimmed)) {
    throw new Error("\u5E94\u7528\u5185\u7F51\u6839\u57DF\u540D\u540E\u7F00\u683C\u5F0F\u65E0\u6548\uFF0C\u8BF7\u586B\u5199\u5982 apps.example.com");
  }
  return trimmed;
}
function validateAppDefaultPort(raw) {
  const num = typeof raw === "number" ? raw : Number(String(raw ?? "").trim());
  if (!Number.isInteger(num) || num < 1 || num > 65535) {
    throw new Error("\u5E94\u7528\u9ED8\u8BA4\u5BB9\u5668\u7AEF\u53E3\u5FC5\u987B\u4E3A 1 \u81F3 65535 \u7684\u6574\u6570");
  }
  return num;
}
function sanitizeWorkbenchName(raw, fallback = DEFAULT_WORKBENCH_NAME) {
  const normalized = String(raw ?? "").replace(/[\r\n\t]+/g, " ").trim();
  if (!normalized) return fallback;
  if (normalized.length > 64) {
    throw new Error("\u5DE5\u4F5C\u53F0\u540D\u79F0\u4E0D\u80FD\u8D85\u8FC7 64 \u4E2A\u5B57\u7B26");
  }
  return normalized;
}
var OpcConfigStore = class {
  constructor(home, initial = {}, fetcher = fetch) {
    this.home = home;
    this.fetcher = fetcher;
    this.filePath = join3(this.home, "opc", "platform-config.json");
    let platformBase = DEFAULT_PLATFORM_BASE;
    try {
      if (initial.platformBaseUrl?.trim()) platformBase = normalizePlatformBaseUrl(initial.platformBaseUrl);
    } catch {
      platformBase = DEFAULT_PLATFORM_BASE;
    }
    let domainRoot = "";
    try {
      if (initial.appDomainRoot?.trim()) domainRoot = sanitizeDomainRoot(initial.appDomainRoot);
    } catch {
      domainRoot = "";
    }
    let defaultPort = DEFAULT_APP_DEFAULT_PORT;
    try {
      if (initial.appDefaultPort !== void 0) defaultPort = validateAppDefaultPort(initial.appDefaultPort);
    } catch {
      defaultPort = DEFAULT_APP_DEFAULT_PORT;
    }
    let workbenchName = DEFAULT_WORKBENCH_NAME;
    try {
      if (initial.workbenchName?.trim()) workbenchName = sanitizeWorkbenchName(initial.workbenchName, DEFAULT_WORKBENCH_NAME);
    } catch {
      workbenchName = DEFAULT_WORKBENCH_NAME;
    }
    this.#defaultAppDomainRoot = domainRoot;
    this.#fallback = {
      platform_base: platformBase,
      app_domain_root: "",
      app_default_port: defaultPort,
      workbench_name: workbenchName
    };
    this.#current = { ...this.#fallback };
  }
  home;
  fetcher;
  filePath;
  #fallback;
  #defaultAppDomainRoot;
  #current;
  loadSync() {
    if (!existsSync(this.filePath)) {
      this.#current = { ...this.#fallback };
      return this.current;
    }
    try {
      const parsed = JSON.parse(readFileSync2(this.filePath, "utf8"));
      let platform_base = this.#fallback.platform_base;
      try {
        if (typeof parsed.platform_base === "string" && parsed.platform_base.trim()) {
          platform_base = normalizePlatformBaseUrl(parsed.platform_base);
        }
      } catch {
      }
      let app_domain_root = this.#fallback.app_domain_root;
      try {
        if (typeof parsed.app_domain_root === "string") {
          app_domain_root = sanitizeDomainRoot(parsed.app_domain_root);
        }
      } catch {
      }
      let app_default_port = this.#fallback.app_default_port;
      try {
        if (parsed.app_default_port !== void 0) {
          app_default_port = validateAppDefaultPort(parsed.app_default_port);
        }
      } catch {
      }
      let workbench_name = this.#fallback.workbench_name;
      try {
        if (typeof parsed.workbench_name === "string") {
          workbench_name = sanitizeWorkbenchName(parsed.workbench_name, this.#fallback.workbench_name);
        }
      } catch {
      }
      this.#current = { platform_base, app_domain_root, app_default_port, workbench_name };
    } catch {
      this.#current = { ...this.#fallback };
    }
    return this.current;
  }
  get current() {
    return { ...this.#current };
  }
  getPayload(livePlatformBase) {
    const platform_base = livePlatformBase?.trim() ? livePlatformBase.replace(/\/+$/, "") : this.#current.platform_base;
    return {
      platform_base,
      app_domain_root: this.#current.app_domain_root,
      app_default_port: this.#current.app_default_port,
      workbench_name: this.#current.workbench_name,
      default_platform_base: this.#fallback.platform_base,
      default_app_domain_root: this.#defaultAppDomainRoot,
      default_app_default_port: this.#fallback.app_default_port,
      default_workbench_name: this.#fallback.workbench_name,
      effective_app_domain_root: this.#current.app_domain_root || this.#defaultAppDomainRoot
    };
  }
  async persist(value) {
    const dir = join3(this.home, "opc");
    await mkdir2(dir, { recursive: true, mode: 448 });
    const temp = join3(dir, `platform-config-${randomUUID3()}.tmp`);
    await writeFile2(temp, `${JSON.stringify(value, null, 2)}
`, { mode: 384 });
    await rename2(temp, this.filePath);
  }
  async update(patch) {
    const prevBase = this.#current.platform_base;
    const nextBase = patch.platform_base !== void 0 ? normalizePlatformBaseUrl(patch.platform_base) : this.#current.platform_base;
    const nextDomainRoot = patch.app_domain_root !== void 0 ? sanitizeDomainRoot(patch.app_domain_root) : this.#current.app_domain_root;
    const nextDefaultPort = patch.app_default_port !== void 0 ? validateAppDefaultPort(patch.app_default_port) : this.#current.app_default_port;
    const nextWorkbenchName = patch.workbench_name !== void 0 ? sanitizeWorkbenchName(patch.workbench_name, this.#fallback.workbench_name) : this.#current.workbench_name;
    const next = {
      platform_base: nextBase,
      app_domain_root: nextDomainRoot,
      app_default_port: nextDefaultPort,
      workbench_name: nextWorkbenchName
    };
    await this.persist(next);
    this.#current = next;
    return {
      config: this.getPayload(),
      platform_base_changed: nextBase !== prevBase
    };
  }
  async reset() {
    return this.update({
      platform_base: this.#fallback.platform_base,
      app_domain_root: "",
      app_default_port: this.#fallback.app_default_port,
      workbench_name: this.#fallback.workbench_name
    });
  }
  async testConnection(rawUrl) {
    let url;
    try {
      url = parsePlatformBaseUrl(String(rawUrl ?? ""));
    } catch (error) {
      return {
        ok: false,
        error: error instanceof Error ? error.message : "\u670D\u52A1\u5730\u5740\u65E0\u6548"
      };
    }
    const started = performance.now();
    try {
      const response = await this.fetcher(url.href, {
        method: "GET",
        signal: AbortSignal.timeout(5e3),
        redirect: "manual"
      });
      const latency_ms = Math.max(0, Math.round(performance.now() - started));
      if (response.status < 500) {
        return { ok: true, status_code: response.status, latency_ms };
      }
      return {
        ok: false,
        status_code: response.status,
        latency_ms,
        error: `HTTP ${response.status}`
      };
    } catch (error) {
      const latency_ms = Math.max(0, Math.round(performance.now() - started));
      return {
        ok: false,
        latency_ms,
        error: error instanceof Error ? error.message : "\u65E0\u6CD5\u8FDE\u63A5\u5230\u670D\u52A1\u5668"
      };
    }
  }
};

// src/host/knowledge-preview-server.ts
import { randomBytes as randomBytes3, timingSafeEqual as timingSafeEqual2 } from "node:crypto";
import { createServer as createServer3 } from "node:http";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
function setCorsHeaders(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Range, Content-Type");
  res.setHeader("Access-Control-Expose-Headers", "Content-Length, Content-Range, Accept-Ranges, Content-Type, Content-Disposition");
}
var KnowledgePreviewServer = class {
  constructor(getBaseUrl, getToken) {
    this.getBaseUrl = getBaseUrl;
    this.getToken = getToken;
  }
  getBaseUrl;
  getToken;
  server;
  port = 0;
  secret = randomBytes3(24).toString("hex");
  startPromise;
  async ensureStarted() {
    if (this.server && this.port > 0) return this.port;
    if (!this.startPromise) {
      this.startPromise = new Promise((resolve2, reject) => {
        const srv = createServer3((req, res) => {
          void this.handle(req, res);
        });
        srv.on("error", reject);
        srv.listen(0, "127.0.0.1", () => {
          const addr = srv.address();
          if (addr && typeof addr === "object") {
            this.server = srv;
            this.port = addr.port;
            resolve2();
          } else {
            reject(new Error("Failed to bind preview server"));
          }
        });
      }).catch((err) => {
        this.startPromise = void 0;
        throw err;
      });
    }
    await this.startPromise;
    return this.port;
  }
  previewUrl(knowledgeId, tenantId) {
    const q = new URLSearchParams({ token: this.secret, id: knowledgeId });
    if (tenantId) q.set("tenant", tenantId);
    return `http://127.0.0.1:${this.port}/preview?${q.toString()}`;
  }
  fileProxyBaseUrl(knowledgeBaseId, tenantId) {
    const q = new URLSearchParams({ token: this.secret, kb_id: knowledgeBaseId });
    if (tenantId) q.set("tenant", tenantId);
    return `http://127.0.0.1:${this.port}/kb-file?${q.toString()}`;
  }
  verifyToken(candidate) {
    if (!candidate || candidate.length !== this.secret.length) return false;
    return timingSafeEqual2(Buffer.from(candidate), Buffer.from(this.secret));
  }
  async handle(req, res) {
    setCorsHeaders(res);
    if (req.method === "OPTIONS") {
      res.writeHead(204);
      res.end();
      return;
    }
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.writeHead(405);
      res.end();
      return;
    }
    const reqUrl = new URL(req.url ?? "/", "http://127.0.0.1");
    if (!this.verifyToken(reqUrl.searchParams.get("token"))) {
      res.writeHead(401);
      res.end("Unauthorized");
      return;
    }
    try {
      const base = this.getBaseUrl().replace(/\/+$/, "");
      const bearer = await this.getToken();
      const headers = { Authorization: `Bearer ${bearer}` };
      if (reqUrl.pathname === "/preview") {
        const id = reqUrl.searchParams.get("id")?.trim() ?? "";
        const tenant = reqUrl.searchParams.get("tenant")?.trim() ?? "";
        if (!id) {
          res.writeHead(400);
          res.end("Missing id");
          return;
        }
        const range = typeof req.headers.range === "string" ? req.headers.range : "";
        if (range) headers.Range = range;
        const upstreamUrl = `${base}/integration/v1/knowledge/${encodeURIComponent(id)}/preview${tenant ? `?tenant=${encodeURIComponent(tenant)}` : ""}`;
        await this.pipeUpstream(upstreamUrl, headers, res, req.method === "HEAD");
        return;
      }
      if (reqUrl.pathname === "/kb-file") {
        const kbId = reqUrl.searchParams.get("kb_id")?.trim() ?? "";
        const tenant = reqUrl.searchParams.get("tenant")?.trim() ?? "";
        const filePath = reqUrl.searchParams.get("file_path")?.trim() ?? "";
        if (!kbId || !filePath || filePath.includes("..")) {
          res.writeHead(400);
          res.end("Invalid file request");
          return;
        }
        const q = new URLSearchParams({ file_path: filePath });
        if (tenant) q.set("tenant", tenant);
        const upstreamUrl = `${base}/integration/v1/knowledge-bases/${encodeURIComponent(kbId)}/files?${q.toString()}`;
        await this.pipeUpstream(upstreamUrl, headers, res, req.method === "HEAD");
        return;
      }
      res.writeHead(404);
      res.end("Not found");
    } catch {
      if (!res.headersSent) res.writeHead(502);
      res.end("Upstream proxy error");
    }
  }
  async pipeUpstream(url, headers, res, headOnly) {
    const upstream = await fetch(url, { headers });
    const outHeaders = {};
    for (const key of ["content-type", "content-disposition", "content-length", "accept-ranges", "content-range", "cache-control"]) {
      const val = upstream.headers.get(key);
      if (val) outHeaders[key] = val;
    }
    res.writeHead(upstream.status, outHeaders);
    if (headOnly || !upstream.body) {
      res.end();
      return;
    }
    await pipeline(Readable.fromWeb(upstream.body), res);
  }
  async dispose() {
    const srv = this.server;
    this.server = void 0;
    this.port = 0;
    this.startPromise = void 0;
    if (!srv) return;
    await new Promise((resolve2) => srv.close(() => resolve2()));
  }
};

// src/host/remote-service.ts
var GUIDE_IMAGE_ALLOWLIST = /* @__PURE__ */ new Set([
  "11-knowledge-search.jpg",
  "12-knowledge-catalog.jpg",
  "14-skills.jpg",
  "15-mcp.jpg",
  "16-app-source.jpg",
  "19-app-analysis.jpg",
  "22-app-deploy-review.jpg",
  "25-app-login-page.jpg"
]);
var NPM_UPDATE_REGISTRIES = [
  "https://registry.npmmirror.com/dsh-plugin-opc/latest",
  "https://registry.npmjs.org/dsh-plugin-opc/latest"
];
function isNewerSemver(latest, current) {
  const parse2 = (raw) => {
    const cleaned = raw.trim().replace(/^v/i, "");
    const [core, pre = ""] = cleaned.split("-", 2);
    const parts = core.split(".").map((part) => Number.parseInt(part, 10));
    if (parts.length < 3 || parts.some((n) => !Number.isFinite(n) || n < 0)) return null;
    return { major: parts[0], minor: parts[1], patch: parts[2], pre };
  };
  const next = parse2(latest);
  const curr = parse2(current);
  if (!next || !curr) return false;
  if (next.major !== curr.major) return next.major > curr.major;
  if (next.minor !== curr.minor) return next.minor > curr.minor;
  if (next.patch !== curr.patch) return next.patch > curr.patch;
  if (!next.pre && curr.pre) return true;
  if (next.pre && !curr.pre) return false;
  return next.pre > curr.pre;
}
function isStableSemver(raw) {
  const cleaned = raw.trim().replace(/^v/i, "").split("+", 1)[0];
  return /^\d+\.\d+\.\d+$/.test(cleaned);
}
async function checkNpmPackageUpdate(currentVersion, fetchFn = fetch, registries = NPM_UPDATE_REGISTRIES) {
  const results = await Promise.allSettled(
    registries.map(async (url) => {
      const response = await fetchFn(url, {
        headers: { accept: "application/json" },
        signal: AbortSignal.timeout(4e3)
      });
      if (!response.ok) return "";
      const data = await response.json();
      return typeof data?.version === "string" ? data.version.trim() : "";
    })
  );
  let latestVersion = "";
  for (const item of results) {
    if (item.status !== "fulfilled" || !item.value || !isStableSemver(item.value)) continue;
    if (!latestVersion || isNewerSemver(item.value, latestVersion)) {
      latestVersion = item.value;
    }
  }
  if (!latestVersion) {
    return { currentVersion, latestVersion: "", hasUpdate: false };
  }
  return {
    currentVersion,
    latestVersion,
    hasUpdate: isNewerSemver(latestVersion, currentVersion)
  };
}
var execFileAsync = promisify(execFile);
var WIN32_FOLDER_PICKER_SCRIPT = [
  "[Console]::OutputEncoding = [System.Text.Encoding]::UTF8",
  "Add-Type -AssemblyName System.Windows.Forms",
  "$owner = New-Object System.Windows.Forms.Form",
  "$owner.TopMost = $true",
  "$dialog = New-Object System.Windows.Forms.FolderBrowserDialog",
  "$dialog.Description = '\u9009\u62E9\u5E94\u7528\u6E90\u7801\u76EE\u5F55'",
  "$dialog.ShowNewFolderButton = $false",
  "if ($dialog.ShowDialog($owner) -eq [System.Windows.Forms.DialogResult]::OK) { Write-Output $dialog.SelectedPath }",
  "$owner.Dispose()",
  "$dialog.Dispose()"
].join("; ");
async function pickSourceFolder(platform2 = process.platform, exec = execFileAsync) {
  if (platform2 === "darwin") {
    try {
      const { stdout } = await exec(
        "osascript",
        ["-e", 'POSIX path of (choose folder with prompt "\u9009\u62E9\u5E94\u7528\u6E90\u7801\u76EE\u5F55")'],
        { timeout: 12e4 }
      );
      const path = stdout.trim().replace(/\/+$/, "") || "/";
      return { path };
    } catch {
      return { cancelled: true };
    }
  }
  if (platform2 === "win32") {
    try {
      const { stdout } = await exec(
        "powershell.exe",
        ["-NoProfile", "-NonInteractive", "-STA", "-Command", WIN32_FOLDER_PICKER_SCRIPT],
        { timeout: 12e4, windowsHide: true }
      );
      const path = stdout.trim();
      return path ? { path } : { cancelled: true };
    } catch (error) {
      if (error?.code === "ENOENT") return { cancelled: true, unsupported: true };
      return { cancelled: true };
    }
  }
  return { cancelled: true, unsupported: true };
}
var _decideDebugInvocation_dec, _unmountMcpService_dec, _mountMcpService_dec, _invokeMcpTool_dec, _listMcpServices_dec, _openKnowledgeNative_dec, _getKnowledgePreviewInfo_dec, _readKnowledgeDocument_dec, _searchKnowledge_dec, _setPinnedKnowledgeScope_dec, _uninstallSkill_dec, _setSkillEnabled_dec, _installSkill_dec, _listSkillsCatalog_dec, _listKnowledgeBases_dec, _switchTenant_dec, _syncSession_dec, _logout_dec, _retryRestore_dec, _cancelLogin_dec, _startLoginEmbedded_dec, _startLogin_dec, _watchState_dec, _state_dec, _checkPluginUpdate_dec, _getGuideImage_dec, _opcConfigTest_dec, _opcConfigReset_dec, _opcConfigUpdate_dec, _opcConfigGet_dec, _appRollback_dec, _appDeleteVolumeBackup_dec, _appSaveVolumeBackupDownload_dec, _appVolumeBackupsList_dec, _appCreateVolumeBackup_dec, _appDeleteWithOptions_dec, _appDelete_dec, _appUpdateConfig_dec, _appRuntimeChange_dec, _appRuntimeStatus_dec, _appRecheck_dec, _appClearLocalCache_dec, _appSaveDownload_dec, _appDownload_dec, _appMetrics_dec, _appStorage_dec, _appDeploymentLogs_dec, _appLogs_dec, _appVersions_dec, _appUpdateAdmin_dec, _appSearchUsers_dec, _appDetails_dec, _appResources_dec, _appVerifyWithOptions_dec, _appVerify_dec, _appPublish_dec, _appConfirmDeployment_dec, _appHandoff_dec, _appSaveLocalArtifact_dec, _appLocalArtifact_dec, _appSaveConfigDraft_dec, _appConfigDraft_dec, _appCancelAnalysis_dec, _appCancelDeployment_dec, _appReopenDeployment_dec, _appReopenReview_dec, _appUndoSourceSync_dec, _appPrepareWithOptions_dec, _appPrepare_dec, _appAnalyzeWithOptions_dec, _appCheckSourceDrift_dec, _appAnalyzeWithMode_dec, _appAnalyze_dec, _appCreate_dec, _appCatalog_dec, _appModels_dec, _appPickSourceFolder_dec, _appOpcConfig_dec, _appCheckSlug_dec, _appJobByAnalysisSession_dec, _appJob_dec, _appList_dec, _a, _init;
var OpcRemoteService = class extends (_a = TypertRemoteService, _appList_dec = [Remote], _appJob_dec = [Remote], _appJobByAnalysisSession_dec = [Remote], _appCheckSlug_dec = [Remote], _appOpcConfig_dec = [Remote], _appPickSourceFolder_dec = [Remote], _appModels_dec = [Remote], _appCatalog_dec = [Remote], _appCreate_dec = [Remote], _appAnalyze_dec = [Remote], _appAnalyzeWithMode_dec = [Remote], _appCheckSourceDrift_dec = [Remote], _appAnalyzeWithOptions_dec = [Remote], _appPrepare_dec = [Remote], _appPrepareWithOptions_dec = [Remote], _appUndoSourceSync_dec = [Remote], _appReopenReview_dec = [Remote], _appReopenDeployment_dec = [Remote], _appCancelDeployment_dec = [Remote], _appCancelAnalysis_dec = [Remote], _appConfigDraft_dec = [Remote], _appSaveConfigDraft_dec = [Remote], _appLocalArtifact_dec = [Remote], _appSaveLocalArtifact_dec = [Remote], _appHandoff_dec = [Remote], _appConfirmDeployment_dec = [Remote], _appPublish_dec = [Remote], _appVerify_dec = [Remote], _appVerifyWithOptions_dec = [Remote], _appResources_dec = [Remote], _appDetails_dec = [Remote], _appSearchUsers_dec = [Remote], _appUpdateAdmin_dec = [Remote], _appVersions_dec = [Remote], _appLogs_dec = [Remote], _appDeploymentLogs_dec = [Remote], _appStorage_dec = [Remote], _appMetrics_dec = [Remote], _appDownload_dec = [Remote], _appSaveDownload_dec = [Remote], _appClearLocalCache_dec = [Remote], _appRecheck_dec = [Remote], _appRuntimeStatus_dec = [Remote], _appRuntimeChange_dec = [Remote], _appUpdateConfig_dec = [Remote], _appDelete_dec = [Remote], _appDeleteWithOptions_dec = [Remote], _appCreateVolumeBackup_dec = [Remote], _appVolumeBackupsList_dec = [Remote], _appSaveVolumeBackupDownload_dec = [Remote], _appDeleteVolumeBackup_dec = [Remote], _appRollback_dec = [Remote], _opcConfigGet_dec = [Remote], _opcConfigUpdate_dec = [Remote], _opcConfigReset_dec = [Remote], _opcConfigTest_dec = [Remote], _getGuideImage_dec = [Remote], _checkPluginUpdate_dec = [Remote], _state_dec = [Remote], _watchState_dec = [Remote({ mode: "stream" })], _startLogin_dec = [Remote], _startLoginEmbedded_dec = [Remote], _cancelLogin_dec = [Remote], _retryRestore_dec = [Remote], _logout_dec = [Remote], _syncSession_dec = [Remote], _switchTenant_dec = [Remote], _listKnowledgeBases_dec = [Remote], _listSkillsCatalog_dec = [Remote], _installSkill_dec = [Remote], _setSkillEnabled_dec = [Remote], _uninstallSkill_dec = [Remote], _setPinnedKnowledgeScope_dec = [Remote], _searchKnowledge_dec = [Remote], _readKnowledgeDocument_dec = [Remote], _getKnowledgePreviewInfo_dec = [Remote], _openKnowledgeNative_dec = [Remote], _listMcpServices_dec = [Remote], _invokeMcpTool_dec = [Remote], _mountMcpService_dec = [Remote], _unmountMcpService_dec = [Remote], _decideDebugInvocation_dec = [Remote], _a) {
  constructor(ctx, options) {
    super(ctx, "opc");
    __runInitializers(_init, 5, this);
    __publicField(this, "pendingApprovals", /* @__PURE__ */ new Map());
    __publicField(this, "mounts");
    __publicField(this, "manager");
    __publicField(this, "core");
    __publicField(this, "delivery");
    __publicField(this, "configStore");
    __publicField(this, "host");
    __publicField(this, "previewServer");
    __publicField(this, "getEnterpriseDefaultModel");
    __publicField(this, "requireLogin");
    __publicField(this, "requestApproval", async () => {
      return "allowed-once";
    });
    const { core, delivery, configStore, getEnterpriseDefaultModel, requireLogin } = options;
    this.host = ctx;
    this.core = core;
    this.delivery = delivery;
    this.getEnterpriseDefaultModel = getEnterpriseDefaultModel;
    this.requireLogin = requireLogin === true;
    this.previewServer = new KnowledgePreviewServer(() => this.core.auth.http.base.href, () => this.core.auth.token());
    ctx.effect(() => () => {
      void this.previewServer.dispose();
    });
    this.configStore = configStore ?? new OpcConfigStore(delivery.home, {
      platformBaseUrl: core.auth.http.base.href,
      ...delivery.getOptions()
    });
    ctx.inject(["mcpManager"], (child) => {
      const manager = child.mcpManager;
      const mounts = new ManagedMcpMounts(core, (name2, entry) => manager.register(name2, entry), this.requestApproval, { autoMount: false });
      this.manager = manager;
      this.mounts = mounts;
      core.emit("change");
      child.on("mcp-manager/status", () => {
        core.emit("change");
      });
      child.effect(() => () => {
        this.manager = void 0;
        this.mounts = void 0;
        mounts.dispose();
        core.emit("change");
      });
    });
  }
  async appList(expectedContextId) {
    return JSON.stringify(await this.delivery.list(expectedContextId));
  }
  async appJob(id, expectedContextId) {
    return JSON.stringify(await this.delivery.getJob(id, expectedContextId));
  }
  async appJobByAnalysisSession(sessionId, expectedContextId) {
    return JSON.stringify(await this.delivery.getJobByAnalysisSession(sessionId, expectedContextId));
  }
  async appCheckSlug(slug, expectedContextId) {
    return JSON.stringify(await this.delivery.checkSlug(slug, expectedContextId));
  }
  async appOpcConfig(expectedContextId) {
    return JSON.stringify(await this.delivery.opcConfig(expectedContextId));
  }
  async appPickSourceFolder(expectedContextId) {
    this.core.auth.contexts.captureApplication(expectedContextId);
    return JSON.stringify(await pickSourceFolder());
  }
  async appModels(expectedContextId) {
    const scope = this.core.auth.contexts.captureApplication(expectedContextId);
    const defaultModel = this.getEnterpriseDefaultModel?.();
    const groups = await Promise.all(this.host.llm.listProviders().map(async (provider) => {
      const models = await this.host.llm.listModels(provider.id).catch(() => []);
      const entries = await Promise.all(models.map(async (model) => {
        const resolved = await this.host.llm.resolveModelInfo(provider.id, model.id, scope.signal).catch(() => void 0);
        return {
          id: model.id,
          name: model.name,
          ...defaultModel?.provider === provider.id && defaultModel.model === model.id ? { is_default: true } : {},
          reasoning: resolved?.reasoning
        };
      }));
      return { id: provider.id, name: provider.name, models: entries };
    }));
    scope.assertCurrent();
    return JSON.stringify(groups.filter((group) => group.models.length));
  }
  async appCatalog(expectedContextId) {
    return JSON.stringify(await this.delivery.platform("/", expectedContextId));
  }
  async appCreate(inputJson, sessionId, expectedContextId) {
    return JSON.stringify(await this.delivery.create(JSON.parse(inputJson), sessionId, expectedContextId));
  }
  async appAnalyze(id, feedback, sessionId, expectedContextId) {
    return JSON.stringify(await this.delivery.startAnalysis(id, feedback, expectedContextId, sessionId));
  }
  async appAnalyzeWithMode(id, feedback, sessionId, mode, expectedContextId) {
    const parsedMode = mode === "resume" ? "resume" : mode === "repair" ? "repair" : "analysis";
    return JSON.stringify(await this.delivery.startAnalysis(id, feedback, expectedContextId, sessionId, { mode: parsedMode }));
  }
  async appCheckSourceDrift(id, expectedContextId) {
    return JSON.stringify(await this.delivery.checkSourceDrift(id, expectedContextId));
  }
  async appAnalyzeWithOptions(id, feedback, sessionId, optionsJson, expectedContextId) {
    const parsed = optionsJson ? JSON.parse(optionsJson) : {};
    const mode = parsed?.mode === "resume" ? "resume" : parsed?.mode === "repair" ? "repair" : "analysis";
    const sourceSyncStrategy = parsed?.sourceSyncStrategy === "refresh" || parsed?.sourceSyncStrategy === "snapshot_only" ? parsed.sourceSyncStrategy : void 0;
    return JSON.stringify(await this.delivery.startAnalysis(id, feedback, expectedContextId, sessionId, { mode, sourceSyncStrategy }));
  }
  async appPrepare(id, proposalHash, expectedContextId) {
    return JSON.stringify(await this.delivery.prepare(id, proposalHash, expectedContextId));
  }
  async appPrepareWithOptions(id, proposalHash, optionsJson, expectedContextId) {
    const options = optionsJson ? JSON.parse(optionsJson) : void 0;
    return JSON.stringify(await this.delivery.prepare(id, proposalHash, expectedContextId, options));
  }
  async appUndoSourceSync(id, optionsJson, expectedContextId) {
    const options = optionsJson ? JSON.parse(optionsJson) : void 0;
    return JSON.stringify(await this.delivery.undoSourceSync(id, expectedContextId, options));
  }
  async appReopenReview(id, expectedContextId) {
    return JSON.stringify(await this.delivery.reopenReview(id, expectedContextId));
  }
  async appReopenDeployment(id, expectedContextId) {
    return JSON.stringify(await this.delivery.reopenDeployment(id, expectedContextId));
  }
  async appCancelDeployment(id, requestId, expectedContextId) {
    return JSON.stringify(await this.delivery.cancelDeployment(id, requestId, expectedContextId));
  }
  async appCancelAnalysis(id, expectedContextId) {
    await this.delivery.cancelAnalysis(id, expectedContextId);
  }
  async appConfigDraft(id, expectedContextId) {
    return JSON.stringify(await this.delivery.configDraft(id, expectedContextId));
  }
  async appSaveConfigDraft(id, body, expectedContextId) {
    await this.delivery.saveConfigDraft(id, JSON.parse(body), expectedContextId);
  }
  async appLocalArtifact(id, filename, expectedContextId) {
    return JSON.stringify(await this.delivery.localArtifact(id, filename, expectedContextId));
  }
  async appSaveLocalArtifact(id, filename, expectedContextId) {
    return JSON.stringify(await this.delivery.saveLocalArtifact(id, filename, expectedContextId));
  }
  async appHandoff(id, expectedContextId) {
    return JSON.stringify(await this.delivery.handoff(id, expectedContextId));
  }
  async appConfirmDeployment(id, inputJson, expectedContextId) {
    return JSON.stringify(await this.delivery.confirmDeployment(id, JSON.parse(inputJson), expectedContextId));
  }
  async appPublish(id, confirmationJson, expectedContextId) {
    return JSON.stringify(await this.delivery.publish(id, JSON.parse(confirmationJson), expectedContextId));
  }
  async appVerify(id, expectedContextId) {
    return JSON.stringify(await this.delivery.verify(id, expectedContextId));
  }
  async appVerifyWithOptions(id, optionsJson, expectedContextId) {
    return JSON.stringify(await this.delivery.verify(id, expectedContextId, optionsJson ? JSON.parse(optionsJson) : void 0));
  }
  async appResources(expectedContextId) {
    return JSON.stringify(await this.delivery.platform("/resources", expectedContextId));
  }
  async appDetails(slug, expectedContextId) {
    if (!/^[a-z][a-z0-9-]{2,39}$/.test(slug)) throw new OpcError("INVALID_APP_SLUG");
    const detail = await this.delivery.platform("/" + slug, expectedContextId);
    return JSON.stringify({
      id: detail.id,
      name: detail.name,
      slug: detail.slug ?? slug,
      description: detail.description ?? "",
      language: detail.language,
      runtime_version: detail.runtime_version,
      dockerfile_content: detail.dockerfile_content,
      app_url: detail.app_url,
      container_port: detail.container_port,
      status: detail.status,
      current_version: detail.current_version,
      app_config: detail.app_config ?? [],
      resource_ids: detail.resource_ids ?? [],
      storage_mounts: detail.storage_mounts ?? [],
      config_fingerprint: detail.config_fingerprint,
      build_log: detail.build_log,
      error_message: detail.error_message,
      created_by: detail.created_by,
      created_at: detail.created_at,
      updated_at: detail.updated_at,
      can_manage: detail.can_manage,
      can_delete: detail.can_delete,
      can_manage_admins: detail.can_manage_admins,
      ...Array.isArray(detail.admins) ? { admins: detail.admins } : {}
    });
  }
  async appSearchUsers(keyword, expectedContextId) {
    return JSON.stringify(await this.delivery.searchAppUsers(keyword, expectedContextId));
  }
  async appUpdateAdmin(slug, payloadJson, expectedContextId) {
    return JSON.stringify(await this.delivery.updateAppAdmin(slug, JSON.parse(payloadJson), expectedContextId));
  }
  async appVersions(slug, expectedContextId) {
    return JSON.stringify(await this.delivery.versions(slug, expectedContextId));
  }
  async appLogs(slug, expectedContextId) {
    return JSON.stringify(await this.delivery.logs(slug, expectedContextId));
  }
  async appDeploymentLogs(id, expectedContextId) {
    return JSON.stringify(await this.delivery.deploymentLogs(id, expectedContextId));
  }
  async appStorage(slug, expectedContextId) {
    return JSON.stringify(await this.delivery.storage(slug, expectedContextId));
  }
  async appMetrics(slug, expectedContextId) {
    return JSON.stringify(await this.delivery.metrics(slug, expectedContextId));
  }
  async appDownload(slug, selectionJson, expectedContextId) {
    return JSON.stringify(await this.delivery.download(slug, JSON.parse(selectionJson), expectedContextId));
  }
  async appSaveDownload(slug, selectionJson, expectedContextId) {
    return JSON.stringify(await this.delivery.saveDownload(slug, JSON.parse(selectionJson), expectedContextId));
  }
  async appClearLocalCache() {
    return JSON.stringify(await this.delivery.clearLocalCache());
  }
  async appRecheck(slug, expectedContextId) {
    return JSON.stringify(await this.delivery.recheck(slug, expectedContextId));
  }
  async appRuntimeStatus(slug, expectedContextId) {
    return JSON.stringify(await this.delivery.runtimeManagement(slug, expectedContextId));
  }
  async appRuntimeChange(slug, commandJson, expectedContextId) {
    return JSON.stringify(await this.delivery.runtimeManagement(slug, expectedContextId, JSON.parse(commandJson)));
  }
  async appUpdateConfig(slug, bodyJson, expectedContextId) {
    return JSON.stringify(await this.delivery.updateConfig(slug, JSON.parse(bodyJson), expectedContextId));
  }
  async appDelete(slug, purgeVolumes, expectedContextId) {
    return JSON.stringify(await this.delivery.deleteApp(slug, purgeVolumes, expectedContextId));
  }
  async appDeleteWithOptions(slug, optionsJson, expectedContextId) {
    return JSON.stringify(await this.delivery.deleteApp(slug, JSON.parse(optionsJson), expectedContextId));
  }
  async appCreateVolumeBackup(slug, expectedContextId) {
    return JSON.stringify(await this.delivery.createVolumeBackup(slug, expectedContextId));
  }
  async appVolumeBackupsList(expectedContextId) {
    return JSON.stringify(await this.delivery.listVolumeBackups(expectedContextId));
  }
  async appSaveVolumeBackupDownload(id, filename, expectedContextId) {
    return JSON.stringify(await this.delivery.saveVolumeBackupDownload(id, filename, expectedContextId));
  }
  async appDeleteVolumeBackup(id, expectedContextId) {
    return JSON.stringify(await this.delivery.deleteVolumeBackup(id, expectedContextId));
  }
  async appRollback(slug, payloadJson, expectedContextId) {
    const parsed = JSON.parse(payloadJson);
    return JSON.stringify(await this.delivery.rollback(slug, Number(parsed.targetVersion ?? parsed.target_version ?? 0), String(parsed.reason ?? ""), expectedContextId));
  }
  async applyConfigChange(result) {
    const { config, platform_base_changed } = result;
    await this.core.auth.setPlatformBase(config.platform_base);
    this.delivery.updateOptions({
      appDomainRoot: config.effective_app_domain_root,
      appDefaultPort: config.app_default_port
    });
    if (platform_base_changed) this.core.emit("skills-changed");
    this.core.emit("change");
    return JSON.stringify({ ...config, platform_base_changed });
  }
  async opcConfigGet() {
    return JSON.stringify(this.configStore.getPayload(this.core.auth.http.base.href));
  }
  async opcConfigUpdate(payloadJson) {
    const parsed = JSON.parse(payloadJson);
    return this.applyConfigChange(await this.configStore.update({
      platform_base: parsed.platform_base,
      app_domain_root: parsed.app_domain_root,
      app_default_port: parsed.app_default_port,
      workbench_name: parsed.workbench_name
    }));
  }
  async opcConfigReset() {
    return this.applyConfigChange(await this.configStore.reset());
  }
  async opcConfigTest(url) {
    return JSON.stringify(await this.configStore.testConnection(url));
  }
  async getGuideImage(imageName) {
    if (!GUIDE_IMAGE_ALLOWLIST.has(imageName)) return "";
    const fromSrc = fileURLToPath(new URL(`../../docs/images/workbench/${imageName}`, import.meta.url));
    const fromLib = fileURLToPath(new URL(`../docs/images/workbench/${imageName}`, import.meta.url));
    const target = import.meta.url.endsWith("/lib/index.js") ? fromLib : fromSrc;
    try {
      const data = await readFile2(target);
      return `data:image/jpeg;base64,${data.toString("base64")}`;
    } catch {
      return "";
    }
  }
  async checkPluginUpdate() {
    const fromSrc = fileURLToPath(new URL("../../package.json", import.meta.url));
    const fromLib = fileURLToPath(new URL("../package.json", import.meta.url));
    const candidates = import.meta.url.includes("/lib/") ? [fromLib, fromSrc] : [fromSrc, fromLib];
    let currentVersion = "";
    for (const target of candidates) {
      try {
        const pkg = JSON.parse(await readFile2(target, "utf8"));
        currentVersion = typeof pkg.version === "string" ? pkg.version.trim() : "";
        if (currentVersion) break;
      } catch {
      }
    }
    if (!currentVersion) return JSON.stringify({ currentVersion: "", latestVersion: "", hasUpdate: false });
    return JSON.stringify(await checkNpmPackageUpdate(currentVersion));
  }
  async state() {
    const state = this.core.auth.state;
    const mounted = this.mounts?.list() ?? [];
    const cfg = this.configStore.getPayload(this.core.auth.http.base.href);
    return JSON.stringify({ ...state, requireLogin: this.requireLogin, knowledgeMentionScopeVersion: 1, mountAvailable: !!this.mounts, mcpConnections: Object.fromEntries(mounted.map((id) => {
      const status = this.manager?.list().find((item) => item.name === mcpMountName(id))?.status;
      return [id, { state: status?.state ?? "connecting", toolCount: status?.state === "connected" ? status.toolCount : 0 }];
    })), pinnedScopes: this.core.scopes.pins(), pinnedScopeDetails: this.core.scopes.pinDetails(), mountedServices: mounted, approvals: [...this.pendingApprovals].map(([id, pending]) => ({ id, contextId: pending.contextId, serviceName: this.core.resolveMcpServiceName(pending.prompt.serviceId) ?? pending.prompt.serviceId, ...pending.prompt })), opcConfig: { platformBaseUrl: cfg.platform_base, appDomainRoot: cfg.effective_app_domain_root, rawAppDomainRoot: cfg.app_domain_root, defaultPort: cfg.app_default_port, workbenchName: cfg.workbench_name }, context: state.context ? { ...state.context, contextId: contextId(state.context), applicationContextId: this.core.auth.contexts.applicationContextId, epoch: this.core.auth.contexts.epoch } : null });
  }
  async *watchState(signal) {
    let wake, dirty = true;
    const changed = () => {
      dirty = true;
      wake?.();
    };
    this.core.on("change", changed);
    signal.addEventListener("abort", changed);
    try {
      while (!signal.aborted) {
        if (dirty) {
          dirty = false;
          yield await this.state();
        }
        if (!dirty && !signal.aborted) await new Promise((resolve2) => {
          wake = resolve2;
        });
      }
    } finally {
      this.core.off("change", changed);
      signal.removeEventListener("abort", changed);
    }
  }
  async startLogin() {
    return JSON.stringify(await this.core.auth.startLogin());
  }
  async startLoginEmbedded() {
    return JSON.stringify(await this.core.auth.startLogin({ openExternal: false }));
  }
  async cancelLogin() {
    this.core.auth.cancelLogin();
  }
  async retryRestore() {
    await this.core.auth.retryRestore();
  }
  async logout() {
    await this.core.auth.logout();
  }
  async syncSession() {
    await this.core.auth.syncSession();
  }
  async switchTenant(tenantId) {
    this.core.auth.switchTenant(tenantId);
  }
  async listKnowledgeBases(q) {
    return JSON.stringify(await this.core.knowledgeDirectory(q));
  }
  async listSkillsCatalog(q) {
    const captured = this.core.auth.contexts.capture();
    const items = await this.core.catalog("skills", q);
    const installed = await this.core.installer.listAll(captured.context);
    captured.assertCurrent();
    return JSON.stringify(items.map((item) => ({ ...item, installed: installed.find((record2) => record2.catalog_id === item.catalog_id && record2.tenant_id === item.tenant_id) ?? null })));
  }
  async installSkill(catalogId, expectedSha256, expectedContextId, tenantId) {
    await this.core.install({ catalogId, expectedSha256, contextId: expectedContextId, tenantId: tenantId || void 0 });
  }
  async setSkillEnabled(catalogId, enabled, expectedContextId, tenantId) {
    const captured = this.core.auth.contexts.capture(expectedContextId);
    const tenant = tenantId || captured.context.tenant;
    if (!captured.context.spaces.includes(tenant)) throw new OpcError("SPACE_FORBIDDEN");
    if (enabled) await this.core.authz.catalog(tenant, catalogId);
    captured.assertCurrent();
    await this.core.installer.setEnabled(captured.context, catalogId, enabled, captured.assertCurrent, tenant);
    this.core.emit("skills-changed");
  }
  async uninstallSkill(catalogId, expectedContextId, tenantId) {
    const captured = this.core.auth.contexts.capture(expectedContextId);
    const tenant = tenantId || captured.context.tenant;
    if (!captured.context.spaces.includes(tenant)) throw new OpcError("SPACE_FORBIDDEN");
    await this.core.installer.remove(captured.context, catalogId, tenant);
    this.core.emit("skills-changed");
  }
  async setPinnedKnowledgeScope(sessionId, knowledgeBaseId, expectedContextId, tenantId) {
    const captured = this.core.auth.contexts.capture(expectedContextId);
    const tenant = tenantId || captured.context.tenant;
    if (knowledgeBaseId) {
      if (!captured.context.spaces.includes(tenant)) throw new OpcError("SPACE_FORBIDDEN");
      const available = await this.core.catalog("knowledge-bases");
      captured.assertCurrent();
      if (!available.some((item) => item.knowledge_base_id === knowledgeBaseId && item.tenant_id === tenant && item.availability === "available")) throw new OpcError("RESOURCE_NOT_ACCESSIBLE");
    }
    this.core.scopes.pin(sessionId, knowledgeBaseId ? { tenantId: tenant, knowledgeBaseId, contextId: expectedContextId } : null);
    this.core.emit("change");
  }
  async searchKnowledge(sessionId, query, knowledgeBaseId, expectedContextId, tenantId) {
    const captured = this.core.auth.contexts.capture(expectedContextId);
    const session = `preview:${sessionId}`;
    const tenant = tenantId || captured.context.tenant;
    this.core.scopes.pin(session, knowledgeBaseId ? { tenantId: tenant, knowledgeBaseId, contextId: expectedContextId } : null);
    this.core.scopes.begin(session, "preview");
    return JSON.stringify(await this.core.search(session, "preview", query, knowledgeBaseId ? tenant : void 0, knowledgeBaseId || void 0));
  }
  async readKnowledgeDocument(sessionId, knowledgeId, expectedContextId, tenantId) {
    this.core.auth.contexts.capture(expectedContextId);
    return JSON.stringify(await this.core.read(`preview:${sessionId}`, "preview", knowledgeId, tenantId || void 0));
  }
  async getKnowledgePreviewInfo(sessionId, knowledgeId, expectedContextId, tenantId) {
    this.core.auth.contexts.capture(expectedContextId);
    const result = await this.core.read(`preview:${sessionId}`, "preview", knowledgeId, tenantId || void 0);
    const data = result.data ?? {};
    const resolvedTenant = String(result.tenant_id ?? tenantId ?? "");
    const kbId = String(data.knowledge_base_id ?? "");
    const title = String(data.title ?? data.file_name ?? knowledgeId);
    const filename = String(data.file_name ?? title);
    const ext = String(data.file_type ?? "").replace(/^\./, "").toLowerCase();
    await this.previewServer.ensureStarted();
    return JSON.stringify({
      knowledgeId,
      knowledgeBaseId: kbId,
      tenantId: resolvedTenant,
      title,
      filename,
      ext,
      content: typeof data.content === "string" ? data.content : "",
      previewUrl: this.previewServer.previewUrl(knowledgeId, resolvedTenant),
      fileProxyBaseUrl: kbId ? this.previewServer.fileProxyBaseUrl(kbId, resolvedTenant) : ""
    });
  }
  async openKnowledgeNative(sessionId, knowledgeId, expectedContextId, tenantId) {
    const captured = this.core.auth.contexts.capture(expectedContextId);
    const result = await this.core.read(`preview:${sessionId}`, "preview", knowledgeId, tenantId || void 0);
    const resolvedTenant = String(result.tenant_id ?? tenantId ?? "");
    const token = await this.core.auth.token();
    captured.assertCurrent();
    const base = this.core.auth.http.base.href.replace(/\/+$/, "");
    const url = `${base}/integration/v1/knowledge/${encodeURIComponent(knowledgeId)}/preview${resolvedTenant ? `?tenant=${encodeURIComponent(resolvedTenant)}` : ""}`;
    const resp = await fetch(url, { headers: { Authorization: `Bearer ${token}` }, signal: captured.signal });
    if (!resp.ok) throw new OpcError("KNOWLEDGE_CONTENT_UNAVAILABLE", `\u65E0\u6CD5\u4E0B\u8F7D\u539F\u6587\u4EF6\uFF08HTTP ${resp.status}\uFF09`);
    const bytes = Buffer.from(await resp.arrayBuffer());
    const rawName = result.data?.file_name || result.data?.title || `${knowledgeId}.${result.data?.file_type || "bin"}`;
    const safeName = basename(rawName).replace(/[\\/:*?"<>|]/g, "_") || `${knowledgeId}.bin`;
    const safeId2 = knowledgeId.replace(/[^a-zA-Z0-9_-]/g, "_");
    const dir = join4(tmpdir(), "opc-knowledge-preview", safeId2);
    await mkdir3(dir, { recursive: true });
    const filePath = join4(dir, safeName);
    await writeFile3(filePath, bytes);
    await open(filePath);
    return JSON.stringify({ opened: true, path: filePath });
  }
  async listMcpServices() {
    return JSON.stringify(await this.core.listMcpServices());
  }
  async invokeMcpTool(serviceId, toolName, argumentsJson, expectedContextId, tenantId) {
    this.core.auth.contexts.capture(expectedContextId);
    const args = JSON.parse(argumentsJson);
    if (!args || typeof args !== "object" || Array.isArray(args)) throw new OpcError("INVALID_ARGUMENTS");
    const result = await this.core.mcp.invoke({ serviceId, toolName, arguments: args, contextId: expectedContextId, tenantId: tenantId || void 0 }, this.requestApproval);
    return JSON.stringify(result ?? null);
  }
  async mountMcpService(serviceId, expectedContextId, tenantId) {
    if (!this.mounts) throw new OpcError("MCP_MOUNT_UNAVAILABLE");
    await this.mounts.mount(serviceId, expectedContextId, tenantId || void 0);
  }
  async unmountMcpService(serviceId, expectedContextId) {
    this.core.auth.contexts.capture(expectedContextId);
    this.mounts?.unmountByUser(serviceId);
  }
  async decideDebugInvocation(id, allowed, expectedContextId) {
    this.core.auth.contexts.capture(expectedContextId);
    const pending = this.pendingApprovals.get(id);
    if (!pending || pending.contextId !== expectedContextId) throw new OpcError("CONTEXT_CHANGED");
    pending.resolve(allowed ? "allowed-once" : "rejected");
  }
};
_init = __decoratorStart(_a);
__decorateElement(_init, 1, "appList", _appList_dec, OpcRemoteService);
__decorateElement(_init, 1, "appJob", _appJob_dec, OpcRemoteService);
__decorateElement(_init, 1, "appJobByAnalysisSession", _appJobByAnalysisSession_dec, OpcRemoteService);
__decorateElement(_init, 1, "appCheckSlug", _appCheckSlug_dec, OpcRemoteService);
__decorateElement(_init, 1, "appOpcConfig", _appOpcConfig_dec, OpcRemoteService);
__decorateElement(_init, 1, "appPickSourceFolder", _appPickSourceFolder_dec, OpcRemoteService);
__decorateElement(_init, 1, "appModels", _appModels_dec, OpcRemoteService);
__decorateElement(_init, 1, "appCatalog", _appCatalog_dec, OpcRemoteService);
__decorateElement(_init, 1, "appCreate", _appCreate_dec, OpcRemoteService);
__decorateElement(_init, 1, "appAnalyze", _appAnalyze_dec, OpcRemoteService);
__decorateElement(_init, 1, "appAnalyzeWithMode", _appAnalyzeWithMode_dec, OpcRemoteService);
__decorateElement(_init, 1, "appCheckSourceDrift", _appCheckSourceDrift_dec, OpcRemoteService);
__decorateElement(_init, 1, "appAnalyzeWithOptions", _appAnalyzeWithOptions_dec, OpcRemoteService);
__decorateElement(_init, 1, "appPrepare", _appPrepare_dec, OpcRemoteService);
__decorateElement(_init, 1, "appPrepareWithOptions", _appPrepareWithOptions_dec, OpcRemoteService);
__decorateElement(_init, 1, "appUndoSourceSync", _appUndoSourceSync_dec, OpcRemoteService);
__decorateElement(_init, 1, "appReopenReview", _appReopenReview_dec, OpcRemoteService);
__decorateElement(_init, 1, "appReopenDeployment", _appReopenDeployment_dec, OpcRemoteService);
__decorateElement(_init, 1, "appCancelDeployment", _appCancelDeployment_dec, OpcRemoteService);
__decorateElement(_init, 1, "appCancelAnalysis", _appCancelAnalysis_dec, OpcRemoteService);
__decorateElement(_init, 1, "appConfigDraft", _appConfigDraft_dec, OpcRemoteService);
__decorateElement(_init, 1, "appSaveConfigDraft", _appSaveConfigDraft_dec, OpcRemoteService);
__decorateElement(_init, 1, "appLocalArtifact", _appLocalArtifact_dec, OpcRemoteService);
__decorateElement(_init, 1, "appSaveLocalArtifact", _appSaveLocalArtifact_dec, OpcRemoteService);
__decorateElement(_init, 1, "appHandoff", _appHandoff_dec, OpcRemoteService);
__decorateElement(_init, 1, "appConfirmDeployment", _appConfirmDeployment_dec, OpcRemoteService);
__decorateElement(_init, 1, "appPublish", _appPublish_dec, OpcRemoteService);
__decorateElement(_init, 1, "appVerify", _appVerify_dec, OpcRemoteService);
__decorateElement(_init, 1, "appVerifyWithOptions", _appVerifyWithOptions_dec, OpcRemoteService);
__decorateElement(_init, 1, "appResources", _appResources_dec, OpcRemoteService);
__decorateElement(_init, 1, "appDetails", _appDetails_dec, OpcRemoteService);
__decorateElement(_init, 1, "appSearchUsers", _appSearchUsers_dec, OpcRemoteService);
__decorateElement(_init, 1, "appUpdateAdmin", _appUpdateAdmin_dec, OpcRemoteService);
__decorateElement(_init, 1, "appVersions", _appVersions_dec, OpcRemoteService);
__decorateElement(_init, 1, "appLogs", _appLogs_dec, OpcRemoteService);
__decorateElement(_init, 1, "appDeploymentLogs", _appDeploymentLogs_dec, OpcRemoteService);
__decorateElement(_init, 1, "appStorage", _appStorage_dec, OpcRemoteService);
__decorateElement(_init, 1, "appMetrics", _appMetrics_dec, OpcRemoteService);
__decorateElement(_init, 1, "appDownload", _appDownload_dec, OpcRemoteService);
__decorateElement(_init, 1, "appSaveDownload", _appSaveDownload_dec, OpcRemoteService);
__decorateElement(_init, 1, "appClearLocalCache", _appClearLocalCache_dec, OpcRemoteService);
__decorateElement(_init, 1, "appRecheck", _appRecheck_dec, OpcRemoteService);
__decorateElement(_init, 1, "appRuntimeStatus", _appRuntimeStatus_dec, OpcRemoteService);
__decorateElement(_init, 1, "appRuntimeChange", _appRuntimeChange_dec, OpcRemoteService);
__decorateElement(_init, 1, "appUpdateConfig", _appUpdateConfig_dec, OpcRemoteService);
__decorateElement(_init, 1, "appDelete", _appDelete_dec, OpcRemoteService);
__decorateElement(_init, 1, "appDeleteWithOptions", _appDeleteWithOptions_dec, OpcRemoteService);
__decorateElement(_init, 1, "appCreateVolumeBackup", _appCreateVolumeBackup_dec, OpcRemoteService);
__decorateElement(_init, 1, "appVolumeBackupsList", _appVolumeBackupsList_dec, OpcRemoteService);
__decorateElement(_init, 1, "appSaveVolumeBackupDownload", _appSaveVolumeBackupDownload_dec, OpcRemoteService);
__decorateElement(_init, 1, "appDeleteVolumeBackup", _appDeleteVolumeBackup_dec, OpcRemoteService);
__decorateElement(_init, 1, "appRollback", _appRollback_dec, OpcRemoteService);
__decorateElement(_init, 1, "opcConfigGet", _opcConfigGet_dec, OpcRemoteService);
__decorateElement(_init, 1, "opcConfigUpdate", _opcConfigUpdate_dec, OpcRemoteService);
__decorateElement(_init, 1, "opcConfigReset", _opcConfigReset_dec, OpcRemoteService);
__decorateElement(_init, 1, "opcConfigTest", _opcConfigTest_dec, OpcRemoteService);
__decorateElement(_init, 1, "getGuideImage", _getGuideImage_dec, OpcRemoteService);
__decorateElement(_init, 1, "checkPluginUpdate", _checkPluginUpdate_dec, OpcRemoteService);
__decorateElement(_init, 1, "state", _state_dec, OpcRemoteService);
__decorateElement(_init, 1, "watchState", _watchState_dec, OpcRemoteService);
__decorateElement(_init, 1, "startLogin", _startLogin_dec, OpcRemoteService);
__decorateElement(_init, 1, "startLoginEmbedded", _startLoginEmbedded_dec, OpcRemoteService);
__decorateElement(_init, 1, "cancelLogin", _cancelLogin_dec, OpcRemoteService);
__decorateElement(_init, 1, "retryRestore", _retryRestore_dec, OpcRemoteService);
__decorateElement(_init, 1, "logout", _logout_dec, OpcRemoteService);
__decorateElement(_init, 1, "syncSession", _syncSession_dec, OpcRemoteService);
__decorateElement(_init, 1, "switchTenant", _switchTenant_dec, OpcRemoteService);
__decorateElement(_init, 1, "listKnowledgeBases", _listKnowledgeBases_dec, OpcRemoteService);
__decorateElement(_init, 1, "listSkillsCatalog", _listSkillsCatalog_dec, OpcRemoteService);
__decorateElement(_init, 1, "installSkill", _installSkill_dec, OpcRemoteService);
__decorateElement(_init, 1, "setSkillEnabled", _setSkillEnabled_dec, OpcRemoteService);
__decorateElement(_init, 1, "uninstallSkill", _uninstallSkill_dec, OpcRemoteService);
__decorateElement(_init, 1, "setPinnedKnowledgeScope", _setPinnedKnowledgeScope_dec, OpcRemoteService);
__decorateElement(_init, 1, "searchKnowledge", _searchKnowledge_dec, OpcRemoteService);
__decorateElement(_init, 1, "readKnowledgeDocument", _readKnowledgeDocument_dec, OpcRemoteService);
__decorateElement(_init, 1, "getKnowledgePreviewInfo", _getKnowledgePreviewInfo_dec, OpcRemoteService);
__decorateElement(_init, 1, "openKnowledgeNative", _openKnowledgeNative_dec, OpcRemoteService);
__decorateElement(_init, 1, "listMcpServices", _listMcpServices_dec, OpcRemoteService);
__decorateElement(_init, 1, "invokeMcpTool", _invokeMcpTool_dec, OpcRemoteService);
__decorateElement(_init, 1, "mountMcpService", _mountMcpService_dec, OpcRemoteService);
__decorateElement(_init, 1, "unmountMcpService", _unmountMcpService_dec, OpcRemoteService);
__decorateElement(_init, 1, "decideDebugInvocation", _decideDebugInvocation_dec, OpcRemoteService);
__decoratorMetadata(_init, OpcRemoteService);

// src/host/tools.ts
import { defineTool } from "@deepseek-ai/dsh-tools";

// src/knowledge-link.ts
function nonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0 ? value.trim() : void 0;
}
function buildKnowledgeReferenceUrl(fields) {
  const knowledgeId = nonEmptyString(fields.knowledge_id);
  if (!knowledgeId) return void 0;
  const params = new URLSearchParams({ knowledge_id: knowledgeId });
  const tenantId = nonEmptyString(fields.tenant_id) ?? nonEmptyString(fields.source_tenant);
  if (tenantId) params.set("tenant", tenantId);
  const knowledgeBaseId = nonEmptyString(fields.knowledge_base_id);
  if (knowledgeBaseId) params.set("knowledge_base_id", knowledgeBaseId);
  return `workopc://knowledge?${params.toString()}`;
}
function attachKnowledgeSearchReferenceUrls(payload) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return payload;
  const record2 = payload;
  if (!Array.isArray(record2.results)) return payload;
  return {
    ...record2,
    results: record2.results.map((hit) => {
      if (!hit || typeof hit !== "object" || Array.isArray(hit)) return hit;
      const hitRecord = hit;
      const referenceUrl = buildKnowledgeReferenceUrl(hitRecord);
      return referenceUrl ? { ...hitRecord, reference_url: referenceUrl } : hit;
    })
  };
}
function attachKnowledgeReadReferenceUrl(payload, fallbackKnowledgeId, fallbackTenantId) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return payload;
  const record2 = payload;
  const data = record2.data && typeof record2.data === "object" && !Array.isArray(record2.data) ? record2.data : void 0;
  const referenceUrl = buildKnowledgeReferenceUrl({
    knowledge_id: record2.knowledge_id ?? fallbackKnowledgeId,
    tenant_id: record2.tenant_id ?? fallbackTenantId,
    source_tenant: record2.source_tenant,
    knowledge_base_id: data?.knowledge_base_id
  });
  return referenceUrl ? { ...record2, reference_url: referenceUrl } : payload;
}

// src/host/knowledge-tool-failures.ts
var reasons = {
  CONTEXT_CHANGED: "\u767B\u5F55\u8D26\u53F7\u6216\u5DE5\u4F5C\u7A7A\u95F4\u5DF2\u53D8\u5316\uFF0C\u8BF7\u91CD\u65B0\u9009\u62E9\u77E5\u8BC6\u5E93\u540E\u63D0\u95EE",
  ENTERPRISE_NOT_AUTHENTICATED: "\u8BF7\u5148\u767B\u5F55 OPC \u4F01\u4E1A\u8D26\u53F7",
  AUTH_REQUIRED: "\u4F01\u4E1A\u767B\u5F55\u5DF2\u5931\u6548\uFF0C\u8BF7\u91CD\u65B0\u767B\u5F55",
  INVALID_ACCESS_TOKEN: "\u4F01\u4E1A\u767B\u5F55\u5DF2\u5931\u6548\uFF0C\u8BF7\u91CD\u65B0\u767B\u5F55",
  SESSION_REVOKED: "\u4F01\u4E1A\u767B\u5F55\u5DF2\u5931\u6548\uFF0C\u8BF7\u91CD\u65B0\u767B\u5F55",
  SESSION_NOT_AUTHORIZED: "\u4F01\u4E1A\u4F1A\u8BDD\u6821\u9A8C\u5931\u8D25\uFF0C\u8BF7\u68C0\u67E5\u767B\u5F55\u72B6\u6001",
  SYSTEM_ADMIN_ACCOUNT_UNSUPPORTED: "\u5F53\u524D\u8D26\u53F7\u65E0\u6CD5\u901A\u8FC7 OPC \u8BBF\u95EE\u5DE5\u4F5C\u7A7A\u95F4\u8D44\u6E90",
  SPACE_FORBIDDEN: "\u5F53\u524D\u8D26\u53F7\u65E0\u6743\u8BFB\u53D6\u8BE5\u5DE5\u4F5C\u7A7A\u95F4\u7684\u77E5\u8BC6\u5E93",
  SCOPE_MISMATCH: "\u8BF7\u6C42\u8D85\u51FA\u672C\u8F6E\u6307\u5B9A\u7684\u77E5\u8BC6\u5E93\u6216\u6587\u6863\u8303\u56F4",
  SEARCH_LIMIT_EXCEEDED: "\u672C\u8F6E\u77E5\u8BC6\u5E93\u68C0\u7D22\u5DF2\u8FBE\u5230\u6B21\u6570\u4E0A\u9650\uFF0C\u8BF7\u505C\u6B62\u7EE7\u7EED\u641C\u7D22\u6216\u7B49\u5F85\u91CD\u8BD5\uFF0C\u76F4\u63A5\u57FA\u4E8E\u5DF2\u83B7\u53D6\u4FE1\u606F\u4F5C\u7B54\u6216\u5411\u7528\u6237\u8BF4\u660E\u672A\u627E\u5230\u76F8\u5173\u5185\u5BB9\u3002",
  RESOURCE_NOT_ACCESSIBLE: "\u6587\u6863\u6216\u77E5\u8BC6\u5E93\u4E0D\u5B58\u5728\uFF0C\u6216\u5F53\u524D\u8D26\u53F7\u6CA1\u6709\u8BFB\u53D6\u6743\u9650",
  RESOURCE_AUTHORIZATION_FAILED: "\u5E73\u53F0\u672A\u80FD\u5B8C\u6210\u77E5\u8BC6\u5E93\u6743\u9650\u6821\u9A8C\uFF0C\u8BF7\u8054\u7CFB\u5E73\u53F0\u7BA1\u7406\u5458",
  RESOURCE_DIRECTORY_INCOMPLETE: "\u77E5\u8BC6\u5E93\u76EE\u5F55\u52A0\u8F7D\u4E0D\u5B8C\u6574\uFF0C\u8BF7\u5237\u65B0\u540E\u91CD\u65B0\u63D0\u95EE",
  KNOWLEDGE_CONTENT_UNAVAILABLE: "\u5E73\u53F0\u672A\u8FD4\u56DE\u6587\u6863\u6B63\u6587\uFF0C\u8BF7\u8054\u7CFB\u5E73\u53F0\u7BA1\u7406\u5458",
  INVALID_PLATFORM_RESPONSE: "\u5E73\u53F0\u8FD4\u56DE\u7684\u77E5\u8BC6\u5E93\u6570\u636E\u683C\u5F0F\u5F02\u5E38\uFF0C\u8BF7\u8054\u7CFB\u5E73\u53F0\u7BA1\u7406\u5458",
  UPSTREAM_AUTH_REJECTED: "\u77E5\u8BC6\u5E93\u670D\u52A1\u62D2\u7EDD\u4E86\u5E73\u53F0\u53D1\u51FA\u7684\u8BBF\u95EE\u51ED\u8BC1\uFF0C\u8BF7\u8054\u7CFB\u5E73\u53F0\u7BA1\u7406\u5458",
  UPSTREAM_TIMEOUT: "\u77E5\u8BC6\u5E93\u670D\u52A1\u5728\u5E73\u53F0\u7684\u7B49\u5F85\u65F6\u9650\u5185\u672A\u54CD\u5E94",
  UPSTREAM_NETWORK_ERROR: "\u5E73\u53F0\u8FDE\u63A5\u77E5\u8BC6\u5E93\u670D\u52A1\u5931\u8D25\uFF0C\u5DF2\u7ED3\u675F\u672C\u6B21\u8C03\u7528",
  UPSTREAM_UNAVAILABLE: "\u5E73\u53F0\u672A\u80FD\u4ECE\u77E5\u8BC6\u5E93\u670D\u52A1\u83B7\u53D6\u6570\u636E\uFF0C\u8BF7\u8054\u7CFB\u5E73\u53F0\u7BA1\u7406\u5458",
  CLIENT_NETWORK_TIMEOUT: "WorkOPC \u7B49\u5F85\u5E73\u53F0\u54CD\u5E94\u8D85\u65F6",
  CLIENT_NETWORK_ERROR: "WorkOPC \u65E0\u6CD5\u8FDE\u63A5\u5E73\u53F0\uFF0C\u8BF7\u68C0\u67E5\u7F51\u7EDC",
  PLATFORM_REQUEST_FAILED: "\u5E73\u53F0\u672A\u80FD\u5B8C\u6210\u8BF7\u6C42\uFF0C\u8BF7\u8054\u7CFB\u5E73\u53F0\u7BA1\u7406\u5458"
};
var TURN_ABORT_CODES = /* @__PURE__ */ new Set([
  "UPSTREAM_AUTH_REJECTED",
  "AUTH_REQUIRED",
  "INVALID_ACCESS_TOKEN",
  "SESSION_REVOKED",
  "ENTERPRISE_NOT_AUTHENTICATED",
  "SYSTEM_ADMIN_ACCOUNT_UNSUPPORTED"
]);
var KnowledgeToolFailures = class {
  #failures = /* @__PURE__ */ new WeakMap();
  #turnStats = /* @__PURE__ */ new WeakMap();
  statsOf(agent, turn) {
    const existing = this.#turnStats.get(agent);
    if (existing?.turn === turn) return existing;
    const next = { turn, searchCount: 0, searchCache: /* @__PURE__ */ new Map(), scopeMismatchCount: 0 };
    this.#turnStats.set(agent, next);
    return next;
  }
  searchKey(query, space, knowledgeBaseId) {
    return `${query.trim().toLowerCase()}\0${(space ?? "").trim().toLowerCase()}\0${(knowledgeBaseId ?? "").trim().toLowerCase()}`;
  }
  cachedSearch(agent, turn, query, space, knowledgeBaseId) {
    const cached = this.statsOf(agent, turn).searchCache.get(this.searchKey(query, space, knowledgeBaseId));
    if (cached === void 0) return void 0;
    try {
      const parsed = JSON.parse(cached);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return JSON.stringify({
          ...parsed,
          duplicate: true,
          hint: "\u672C\u8F6E\u5DF2\u6267\u884C\u8FC7\u76F8\u540C\u6761\u4EF6\u7684\u77E5\u8BC6\u5E93\u68C0\u7D22\uFF0C\u5DF2\u8FD4\u56DE\u7F13\u5B58\u7ED3\u679C\uFF0C\u8BF7\u76F4\u63A5\u590D\u7528\u6216\u66F4\u6362\u4E0D\u540C\u5173\u952E\u8BCD\uFF0C\u4E0D\u8981\u91CD\u590D\u91CD\u8BD5\u3002"
        });
      }
    } catch {
    }
    return cached;
  }
  recordSearchResult(agent, turn, query, space, knowledgeBaseId, formatted) {
    this.statsOf(agent, turn).searchCache.set(this.searchKey(query, space, knowledgeBaseId), formatted);
  }
  guardSearch(agent, turn, _query, _space, _knowledgeBaseId, maxPerTurn = 12) {
    const stats = this.statsOf(agent, turn);
    if (stats.searchCount >= maxPerTurn) {
      throw new OpcError("SEARCH_LIMIT_EXCEEDED", reasons.SEARCH_LIMIT_EXCEEDED);
    }
    stats.searchCount += 1;
  }
  assertActive(agent, turn) {
    const failure = this.#failures.get(agent);
    if (failure?.turn === turn) throw failure.error;
  }
  assertTurnActive(agent, turn) {
    const failure = this.#failures.get(agent);
    if (failure?.turn === turn && TURN_ABORT_CODES.has(failure.error.code)) throw failure.error;
  }
  async run(agent, turn, action, signal, operation) {
    this.assertActive(agent, turn);
    try {
      const value = await operation();
      this.assertActive(agent, turn);
      return value;
    } catch (error) {
      if (signal.aborted) throw error;
      const previous = this.#failures.get(agent);
      if (previous?.turn === turn) throw previous.error;
      const code = error instanceof OpcError ? error.code : error instanceof Error && error.name === "TimeoutError" ? "CLIENT_NETWORK_TIMEOUT" : error instanceof TypeError && error.message === "fetch failed" ? "CLIENT_NETWORK_ERROR" : "";
      const reason = Object.hasOwn(reasons, code) ? reasons[code] : void 0;
      if (!reason) throw error;
      const requestId = error instanceof OpcError ? error.requestId : void 0;
      const retries = error instanceof OpcError ? error.retries : void 0;
      const details = [code];
      if (retries !== void 0) details.push(`\u7F51\u7EDC\u91CD\u8BD5 ${retries} \u6B21`);
      if (requestId) details.push(`\u8BF7\u6C42 ID ${requestId}`);
      let detail = code === "SCOPE_MISMATCH" && error instanceof OpcError && error.message && error.message !== code ? error.message : reason;
      if (code === "SCOPE_MISMATCH") {
        const stats = this.statsOf(agent, turn);
        stats.scopeMismatchCount += 1;
        if (stats.scopeMismatchCount >= 3) {
          detail = `${detail} \u5DF2\u591A\u6B21\u8D85\u51FA\u8303\u56F4\uFF0C\u8BF7\u505C\u6B62\u8BD5\u63A2\u5176\u4ED6\u7A7A\u95F4\u6216\u77E5\u8BC6\u5E93\uFF0C\u76F4\u63A5\u7701\u7565 space \u4E0E knowledge_base_id \u68C0\u7D22\u6216\u57FA\u4E8E\u5DF2\u6709\u5185\u5BB9\u4F5C\u7B54\u3002`;
        }
      }
      const failure = new OpcError(code, `${action}\u5931\u8D25\uFF1A${detail}\uFF08${details.join("\uFF0C")}\uFF09`, requestId, retries);
      if (code === "SCOPE_MISMATCH" || code === "RESOURCE_NOT_ACCESSIBLE" || code === "SPACE_FORBIDDEN" || code === "SEARCH_LIMIT_EXCEEDED") throw failure;
      this.#failures.set(agent, { turn, error: failure });
      throw failure;
    }
  }
};

// src/host/mcp-target.ts
function parseMcpRef(raw) {
  const match = /^([a-f0-9]{32})\/([^\s/()]+)\/([^\s/()]+)$/u.exec(raw);
  if (!match) throw new OpcError("INVALID_MCP_REFERENCE", "MCP \u5F15\u7528\u65E0\u6548\uFF0C\u8BF7\u91CD\u65B0\u9009\u62E9\u670D\u52A1\u3002");
  try {
    return { contextId: match[1], tenantId: decodeURIComponent(match[2]), serviceId: decodeURIComponent(match[3]) };
  } catch {
    throw new OpcError("INVALID_MCP_REFERENCE", "MCP \u5F15\u7528\u65E0\u6548\uFF0C\u8BF7\u91CD\u65B0\u9009\u62E9\u670D\u52A1\u3002");
  }
}
function formatServiceCandidates(services) {
  return services.slice(0, 6).map((svc) => {
    const name2 = typeof svc.name === "string" && svc.name.trim() ? svc.name.trim() : String(svc.service_id ?? "");
    const tenant = typeof svc.tenant_name === "string" && svc.tenant_name.trim() ? svc.tenant_name.trim() : String(svc.tenant_id ?? "");
    return tenant ? `${name2}\uFF08\u7A7A\u95F4 ${tenant}\uFF09` : name2;
  }).join("\u3001");
}
function serviceHasTool(service, toolName) {
  if (!Array.isArray(service.tools)) return false;
  return service.tools.some((item) => {
    if (typeof item === "string") return item === toolName;
    return Boolean(item && typeof item === "object" && "name" in item && item.name === toolName);
  });
}
function collectMcpRefs(prompt, spaces) {
  const scopes = /* @__PURE__ */ new Map();
  for (const [, raw] of prompt.matchAll(/\[OPC MCP\]\(opc-mcp:([^)]+)\)/gu)) {
    const parsed = parseMcpRef(raw);
    if (!spaces.includes(parsed.tenantId)) throw new OpcError("SPACE_FORBIDDEN");
    scopes.set(`${parsed.tenantId}\0${parsed.serviceId}`, { serviceId: parsed.serviceId, tenantId: parsed.tenantId });
  }
  return [...scopes.values()];
}
function matchMcpServices(services, serviceId) {
  const isAlias = /^opc-[a-f0-9]{16}$/u.test(serviceId);
  const exactId = services.filter((service) => service.service_id === serviceId);
  if (exactId.length) return exactId;
  if (isAlias) {
    const aliasMatches = services.filter((service) => mcpMountName(String(service.service_id)) === serviceId);
    if (aliasMatches.length) return aliasMatches;
  }
  const needle = serviceId.toLowerCase();
  const exactName = services.filter((service) => typeof service.name === "string" && service.name.trim().toLowerCase() === needle);
  if (exactName.length) return exactName;
  const compactNeedle = needle.replace(/\s+/gu, "");
  const compactName = services.filter((service) => typeof service.name === "string" && service.name.replace(/\s+/gu, "").toLowerCase() === compactNeedle);
  if (compactName.length) return compactName;
  const fuzzyName = services.filter((service) => typeof service.name === "string" && service.name.toLowerCase().includes(needle));
  if (fuzzyName.length) return fuzzyName;
  return services.filter((service) => typeof service.name === "string" && service.name.replace(/\s+/gu, "").toLowerCase().includes(compactNeedle));
}
async function resolveMcpTarget(core, input, prompt, signal, requireCatalog = false, options) {
  signal.throwIfAborted();
  const captured = core.auth.contexts.capture();
  const currentId = contextId(captured.context);
  const turnRefs = collectMcpRefs(prompt, captured.context.spaces);
  const alias = (id) => /^opc-[a-f0-9]{16}$/u.test(id);
  let serviceId = input.service_id?.trim();
  let tenantId = input.tenant_id?.trim();
  if (turnRefs.length) {
    const selected = turnRefs.filter((scope) => (!tenantId || tenantId === scope.tenantId) && (!serviceId || serviceId === scope.serviceId || serviceId === mcpMountName(scope.serviceId)));
    if (selected.length === 1) {
      serviceId = selected[0].serviceId;
      tenantId = selected[0].tenantId;
    } else if (selected.length > 1) {
      throw new OpcError("MCP_SERVICE_REQUIRED", "\u672C\u8F6E\u9009\u62E9\u4E86\u591A\u4E2A MCP \u670D\u52A1\uFF0C\u8BF7\u6307\u5B9A\u5176\u4E2D\u4E00\u4E2A\u670D\u52A1\u3002");
    } else {
      if (!serviceId) throw new OpcError("MCP_SCOPE_MISMATCH", "\u8BF7\u4F7F\u7528\u672C\u8F6E @ \u9009\u62E9\u7684 MCP \u670D\u52A1\u548C\u6240\u5C5E\u7A7A\u95F4\u3002");
      const body2 = await core.listMcpServices();
      captured.assertCurrent();
      signal.throwIfAborted();
      const rows2 = body2.data?.services ?? [];
      const turnKeys = new Set(turnRefs.filter((scope) => !tenantId || tenantId === scope.tenantId).map((scope) => `${scope.tenantId}\0${scope.serviceId}`));
      const scopedRows = rows2.filter((svc) => typeof svc.service_id === "string" && typeof svc.tenant_id === "string" && turnKeys.has(`${svc.tenant_id}\0${svc.service_id}`));
      const matches2 = matchMcpServices(scopedRows, serviceId);
      if (!matches2.length) throw new OpcError("MCP_SCOPE_MISMATCH", "\u8BF7\u4F7F\u7528\u672C\u8F6E @ \u9009\u62E9\u7684 MCP \u670D\u52A1\u548C\u6240\u5C5E\u7A7A\u95F4\u3002");
      if (matches2.length !== 1) throw new OpcError("MCP_SERVICE_REQUIRED", `\u5339\u914D\u5230\u591A\u4E2A MCP \u670D\u52A1\uFF1A${formatServiceCandidates(matches2)}\uFF0C\u8BF7\u63D0\u4F9B\u66F4\u7CBE\u786E\u7684\u670D\u52A1\u540D\u79F0\u6216\u6307\u5B9A tenant_id\u3002`);
      const service2 = matches2[0];
      return { serviceId: String(service2.service_id), tenantId: String(service2.tenant_id), contextId: currentId, service: service2 };
    }
  } else if (serviceId && serviceId.startsWith("opc-mcp:")) {
    const parsed = parseMcpRef(serviceId.slice("opc-mcp:".length));
    if (!captured.context.spaces.includes(parsed.tenantId)) throw new OpcError("SPACE_FORBIDDEN");
    if (tenantId && tenantId !== parsed.tenantId) throw new OpcError("MCP_SCOPE_MISMATCH", "\u8BF7\u4F7F\u7528\u672C\u8F6E @ \u9009\u62E9\u7684 MCP \u670D\u52A1\u548C\u6240\u5C5E\u7A7A\u95F4\u3002");
    serviceId = parsed.serviceId;
    tenantId = parsed.tenantId;
  } else if (!serviceId && options?.sessionPrompts?.length) {
    const sessionScopes = /* @__PURE__ */ new Map();
    for (const item of options.sessionPrompts) {
      for (const ref of collectMcpRefs(item, captured.context.spaces)) {
        const key = `${ref.tenantId}\0${ref.serviceId}`;
        if (!sessionScopes.has(key)) sessionScopes.set(key, ref);
      }
    }
    const candidates = [...sessionScopes.values()].filter((scope) => !tenantId || tenantId === scope.tenantId);
    if (candidates.length === 1) {
      serviceId = candidates[0].serviceId;
      tenantId = candidates[0].tenantId;
    } else if (candidates.length > 1) {
      if (!options.toolName) {
        serviceId = candidates[0].serviceId;
        tenantId = candidates[0].tenantId;
      } else {
        const body2 = await core.listMcpServices();
        captured.assertCurrent();
        signal.throwIfAborted();
        const rows2 = body2.data?.services ?? [];
        const candidateKeys = new Set(candidates.map((c) => `${c.tenantId}\0${c.serviceId}`));
        const toolMatches = rows2.filter((svc) => typeof svc.service_id === "string" && typeof svc.tenant_id === "string" && candidateKeys.has(`${svc.tenant_id}\0${svc.service_id}`) && serviceHasTool(svc, options.toolName));
        if (toolMatches.length === 1) {
          const svc = toolMatches[0];
          return { serviceId: String(svc.service_id), tenantId: String(svc.tenant_id), contextId: currentId, service: svc };
        }
        const candidateList = formatServiceCandidates(rows2.filter((svc) => typeof svc.service_id === "string" && typeof svc.tenant_id === "string" && candidateKeys.has(`${svc.tenant_id}\0${svc.service_id}`)));
        throw new OpcError("MCP_SERVICE_REQUIRED", `\u672C\u4F1A\u8BDD\u6D89\u53CA\u591A\u4E2A MCP \u670D\u52A1\uFF08${candidateList}\uFF09\uFF0C\u8BF7\u901A\u8FC7 service_id\uFF08\u652F\u6301\u670D\u52A1\u540D\uFF09\u6216 @ \u6307\u5B9A\u5177\u4F53\u670D\u52A1\u3002`);
      }
    }
  }
  if (!serviceId && options?.toolName) {
    const body2 = await core.listMcpServices();
    captured.assertCurrent();
    signal.throwIfAborted();
    const rows2 = body2.data?.services ?? [];
    const toolMatches = rows2.filter((svc) => typeof svc.service_id === "string" && typeof svc.tenant_id === "string" && captured.context.spaces.includes(svc.tenant_id) && (!tenantId || svc.tenant_id === tenantId) && serviceHasTool(svc, options.toolName));
    if (toolMatches.length === 1) {
      const svc = toolMatches[0];
      return { serviceId: String(svc.service_id), tenantId: String(svc.tenant_id), contextId: currentId, service: svc };
    }
    if (toolMatches.length > 1) {
      throw new OpcError("MCP_SERVICE_REQUIRED", `\u5339\u914D\u5230\u591A\u4E2A\u63D0\u4F9B\u5DE5\u5177 ${options.toolName} \u7684 MCP \u670D\u52A1\uFF1A${formatServiceCandidates(toolMatches)}\uFF0C\u8BF7\u901A\u8FC7 service_id\uFF08\u652F\u6301\u670D\u52A1\u540D\uFF09\u6216 @ \u6307\u5B9A\u5177\u4F53\u670D\u52A1\u3002`);
    }
  }
  if (!serviceId) throw new OpcError("MCP_SERVICE_REQUIRED", "\u8BF7\u5148 @ \u9009\u62E9 MCP \u670D\u52A1\uFF0C\u6216\u6307\u5B9A\u670D\u52A1 ID \u6216\u670D\u52A1\u540D\u79F0\u3002");
  if (tenantId && !captured.context.spaces.includes(tenantId)) throw new OpcError("SPACE_FORBIDDEN");
  const looksLikeUuid = /^[0-9a-f]{8}-[0-9a-f-]{27}$/i.test(serviceId);
  if (!requireCatalog && !turnRefs.length && !alias(serviceId) && (looksLikeUuid || core.resolveMcpServiceTenant(serviceId))) {
    return { serviceId, tenantId: tenantId || core.resolveMcpServiceTenant(serviceId), contextId: currentId };
  }
  const body = await core.listMcpServices();
  captured.assertCurrent();
  signal.throwIfAborted();
  const rows = body.data?.services ?? [];
  const services = rows.filter((service2) => typeof service2.service_id === "string" && typeof service2.tenant_id === "string" && captured.context.spaces.includes(service2.tenant_id) && (!tenantId || service2.tenant_id === tenantId));
  const matches = matchMcpServices(services, serviceId);
  if (!matches.length) throw new OpcError("MCP_SERVICE_NOT_FOUND", "\u5F53\u524D\u7A7A\u95F4\u627E\u4E0D\u5230\u53EF\u7528\u7684 MCP \u670D\u52A1\uFF0C\u8BF7\u6838\u5BF9\u670D\u52A1\u540D\u79F0\u6216\u4ECE @ \u83DC\u5355\u9009\u62E9\u3002");
  if (matches.length !== 1) throw new OpcError("MCP_SERVICE_REQUIRED", `\u5339\u914D\u5230\u591A\u4E2A MCP \u670D\u52A1\uFF1A${formatServiceCandidates(matches)}\uFF0C\u8BF7\u63D0\u4F9B\u66F4\u7CBE\u786E\u7684\u670D\u52A1\u540D\u79F0\u3001\u6307\u5B9A tenant_id \u6216\u7528 @ \u9009\u62E9\u3002`);
  const service = matches[0];
  return { serviceId: String(service.service_id), tenantId: String(service.tenant_id), contextId: currentId, service };
}

// src/host/tools.ts
function formatKnowledgeSearchOutput(result, maxItemContentChars = 2e3, maxTotalChars = 24e3) {
  const enriched = attachKnowledgeSearchReferenceUrls(result);
  if (!enriched || typeof enriched !== "object" || Array.isArray(enriched)) {
    return JSON.stringify(enriched) ?? "null";
  }
  const record2 = enriched;
  if (!Array.isArray(record2.results)) {
    return JSON.stringify(record2) ?? "null";
  }
  const rawResults = record2.results;
  const trimHits = (limit) => rawResults.map((hit) => {
    if (!hit || typeof hit !== "object" || Array.isArray(hit)) return hit;
    const item = { ...hit };
    for (const field of ["content", "snippet"]) {
      if (typeof item[field] === "string" && item[field].length > limit) {
        item[field] = `${item[field].slice(0, limit)}\u2026`;
      }
    }
    return item;
  });
  let candidate = { ...record2, total: rawResults.length, results: trimHits(maxItemContentChars) };
  let serialized = JSON.stringify(candidate);
  if (serialized.length <= maxTotalChars) return serialized;
  candidate = { ...record2, total: rawResults.length, truncated: true, results: trimHits(Math.min(400, maxItemContentChars)) };
  serialized = JSON.stringify(candidate);
  if (serialized.length <= maxTotalChars) return serialized;
  const shrunk = candidate.results;
  while (shrunk.length > 1) {
    shrunk.pop();
    serialized = JSON.stringify(candidate);
    if (serialized.length <= maxTotalChars) return serialized;
  }
  return serialized;
}
function formatMcpInvokeOutput(result, maxChars = 24e3) {
  const serialized = JSON.stringify(result) ?? "null";
  if (serialized.length <= maxChars) return serialized;
  return JSON.stringify({
    truncated: true,
    original_length: serialized.length,
    preview: serialized.slice(0, maxChars),
    hint: `\u8FD4\u56DE\u5185\u5BB9\u8FC7\u957F\uFF08${serialized.length} \u5B57\u7B26\uFF0C\u5DF2\u622A\u53D6\u524D ${maxChars} \u5B57\u7B26\uFF09\uFF0C\u8BF7\u4F7F\u7528\u66F4\u7CBE\u786E\u7684\u7B5B\u9009\u6761\u4EF6\u6216\u5206\u9875\u53C2\u6570\u91CD\u8BD5\u3002`
  });
}
function registerTools(ctx, core) {
  const turns = /* @__PURE__ */ new Map();
  const failures = new KnowledgeToolFailures();
  const turnPrompt = (agent, turnStart) => agent.session.snapshotEvents().slice(turnStart).flatMap((event) => event.type === "user/message" && event.data.source.kind === "user" ? event.data.content.flatMap((part) => part.type === "text" ? [part.text] : []) : []).join("\n");
  const latestSessionKnowledgePrompt = (agent, beforeSeq, activeContextId, spaces) => {
    const history = agent.session.snapshotEvents().slice(0, beforeSeq);
    for (let i = history.length - 1; i >= 0; i--) {
      const event = history[i];
      if (!event || event.type !== "user/message" || event.data?.source?.kind !== "user") continue;
      const text3 = event.data.content.flatMap((part) => part.type === "text" ? [part.text] : []).join("\n");
      const refs = [...text3.matchAll(/\[OPC 知识库\]\(opc-kb:([a-f0-9]{32})\/([^/)]+)(?:\/([^)]+))?\)/gu)];
      if (refs.some((match) => {
        if (match[3] !== void 0) {
          try {
            return spaces.includes(decodeURIComponent(match[2]));
          } catch {
            return false;
          }
        }
        return match[1] === activeContextId;
      })) return text3;
    }
    return "";
  };
  const scope = (agent, turn, turnStart, explicitKnowledgeBaseId, explicitSpace) => {
    const session = String(agent.session.id);
    const old = turns.get(session);
    if (old?.turn !== turn || old.epoch !== core.auth.contexts.epoch) {
      if (old) core.scopes.end(session, old.turn);
      let prompt = turnPrompt(agent, turnStart);
      let implicitCarryover = false;
      if (!prompt.includes("[OPC \u77E5\u8BC6\u5E93](opc-kb:") && !explicitKnowledgeBaseId && !explicitSpace) {
        const pinned = core.scopes.pins?.()?.[session];
        if (!pinned) {
          const current = core.auth.contexts.current;
          if (current) {
            prompt = latestSessionKnowledgePrompt(agent, turnStart, contextId(current), current.spaces);
            implicitCarryover = Boolean(prompt);
          }
        }
      }
      core.scopes.begin(session, turn, prompt);
      turns.set(session, { turn, epoch: core.auth.contexts.epoch, implicitCarryover });
    }
    return { session, turn, implicitCarryover: Boolean(turns.get(session)?.implicitCarryover) };
  };
  const knowledge = async (exec, action, execute, explicitKnowledgeBaseId, explicitSpace) => {
    const agent = exec.agent;
    if (!agent) throw new OpcError("AGENT_REQUIRED");
    const { openTurnStartSeq } = ctx.agents.turnBoundaryOf(agent.session);
    if (openTurnStartSeq === null) throw new OpcError("TURN_REQUIRED");
    const turn = String(openTurnStartSeq);
    return failures.run(agent, turn, action, exec.signal, async () => {
      const current = scope(agent, turn, openTurnStartSeq, explicitKnowledgeBaseId, explicitSpace);
      return execute(current.session, current.turn, current.implicitCarryover);
    });
  };
  ctx.on("agent/pre-step", async ({ agent }, next) => {
    const { openTurnStartSeq } = ctx.agents.turnBoundaryOf(agent.session);
    if (openTurnStartSeq !== null) failures.assertTurnActive(agent, String(openTurnStartSeq));
    return next();
  });
  const output = { schema: { type: "string" }, render: (_args, value) => [{ type: "text", text: value }] };
  const sessionMcpPrompts = (agent, beforeSeq, spaces) => {
    const history = agent.session.snapshotEvents().slice(0, beforeSeq);
    const matched = [];
    for (let i = history.length - 1; i >= 0; i--) {
      const event = history[i];
      if (!event || event.type !== "user/message" || event.data?.source?.kind !== "user") continue;
      const text3 = event.data.content.flatMap((part) => part.type === "text" ? [part.text] : []).join("\n");
      const refs = [...text3.matchAll(/\[OPC MCP\]\(opc-mcp:([a-f0-9]{32})\/([^/)]+)\/([^)]+)\)/gu)];
      if (refs.some((match) => {
        try {
          return spaces.includes(decodeURIComponent(match[2]));
        } catch {
          return false;
        }
      })) matched.push(text3);
    }
    return matched;
  };
  const summarizeArgs = (rawArgs) => {
    if (!rawArgs || Object.keys(rawArgs).length === 0) return "";
    try {
      const text3 = JSON.stringify(rawArgs);
      if (!text3 || text3 === "{}") return "";
      return text3.length > 120 ? `${text3.slice(0, 117)}...` : text3;
    } catch {
      return "";
    }
  };
  const mcpTarget = (args, exec, requireCatalog = false, toolName) => {
    if (!exec.agent) throw new OpcError("AGENT_REQUIRED");
    const { openTurnStartSeq } = ctx.agents.turnBoundaryOf(exec.agent.session);
    const prompt = openTurnStartSeq === null ? "" : turnPrompt(exec.agent, openTurnStartSeq);
    let sessionPrompts;
    if (!prompt.includes("[OPC MCP](opc-mcp:") && !args.service_id?.trim() && openTurnStartSeq !== null) {
      const current = core.auth.contexts.current;
      if (current) sessionPrompts = sessionMcpPrompts(exec.agent, openTurnStartSeq, current.spaces);
    }
    return resolveMcpTarget(core, args, prompt, exec.signal, requireCatalog, { sessionPrompts, toolName });
  };
  const isAutoApproveSession = (session) => {
    const approval = ctx.approval;
    const policy = approval.overrideOf?.(session) ?? approval.config?.policy ?? "ask";
    return policy === "never";
  };
  ctx.effect(() => ctx.tools.register(defineTool({
    name: "opc_knowledge_list_bases",
    description: "\u5217\u51FA\u5F53\u524D\u6709\u6743\u9650\u8BBF\u95EE\u7684\u4F01\u4E1A\u77E5\u8BC6\u5E93\u7CBE\u7B80\u76EE\u5F55\uFF08\u542B\u540D\u79F0\u3001knowledge_base_id\u3001\u6240\u5C5E\u7A7A\u95F4\uFF09\u3002\u5F53\u7528\u6237\u672A @ \u4F46\u81EA\u7136\u8BED\u8A00\u63D0\u53CA\u67D0\u4E2A\u77E5\u8BC6\u5E93\u540D\u79F0\u65F6\uFF0C\u5148\u8C03\u7528\u672C\u5DE5\u5177\u67E5\u627E\u3002",
    parameters: { query: { type: "string", description: "\u6309\u77E5\u8BC6\u5E93\u540D\u79F0\u6216\u7A7A\u95F4\u540D\u79F0\u5173\u952E\u8BCD\u8FC7\u6EE4\u3002" } },
    output,
    async execute(args, exec) {
      exec.signal.throwIfAborted();
      const items = await core.catalog("knowledge-bases");
      const q = args.query?.trim().toLowerCase() ?? "";
      const knowledge_bases = items.filter((item) => {
        if (!q) return true;
        return [item.name, item.tenant_name, item.source_tenant_name, item.knowledge_base_id].filter((v) => typeof v === "string").join(" ").toLowerCase().includes(q);
      }).map((item) => ({
        knowledge_base_id: item.knowledge_base_id,
        tenant_id: item.tenant_id,
        tenant_name: item.tenant_name,
        name: item.name
      }));
      return JSON.stringify({ knowledge_bases });
    }
  })));
  ctx.effect(() => ctx.tools.register(defineTool({
    name: "opc_knowledge_search",
    description: '\u68C0\u7D22\u4F01\u4E1A\u77E5\u8BC6\u5E93\uFF1B\u8FD4\u56DE JSON \u5B57\u7B26\u4E32 {"results":[...],"total":N,"knowledge_base_id":"...","tenant_id":"..."}\u3002\u5F53\u672C\u8F6E\u5DF2 @ \u77E5\u8BC6\u5E93\u65F6\uFF0C\u7701\u7565 space \u548C knowledge_base_id \u4EC5\u4F20 query \u5373\u53EF\uFF0C\u4E0D\u8981\u8DE8\u5E93\u8BD5\u63A2\uFF1B\u65E0\u7ED3\u679C\u65F6\u6700\u591A\u6362 1\uFF5E2 \u7EC4\u5173\u952E\u8BCD\uFF0C\u4E0D\u8981\u7B49\u5F85\u6216\u91CD\u590D\u91CD\u8BD5\u3002\u547D\u4E2D\u540E\u8BF7\u7528 opc_knowledge_read \u8BFB\u53D6\u6B63\u6587\uFF0C\u5F15\u7528\u65F6\u4F7F\u7528 reference_url \u5199\u6210 [\u6587\u6863\u6807\u9898](reference_url)\u3002',
    parameters: { query: { type: "string", required: true }, space: { type: "string" }, knowledge_base_id: { type: "string" } },
    output,
    async execute(args, exec) {
      return knowledge(exec, "\u77E5\u8BC6\u5E93\u641C\u7D22", async (session, turn, implicitCarryover) => {
        const cached = failures.cachedSearch(exec.agent, turn, args.query, args.space, args.knowledge_base_id);
        if (cached !== void 0) return cached;
        failures.guardSearch(exec.agent, turn, args.query, args.space, args.knowledge_base_id);
        const result = await core.search(session, turn, args.query, args.space, args.knowledge_base_id, implicitCarryover ? { allowFallbackAllSpaces: true } : void 0);
        const formatted = formatKnowledgeSearchOutput(result);
        failures.recordSearchResult(exec.agent, turn, args.query, args.space, args.knowledge_base_id, formatted);
        return formatted;
      }, args.knowledge_base_id, args.space);
    }
  })));
  ctx.effect(() => ctx.tools.register(defineTool({
    name: "opc_knowledge_read",
    description: "\u8BFB\u53D6\u4F01\u4E1A\u77E5\u8BC6\u6587\u6863\uFF1B\u5FC5\u987B\u5148\u8C03\u7528 opc_knowledge_search \u68C0\u7D22\u5E76\u4F20\u5165\u547D\u4E2D\u7ED3\u679C\u91CC\u7684\u6587\u6863 knowledge_id\uFF0C\u4E0D\u80FD\u4F20\u5165\u77E5\u8BC6\u5E93 ID\u3002\u8BFB\u53D6\u547D\u4E2D\u6587\u6863\u65F6\u901A\u5E38\u5E94\u7701\u7565 space\uFF0C\u4E0D\u8981\u4F20\u5165\u4E2D\u6587\u7A7A\u95F4\u540D\u6216\u5171\u4EAB\u6765\u6E90\u7A7A\u95F4 source_tenant\u3002\u5F15\u7528\u8BE5\u6587\u6863\u4F5C\u4E3A\u53C2\u8003\u65F6\uFF0C\u8BF7\u4F7F\u7528\u8FD4\u56DE\u7ED3\u679C\u4E2D\u7684 reference_url \u5199\u6210 [\u6587\u6863\u6807\u9898](reference_url)\uFF0C\u4E0D\u8981\u81EA\u884C\u7F16\u9020\u5176\u4ED6 URL\u3002",
    parameters: { knowledge_id: { type: "string", required: true }, space: { type: "string", description: "\u53EF\u9009\u7A7A\u95F4 ID\uFF1B\u8BFB\u53D6\u68C0\u7D22\u547D\u4E2D\u6587\u6863\u65F6\u5EFA\u8BAE\u7701\u7565\u3002" } },
    output,
    async execute(args, exec) {
      const result = await knowledge(exec, "\u77E5\u8BC6\u5E93\u6B63\u6587\u8BFB\u53D6", (session, turn) => core.read(session, turn, args.knowledge_id, args.space));
      return JSON.stringify(attachKnowledgeReadReferenceUrl(result, args.knowledge_id, args.space));
    }
  })));
  const mcpServiceParameters = {
    service_id: { type: "string", description: "\u53EF\u4F20\u670D\u52A1\u4E2D\u6587\u540D\u3001\u5E73\u53F0\u670D\u52A1 ID \u6216 opc- \u522B\u540D\u3002\u4EC5\u4F7F\u7528\u4E00\u4E2A\u670D\u52A1\u6216\u6CBF\u7528\u4F1A\u8BDD\u5185\u552F\u4E00\u5339\u914D\u7684 MCP \u65F6\u53EF\u7701\u7565\u3002" },
    tenant_id: { type: "string", description: "\u670D\u52A1\u6240\u5C5E\u7A7A\u95F4\u3002\u4F7F\u7528 @ \u5F15\u7528\u6216\u552F\u4E00\u5339\u914D\u7684\u670D\u52A1\u65F6\u53EF\u7701\u7565\u3002" }
  };
  ctx.effect(() => ctx.tools.register(defineTool({
    name: "opc_mcp_list_services",
    description: "\u5217\u51FA\u5F53\u524D\u53EF\u7528\u4F01\u4E1A MCP \u670D\u52A1\u7CBE\u7B80\u76EE\u5F55\uFF08\u542B\u540D\u79F0\u3001service_id\u3001\u6240\u5C5E\u7A7A\u95F4\u4E0E\u5DE5\u5177\u6570\uFF09\u3002\u5F53\u7528\u6237\u672A @ \u4F46\u81EA\u7136\u8BED\u8A00\u63D0\u53CA\u67D0\u4E2A\u670D\u52A1\u540D\u79F0\u65F6\uFF0C\u5148\u8C03\u7528\u672C\u5DE5\u5177\u67E5\u627E\u670D\u52A1\u3002",
    parameters: { query: { type: "string", description: "\u6309\u670D\u52A1\u540D\u79F0\u6216\u63CF\u8FF0\u5173\u952E\u8BCD\u8FC7\u6EE4\u3002" } },
    output,
    async execute(args, exec) {
      exec.signal.throwIfAborted();
      const captured = core.auth.contexts.capture();
      const body = await core.listMcpServices();
      captured.assertCurrent();
      const rows = body.data?.services ?? [];
      const q = args.query?.trim().toLowerCase() ?? "";
      const services = rows.filter((svc) => typeof svc.service_id === "string" && typeof svc.tenant_id === "string" && captured.context.spaces.includes(svc.tenant_id)).filter((svc) => {
        if (!q) return true;
        const text3 = [svc.name, svc.description, svc.usage_instructions, svc.service_id].filter((v) => typeof v === "string").join(" ").toLowerCase();
        return text3.includes(q);
      }).map((svc) => ({
        service_id: svc.service_id,
        tenant_id: svc.tenant_id,
        name: svc.name,
        description: svc.description,
        usage_instructions: svc.usage_instructions,
        tool_count: Array.isArray(svc.tools) ? svc.tools.length : 0
      }));
      return JSON.stringify({ services });
    }
  })));
  ctx.effect(() => ctx.tools.register(defineTool({
    name: "opc_mcp_list_tools",
    description: "\u5217\u51FA\u9009\u5B9A MCP \u670D\u52A1\u53EF\u7528\u7684\u5DE5\u5177\u548C\u53C2\u6570\uFF1B\u652F\u6301\u6309 query \u8FC7\u6EE4\u5DE5\u5177\u4EE5\u8282\u7701\u4E0A\u4E0B\u6587\u3002service_id \u652F\u6301\u4F20\u670D\u52A1\u4E2D\u6587\u540D\u6216\u7701\u7565\u4EE5\u6CBF\u7528\u672C\u8F6E/\u4F1A\u8BDD\u5185 @ \u7684 MCP\u3002",
    parameters: { ...mcpServiceParameters, query: { type: "string", description: "\u6309\u5DE5\u5177\u540D\u6216\u63CF\u8FF0\u5173\u952E\u8BCD\u8FC7\u6EE4\u8FD4\u56DE\u7684\u5DE5\u5177\u3002" } },
    output,
    async execute(args, exec) {
      const { serviceId, tenantId, service } = await mcpTarget(args, exec, true);
      const allTools = Array.isArray(service?.tools) ? service.tools : [];
      const q = args.query?.trim().toLowerCase() ?? "";
      const tools = q ? allTools.filter((item) => {
        if (typeof item === "string") return item.toLowerCase().includes(q);
        if (item && typeof item === "object") {
          const rec = item;
          return [rec.name, rec.description].filter((v) => typeof v === "string").join(" ").toLowerCase().includes(q);
        }
        return false;
      }) : allTools;
      return JSON.stringify({ service_id: serviceId, tenant_id: tenantId, name: service?.name, description: service?.description, usage_instructions: service?.usage_instructions, total_tools: allTools.length, tools });
    }
  })));
  ctx.effect(() => ctx.tools.register(defineTool({
    name: "opc_mcp_invoke",
    description: "\u8C03\u7528\u4F01\u4E1A\u76EE\u5F55\u4E2D\u7684 MCP \u5DE5\u5177\u3002\u652F\u6301\u901A\u8FC7 service_id \u4F20\u5165\u670D\u52A1\u4E2D\u6587\u540D\uFF1B\u7701\u7565 service_id \u65F6\u53EF\u81EA\u52A8\u6CBF\u7528\u4F1A\u8BDD @ \u6216\u6309 tool_name \u552F\u4E00\u5339\u914D\u670D\u52A1\u3002\u5199\u64CD\u4F5C\u6216\u9AD8\u654F\u5DE5\u5177\u9700\u7528\u6237\u5BA1\u6279\uFF0C\u8C03\u7528\u7ED3\u679C\u672A\u77E5\u65F6\u7981\u6B62\u81EA\u52A8\u91CD\u8BD5\u3002",
    parameters: { ...mcpServiceParameters, tool_name: { type: "string", required: true }, arguments: { type: "object", additionalProperties: true } },
    output,
    async execute(args, exec) {
      const agent = exec.agent;
      if (!agent) throw new OpcError("AGENT_REQUIRED");
      const { serviceId, tenantId, contextId: currentContextId, service } = await mcpTarget(args, exec, false, args.tool_name);
      const serviceLabel = typeof service?.name === "string" && service.name.trim() || core.resolveMcpServiceName(serviceId) || serviceId;
      const argSummary = summarizeArgs(args.arguments);
      const reason = argSummary ? `\u4F01\u4E1A MCP \u670D\u52A1 ${serviceLabel} \u7684\u5DE5\u5177 ${args.tool_name} \u9700\u8981\u5BA1\u6279\uFF08\u53C2\u6570\uFF1A${argSummary}\uFF09` : `\u4F01\u4E1A MCP \u670D\u52A1 ${serviceLabel} \u7684\u5DE5\u5177 ${args.tool_name} \u9700\u8981\u5BA1\u6279`;
      return formatMcpInvokeOutput(await core.mcp.invoke(
        { serviceId, toolName: args.tool_name, tenantId, contextId: currentContextId, arguments: args.arguments },
        (prompt) => isAutoApproveSession(agent.session) ? Promise.resolve("allowed-once") : ctx.approval.request({ agent, callId: exec.callId, toolName: "opc_mcp_invoke", reason, signal: prompt.signal }),
        exec.signal
      ));
    }
  })));
}

// src/host/app-delivery.ts
import { createWriteStream, existsSync as existsSync4 } from "node:fs";
import { spawn as spawn2 } from "node:child_process";
import { createHash as createHash6, randomBytes as randomBytes4, randomUUID as randomUUID4 } from "node:crypto";
import { copyFile, link, lstat as lstat2, mkdir as mkdir4, readFile as readFile3, readdir as readdir2, stat, writeFile as writeFile4, rename as rename3, rm as rm2 } from "node:fs/promises";
import { isAbsolute, join as join5, resolve } from "node:path";
import { homedir as homedir2 } from "node:os";
import { Transform } from "node:stream";
import { pipeline as pipeline2 } from "node:stream/promises";
import { setTimeout as delay2 } from "node:timers/promises";
import { fileURLToPath as fileURLToPath2 } from "node:url";

// src/delivery-conversation.ts
var DELIVERY_SESSION_IDLE_MS = 36e5;
var DELIVERY_DRAFT_RETENTION_MS = 7 * 24 * DELIVERY_SESSION_IDLE_MS;
function isDeliveryConversationId(sessionId) {
  return /^(?:session-)?[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(sessionId);
}

// src/deployment-attempt.ts
function isBuildTimeout(progress, error) {
  return progress?.failure_kind === "build_timeout" || progress?.failure_kind === "platform" && typeof error === "string" && error.startsWith("\u672C\u6B21\u6784\u5EFA\u8D85\u8FC7\u7B49\u5F85\u4E0A\u9650\uFF0C\u5E73\u53F0\u6B63\u5728\u505C\u6B62\u4EFB\u52A1\u5E76\u6E05\u7406\u4E34\u65F6\u8D44\u6E90");
}
function followsDeploymentAttempt(progress) {
  return Boolean(progress && !["succeeded", "submission_rejected", "cancelled", "restored", "failed", "recovery_required"].includes(progress.phase));
}

// src/runtime-log-failure.ts
function detectRuntimeLogFailure(runtimeLog) {
  let tail = (runtimeLog ?? "").slice(-4e3);
  if (!tail.trim()) return void 0;
  const startupMatches = [...tail.matchAll(/(?:^|\n)[^\n]*(?:Standard Commons Logging discovery|:: Spring Boot ::|Starting [A-Z]\w*Application|Uvicorn running on|Listening on http)/gi)];
  if (startupMatches.length > 0) {
    tail = tail.slice(startupMatches.at(-1).index);
  }
  const springCrash = /APPLICATION FAILED TO START|Error starting ApplicationContext|BeanCreationException|UnsatisfiedDependencyException|SpringApplication\.lambda\$callRunners/i.test(tail);
  const gracefulCrash = /o\.s\.b\.w\.e\.tomcat\.GracefulShutdown|Commencing graceful shutdown/i.test(tail) && /Exception|Error|Shutdown completed/i.test(tail);
  const genericCrash = /Traceback \(most recent call last\):|ModuleNotFoundError:|ImportError:|SyntaxError:|Cannot find module|UnhandledPromiseRejection|EADDRINUSE|panic:|FATAL:/i.test(tail);
  if (springCrash || gracefulCrash || genericCrash) {
    return "\u5BB9\u5668\u8FD0\u884C\u65E5\u5FD7\u68C0\u6D4B\u5230\u542F\u52A8\u6216\u8FD0\u884C\u5F02\u5E38\uFF0C\u5EFA\u8BAE\u70B9\u51FB\u300C\u8BA9 AI \u5206\u6790\u4FEE\u590D\u95EE\u9898\u300D\u6392\u67E5\u6839\u56E0\u3002";
  }
  return void 0;
}

// src/host/analysis-budget.ts
import { existsSync as existsSync2 } from "node:fs";
import { dirname as dirname3 } from "node:path";
var ANALYSIS_TIMEOUT_MS = 15 * 6e4;
var ANALYSIS_PROGRESS_EXTENSION_MS = 8 * 6e4;
var ANALYSIS_MAX_TIMEOUT_MS = 30 * 6e4;
var ANALYSIS_SOFT_NUDGE_STEPS = 12;
var ANALYSIS_URGENT_NUDGE_STEPS = 20;
var ANALYSIS_SOFT_NUDGE_MS = 6 * 6e4;
var ANALYSIS_URGENT_NUDGE_MS = 10 * 6e4;
var AnalysisBudget = class {
  startedAt;
  hardDeadlineAt;
  currentDeadlineAt;
  steps = 0;
  softSent = false;
  urgentSent = false;
  draftSaved = false;
  submitted = false;
  unexpectedToolCalls = 0;
  assessment;
  constructor(options = {}) {
    const now = options.startedAt ?? Date.now();
    this.startedAt = now;
    this.currentDeadlineAt = now + ANALYSIS_TIMEOUT_MS;
    this.hardDeadlineAt = now + ANALYSIS_MAX_TIMEOUT_MS;
    this.assessment = Boolean(options.assessment);
  }
  get deadlineAt() {
    return this.currentDeadlineAt;
  }
  initialTimeoutMs() {
    return ANALYSIS_TIMEOUT_MS;
  }
  resetWindow(now = Date.now()) {
    this.startedAt = now;
    this.currentDeadlineAt = now + ANALYSIS_TIMEOUT_MS;
    this.hardDeadlineAt = now + ANALYSIS_MAX_TIMEOUT_MS;
    this.steps = 0;
    this.softSent = false;
    this.urgentSent = false;
    this.unexpectedToolCalls = 0;
    return ANALYSIS_TIMEOUT_MS;
  }
  markDraftSaved() {
    this.draftSaved = true;
  }
  markSubmitted() {
    this.submitted = true;
  }
  extendOnProgress(now = Date.now()) {
    const target = Math.min(now + ANALYSIS_PROGRESS_EXTENSION_MS, this.hardDeadlineAt);
    if (target <= this.currentDeadlineAt) return void 0;
    this.currentDeadlineAt = target;
    const remaining = target - now;
    return remaining > 0 ? remaining : void 0;
  }
  onStep(now = Date.now()) {
    if (this.assessment || this.submitted) return void 0;
    this.steps += 1;
    const elapsed = now - this.startedAt;
    if (!this.urgentSent && (this.steps >= ANALYSIS_URGENT_NUDGE_STEPS || elapsed >= ANALYSIS_URGENT_NUDGE_MS)) {
      this.urgentSent = true;
      this.softSent = true;
      return {
        level: "urgent",
        summary: "\u5206\u6790\u5373\u5C06\u8D85\u65F6\uFF0C\u8BF7\u7ACB\u5373\u4FDD\u5B58\u8349\u7A3F\u5E76\u63D0\u4EA4",
        message: "\u672C\u8F6E\u5206\u6790\u5373\u5C06\u8FBE\u5230\u65F6\u95F4\u4E0A\u9650\u3002\u8BF7\u505C\u6B62\u8BFB\u53D6\u65B0\u6587\u4EF6\u6216\u8FD0\u884C\u63A2\u7D22\u811A\u672C\uFF0C\u7ACB\u5373\u628A\u5DF2\u786E\u8BA4\u7684\u5185\u5BB9\u8C03\u7528 opc_delivery_draft \u843D\u76D8\uFF0C\u968F\u540E\u8C03\u7528 opc_delivery_submit_draft\uFF08\u6216 opc_delivery_submit\uFF09\u5B8C\u6210\u63D0\u4EA4\uFF1B\u786E\u6709\u963B\u585E\u9879\u76F4\u63A5\u5199\u5165 unresolved\u3002"
      };
    }
    if (!this.softSent && !this.draftSaved && (this.steps >= ANALYSIS_SOFT_NUDGE_STEPS || elapsed >= ANALYSIS_SOFT_NUDGE_MS)) {
      this.softSent = true;
      return {
        level: "soft",
        summary: "\u8BF7\u5C3D\u5FEB\u6536\u655B\u5E76\u5206\u6BB5\u4FDD\u5B58\u63D0\u6848\u8349\u7A3F",
        message: "\u5F53\u524D\u5206\u6790\u5DF2\u8017\u65F6\u8F83\u591A\u4F46\u5C1A\u672A\u4FDD\u5B58\u63D0\u6848\u8349\u7A3F\u3002\u8BF7\u505C\u6B62\u91CD\u590D\u6D4F\u89C8\u6E90\u7801\u6216\u4F7F\u7528\u901A\u7528\u4EE3\u7801\u6267\u884C\u811A\u672C\u53CD\u590D\u626B\u63CF\uFF0C\u907F\u514D\u8FC7\u5EA6\u7EA0\u7ED3\u7EC6\u8282\uFF1B\u6309\u5DF2\u786E\u8BA4\u4E8B\u5B9E\u5C3D\u5FEB\u7528 opc_delivery_propose_file \u548C opc_delivery_draft \u5206\u6BB5\u4FDD\u5B58\u65B9\u6848\uFF08\u5C0F\u578B\u63D0\u6848\u53EF\u76F4\u63A5\u8C03\u7528 opc_delivery_submit\uFF09\u3002"
      };
    }
    return void 0;
  }
  onUnexpectedToolCall(toolName) {
    if (this.assessment || this.submitted || !toolName || toolName === "run_code" || toolName.startsWith("opc_delivery_")) return void 0;
    this.unexpectedToolCalls += 1;
    if (this.unexpectedToolCalls === 1) {
      return {
        level: "soft",
        summary: "\u8BF7\u4EC5\u4F7F\u7528\u4EA4\u4ED8\u4E13\u7528\u5DE5\u5177\uFF0C\u4E0D\u8981\u8FD0\u884C\u811A\u672C\u626B\u76D8",
        message: `\u7981\u6B62\u8C03\u7528 ${toolName} \u7B49\u901A\u7528\u811A\u672C\u5DE5\u5177\u904D\u5386\u6E90\u7801\u6216\u9690\u85CF\u76EE\u5F55\uFF08\u65E0\u5173\u76EE\u5F55\u548C\u566A\u97F3\u6587\u4EF6\u5DF2\u7531\u5E73\u53F0\u81EA\u52A8\u8FC7\u6EE4\u5E76\u5728\u6253\u5305\u65F6\u6392\u9664\uFF09\u3002\u8BF7\u4EC5\u4F7F\u7528 opc_delivery_inspect \u8BFB\u53D6\u5173\u952E\u6E90\u7801\uFF0C\u5E76\u5C3D\u5FEB\u901A\u8FC7 opc_delivery_propose_file \u4E0E opc_delivery_draft \u4FDD\u5B58\u65B9\u6848\u3002`
      };
    }
    if (this.unexpectedToolCalls === 3) {
      return {
        level: "urgent",
        summary: "\u7ACB\u5373\u505C\u6B62\u811A\u672C\u5DE5\u5177\u5E76\u63D0\u4EA4\u5F53\u524D\u63D0\u6848",
        message: `\u4F60\u5DF2\u591A\u6B21\u8C03\u7528\u975E\u4EA4\u4ED8\u5DE5\u5177\uFF08${toolName}\uFF09\u3002\u8BF7\u7ACB\u523B\u505C\u6B62\u6240\u6709\u811A\u672C\u6267\u884C\u548C\u91CD\u590D\u63A2\u67E5\uFF0C\u76F4\u63A5\u57FA\u4E8E\u5F53\u524D\u5DF2\u638C\u63E1\u7684\u4E8B\u5B9E\u8C03\u7528 opc_delivery_draft \u843D\u76D8\uFF0C\u5E76\u8C03\u7528 opc_delivery_submit_draft\uFF08\u6216 opc_delivery_submit\uFF09\u5B8C\u6210\u63D0\u4EA4\u3002`
      };
    }
    return void 0;
  }
};
function scheduleAnalysisInject(shouldRun, inject2) {
  queueMicrotask(() => {
    if (!shouldRun()) return;
    try {
      inject2();
    } catch {
    }
  });
}
function createDeliveryToolGuard(getAllowedTools) {
  return (exec) => {
    const allowed = getAllowedTools();
    if (!allowed || exec.name === "run_code" || allowed.has(exec.name)) return void 0;
    const names = [...allowed].join("\u3001");
    return `\u5F53\u524D\u5904\u4E8E OPC \u5E94\u7528\u90E8\u7F72/\u66F4\u65B0\u9636\u6BB5\uFF0C\u7981\u6B62\u6267\u884C ${exec.name}\u3002\u8BF7\u4EC5\u4F7F\u7528\u672C\u9636\u6BB5\u5141\u8BB8\u7684\u4EA4\u4ED8\u5DE5\u5177\uFF08${names}\uFF09\u3002`;
  };
}
function hasUsableSessionCwd(agent, dirExists = existsSync2) {
  const cwd = agent?.session?.header?.cwd ?? agent?.session?.meta?.cwd;
  if (!cwd) return true;
  return dirExists(cwd);
}
function isMissingSessionResumeError(error) {
  const message = error instanceof Error ? error.message : String(error);
  return /working-directory|directory does not exist|ENOENT|not found|no such|missing/i.test(message);
}
function resolvePersistentSessionCwd(root) {
  if (!root) return void 0;
  return dirname3(root);
}
var NO_AVAILABLE_DELIVERY_MODEL_ERROR = "\u5F53\u524D\u6CA1\u6709\u53EF\u7528\u7684 AI \u5206\u6790\u6A21\u578B\uFF1A\u4F01\u4E1A\u5E73\u53F0\u672A\u914D\u7F6E\u9ED8\u8BA4\u6A21\u578B\uFF0C\u4E14 WorkOPC \u672A\u8BBE\u7F6E\u53EF\u7528\u6A21\u578B\u3002\u8BF7\u5148\u5728 WorkOPC \u8BBE\u7F6E\u4E2D\u914D\u7F6E\u6A21\u578B\u6216\u8054\u7CFB\u7BA1\u7406\u5458\u914D\u7F6E\u4F01\u4E1A\u9ED8\u8BA4\u6A21\u578B\u540E\u518D\u8BD5\u3002";
function resolveDefaultDeliveryModel(input) {
  if (input.enterpriseDefault?.provider && input.enterpriseDefault.model) {
    return { provider: input.enterpriseDefault.provider, model: input.enterpriseDefault.model };
  }
  const groups = input.availableGroups ?? [];
  const enterpriseId = input.enterpriseProviderId ?? "opc-benlai-ai";
  const enterpriseGroup = groups.find((group) => group.id === enterpriseId && group.models.length > 0);
  if (enterpriseGroup) {
    const preferred = enterpriseGroup.models.find((item) => item.isDefault === true || item.is_default === true) ?? enterpriseGroup.models[0];
    if (preferred?.id) return { provider: enterpriseGroup.id, model: preferred.id };
  }
  if (input.hostDefault?.provider && input.hostDefault.model) {
    return { provider: input.hostDefault.provider, model: input.hostDefault.model };
  }
  const fallbackGroup = groups.find((group) => group.models.length > 0);
  if (!fallbackGroup) return void 0;
  const fallbackModel = fallbackGroup.models.find((item) => item.isDefault === true || item.is_default === true) ?? fallbackGroup.models[0];
  return fallbackModel?.id ? { provider: fallbackGroup.id, model: fallbackModel.id } : void 0;
}
function needsFallbackRuntimeLogs(failureText) {
  if (!failureText) return true;
  const marker = "[Container logs]\n";
  const index = failureText.indexOf(marker);
  if (index < 0) return true;
  return failureText.slice(index + marker.length).trim().length === 0;
}
var RUNTIME_LOG_ERROR_RE = /(?:^|\s)(?:Caused by:|FATAL|ERROR|Exception\b|Traceback\b|panic:|Could not resolve placeholder|Error creating bean|Application run failed|SyntaxError:|TypeError:|ReferenceError:|ENOENT|ECONNREFUSED|exit code [1-9])/i;
function stripDockerControlChars(text3) {
  let out = "";
  for (let i = 0; i < text3.length; i++) {
    const code = text3.charCodeAt(i);
    if (code >= 32 || code === 9 || code === 10 || code === 13) {
      out += text3[i];
    }
  }
  return out;
}
function extractDiagnosticRuntimeLogs(raw, maxChars = 12e3) {
  if (!raw) return "";
  const cleaned = stripDockerControlChars(raw).trim();
  if (cleaned.length <= maxChars) return cleaned;
  const lines = cleaned.split(/\r?\n/);
  const errorIndex = lines.findIndex((line) => RUNTIME_LOG_ERROR_RE.test(line));
  if (errorIndex < 0) {
    return cleaned.slice(-maxChars);
  }
  const headBudget = Math.floor(maxChars * 0.6);
  const tailBudget = Math.max(1e3, maxChars - headBudget - 64);
  const startLine = Math.max(0, errorIndex - 15);
  const endLine = Math.min(lines.length, errorIndex + 60);
  let rootWindow = lines.slice(startLine, endLine).join("\n");
  if (rootWindow.length > headBudget) {
    rootWindow = rootWindow.slice(0, headBudget);
  }
  const tail = cleaned.slice(-tailBudget);
  if (endLine >= lines.length || rootWindow.includes(tail.slice(0, Math.min(120, tail.length)))) {
    return `${rootWindow}
${tail}`.slice(-maxChars);
  }
  return `${rootWindow}
...
${tail}`.slice(0, maxChars);
}
function compactBuildLogForFailure(log) {
  if (!log) return "";
  const cleaned = stripDockerControlChars(log).trim();
  const successMarker = "Build has finished successfully!";
  const markerIndex = cleaned.lastIndexOf(successMarker);
  if (markerIndex < 0) {
    return cleaned.length > 8e3 ? cleaned.slice(-8e3) : cleaned;
  }
  return cleaned.slice(markerIndex);
}
var STALE_CONTAINER_LOG_ERROR_RE = /^\[Container logs\]\s+(?:invalid character\b|runtime log request failed\b|unavailable\b).*$/gm;
function mergeFailureContext(input, maxChars = 24e3) {
  const cleanText = (text3) => {
    if (!text3) return "";
    return stripDockerControlChars(text3).replace(STALE_CONTAINER_LOG_ERROR_RE, "").replace(/\n{3,}/g, "\n\n").trim();
  };
  const runtimeSection = input.runtimeLogs ? `[Container logs]
${extractDiagnosticRuntimeLogs(input.runtimeLogs, 12e3)}` : "";
  const buildSection = compactBuildLogForFailure(cleanText(input.buildLog));
  const currentSection = compactBuildLogForFailure(cleanText(input.currentFailure));
  const parts = [
    currentSection,
    cleanText(input.errorMessage),
    buildSection && buildSection !== currentSection ? buildSection : ""
  ].filter(Boolean);
  if (!runtimeSection) {
    const combined = parts.join("\n");
    return combined.length > maxChars ? combined.slice(-maxChars) : combined;
  }
  const reservedForRuntime = Math.min(12500, runtimeSection.length + 1);
  const prefixBudget = Math.max(0, maxChars - reservedForRuntime);
  let prefix = parts.join("\n");
  if (prefix.length > prefixBudget) {
    prefix = prefix.slice(-prefixBudget);
  }
  return prefix ? `${prefix}
${runtimeSection}` : runtimeSection.slice(-maxChars);
}
function resolveFreshAgentOptions(primary, existingModel, fallbackSelection) {
  const pick = primary ?? existingModel ?? fallbackSelection;
  if (!pick?.provider || !pick?.model) return void 0;
  return {
    provider: pick.provider,
    model: pick.model,
    ...pick.reasoningEffort === void 0 ? {} : { reasoningEffort: pick.reasoningEffort }
  };
}

// src/host/python-runtime.ts
import { execFile as execFile2, spawn } from "node:child_process";
import { existsSync as existsSync3, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { posix, win32 } from "node:path";
import { promisify as promisify2 } from "node:util";
var execFileAsync2 = promisify2(execFile2);
var PROBE_SCRIPT = 'import json, sys; print(json.dumps({"v": list(sys.version_info[:2]), "exe": sys.executable}))';
var MIN_PYTHON_MAJOR = 3;
var MIN_PYTHON_MINOR = 9;
var WINDOWS_APPS_SEGMENT = /[\\/]Microsoft[\\/]WindowsApps(?:[\\/]|$)/i;
var WINDOWS_SAFE_ENV_KEYS = /* @__PURE__ */ new Set([
  "systemroot",
  "windir",
  "systemdrive",
  "userprofile",
  "homedrive",
  "homepath",
  "localappdata",
  "appdata",
  "programdata",
  "temp",
  "tmp",
  "comspec",
  "pathext"
]);
function workerEnv(platform2 = process.platform, sourceEnv = process.env) {
  const env = { LANG: "en_US.UTF-8" };
  const pathValue = sourceEnv.PATH ?? sourceEnv.Path;
  if (pathValue !== void 0) env.PATH = pathValue;
  if (sourceEnv.HOME !== void 0) env.HOME = sourceEnv.HOME;
  if (platform2 === "win32") {
    const seen = /* @__PURE__ */ new Set(["lang", "path", "home"]);
    for (const [key, value] of Object.entries(sourceEnv)) {
      if (value === void 0) continue;
      const lower = key.toLowerCase();
      if (!WINDOWS_SAFE_ENV_KEYS.has(lower) || seen.has(lower)) continue;
      seen.add(lower);
      env[key] = value;
    }
  }
  return env;
}
function isSupportedVersion(version) {
  return Array.isArray(version) && version.length >= 2 && typeof version[0] === "number" && typeof version[1] === "number" && (version[0] > MIN_PYTHON_MAJOR || version[0] === MIN_PYTHON_MAJOR && version[1] >= MIN_PYTHON_MINOR);
}
function safeReadDir(readDir, dir) {
  try {
    return readDir(dir);
  } catch {
    return [];
  }
}
function versionSortKey(name2) {
  const dotted = name2.match(/(\d+)\.(\d+)/);
  if (dotted) {
    const base = Number.parseInt(dotted[1], 10) * 1e3 + Number.parseInt(dotted[2], 10);
    return base * 2 + (/-32$/i.test(name2) ? 0 : 1);
  }
  const compact = name2.match(/python(\d)(\d+)/i);
  if (compact) {
    const base = Number.parseInt(compact[1], 10) * 1e3 + Number.parseInt(compact[2], 10);
    return base * 2 + (/-32$/i.test(name2) ? 0 : 1);
  }
  return 0;
}
function isWindowsAppsPath(pathValue) {
  return WINDOWS_APPS_SEGMENT.test(pathValue);
}
function candidateKey(candidate, platform2) {
  const pathApi = platform2 === "win32" ? win32 : posix;
  const normalizedCmd = pathApi.isAbsolute(candidate.command) ? pathApi.normalize(candidate.command) : candidate.command;
  const cmdKey = platform2 === "win32" ? normalizedCmd.toLowerCase() : normalizedCmd;
  return `${cmdKey}\0${candidate.prefixArgs.join("\0")}`;
}
function bundledPythonCandidates(options = {}) {
  const platform2 = options.platform ?? process.platform;
  const pathApi = platform2 === "win32" ? win32 : posix;
  const execPath = options.execPath ?? process.execPath;
  const resourcesPath = options.resourcesPath ?? process.resourcesPath;
  const env = options.env ?? process.env;
  const homeDir = options.homeDir ?? homedir();
  const exists = options.exists ?? existsSync3;
  const executable = pathApi.dirname(execPath);
  const workopcHome = env.DSH_HOME?.trim() || pathApi.join(homeDir, ".workopc");
  const legacyDshHome = pathApi.join(homeDir, ".dsh");
  const runtimeDirs = [
    env.DSH_PRIMARY_RUNTIME_DIR?.trim(),
    env.DSH_DESKTOP_PRIMARY_RUNTIME_DIR?.trim()
  ].filter((value) => Boolean(value));
  const relExecutables = platform2 === "win32" ? ["dependencies/python/python.exe"] : ["dependencies/python/bin/python3", "dependencies/python/bin/python"];
  const paths = [];
  for (const dir of runtimeDirs) {
    for (const rel of relExecutables) paths.push(pathApi.join(dir, rel));
  }
  if (resourcesPath) {
    for (const rel of relExecutables) paths.push(pathApi.join(resourcesPath, "runtime/primary-runtime", rel));
  }
  if (platform2 === "win32") {
    paths.push(
      pathApi.join(executable, "resources/runtime/primary-runtime/dependencies/python/python.exe"),
      pathApi.join(executable, "../resources/runtime/primary-runtime/dependencies/python/python.exe"),
      pathApi.join(executable, "../../python/python.exe"),
      pathApi.join(workopcHome, "dsh-runtimes/dsh-primary-runtime/dependencies/python/python.exe"),
      pathApi.join(legacyDshHome, "dsh-runtimes/dsh-primary-runtime/dependencies/python/python.exe")
    );
  } else {
    paths.push(
      pathApi.join(executable, "../Resources/runtime/primary-runtime/dependencies/python/bin/python3"),
      pathApi.join(executable, "../resources/runtime/primary-runtime/dependencies/python/bin/python3"),
      pathApi.join(executable, "../../python/bin/python3"),
      pathApi.join(workopcHome, "dsh-runtimes/dsh-primary-runtime/dependencies/python/bin/python3"),
      pathApi.join(legacyDshHome, "dsh-runtimes/dsh-primary-runtime/dependencies/python/bin/python3")
    );
  }
  const seen = /* @__PURE__ */ new Set();
  const result = [];
  for (const candidatePath of paths) {
    const key = platform2 === "win32" ? pathApi.normalize(candidatePath).toLowerCase() : pathApi.normalize(candidatePath);
    if (seen.has(key)) continue;
    seen.add(key);
    if (exists(candidatePath)) {
      result.push({ command: candidatePath, prefixArgs: [] });
    }
  }
  return result;
}
function parseWindowsRegistryPythonPaths(output) {
  const results = [];
  let inInstallPath = false;
  for (const rawLine of output.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    if (/^HKEY_/i.test(line)) {
      inInstallPath = /\\InstallPath$/i.test(line);
      continue;
    }
    if (!inInstallPath) continue;
    const execMatch = line.match(/^ExecutablePath\s+REG_(?:SZ|EXPAND_SZ)\s+(.+)$/i);
    if (execMatch?.[1]) {
      results.push(execMatch[1].trim());
      continue;
    }
    const defaultMatch = line.match(/^\([^)]+\)\s+REG_(?:SZ|EXPAND_SZ)\s+(.+)$/i);
    if (defaultMatch?.[1]) {
      const base = defaultMatch[1].trim();
      if (base) results.push(/\.exe$/i.test(base) ? base : win32.join(base, "python.exe"));
    }
  }
  return results;
}
async function defaultQueryWindowsRegistry() {
  const roots = [
    "HKCU\\SOFTWARE\\Python",
    "HKLM\\SOFTWARE\\Python",
    "HKLM\\SOFTWARE\\WOW6432Node\\Python"
  ];
  const found = [];
  for (const root of roots) {
    try {
      const { stdout } = await execFileAsync2("reg.exe", ["query", root, "/s"], {
        timeout: 3e3,
        windowsHide: true
      });
      found.push(...parseWindowsRegistryPythonPaths(stdout));
    } catch {
    }
  }
  return found;
}
function windowsInstallDirCandidates(options = {}) {
  const env = options.env ?? process.env;
  const homeDir = options.homeDir ?? homedir();
  const exists = options.exists ?? existsSync3;
  const readDir = options.readDir ?? ((dir) => readdirSync(dir));
  const userProfile = env.USERPROFILE?.trim() || homeDir;
  const localAppData = env.LOCALAPPDATA?.trim() || win32.join(userProfile, "AppData", "Local");
  const appData = env.APPDATA?.trim() || win32.join(userProfile, "AppData", "Roaming");
  const programFiles = env.ProgramFiles?.trim() || "C:\\Program Files";
  const programFilesX86 = env["ProgramFiles(x86)"]?.trim() || "C:\\Program Files (x86)";
  const programData = env.ProgramData?.trim() || "C:\\ProgramData";
  const systemDrive = env.SystemDrive?.trim() || "C:";
  const rootDrive = systemDrive.endsWith("\\") ? systemDrive : `${systemDrive}\\`;
  const candidatePaths = [];
  const versionedParents = [
    win32.join(localAppData, "Programs", "Python"),
    programFiles,
    programFilesX86,
    rootDrive
  ];
  for (const parent of versionedParents) {
    const dirs = safeReadDir(readDir, parent).filter((name2) => /^Python3\d*(?:-[A-Za-z0-9_]+)?$/i.test(name2)).sort((a, b) => versionSortKey(b) - versionSortKey(a));
    for (const dir of dirs) {
      candidatePaths.push(win32.join(parent, dir, "python.exe"), win32.join(parent, dir, "python3.exe"));
    }
  }
  for (const uvRoot of [win32.join(localAppData, "uv", "python"), win32.join(appData, "uv", "python")]) {
    const dirs = safeReadDir(readDir, uvRoot).filter((name2) => /^cpython-3\./i.test(name2)).sort((a, b) => versionSortKey(b) - versionSortKey(a));
    for (const dir of dirs) {
      candidatePaths.push(win32.join(uvRoot, dir, "python.exe"));
    }
  }
  const pyenvVersionsDir = win32.join(userProfile, ".pyenv", "pyenv-win", "versions");
  for (const dir of safeReadDir(readDir, pyenvVersionsDir).filter((name2) => /^3\./.test(name2)).sort((a, b) => versionSortKey(b) - versionSortKey(a))) {
    candidatePaths.push(win32.join(pyenvVersionsDir, dir, "python.exe"));
  }
  const scoopApps = win32.join(userProfile, "scoop", "apps");
  for (const dir of safeReadDir(readDir, scoopApps).filter((name2) => /^python/i.test(name2)).sort((a, b) => versionSortKey(b) - versionSortKey(a))) {
    candidatePaths.push(win32.join(scoopApps, dir, "current", "python.exe"));
  }
  candidatePaths.push(win32.join(userProfile, "scoop", "shims", "python.exe"));
  const chocoBase = env.ChocolateyInstall?.trim() || win32.join(programData, "chocolatey");
  candidatePaths.push(win32.join(chocoBase, "bin", "python.exe"), win32.join(chocoBase, "bin", "python3.exe"));
  for (const condaRoot of [
    win32.join(userProfile, "miniconda3"),
    win32.join(userProfile, "anaconda3"),
    win32.join(userProfile, "miniforge3"),
    win32.join(userProfile, "mambaforge"),
    win32.join(localAppData, "miniconda3"),
    win32.join(localAppData, "anaconda3"),
    win32.join(localAppData, "miniforge3"),
    win32.join(programData, "miniconda3"),
    win32.join(programData, "anaconda3"),
    win32.join(programData, "miniforge3")
  ]) {
    candidatePaths.push(win32.join(condaRoot, "python.exe"));
  }
  const seen = /* @__PURE__ */ new Set();
  const result = [];
  for (const candidatePath of candidatePaths) {
    const key = win32.normalize(candidatePath).toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    if (exists(candidatePath)) {
      result.push({ command: candidatePath, prefixArgs: [] });
    }
  }
  return result;
}
function pathCandidates(options) {
  const { platform: platform2, env, exists } = options;
  const pathApi = platform2 === "win32" ? win32 : posix;
  const rawPath = env.PATH ?? env.Path ?? "";
  const pathSep = platform2 === "win32" ? ";" : ":";
  const entries = rawPath.split(pathSep).map((entry) => entry.trim().replace(/^"+|"+$/g, "")).filter(Boolean);
  const names = platform2 === "win32" ? ["python3.exe", "python.exe"] : ["python3", "python"];
  const regular = [];
  const windowsApps = [];
  for (const dir of entries) {
    const targetList = platform2 === "win32" && isWindowsAppsPath(dir) ? windowsApps : regular;
    for (const name2 of names) {
      const fullPath = pathApi.join(dir, name2);
      if (exists(fullPath)) {
        targetList.push({ command: fullPath, prefixArgs: [] });
      }
    }
  }
  if (platform2 !== "win32") {
    regular.push({ command: "python3", prefixArgs: [] }, { command: "python", prefixArgs: [] });
  }
  return { regular, windowsApps };
}
function windowsLauncherCandidates(options) {
  const { env, homeDir, exists } = options;
  const systemRoot = env.SystemRoot?.trim() || env.SYSTEMROOT?.trim() || env.WINDIR?.trim() || "C:\\Windows";
  const userProfile = env.USERPROFILE?.trim() || homeDir;
  const localAppData = env.LOCALAPPDATA?.trim() || win32.join(userProfile, "AppData", "Local");
  const paths = [
    win32.join(systemRoot, "py.exe"),
    win32.join(localAppData, "Programs", "Python", "Launcher", "py.exe")
  ];
  const rawPath = env.PATH ?? env.Path ?? "";
  for (const dir of rawPath.split(";").map((entry) => entry.trim().replace(/^"+|"+$/g, "")).filter(Boolean)) {
    paths.push(win32.join(dir, "py.exe"));
  }
  const seen = /* @__PURE__ */ new Set();
  const result = [];
  for (const candidatePath of paths) {
    const key = win32.normalize(candidatePath).toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    if (exists(candidatePath)) {
      result.push({ command: candidatePath, prefixArgs: ["-3"] });
    }
  }
  return result;
}
async function defaultProbePython(candidate, env, signal) {
  return new Promise((resolve2) => {
    let settled = false;
    const finish = (result) => {
      if (settled) return;
      settled = true;
      resolve2(result);
    };
    let child;
    try {
      child = spawn(candidate.command, [...candidate.prefixArgs, "-I", "-B", "-X", "utf8", "-c", PROBE_SCRIPT], {
        stdio: ["ignore", "pipe", "ignore"],
        env,
        signal,
        timeout: 5e3,
        windowsHide: true
      });
    } catch {
      finish({ ok: false });
      return;
    }
    let stdout = "";
    child.stdout.setEncoding("utf8");
    child.stdout.on("data", (chunk) => {
      if (stdout.length < 4096) stdout += chunk;
    });
    child.on("error", () => finish({ ok: false }));
    child.on("close", (code) => {
      if (code !== 0) {
        finish({ ok: false });
        return;
      }
      try {
        const parsed = JSON.parse(stdout.trim());
        if (!isSupportedVersion(parsed.v)) {
          finish({ ok: false });
          return;
        }
        finish({
          ok: true,
          version: [parsed.v[0], parsed.v[1]],
          executable: typeof parsed.exe === "string" && parsed.exe ? parsed.exe : void 0
        });
      } catch {
        finish({ ok: false });
      }
    });
  });
}
var cachedResolution;
function resetPythonResolutionCache() {
  cachedResolution = void 0;
}
async function discoverPython(options = {}) {
  const platform2 = options.platform ?? process.platform;
  const env = options.env ?? process.env;
  const homeDir = options.homeDir ?? homedir();
  const exists = options.exists ?? existsSync3;
  const readDir = options.readDir ?? ((dir) => readdirSync(dir));
  const queryRegistry = options.queryRegistry ?? defaultQueryWindowsRegistry;
  const probe = options.probe ?? defaultProbePython;
  const childEnv = workerEnv(platform2, env);
  const tried = /* @__PURE__ */ new Set();
  const tryCandidates = async (candidates) => {
    for (const candidate of candidates) {
      options.signal?.throwIfAborted();
      const key = candidateKey(candidate, platform2);
      if (tried.has(key)) continue;
      tried.add(key);
      const result = await probe(candidate, childEnv, options.signal);
      options.signal?.throwIfAborted();
      if (!result.ok) continue;
      if (candidate.prefixArgs.length > 0 && result.executable && exists(result.executable)) {
        const direct = { command: result.executable, prefixArgs: [] };
        const directProbe = await probe(direct, childEnv, options.signal);
        options.signal?.throwIfAborted();
        if (directProbe.ok) return direct;
      }
      return candidate;
    }
    return void 0;
  };
  const bundledMatch = await tryCandidates(bundledPythonCandidates({
    platform: platform2,
    execPath: options.execPath,
    resourcesPath: options.resourcesPath,
    env,
    homeDir,
    exists
  }));
  if (bundledMatch) return bundledMatch;
  const fromPath = pathCandidates({ platform: platform2, env, exists });
  const pathMatch = await tryCandidates(fromPath.regular);
  if (pathMatch) return pathMatch;
  if (platform2 === "win32") {
    const launcherMatch = await tryCandidates(windowsLauncherCandidates({ env, homeDir, exists }));
    if (launcherMatch) return launcherMatch;
    const dirMatch = await tryCandidates(windowsInstallDirCandidates({ env, homeDir, exists, readDir }));
    if (dirMatch) return dirMatch;
    const registryPaths = await queryRegistry();
    const registryCandidates = registryPaths.filter((p) => exists(p)).map((p) => ({ command: p, prefixArgs: [] }));
    const registryMatch = await tryCandidates(registryCandidates);
    if (registryMatch) return registryMatch;
    const userProfile = env.USERPROFILE?.trim() || homeDir;
    const localAppData = env.LOCALAPPDATA?.trim() || win32.join(userProfile, "AppData", "Local");
    const storeCandidates = [...fromPath.windowsApps];
    for (const name2 of ["python3.exe", "python.exe"]) {
      const storePath = win32.join(localAppData, "Microsoft", "WindowsApps", name2);
      if (exists(storePath)) storeCandidates.push({ command: storePath, prefixArgs: [] });
    }
    const storeMatch = await tryCandidates(storeCandidates);
    if (storeMatch) return storeMatch;
  }
  throw new Error("\u9700\u8981 Python 3.9 \u6216\u4EE5\u4E0A\u7248\u672C\uFF1A\u8BF7\u5B89\u88C5\u540E\u91CD\u65B0\u6253\u5F00 DSH\u3002\u539F\u9879\u76EE\u672A\u6539\u52A8\u3002");
}
async function awaitWithAbort(promise, signal) {
  if (!signal) return promise;
  signal.throwIfAborted();
  return new Promise((resolve2, reject) => {
    const onAbort = () => reject(signal.reason instanceof Error ? signal.reason : new Error("Aborted"));
    signal.addEventListener("abort", onAbort, { once: true });
    promise.then(
      (value) => {
        signal.removeEventListener("abort", onAbort);
        resolve2(value);
      },
      (error) => {
        signal.removeEventListener("abort", onAbort);
        reject(error);
      }
    );
  });
}
async function resolvePythonInterpreter(options = {}) {
  options.signal?.throwIfAborted();
  if (options.useCache === false) {
    return discoverPython(options);
  }
  if (!cachedResolution) {
    const { signal: _signal, ...sharedOptions } = options;
    const pending = discoverPython(sharedOptions).catch((error) => {
      if (cachedResolution === pending) cachedResolution = void 0;
      throw error;
    });
    cachedResolution = pending;
  }
  return awaitWithAbort(cachedResolution, options.signal);
}

// src/host/app-delivery.ts
var ROLLBACK_NOTICE = "\u56DE\u6EDA\u6062\u590D\u4EE3\u7801\u4E0E\u8FD0\u884C\u914D\u7F6E\uFF0C\u4E0D\u81EA\u52A8\u56DE\u9000\u6570\u636E\u5E93/\u5377\u4E2D\u7684\u4E1A\u52A1\u6570\u636E\uFF1B\u65E7\u4EE3\u7801\u548C\u65B0\u6570\u636E\u517C\u5BB9\u6027\u4ECD\u9700\u9A8C\u8BC1\u3002";
function normalizeSourceDrift(raw) {
  const added = Array.isArray(raw?.added) ? raw.added.map(String) : [];
  const modified = Array.isArray(raw?.modified) ? raw.modified.map(String) : [];
  const removed = Array.isArray(raw?.removed) ? raw.removed.map(String) : [];
  const status = raw?.status === "drifted" || raw?.status === "missing" || raw?.status === "not_applicable" ? raw.status : "clean";
  return {
    status,
    changed: Boolean(raw?.changed),
    sourceExists: Boolean(raw?.source_exists),
    sourceRoot: typeof raw?.source_root === "string" ? raw.source_root : "",
    added,
    modified,
    removed,
    totalChanges: Number.isFinite(raw?.total_changes) ? Number(raw.total_changes) : added.length + modified.length + removed.length
  };
}
function formatDriftFeedbackSummary(drift) {
  const parts = [];
  if (drift.modified.length) parts.push(`\u4FEE\u6539 ${drift.modified.length} \u9879\uFF08${drift.modified.slice(0, 6).join("\u3001")}${drift.modified.length > 6 ? " \u7B49" : ""}\uFF09`);
  if (drift.added.length) parts.push(`\u65B0\u589E ${drift.added.length} \u9879\uFF08${drift.added.slice(0, 6).join("\u3001")}${drift.added.length > 6 ? " \u7B49" : ""}\uFF09`);
  if (drift.removed.length) parts.push(`\u5220\u9664 ${drift.removed.length} \u9879\uFF08${drift.removed.slice(0, 6).join("\u3001")}${drift.removed.length > 6 ? " \u7B49" : ""}\uFF09`);
  return parts.length ? `\u5DF2\u540C\u6B65\u672C\u673A\u6700\u65B0\u6E90\u7801\uFF08\u5171 ${drift.totalChanges} \u5904\u53D8\u66F4\uFF1A${parts.join("\uFF1B")}\uFF09\uFF0C\u8BF7\u57FA\u4E8E\u6700\u65B0\u6E90\u7801\u4E0E\u5931\u8D25\u65E5\u5FD7\u7EE7\u7EED\u5206\u6790\u4FEE\u590D\u3002` : "";
}
function analysisQuestions(proposal) {
  const pendingAccount = proposal?.adminAccountPending ? [`\u8BF7${proposal?.contract?.admin_account?.mode === "create" ? "\u8BBE\u7F6E" : "\u586B\u5199\u5DF2\u6709\u7684"}\u7BA1\u7406\u5458\u8D26\u53F7\u548C\u5BC6\u7801\uFF0C\u76F4\u63A5\u5728\u5F53\u524D\u5BF9\u8BDD\u56DE\u590D\u300C\u8D26\u53F7\uFF1A\u2026\u300D\u548C\u300C\u5BC6\u7801\uFF1A\u2026\u300D\uFF08\u53EF\u5206\u4E24\u884C\u6216\u540C\u884C\u7528\u7A7A\u683C\u9694\u5F00\uFF09\u3002`] : [];
  return [.../* @__PURE__ */ new Set([...pendingAccount, ...proposal?.unresolved ?? [], ...proposal?.contract?.unresolved ?? []])];
}
function formatPublishRejectionError(status, message) {
  if (status === 409 && message === "deployment artifacts do not match the archived delivery revision") {
    return "\u53D1\u5E03\u5236\u54C1\u4E0E\u5E73\u53F0\u5F52\u6863\u4E0D\u4E00\u81F4\u3002\u8BF7\u8FD4\u56DE\u6838\u5BF9\u65B9\u6848\u91CD\u65B0\u751F\u6210\u4EA4\u4ED8\u5305\uFF0C\u518D\u786E\u8BA4\u53D1\u5E03\u3002";
  }
  if (message === "a data resource target changed after confirmation; reconcile the resource before deployment") {
    return "\u5E73\u53F0\u68C0\u6D4B\u5230\u5DF2\u7ED1\u5B9A\u7684\u6570\u636E\u8D44\u6E90\uFF08\u5982\u6570\u636E\u5E93\uFF09\u8FDE\u63A5\u76EE\u6807\u4E0E\u7EBF\u4E0A\u5DF2\u786E\u8BA4\u7248\u672C\u4E0D\u4E00\u81F4\uFF0C\u5DF2\u62E6\u622A\u672C\u6B21\u53D1\u5E03\u3002\u4FEE\u6539\u914D\u7F6E\u8868\u5355\u65E0\u6CD5\u89E3\u51B3\u6B64\u95EE\u9898\uFF0C\u8BF7\u8054\u7CFB\u8FD0\u7EF4\u6216\u5E73\u53F0\u7BA1\u7406\u5458\u6838\u5BF9\u8D44\u6E90\u914D\u7F6E\u4E0E\u7EBF\u4E0A\u7248\u672C\u8BB0\u5F55\u540E\u518D\u53D1\u5E03\u3002\uFF08\u539F\u59CB\u9519\u8BEF\uFF1Aa data resource target changed after confirmation; reconcile the resource before deployment\uFF09";
  }
  return message;
}
function readAdminReply(plan, text3) {
  let username = text3.match(/^\s*(?:[-*•]\s*)?(?:账号|帐号|用户名|username)\s*[：:=]\s*([^\r\n]+)$/im)?.[1]?.trim();
  let password = text3.match(/^\s*(?:[-*•]\s*)?(?:密码|password)\s*[：:=]\s*([^\r\n]+)$/im)?.[1]?.trim();
  if (!username || !password) {
    const userFirst = text3.match(/(?:^|[\s,，;；])(?:账号|帐号|用户名|username)\s*[：:=]\s*([^\r\n]+?)[\s,，;；]+(?:密码|password)\s*[：:=]\s*([^\r\n]+)/i);
    const passFirst = userFirst ? void 0 : text3.match(/(?:^|[\s,，;；])(?:密码|password)\s*[：:=]\s*([^\r\n]+?)[\s,，;；]+(?:账号|帐号|用户名|username)\s*[：:=]\s*([^\r\n]+)/i);
    if (userFirst) {
      username = userFirst[1].replace(/[,，;；]+$/, "").trim();
      password = userFirst[2].trim();
    } else if (passFirst) {
      password = passFirst[1].replace(/[,，;；]+$/, "").trim();
      username = passFirst[2].trim();
    }
  }
  if (!username || !password || username.length > 4096 || password.length > 4096 || /\0/.test(username + password)) return void 0;
  return { profile: plan.profile, mode: plan.mode, username, password };
}
function appendAnalysisFeedback(job, text3) {
  job.conversation = [...job.conversation ?? [], { role: "user", text: text3, revision: job.revisionCount }];
  job.feedbackHistory = job.feedbackHistory ? `${job.feedbackHistory}

\u672C\u6B21\u8865\u5145\uFF08\u6709\u51B2\u7A81\u65F6\u4EE5\u672C\u6B21\u4E3A\u51C6\uFF09\uFF1A
${text3}` : text3;
}
function matchesReceipt(log, hashes) {
  return !!hashes?.["app.tar"] && typeof log === "string" && log.includes(`[Artifact] app.tar:${hashes["app.tar"]}
`) && (!hashes["delivery.json"] || log.includes(`[Artifact] delivery.json:${hashes["delivery.json"]}
`));
}
function checkPublishReceipt(job, receipt) {
  if (receipt.request_id && receipt.request_id !== job.requestId) throw new Error("\u53D1\u5E03\u56DE\u6267\u8BF7\u6C42\u53F7\u4E0D\u4E00\u81F4");
  if (receipt.app_url && receipt.app_url !== job.url) throw new Error("\u5E73\u53F0\u8FD4\u56DE\u5730\u5740\u4E0E\u786E\u8BA4\u5730\u5740\u4E0D\u540C");
  if (receipt.app_tar_sha256 && receipt.app_tar_sha256 !== job.hashes?.["app.tar"] || job.hashes?.["delivery.json"] && receipt.delivery_plan_sha256 !== job.hashes["delivery.json"]) {
    throw new Error("\u53D1\u5E03\u56DE\u6267\u5236\u54C1\u6458\u8981\u4E0D\u4E00\u81F4");
  }
  if (Object.hasOwn(receipt, "published_version") && (!Number.isSafeInteger(receipt.published_version) || receipt.published_version < 0 || receipt.status === "running" && receipt.published_version !== receipt.version)) throw new Error("\u53D1\u5E03\u56DE\u6267\u6B63\u5F0F\u7248\u672C\u65E0\u6548");
  if (["accepted", "building", "built", "activating", "runtime_ready", "promoting", "running", "failed"].includes(receipt.status) && (!Number.isSafeInteger(receipt.version) || receipt.version < 1)) throw new Error("\u53D1\u5E03\u56DE\u6267\u7F3A\u5C11\u6709\u6548\u7248\u672C");
}
function verificationCredentialFields(contract) {
  const fields = /* @__PURE__ */ new Map();
  for (const api of contract.apis ?? []) {
    if (["header", "bearer"].includes(api.auth?.type) && api.auth.env) fields.set(api.auth.env, "session");
  }
  for (const profile of [contract.auth_profile, ...Object.values(contract.auth_profiles ?? {})]) {
    if (profile?.token_env) fields.set(profile.token_env, "session");
    if (profile?.username_env) fields.set(profile.username_env, "username");
    if (profile?.password_env) fields.set(profile.password_env, "password");
  }
  return [...fields].map(([key, kind]) => ({ key, kind }));
}
function probeMatches(result, status, expected) {
  if (result.status !== status) return false;
  try {
    return contains(JSON.parse(result.content), expected);
  } catch {
    return false;
  }
}
function loopbackConnection(key, value) {
  if (["HOST", "PORT", "BIND_HOST", "LISTEN_HOST"].includes(key.toUpperCase()) || !/URL|URI|DSN|HOST|ENDPOINT|CONNECTION|SERVER/i.test(key)) {
    return false;
  }
  return /(?:^|:\/\/|@|tcp\(|(?:host|server)\s*=)(?:localhost|127\.\d+\.\d+\.\d+|\[::1\])(?=[:/,;)]|$)/i.test(value.trim());
}
function normalizeLocalSourcePath(raw) {
  if (typeof raw !== "string") return "";
  const trimmed = raw.trim();
  if (trimmed.length >= 2 && (trimmed.startsWith('"') && trimmed.endsWith('"') || trimmed.startsWith("'") && trimmed.endsWith("'"))) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}
function isExampleConfigPath(relPath) {
  const normalized = relPath.replace(/\\/g, "/");
  const base = normalized.slice(normalized.lastIndexOf("/") + 1).toLowerCase();
  const dot = base.lastIndexOf(".");
  const stem = dot > 0 ? base.slice(0, dot) : base;
  const suffixRe = /(?:^|[._-])(?:example|sample|template)$/;
  return suffixRe.test(base) || suffixRe.test(stem);
}
var hash = (value) => createHash6("sha256").update(value).digest("hex");
var fingerprint = (value) => hash(JSON.stringify(value));
function contains(actual, expected) {
  if (expected === void 0) return false;
  if (Array.isArray(expected)) return Array.isArray(actual) && (expected.length ? expected.every((e) => actual.some((a) => contains(a, e))) : !actual.length);
  if (expected && typeof expected === "object") return actual !== null && typeof actual === "object" && Object.entries(expected).every(([k, v]) => contains(actual[k], v));
  return actual === expected;
}
var workerQueues = /* @__PURE__ */ new Map();
async function serializeByRoot(rootKey, signal, fn) {
  if (!rootKey) return fn();
  const resolved = resolve(rootKey);
  const key = process.platform === "win32" ? resolved.toLowerCase() : resolved;
  const previous = workerQueues.get(key) ?? Promise.resolve();
  let release;
  const gate = new Promise((resolveGate) => {
    release = resolveGate;
  });
  const tail = previous.catch(() => {
  }).then(() => gate);
  workerQueues.set(key, tail);
  void tail.finally(() => {
    if (workerQueues.get(key) === tail) workerQueues.delete(key);
  });
  try {
    if (signal) {
      signal.throwIfAborted();
      let onAbort;
      try {
        await Promise.race([
          previous.catch(() => {
          }),
          new Promise((_, reject) => {
            onAbort = () => reject(signal.reason instanceof Error ? signal.reason : new Error("Aborted"));
            signal.addEventListener("abort", onAbort, { once: true });
          })
        ]);
      } finally {
        if (onAbort) signal.removeEventListener("abort", onAbort);
      }
    } else {
      await previous.catch(() => {
      });
    }
    signal?.throwIfAborted();
    return await fn();
  } finally {
    release();
  }
}
async function renameWithRetry(src, dest) {
  const retryable = /* @__PURE__ */ new Set(["EPERM", "EBUSY", "EACCES"]);
  for (let attempt = 0; ; attempt++) {
    try {
      await rename3(src, dest);
      return;
    } catch (error) {
      const code = error?.code;
      if (process.platform === "win32" && code && retryable.has(code) && attempt < 6) {
        await new Promise((resolve2) => setTimeout(resolve2, 15 * (attempt + 1)));
        continue;
      }
      throw error;
    }
  }
}
async function worker(input, signal) {
  const rootKey = typeof input?.root === "string" && input.root ? input.root : void 0;
  return serializeByRoot(rootKey, signal, async () => {
    const path = fileURLToPath2(new URL("../../runtime/worker.py", import.meta.url));
    const workerPath = import.meta.url.endsWith("/lib/index.js") ? fileURLToPath2(new URL("../runtime/worker.py", import.meta.url)) : path;
    const runtime = workerPath.replace(/([\\/])app\.asar([\\/]dsh[\\/]node_modules[\\/]dsh-plugin-opc[\\/]runtime[\\/])/u, "$1app.asar.unpacked$2");
    const python = await resolvePythonInterpreter({ signal });
    return new Promise((resolve2, reject) => {
      const child = spawn2(python.command, [...python.prefixArgs, "-I", "-B", "-X", "utf8", runtime], {
        stdio: ["pipe", "pipe", "pipe"],
        env: workerEnv(),
        signal,
        timeout: 12e4,
        windowsHide: true
      });
      let stdout = "", stderr = "", exceeded = false;
      const outputLimit = ["assemble_proposal", "assemble_current_proposal", "validate", "bundle"].includes(input.action) ? 64e6 : 8e6;
      child.stdout.setEncoding("utf8");
      child.stderr.setEncoding("utf8");
      child.stdout.on("data", (data) => {
        stdout += data;
        if (stdout.length > outputLimit) {
          exceeded = true;
          child.kill();
        }
      });
      child.stderr.on("data", (data) => {
        if (stderr.length < 2e3) stderr += data;
      });
      child.on("error", (error) => {
        if (error.message.includes("ENOENT")) resetPythonResolutionCache();
        reject(new Error(error.message.includes("ENOENT") ? "\u9700\u8981 Python 3.9 \u6216\u4EE5\u4E0A\u7248\u672C\uFF1A\u8BF7\u5B89\u88C5\u540E\u91CD\u65B0\u6253\u5F00 DSH\u3002\u539F\u9879\u76EE\u672A\u6539\u52A8\u3002" : error.message));
      });
      child.on("close", (code, closeSignal) => {
        if (exceeded) return reject(new Error("\u5206\u6790\u8F93\u51FA\u8D85\u8FC7\u9650\u5236\uFF0C\u8BF7\u7F29\u5C0F\u8BFB\u53D6\u8303\u56F4"));
        try {
          const result = JSON.parse(stdout);
          if (!result.ok) throw new Error(result.error);
          resolve2(result.value);
        } catch (error) {
          if (stdout) {
            reject(new Error(error instanceof Error ? error.message : String(error)));
            return;
          }
          const trimmedStderr = stderr.trim().slice(0, 500);
          const detail = trimmedStderr ? `\uFF1A${trimmedStderr}` : closeSignal ? `\uFF08\u8FDB\u7A0B\u88AB\u4FE1\u53F7 ${closeSignal} \u4E2D\u6B62\uFF09` : code !== 0 && code !== null ? `\uFF08\u9000\u51FA\u7801 ${code}\uFF09` : "\uFF08\u672A\u8FD4\u56DE\u4EFB\u4F55\u8F93\u51FA\uFF09";
          reject(new Error(`\u5E94\u7528\u51C6\u5907\u5DE5\u5177\u672A\u80FD\u542F\u52A8${detail}`));
        }
      });
      child.stdin.on("error", () => {
      });
      child.stdin.end(JSON.stringify(input));
    });
  });
}
var AppRequestError = class extends Error {
  constructor(status, message, code, blockingRequestId) {
    super(message);
    this.status = status;
    this.code = code;
    this.blockingRequestId = blockingRequestId;
  }
  status;
  code;
  blockingRequestId;
};
var AppDelivery = class {
  constructor(core, home, credentials, options = {}) {
    this.core = core;
    this.home = home;
    this.credentials = credentials;
    this.options = options;
  }
  core;
  home;
  credentials;
  options;
  busy = /* @__PURE__ */ new Set();
  analyses = /* @__PURE__ */ new Map();
  adminReplies = /* @__PURE__ */ new Map();
  preparedProposals = /* @__PURE__ */ new Map();
  validateSessionReuse;
  validateModelAvailability;
  analyze;
  getOptions() {
    return { ...this.options };
  }
  updateOptions(next) {
    this.options = {
      ...this.options,
      ...next.appDomainRoot !== void 0 ? { appDomainRoot: next.appDomainRoot } : {},
      ...next.appDefaultPort !== void 0 ? { appDefaultPort: next.appDefaultPort } : {}
    };
    this.core.emit("change");
  }
  scope(expected) {
    const captured = this.core.auth.contexts.captureApplication(expected);
    const directory = join5(this.home, "opc", "apps", identityHash(captured.context));
    return { ...captured, directory };
  }
  async save(root, job, trackActivity = true) {
    if (trackActivity) job.activityAt = Date.now();
    await mkdir4(root, { recursive: true, mode: 448 });
    const temp = join5(root, `job-${randomUUID4()}.tmp`);
    try {
      await writeFile4(temp, JSON.stringify(job), { mode: 384 });
      await renameWithRetry(temp, join5(root, "job.json"));
    } finally {
      await rm2(temp, { force: true }).catch(() => {
      });
    }
    this.core.emit("change");
  }
  async directories(directory) {
    const entries = await readdir2(directory).catch((error) => {
      if (error.code === "ENOENT") return [];
      throw error;
    });
    return [directory, ...entries.filter((id) => /^[a-f0-9]{64}$/.test(id)).map((id) => join5(directory, id))];
  }
  async open(directory, id) {
    if (!/^[a-f0-9-]{36}$/.test(id)) throw new Error("\u65E0\u6548\u4EFB\u52A1");
    for (const parent of await this.directories(directory)) {
      const root = join5(parent, id);
      try {
        const { skillMarkdown: _, ...job } = JSON.parse(await readFile3(join5(root, "job.json"), "utf8"));
        job.activityAt ??= await stat(join5(root, "job.json")).then((info) => info.mtimeMs, () => job.createdAt);
        return { root, job };
      } catch (error) {
        if (error.code !== "ENOENT") throw error;
      }
    }
    throw Object.assign(new Error("\u5E94\u7528\u4EFB\u52A1\u4E0D\u5B58\u5728"), { code: "ENOENT" });
  }
  recordFailureState(job, errorMsg, extraLog, remoteVersion, stage = "deployment") {
    job.status = "failed";
    job.failureStage = stage;
    job.error = errorMsg;
    job.failedRevision = job.revision || job.failedRevision;
    const combinedLog = [errorMsg, extraLog].filter(Boolean).join("\n");
    job.failureContext = (job.failureContext ? `${job.failureContext}
${combinedLog}` : combinedLog).slice(-24e3);
    job.failedSnapshot = {
      artifactHashes: job.hashes,
      version: remoteVersion ?? job.version,
      configKeys: job.configKeys ?? [],
      resourceIds: job.resourceIds ?? [],
      storageMounts: job.proposal?.contract?.storage_mounts ?? [],
      verificationError: errorMsg
    };
  }
  async recoverInterrupted(root, job) {
    if (this.analyses.has(job.id)) return;
    const interrupted = { importing: "import", analyzing: "analysis", preparing: "preparation", verifying: "verification" };
    if (job.status === "publishing") {
      job.status = "unknown";
      job.error = "\u53D1\u5E03\u7ED3\u679C\u672A\u77E5\uFF0C\u8BF7\u67E5\u8BE2\u72B6\u6001\uFF0C\u4E0D\u8981\u91CD\u590D\u53D1\u5E03";
    } else if (job.status in interrupted) {
      if (job.status === "verifying" && job.archivedRevision) job.assessmentPending = true;
      job.failureStage = interrupted[job.status];
      job.status = "failed";
      job.error = "\u4E0A\u6B21\u4EFB\u52A1\u4E2D\u65AD\uFF0C\u53EF\u4ECE\u5F53\u524D\u6B65\u9AA4\u7EE7\u7EED";
    } else return;
    await this.save(root, job, false);
  }
  async archivePublishedVersion(scopeDir, job, bundleDir) {
    const { slug, version, requestId, id: jobId } = job;
    if (!/^[a-z][a-z0-9-]{2,39}$/.test(slug) || !version || version <= 0) return;
    const verDir = join5(scopeDir, "versions", slug, `v${version}`);
    await mkdir4(verDir, { recursive: true, mode: 448 });
    const hashes = {};
    for (const name2 of ["app.tar", "app-manifest.json", "summary.json", "delivery.json"]) {
      try {
        const src = join5(bundleDir, name2);
        await copyFile(src, join5(verDir, name2));
        if (name2 === "app.tar" || name2 === "delivery.json") {
          hashes[name2] = hash(await readFile3(src));
        }
      } catch {
      }
    }
    if (Object.keys(hashes).length > 0) {
      const proposalHash = job.proposal ? fingerprint(job.proposal) : void 0;
      await writeFile4(join5(verDir, "summary.json"), JSON.stringify({ version, hashes, jobId, requestId, proposalHash }, null, 2), { mode: 384 }).catch(() => {
      });
    }
  }
  async applyPublishReceipt(scopeDir, root, job, receipt) {
    checkPublishReceipt(job, receipt);
    if (!["accepted", "building", "built", "activating", "runtime_ready", "promoting", "running", "failed", "cancelled"].includes(receipt.status)) return false;
    if (receipt.progress?.phase) {
      const known = job.deploymentProgress;
      const progress = receipt.progress;
      const failureKind = isBuildTimeout(progress, receipt.error_message) ? "build_timeout" : progress.failure_kind;
      job.deploymentProgress = receipt.progress.phase === "unknown" ? {
        ...progress,
        failure_kind: failureKind,
        last_observed_at: known?.last_observed_at,
        last_observed_phase: known?.phase === "unknown" ? known.last_observed_phase : known?.phase
      } : { ...progress, failure_kind: failureKind, last_observed_at: Date.now() };
    }
    job.published = true;
    job.version = Object.hasOwn(receipt, "published_version") ? receipt.published_version || void 0 : receipt.version;
    if (receipt.status === "cancelled") {
      job.status = "cancelled";
      job.error = void 0;
    } else if (receipt.status === "failed" && !followsDeploymentAttempt(job.deploymentProgress)) {
      const facts = [
        receipt.delivery_step && `\u53D1\u5E03\u9636\u6BB5\uFF1A${receipt.delivery_step}`,
        receipt.migration_execution && `\u6570\u636E\u5E93\u8FC1\u79FB\u56DE\u6267\uFF1A${receipt.migration_execution}`,
        receipt.build_log,
        receipt.runtime_logs
      ].filter(Boolean).join("\n");
      job.deploymentLogRevision = void 0;
      if (job.revision && /^[a-f0-9]{32}$/.test(job.revision)) {
        try {
          await writeFile4(join5(root, job.revision, "failed-deployment.log"), [receipt.error_message, facts].filter(Boolean).join("\n"), { mode: 384 });
          job.deploymentLogRevision = job.revision;
        } catch {
          job.events.push("\u672C\u5730\u672A\u80FD\u4FDD\u5B58\u5B8C\u6574\u90E8\u7F72\u65E5\u5FD7\uFF0C\u5DF2\u4FDD\u7559\u5931\u8D25\u6458\u8981");
        }
      }
      this.recordFailureState(job, receipt.error_message || "\u90E8\u7F72\u5931\u8D25", facts.slice(-8e3), job.version);
    } else {
      job.status = "building";
      job.error = void 0;
      if (job.revision && job.version) {
        await this.archivePublishedVersion(scopeDir, job, join5(root, job.revision, "bundle"));
      }
    }
    return true;
  }
  async demoteOtherJobsForSlug(scopeDir, slug, activeJobId) {
    for (const parent of await this.directories(scopeDir)) {
      const entries = await readdir2(parent).catch(() => []);
      for (const id of entries.filter((e) => /^[a-f0-9-]{36}$/.test(e) && e !== activeJobId)) {
        const opened = await this.open(scopeDir, id).catch(() => void 0);
        if (!opened || opened.job.slug !== slug || opened.job.superseded) continue;
        const job = opened.job;
        if (["verified", "awaiting_page_verification"].includes(job.status)) {
          job.status = "ready";
          job.events.push("\u540C\u5E94\u7528\u5DF2\u5207\u6362\u81F3\u5176\u4ED6\u751F\u6548\u7248\u672C\uFF0C\u6B64\u4EFB\u52A1\u5DF2\u5F52\u5165\u5386\u53F2\u8BB0\u5F55");
        } else {
          if (!this.canRetireInitialAttempt(job) || this.busy.has(id)) continue;
          job.events.push("\u8BE5\u5E94\u7528\u5DF2\u901A\u8FC7\u53E6\u4E00\u9879\u4EFB\u52A1\u90E8\u7F72\uFF0C\u672C\u6B21\u9996\u6B21\u90E8\u7F72\u5DF2\u5F52\u5165\u5386\u53F2\u8BB0\u5F55");
        }
        job.superseded = true;
        await this.save(opened.root, job);
      }
    }
  }
  async localJobIds(directory) {
    const directories = await this.directories(directory);
    const entries = (await Promise.all(directories.map((directory2) => readdir2(directory2).catch((error) => {
      if (error.code === "ENOENT") return [];
      throw error;
    })))).flat();
    return [...new Set(entries.filter((id) => /^[a-f0-9-]{36}$/.test(id)))];
  }
  async localAnalysisBaseline(slug, active, expected) {
    const scope = this.scope(expected);
    if (!/^[a-z][a-z0-9-]{2,39}$/.test(slug) || !Number.isSafeInteger(active.version) || active.version < 1 || !active.app_tar_sha256) return void 0;
    const archive = join5(scope.directory, "versions", slug, `v${active.version}`, "summary.json");
    const meta = await readFile3(archive, "utf8").then((text3) => JSON.parse(text3)).catch(() => void 0);
    if (typeof meta?.jobId !== "string") return void 0;
    const record2 = await this.open(scope.directory, meta.jobId).catch(() => void 0);
    scope.assertCurrent();
    const job = record2?.job;
    if (!record2 || !job?.published || job.slug !== slug || job.version !== active.version || !job.revision || !/^[a-f0-9]{32}$/.test(job.revision) || job.hashes?.["app.tar"] !== active.app_tar_sha256 || active.delivery_plan_sha256 && job.hashes?.["delivery.json"] !== active.delivery_plan_sha256) return void 0;
    const inventory = join5(record2.root, job.revision, "approved", "inventory.json");
    return {
      inventory: existsSync4(inventory) ? inventory : void 0,
      proposal: job.proposal && meta.proposalHash === fingerprint(job.proposal) ? job.proposal : void 0
    };
  }
  isIdleLocalDraft(job) {
    return !this.busy.has(job.id) && this.isLocalDraft(job);
  }
  isLocalDraft(job) {
    return !this.analyses.has(job.id) && !job.published && !job.requestId && ["draft", "review", "ready", "failed", "cancelled"].includes(job.status);
  }
  async discardExpiredDraft(directory, id, expected) {
    if (this.busy.has(id)) return false;
    return this.exclusive(id, async () => {
      const entry = await this.open(directory, id).catch((error) => {
        if (error.code !== "ENOENT") throw error;
        return void 0;
      });
      if (!entry) return true;
      const { root, job } = entry;
      if (Date.now() - (job.activityAt ?? Date.now()) < DELIVERY_DRAFT_RETENTION_MS || !this.isLocalDraft(job) || job.deploymentProgress || job.sourceSync) return false;
      const keys = ["orig-", "draft-", "generated-config-", "confirm-", "admin-reply-"].map((prefix) => prefix + id);
      for (const revision of await readdir2(root)) {
        if (/^[a-f0-9]{32}$/.test(revision)) keys.push(`verification-credentials-${id}-${revision}`);
      }
      await rm2(root, { recursive: true, force: true });
      await Promise.allSettled(keys.map((key) => this.credentials.delete?.(key) ?? this.credentials.write(key, {})));
      if (job.reservationId) {
        await this.platform("/check-slug", expected, {
          body: { slug: job.slug, reservation_id: job.reservationId, release: true },
          signal: AbortSignal.timeout(2500)
        }).catch(() => void 0);
      }
      return true;
    });
  }
  async directoryByteSize(dir) {
    let total = 0;
    for (const entry of await readdir2(dir, { withFileTypes: true }).catch(() => [])) {
      const full = join5(dir, entry.name);
      if (entry.isSymbolicLink()) continue;
      if (entry.isDirectory()) total += await this.directoryByteSize(full);
      else if (entry.isFile()) total += (await stat(full).catch(() => ({ size: 0 }))).size;
    }
    return total;
  }
  async clearLocalCache() {
    const context = this.core.auth.contexts.applicationContextId;
    if (!context) return { removed_jobs: 0, freed_bytes: 0 };
    const directory = this.scope(context).directory;
    let removedJobs = 0;
    let freedBytes = 0;
    for (const id of await this.localJobIds(directory)) {
      if (this.busy.has(id) || this.analyses.has(id)) continue;
      await this.exclusive(id, async () => {
        const entry = await this.open(directory, id).catch(() => void 0);
        if (!entry) return;
        const { root, job } = entry;
        if (["importing", "analyzing", "preparing", "publishing", "building", "verifying"].includes(job.status)) return;
        if (!job.published && !job.superseded && ["draft", "review", "ready"].includes(job.status)) return;
        const size = await this.directoryByteSize(root);
        const keys = ["orig-", "draft-", "generated-config-", "confirm-", "admin-reply-"].map((prefix) => prefix + id);
        for (const revision of await readdir2(root).catch(() => [])) {
          if (/^[a-f0-9]{32}$/.test(revision)) keys.push(`verification-credentials-${id}-${revision}`);
        }
        await rm2(root, { recursive: true, force: true });
        await Promise.allSettled(keys.map((key) => this.credentials.delete?.(key) ?? this.credentials.write(key, {})));
        removedJobs += 1;
        freedBytes += size;
      });
    }
    if (removedJobs > 0) this.core.emit("change");
    return { removed_jobs: removedJobs, freed_bytes: freedBytes };
  }
  async list(expected) {
    const scope = this.scope(expected);
    const jobs = await Promise.all((await this.localJobIds(scope.directory)).map(async (id) => {
      const result = await this.open(scope.directory, id).catch((error) => {
        if (error.code !== "ENOENT") throw error;
        return void 0;
      });
      if (!result) return void 0;
      let { job } = result;
      const { root } = result;
      if (!this.busy.has(id) && ["importing", "analyzing", "preparing", "verifying", "publishing"].includes(job.status)) {
        await this.exclusive(id, async () => {
          job = (await this.open(scope.directory, id)).job;
          await this.recoverInterrupted(root, job);
        });
      }
      if (!this.busy.has(id) && job.deploymentCheck === "domain" && ["unknown", "building"].includes(job.status)) {
        await this.verify(id, expected, { automatic: true }).catch(() => void 0);
        job = (await this.open(scope.directory, id)).job;
      } else if (!this.busy.has(id) && ["unknown", "building"].includes(job.status)) {
        const latestJob = await this.open(scope.directory, id);
        if (!this.busy.has(id) && latestJob.job.status === job.status && latestJob.job.requestId === job.requestId) {
          job = latestJob.job;
          try {
            if (job.requestId && (job.status === "unknown" || !job.version)) {
              const receipt = await this.platform(`/${job.slug}/requests/${job.requestId}`, expected);
              if ((job.status === "unknown" || ["running", "failed"].includes(receipt.status)) && !this.busy.has(id)) {
                await this.exclusive(id, async () => {
                  job = (await this.open(scope.directory, id)).job;
                  if (job.status !== latestJob.job.status || job.requestId !== latestJob.job.requestId || job.version !== latestJob.job.version) return;
                  if (await this.applyPublishReceipt(scope.directory, root, job, receipt)) await this.save(root, job);
                });
              }
            }
            if (job.status === "building" && job.version) {
              const remote = await this.platform("/" + job.slug, expected);
              if (remote.status === "failed" && remote.current_version === job.version && !this.busy.has(id)) {
                await this.exclusive(id, async () => {
                  job = (await this.open(scope.directory, id)).job;
                  if (job.status !== "building" || remote.current_version !== job.version) return;
                  this.recordFailureState(job, remote.error_message || "\u90E8\u7F72\u5931\u8D25", remote.build_log?.slice(-8e3), remote.current_version);
                  await this.save(root, job);
                });
              } else if (remote.status === "running" && remote.current_version !== job.version && !this.busy.has(id)) {
                const history = await this.platform("/" + job.slug + "/versions", expected).catch(() => void 0);
                const attempted = history?.versions?.find((version) => version.version === job.version);
                if (attempted?.status === "failed" && attempted.app_tar_sha256 === job.hashes?.["app.tar"]) {
                  await this.exclusive(id, async () => {
                    job = (await this.open(scope.directory, id)).job;
                    if (job.status !== "building" || job.version !== attempted.version) return;
                    this.recordFailureState(job, attempted.error_message || "\u672C\u6B21\u53D1\u5E03\u5931\u8D25\uFF0C\u65E7\u7248\u672C\u4ECD\u5728\u8FD0\u884C", attempted.build_log?.slice(-8e3), job.version);
                    await this.save(root, job);
                  });
                }
              }
            }
          } catch {
          }
        }
      }
      if (this.isIdleLocalDraft(job) && Date.now() - (job.activityAt ?? Date.now()) >= DELIVERY_DRAFT_RETENTION_MS && await this.discardExpiredDraft(scope.directory, id, expected).catch(() => false)) return void 0;
      const view = this.public(job, root);
      const sortAt = typeof job.createdAt === "number" ? job.createdAt : await stat(join5(root, "job.json")).then((info) => info.mtimeMs, () => 0);
      return { view, sortAt };
    }));
    scope.assertCurrent();
    return jobs.filter((entry) => entry !== void 0).sort((a, b) => {
      if (b.sortAt !== a.sortAt) return b.sortAt - a.sortAt;
      const supDiff = Number(Boolean(a.view.superseded)) - Number(Boolean(b.view.superseded));
      if (supDiff !== 0) return supDiff;
      return Number(b.view.version ?? 0) - Number(a.view.version ?? 0);
    }).map((entry) => entry.view);
  }
  async getJob(id, expected) {
    const scope = this.scope(expected);
    let { root, job } = await this.open(scope.directory, id);
    if (!this.busy.has(id) && ["importing", "analyzing", "preparing", "verifying", "publishing"].includes(job.status)) {
      await this.exclusive(id, async () => {
        job = (await this.open(scope.directory, id)).job;
        await this.recoverInterrupted(root, job);
      });
    }
    scope.assertCurrent();
    const view = this.public(job, root);
    if (await this.hasSuccessfulReplacement(scope.directory, job)) view.superseded = true;
    scope.assertCurrent();
    return view;
  }
  async getDeploymentFollowup(id, expected) {
    const scope = this.scope(expected);
    const { job } = await this.open(scope.directory, id);
    scope.assertCurrent();
    const state = job.status === "ready" && job.superseded && job.published ? "superseded" : job.status;
    if (!["verified", "awaiting_page_verification", "superseded"].includes(state)) return void 0;
    return { name: job.name, url: job.url, version: job.version, state };
  }
  async getConfigReviewContext(id, expected) {
    const scope = this.scope(expected);
    const { job } = await this.open(scope.directory, id);
    scope.assertCurrent();
    if (job.status !== "ready" || job.superseded && job.published) return void 0;
    const configs = Array.isArray(job.proposal?.contract?.configs) ? job.proposal.contract.configs.map((item) => ({
      key: item.key,
      description: item.description,
      required: Boolean(item.required),
      secret: Boolean(item.secret),
      resource_key: item.resource_key,
      default_value: item.secret ? void 0 : item.default_value
    })) : [];
    const storage_mounts = Array.isArray(job.proposal?.contract?.storage_mounts) ? job.proposal.contract.storage_mounts.map((item) => ({
      container_path: item.container_path,
      description: item.description
    })) : [];
    return {
      name: job.name,
      slug: job.slug,
      mode: job.deliveryMode ? job.deliveryMode : job.upgrade ? "update" : "create",
      port: job.port,
      configs,
      storage_mounts,
      ...job.deploymentProgress ? { deployment_progress: job.deploymentProgress } : {},
      ...job.error ? { deployment_error: job.error } : {}
    };
  }
  async canResumeFromChat(id, expected) {
    const scope = this.scope(expected);
    const opened = await this.open(scope.directory, id).catch(() => void 0);
    scope.assertCurrent();
    if (!opened) return false;
    const { job } = opened;
    if (job.superseded || job.sessionPaused) return false;
    if (await this.hasSuccessfulReplacement(scope.directory, job)) return false;
    if (job.status === "review") return analysisQuestions(job.proposal).length > 0;
    if (job.status === "failed") return job.failureStage !== "deployment" || !job.deploymentProgress || job.deploymentProgress.retry_safe === true;
    return job.status === "cancelled";
  }
  async getJobByAnalysisSession(sessionId, expected) {
    const scope = this.scope(expected);
    if (!isDeliveryConversationId(sessionId)) return null;
    const jobs = await Promise.all((await this.localJobIds(scope.directory)).map((id) => this.open(scope.directory, id).catch((error) => {
      if (error.code !== "ENOENT") throw error;
      return void 0;
    })));
    scope.assertCurrent();
    const matches = jobs.flatMap((entry) => entry && this.belongsToSession(entry.job, sessionId) ? [entry] : []).sort((a, b) => Number(this.occupiesSession(b.job)) - Number(this.occupiesSession(a.job)) || (b.job.createdAt ?? 0) - (a.job.createdAt ?? 0) || a.job.id.localeCompare(b.job.id));
    const match = matches[0];
    if (!match) return null;
    const view = await this.getJob(match.job.id, expected);
    const job = match.job;
    if (view.analysisSessionId !== sessionId || view.superseded || !view.requestId || view.requestId !== job.requestId || !["publishing", "building", "verifying"].includes(view.status)) return view;
    const receipt = await this.platform(`/${view.slug}/requests/${view.requestId}`, expected, { signal: AbortSignal.timeout(2500) }).then((receipt2) => {
      if (receipt2.request_id !== view.requestId) return void 0;
      checkPublishReceipt(job, receipt2);
      return receipt2;
    }).catch(() => void 0);
    scope.assertCurrent();
    if (receipt?.status === "running") {
      return { ...view, deploymentProgress: { ...receipt.progress, phase: "succeeded" } };
    }
    return receipt?.progress ? { ...view, deploymentProgress: receipt.progress } : view;
  }
  belongsToSession(job, session) {
    return job.analysisSessionId === session || Boolean(job.analysisSessions?.includes(session));
  }
  occupiesSession(job) {
    if (job.superseded || job.sessionPaused) return false;
    if (this.busy.has(job.id)) return true;
    if (job.status === "verified") return false;
    if (this.isIdleLocalDraft(job) && Date.now() - (job.activityAt ?? Date.now()) >= DELIVERY_SESSION_IDLE_MS) return false;
    return !["failed", "cancelled"].includes(job.status) || Boolean(job.deploymentProgress && job.deploymentProgress.phase !== "succeeded" && !job.deploymentProgress.retry_safe);
  }
  canRetireInitialAttempt(job) {
    return !job.upgrade && ["draft", "review", "ready", "failed", "cancelled"].includes(job.status) && (!job.deploymentProgress || job.deploymentProgress.retry_safe);
  }
  async hasSuccessfulReplacement(directory, job) {
    if (job.superseded || !this.canRetireInitialAttempt(job) || !job.createdAt) return Boolean(job.superseded);
    for (const id of await this.localJobIds(directory)) {
      if (id === job.id) continue;
      const other = await this.open(directory, id).then((entry) => entry.job).catch((error) => {
        if (error.code !== "ENOENT") throw error;
        return void 0;
      });
      if (other?.status === "verified" && other.slug === job.slug && other.url === job.url && (other.createdAt ?? 0) > job.createdAt && (!job.published || other.version !== job.version)) return true;
    }
    return false;
  }
  async assertCurrentDelivery(directory, job) {
    if (await this.hasSuccessfulReplacement(directory, job)) throw new Error("\u6B64\u4EA4\u4ED8\u5DF2\u5F52\u5165\u5386\u53F2\uFF0C\u8BF7\u4ECE\u5F53\u524D\u5E94\u7528\u53D1\u8D77\u5347\u7EA7");
  }
  async checkSlug(slug, expected, reservation) {
    const trimmed = slug.trim();
    if (!/^[a-z][a-z0-9-]{2,39}$/.test(trimmed)) throw new Error("\u5E94\u7528\u552F\u4E00\u6807\u8BC6\u9700\u4E3A 3\u201340 \u4F4D\u5C0F\u5199\u5B57\u6BCD\u3001\u6570\u5B57\u6216\u8FDE\u5B57\u7B26\uFF0C\u4E14\u4EE5\u5B57\u6BCD\u5F00\u5934");
    const res = await this.platform("/check-slug", expected, { body: {
      slug: trimmed,
      ...reservation ? { reservation_id: reservation.id, name: reservation.name } : {}
    } });
    const configuredRoot = (this.options.appDomainRoot ?? "").trim().replace(/^https?:\/\//i, "").replace(/\/+$/, "");
    if (configuredRoot && res?.slug) {
      res.app_url = `http://${res.slug}.${configuredRoot}`;
    }
    return res;
  }
  async renewReservation(job, expected) {
    if (!job.reservationId) return;
    await this.platform("/check-slug", expected, { body: {
      slug: job.slug,
      reservation_id: job.reservationId,
      renew: true
    } });
  }
  async opcConfig(expected) {
    this.scope(expected);
    const configuredRoot = (this.options.appDomainRoot ?? "").trim().replace(/^https?:\/\//i, "").replace(/\/+$/, "");
    let appDomainRoot = configuredRoot;
    if (!appDomainRoot) {
      try {
        const probe = await this.platform("/check-slug", expected, { body: { slug: "app-domain-probe" } });
        if (typeof probe?.app_url === "string" && probe.app_url.startsWith("http")) {
          const parsed = new URL(probe.app_url);
          if (parsed.host.startsWith("app-domain-probe.")) {
            appDomainRoot = parsed.host.slice("app-domain-probe.".length);
          }
        }
      } catch {
      }
    }
    const defaultPort = Number.isInteger(this.options.appDefaultPort) && this.options.appDefaultPort >= 1 && this.options.appDefaultPort <= 65535 ? this.options.appDefaultPort : 8080;
    return {
      appDomainRoot,
      defaultPort,
      platformBaseUrl: this.core.auth?.http?.base?.toString()?.replace(/\/+$/, "") ?? ""
    };
  }
  public(job, root) {
    const { proposal, dockerfileContent: _df, configDraft, confirmationToken: _token, analysisSessions: _analysisSessions, autoPrepared, ...rest } = job;
    const hasOrigSet = new Set(job.hasOriginalKeys ?? []);
    const generated = new Set(job.generatedConfigKeys ?? []);
    const supplied = new Map(configDraft?.rows.map((row) => [row.key, row]));
    const effective = new Map(proposal?.effective_configs?.map((row) => [row.key, row]));
    const runtimeConfigs = (proposal?.contract?.configs ?? []).map((c) => {
      const hasOrig = hasOrigSet.has(c.key) && Boolean(c.source);
      const resolved = effective.get(c.key);
      const isExample = typeof c.source?.path === "string" && isExampleConfigPath(c.source.path);
      return {
        key: c.key,
        value: resolved && !resolved.resource_id ? resolved.value : c.resource_id ? "" : c.value ?? c.default ?? "",
        effective_value: resolved?.resource_id ? resolved.value : void 0,
        resource_id: resolved ? resolved.resource_id : c.resource_id,
        resource_key: resolved ? resolved.resource_key : c.resource_key,
        app_default: typeof c.app_default === "string" ? c.app_default : "",
        description: c.description ?? "",
        required: Boolean(c.required),
        secret: Boolean(c.secret),
        has_value: hasOrig || generated.has(c.key) || Boolean(resolved?.value || c.value || c.default || c.resource_id) || Boolean(c.value_plan?.kind === "input" && supplied.get(c.key)?.has_value),
        ...c.value_plan?.kind === "input" ? { needs_user_input: true } : {},
        has_original_value: hasOrig,
        ...isExample ? { is_example_source: true } : {},
        value_source: resolved?.value_source ?? (c.resource_id ? "resource" : generated.has(c.key) ? "generated" : hasOrig ? "original" : "manual"),
        source_label: c.source?.path ? `${isExample ? "\u793A\u4F8B\u6A21\u677F\u53C2\u8003" : "\u6765\u81EA\u539F\u9879\u76EE"} ${c.source.path}` : void 0
      };
    });
    const artifactFiles = job.hashes && job.revision && /^[a-z0-9]+$/i.test(job.revision) ? Object.fromEntries(["app.tar", "app-manifest.json", "summary.json", "delivery.json"].filter((name2) => name2 in job.hashes || name2 === "summary.json").map((name2) => [name2, root ? join5(root, job.revision, "bundle", name2) : join5(job.revision, "bundle", name2)])) : void 0;
    const artifactHash = job.hashes ? fingerprint(job.hashes) : void 0;
    const proposalHash = proposal ? fingerprint(proposal) : void 0;
    const pendingSourceSync = Boolean(
      !job.sourceSyncDisabled && job.sourcePath && (proposal?.changes?.length ?? 0) > 0 && (!job.sourceSync || job.sourceSync.undone || proposalHash && job.sourceSync.proposalHash !== proposalHash)
    );
    return {
      ...rest,
      analysisChatStarting: !job.analysisSessionId && this.analyses.has(job.id),
      analysisChatActive: Boolean(job.analysisSessionId && this.analyses.has(job.id) && ["analyzing", "review"].includes(job.status)),
      model: job.modelSelection?.model ?? "",
      reasoning_effort: job.modelSelection?.reasoningEffort ?? "",
      revision_count: job.revisionCount,
      analysis_mode: job.analysisMode,
      analysis_failure: job.analysisFailure,
      pages_verified: job.pagesVerified,
      artifactHash,
      pendingSourceSync,
      deploymentReviewPending: Boolean(job.status === "ready" && autoPrepared && artifactHash && (configDraft?.protectedOnly || configDraft?.artifactHash !== artifactHash)),
      proposalHash,
      artifacts: artifactFiles,
      runtime_configs: runtimeConfigs,
      verification: {
        status: job.status === "verified" ? job.checks?.some((check2) => check2.operation === "deployment_domain") ? "deployment-domain-confirmed" : job.pagesVerified ? "verified-deployed-page" : "verified-deployed-api" : job.status === "awaiting_page_verification" ? "awaiting_page_verification" : job.status === "failed" ? "failed" : "",
        checks: (job.checks ?? []).map((c) => ({ operation: c.operation, status: c.status, passed: true })),
        pages_verified: Boolean(job.pagesVerified)
      },
      proposal: proposal && {
        delivery_format: proposal.delivery_format,
        readiness: proposal.readiness,
        summary: proposal.summary,
        issues: proposal.issues ?? [],
        unresolved: analysisQuestions(proposal),
        decisions: proposal.decisions ?? [],
        changes: proposal.changes?.map((change) => ({
          id: change.id,
          path: change.path,
          reason: change.reason,
          group: change.group ?? "",
          diff: job.diffs?.[change.path] ?? ""
        })),
        contract: {
          description: proposal.contract.description,
          data_plan: proposal.contract.data_plan,
          runtime: proposal.contract.runtime,
          build_inputs: proposal.contract.build_inputs,
          health: proposal.contract.health,
          configs: (proposal.contract.configs ?? []).map((c) => ({
            ...c,
            default: c.default,
            has_original_value: hasOrigSet.has(c.key) || Boolean(c.has_original_value)
          })),
          resources: proposal.contract.resources ?? [],
          storage_mounts: proposal.contract.storage_mounts ?? [],
          verification_credential_fields: verificationCredentialFields(proposal.contract),
          verification: proposal.contract.verification,
          apis: proposal.contract.apis?.map(({ id, purpose, method, path, auth, effect }) => ({ id, purpose, method, path, auth, effect })),
          pages: proposal.contract.pages?.map(({ purpose, path, actions }) => ({ purpose, path, actions }))
        }
      }
    };
  }
  async platform(path, expected, options = {}) {
    if (!/^\/(?:check-slug|resources|users|dockerfile-templates|publish|deliveries|backups(?:\/[A-Za-z0-9_-]+(?:\/download)?)?|[a-z][a-z0-9-]*(?:\/(?:logs|versions(?:\/[0-9]+\/artifacts\/(?:app\.tar|Dockerfile|manifest\.json|delivery\.json|confirmed-deployment\.json))?|deliveries(?:\/[a-f0-9-]+\/artifacts\/(?:app\.tar|delivery\.json))?|database-schema|postgres-resource|metrics|storage(?:\/backups?)?|recheck|verify|rollback|migrate-data|config|config-values|runtime-management|admins|requests\/[A-Za-z0-9_-]+(?:\/(?:assessment|rehearsal|probe|cancel))?))?)?$/.test(path)) throw new Error("\u4E0D\u652F\u6301\u7684\u5E94\u7528\u64CD\u4F5C");
    const scope = this.scope(expected);
    const token = await this.core.auth.token();
    scope.assertCurrent();
    const url = new URL("/integration/v1/apps" + (path === "/" ? "" : path), this.core.auth.http.base);
    for (const [key, value] of Object.entries(options.query ?? {})) url.searchParams.set(key, value);
    const response = await fetch(url, {
      method: options.method ?? (options.body || options.form ? "POST" : "GET"),
      headers: { Authorization: `Bearer ${token}`, ...options.form ? {} : { "Content-Type": "application/json" } },
      body: options.form ?? (options.body ? JSON.stringify(options.body) : void 0),
      redirect: "error",
      signal: AbortSignal.any([scope.signal, ...options.signal ? [options.signal] : [], AbortSignal.timeout(
        path.endsWith("/rollback") ? 66e4 : path.endsWith("/storage/backup") || path.endsWith("/storage/backups") ? 6e5 : options.form ? 18e4 : 3e4
      )])
    });
    scope.assertCurrent();
    if (response.ok && options.stream) return response;
    if (response.status === 404 && ["/", "/check-slug", "/resources"].includes(path)) throw new AppRequestError(404, "\u6D4B\u8BD5\u670D\u5C1A\u672A\u542F\u7528\u4F01\u4E1A\u5E94\u7528\u90E8\u7F72\u63A5\u53E3\uFF0C\u9700\u8981\u53D1\u5E03\u914D\u5957 Platform \u7248\u672C");
    const contentType = response.headers.get("content-type") ?? "";
    if (response.ok && (options.download || path.endsWith("/app.tar") && !options.query?.file || path.endsWith("/storage/backup") || contentType.includes("application/zip") || contentType.includes("application/x-tar") || contentType.includes("application/octet-stream"))) {
      const chunks = [];
      let length = 0;
      const reader = response.body?.getReader();
      if (!reader) throw new Error("\u5E73\u53F0\u672A\u8FD4\u56DE\u6587\u4EF6\u5185\u5BB9");
      try {
        for (; ; ) {
          const { done, value } = await reader.read();
          if (done) break;
          length += value.byteLength;
          if (length > 64 * 1024 * 1024) throw new Error("\u6587\u4EF6\u8D85\u8FC7\u63D2\u4EF6\u4E0B\u8F7D\u4E0A\u9650 64 MiB\uFF0C\u8BF7\u4ECE Work-OPC \u4E0B\u8F7D");
          chunks.push(value);
        }
      } finally {
        await reader.cancel().catch(() => {
        });
      }
      scope.assertCurrent();
      return { bytes: Buffer.concat(chunks), sha256: response.headers.get("x-artifact-sha256") ?? void 0 };
    }
    const result = await response.json().catch(() => {
      throw new AppRequestError(response.status, `\u5E94\u7528\u63A5\u53E3 HTTP ${response.status}`);
    });
    if (!response.ok) throw new AppRequestError(
      response.status,
      result.error?.message ?? result.error ?? `\u5E94\u7528\u63A5\u53E3 HTTP ${response.status}`,
      result.code ?? result.error?.code,
      result.blocking_request_id
    );
    if (path === "/check-slug" && options.body && "reservation_id" in options.body) {
      const request = options.body;
      if (!request.release && result.available !== false && result.reservation_id !== request.reservation_id) {
        throw new Error("\u5E73\u53F0\u672A\u786E\u8BA4\u5E94\u7528\u6807\u8BC6\u5360\u7528\uFF0C\u8BF7\u5347\u7EA7 Platform \u540E\u91CD\u8BD5");
      }
    }
    return result;
  }
  async create(input, session, expected) {
    if (this.validateModelAvailability) {
      await this.validateModelAvailability(
        session,
        input.keepCurrentSession === true,
        input.modelSelection && typeof input.modelSelection === "object" ? input.modelSelection : void 0
      );
    }
    if (input.keepCurrentSession !== true) return this.createDeliveryJob(input, session, expected);
    const scope = this.scope(expected);
    if (!isDeliveryConversationId(session)) throw new Error("\u8BF7\u5148\u6253\u5F00\u8981\u6CBF\u7528\u7684\u4F1A\u8BDD");
    return this.exclusive(`session:${session}`, async () => {
      const ids = await this.localJobIds(scope.directory);
      let replacement;
      let pauseExisting = false;
      for (const id of ids) {
        const entry = await this.open(scope.directory, id).catch((error) => {
          if (error.code !== "ENOENT") throw error;
          return void 0;
        });
        if (!entry || !this.belongsToSession(entry.job, session) || !this.occupiesSession(entry.job)) continue;
        if (id === input.previousJobId && !entry.job.published && ["draft", "review", "ready"].includes(entry.job.status) && !this.busy.has(id)) {
          replacement = entry;
          continue;
        }
        const canPause = this.isIdleLocalDraft(entry.job);
        if (id === input.pauseSessionJobId && canPause && !replacement) {
          replacement = entry;
          pauseExisting = true;
          continue;
        }
        throw new Error(`\u6B64\u4F1A\u8BDD\u5DF2\u6709\u672A\u5B8C\u6210\u7684\u4EA4\u4ED8\u4EFB\u52A1 [SESSION_CONFLICT:${id}:${canPause ? "idle" : "active"}]`);
      }
      scope.assertCurrent();
      if (this.validateSessionReuse?.(session) === false) {
        return this.createDeliveryJob({ ...input, keepCurrentSession: false }, session, expected);
      }
      if (!replacement) return this.createDeliveryJob(input, session, expected);
      const previousId = replacement.job.id;
      return this.exclusive(previousId, async () => {
        const previous = await this.open(scope.directory, previousId);
        if (pauseExisting ? !this.isLocalDraft(previous.job) : previous.job.published || previous.job.superseded || !["draft", "review", "ready"].includes(previous.job.status)) {
          throw new Error("\u539F\u4EA4\u4ED8\u4EFB\u52A1\u72B6\u6001\u5DF2\u53D8\u5316\uFF0C\u8BF7\u5237\u65B0\u540E\u91CD\u65B0\u5BFC\u5165");
        }
        const created = await this.createDeliveryJob(input, session, expected);
        if (created.status === "draft") {
          if (pauseExisting) {
            previous.job.sessionPaused = true;
            await this.save(previous.root, previous.job, false);
          } else {
            previous.job.superseded = true;
            previous.job.confirmationToken = void 0;
            previous.job.events.push("\u6E90\u7801\u5DF2\u91CD\u65B0\u5BFC\u5165\uFF0C\u672C\u6B21\u8349\u7A3F\u5DF2\u88AB\u66FF\u6362");
            await this.save(previous.root, previous.job);
          }
        }
        return created;
      });
    });
  }
  async createDeliveryJob(input, session, expected) {
    const scope = this.scope(expected);
    if (!/^[a-z][a-z0-9-]{2,39}$/.test(input.slug) || typeof input.name !== "string" || !input.name.trim()) throw new Error("\u8BF7\u586B\u5199\u5E94\u7528\u540D\u79F0\u548C 3\u201340 \u4F4D\u82F1\u6587\u6807\u8BC6");
    let targetUrl;
    let targetName = input.name.trim();
    const defaultPort = Number.isInteger(this.options.appDefaultPort) && this.options.appDefaultPort >= 1 && this.options.appDefaultPort <= 65535 ? this.options.appDefaultPort : 8080;
    const portAuto = input.container_port === void 0;
    let targetPort = portAuto ? defaultPort : input.container_port;
    if (!Number.isInteger(targetPort) || targetPort < 1 || targetPort > 65535) throw new Error("\u5BB9\u5668\u7AEF\u53E3\u5FC5\u987B\u4E3A 1 \u81F3 65535 \u7684\u6574\u6570");
    let targetDesc = typeof input.description === "string" ? input.description.trim() : "";
    let defaultVersionNote = "";
    const previousRecord = input.previousJobId ? await this.open(scope.directory, input.previousJobId) : void 0;
    const previous = previousRecord?.job;
    if (previous && previous.slug !== input.slug) throw new Error("\u91CD\u65B0\u5BFC\u5165\u987B\u4FDD\u6301\u539F\u5E94\u7528\u6807\u8BC6");
    const isUpgrade = Boolean(input.upgrade || previous?.upgrade || previous?.published);
    const id = randomUUID4();
    let reservationId;
    let retryAppId;
    let reusedSource;
    if (isUpgrade) {
      const existing = await this.platform("/" + input.slug, expected);
      if (!existing.can_manage) throw new Error("\u53EA\u6709\u5E94\u7528\u521B\u5EFA\u4EBA\u6216\u7BA1\u7406\u5458\u53EF\u4EE5\u5347\u7EA7\u6B64\u5E94\u7528");
      if (existing.current_version === 0 && (existing.status === "failed" || existing.status === "draft" && !previous?.reservationId)) {
        if (typeof existing.id !== "string" || !existing.id) throw new Error("\u65E0\u6CD5\u6838\u5BF9\u5F85\u91CD\u8BD5\u7684\u5E94\u7528\u6807\u8BC6");
        retryAppId = existing.id;
      } else if (!(existing.current_version > 0)) {
        reservationId = previous?.reservationId;
      }
      targetUrl = existing.app_url;
      targetName = existing.name?.trim() || targetName;
      if (input.container_port === void 0 && Number.isInteger(existing.container_port) && existing.container_port >= 1 && existing.container_port <= 65535) {
        targetPort = existing.container_port;
      }
      if (!targetDesc && typeof existing.description === "string") {
        targetDesc = existing.description;
      }
      defaultVersionNote = retryAppId ? "\u91CD\u65B0\u90E8\u7F72" : "\u5E94\u7528\u5347\u7EA7";
      if (input.reuseSourceVersion !== void 0) {
        const releaseVersion = input.reuseSourceVersion;
        if (!Number.isSafeInteger(releaseVersion) || releaseVersion < 1 || !previousRecord || !previous || previous.version !== releaseVersion || !previous.published || !previous.revision || !previous.hashes || !/^[a-z0-9]+$/i.test(previous.revision)) {
          throw new Error("\u672C\u673A\u6CA1\u6709\u5BF9\u5E94\u53D1\u5E03\u7248\u672C\u7684\u6E90\u7801\u526F\u672C\uFF0C\u8BF7\u9009\u62E9\u672C\u5730\u6E90\u7801");
        }
        const { versions } = await this.platform(`/${input.slug}/versions`, expected);
        const archived = (Array.isArray(versions) ? versions : []).find((version) => version.version === releaseVersion && version.status === "running");
        if (!archived || archived.app_tar_sha256 !== previous.hashes["app.tar"] || previous.hashes["delivery.json"] && archived.delivery_plan_sha256 !== previous.hashes["delivery.json"]) {
          throw new Error("\u672C\u673A\u6E90\u7801\u5BF9\u5E94\u7684\u5236\u54C1\u4E0E\u670D\u52A1\u5668\u5F52\u6863\u4E0D\u4E00\u81F4\uFF0C\u8BF7\u9009\u62E9\u672C\u5730\u6E90\u7801");
        }
        reusedSource = join5(previousRecord.root, previous.revision, "approved/source");
      }
    } else {
      reservationId = previous?.reservationId ?? (typeof input.reservationId === "string" && /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/.test(input.reservationId) ? input.reservationId : id);
      const reserved = await this.checkSlug(input.slug, expected, { id: reservationId, name: targetName });
      if (!reserved.available) throw new Error("\u5E94\u7528\u6807\u8BC6\u5DF2\u88AB\u4F7F\u7528\uFF0C\u8BF7\u6362\u4E00\u4E2A\u6807\u8BC6\uFF1B\u82E5\u9700\u5347\u7EA7\u5DF2\u6709\u5E94\u7528\u8BF7\u9009\u62E9\u5347\u7EA7");
      targetUrl = reserved.app_url;
    }
    if (previous && previous.url !== targetUrl) throw new Error("\u91CD\u65B0\u5BFC\u5165\u987B\u4FDD\u6301\u539F\u5E94\u7528\u5730\u5740");
    scope.assertCurrent();
    const job = {
      id,
      reservationId,
      retryAppId,
      name: targetName,
      slug: input.slug,
      url: targetUrl,
      port: targetPort,
      portAuto,
      description: targetDesc,
      upgrade: isUpgrade,
      deliveryMode: isUpgrade && !retryAppId ? "update" : "initial",
      versionNote: defaultVersionNote,
      createdAt: Date.now(),
      modelSelection: input.modelSelection && typeof input.modelSelection.provider === "string" && typeof input.modelSelection.model === "string" ? { provider: input.modelSelection.provider, model: input.modelSelection.model, reasoningEffort: typeof input.modelSelection.reasoningEffort === "string" ? input.modelSelection.reasoningEffort : void 0 } : void 0,
      feedbackHistory: previous?.feedbackHistory,
      conversation: previous?.conversation?.filter((message) => message.role === "user"),
      session,
      ...input.keepCurrentSession === true ? { keepCurrentSession: true, analysisSessionId: session, analysisSessions: [session] } : input.reusePreviousSession === true && previous?.analysisSessionId ? {
        analysisSessionId: previous.analysisSessionId,
        analysisSessions: [.../* @__PURE__ */ new Set([...previous.analysisSessions ?? [], previous.analysisSessionId])]
      } : {},
      status: "importing",
      events: [reusedSource ? "\u6B63\u5728\u590D\u7528\u5386\u53F2\u53D1\u5E03\u7248\u672C\u6E90\u7801\u526F\u672C" : "\u6B63\u5728\u626B\u63CF\u672C\u673A\u6E90\u7801\u76EE\u5F55"]
    };
    const root = join5(scope.directory, job.id);
    await this.exclusive(job.id, async () => {
      await this.save(root, job);
      try {
        let source;
        let liveDirectory = false;
        if (reusedSource) {
          source = reusedSource;
        } else if (input.zip) {
          throw new Error("\u4E0D\u518D\u652F\u6301 ZIP \u538B\u7F29\u5305\u4E0A\u4F20\uFF0C\u8BF7\u76F4\u63A5\u9009\u62E9\u672C\u673A\u6E90\u7801\u6587\u4EF6\u5939\u8DEF\u5F84");
        } else {
          const normalizedSource = normalizeLocalSourcePath(input.source);
          if (!normalizedSource || !isAbsolute(normalizedSource)) throw new Error("\u8BF7\u9009\u62E9\u6216\u586B\u5199\u672C\u673A\u6E90\u7801\u6587\u4EF6\u5939\u7684\u5B8C\u6574\u8DEF\u5F84");
          source = resolve(normalizedSource);
          const entry = await lstat2(source);
          if (entry.isSymbolicLink() || !entry.isDirectory()) {
            throw new Error("\u8BF7\u9009\u62E9\u672C\u673A\u6E90\u7801\u6587\u4EF6\u5939\u8DEF\u5F84\uFF08\u4E0D\u518D\u652F\u6301 ZIP \u538B\u7F29\u5305\uFF09");
          }
          job.sourcePath = source;
          liveDirectory = true;
        }
        await worker({ action: "prepare", root, source, slug: job.slug, url: job.url, live_directory: liveDirectory }, scope.signal);
        scope.assertCurrent();
        job.status = "draft";
        job.events.push(liveDirectory ? "\u5DF2\u5173\u8054\u672C\u673A\u6E90\u7801\u76EE\u5F55\uFF0C\u6539\u9020\u65B9\u6848\u786E\u8BA4\u540E\u5C06\u81EA\u52A8\u540C\u6B65\u56DE\u8BE5\u76EE\u5F55" : "\u5DF2\u590D\u7528\u5386\u53F2\u53D1\u5E03\u7248\u672C\u6E90\u7801\u526F\u672C\uFF08\u672C\u6B21\u4E0D\u4F1A\u5199\u56DE\u672C\u673A\u76EE\u5F55\uFF09");
      } catch (error) {
        job.status = "failed";
        job.failureStage = "import";
        job.error = String(error);
        if (reservationId && !previous?.reservationId && !isUpgrade) {
          await this.platform("/check-slug", expected, { body: {
            slug: job.slug,
            reservation_id: reservationId,
            release: true
          } }).catch(() => {
          });
        }
      }
      await this.save(root, job);
    });
    return this.public(job, root);
  }
  async reopenReview(id, expected) {
    const scope = this.scope(expected);
    return this.exclusive(id, async () => {
      const { root, job } = await this.open(scope.directory, id);
      await this.assertCurrentDelivery(scope.directory, job);
      if (job.failureStage === "deployment" && job.deploymentProgress && !job.deploymentProgress.retry_safe) {
        throw new Error("\u8BF7\u5148\u786E\u8BA4\u672C\u6B21\u90E8\u7F72\u5DF2\u7ED3\u675F\u5E76\u5B8C\u6210\u6E05\u7406");
      }
      if (job.status === "review" && job.proposal && job.deploymentProgress?.phase !== "submission_rejected") return this.public(job, root);
      if (!["ready", "review", "awaiting_page_verification", "failed"].includes(job.status) || !job.proposal) throw new Error("\u5F53\u524D\u72B6\u6001\u65E0\u6CD5\u8FD4\u56DE\u6539\u9020\u65B9\u6848\u6838\u5BF9");
      let validationError;
      if (job.status === "ready" && job.proposal.delivery_format === 1) {
        try {
          await worker({ action: "validate_deployment_scope", root, proposal: job.proposal }, scope.signal);
        } catch (error) {
          scope.assertCurrent();
          validationError = error instanceof Error ? error.message : String(error);
        }
      }
      job.analysisFailure = validationError;
      job.status = validationError ? "failed" : "review";
      if (validationError) job.failureStage = "analysis";
      if (job.proposal.contract.admin_account && !job.proposal.contract.admin_account.source && !this.adminReplies.has(id) && !(await this.credentials.read(`admin-reply-${id}`)).reply) {
        job.proposal.adminAccountPending = true;
      }
      job.confirmationToken = void 0;
      if (job.deploymentProgress?.phase === "submission_rejected") job.deploymentProgress = void 0;
      job.error = validationError;
      job.events.push(validationError ? "\u4EA4\u4ED8\u58F0\u660E\u672A\u901A\u8FC7\u6821\u9A8C\uFF0C\u53EF\u5728\u539F\u5206\u6790\u4F1A\u8BDD\u7EE7\u7EED\u4FEE\u6B63" : "\u5DF2\u8FD4\u56DE\u6539\u9020\u65B9\u6848\u6838\u5BF9\u9636\u6BB5");
      await this.save(root, job);
      return this.public(job, root);
    });
  }
  async reopenDeployment(id, expected) {
    const scope = this.scope(expected);
    return this.exclusive(id, async () => {
      const { root, job } = await this.open(scope.directory, id);
      await this.assertCurrentDelivery(scope.directory, job);
      if (job.status === "ready" && !job.published && job.revision && job.hashes && job.proposal) {
        if (!job.deploymentProgress) return this.public(job, root);
        if (job.deploymentProgress.phase === "submission_rejected") {
          job.confirmationToken = void 0;
          job.requestId = void 0;
          job.deploymentProgress = void 0;
          job.error = void 0;
          await this.save(root, job);
          return this.public(job, root);
        }
      }
      if (!["failed", "cancelled"].includes(job.status) || !job.published || !job.revision || !job.hashes || !job.proposal) {
        throw new Error("\u5F53\u524D\u4EFB\u52A1\u6CA1\u6709\u53EF\u91CD\u65B0\u90E8\u7F72\u7684\u5931\u8D25\u7248\u672C");
      }
      if (job.deploymentProgress && job.requestId) {
        const receipt = await this.platform(`/${job.slug}/requests/${job.requestId}`, expected);
        checkPublishReceipt(job, receipt);
        if (receipt.progress?.retry_safe !== true) throw new Error("\u8BF7\u7B49\u5E73\u53F0\u786E\u8BA4\u4E0A\u4E00\u8F6E\u5DF2\u7ED3\u675F\u5E76\u5B8C\u6210\u6E05\u7406\uFF0C\u518D\u91CD\u8BD5");
      }
      const remote = await this.platform(`/${job.slug}`, expected);
      if (remote.can_manage !== true || remote.app_url !== job.url) throw new Error("\u6CA1\u6709\u6743\u9650\u91CD\u65B0\u90E8\u7F72\u6B64\u5E94\u7528\uFF0C\u6216\u5E94\u7528\u5730\u5740\u5DF2\u53D8\u5316");
      const saved = job.requestId ? await this.credentials.read(`publish-config-${job.requestId}`) : {};
      const config = saved.rows ? JSON.parse(saved.rows) : Array.isArray(remote.app_config) ? remote.app_config : [];
      const declarations = job.proposal.contract.configs ?? [];
      const allConfigs = [...declarations, ...config.filter((row) => !declarations.some((declared) => declared.key === row.key))];
      const rows = allConfigs.map((declared) => {
        const existing = config.find((row) => row.key === declared.key);
        return {
          key: declared.key,
          resource_id: existing?.resource_id,
          resource_key: existing?.resource_key,
          local_connection_confirmed: existing?.local_connection_confirmed === true,
          value_source: existing?.value_source,
          has_value: existing?.has_value,
          secret: declared.secret === true,
          value: existing?.resource_id ? "" : existing?.value ?? (declared.secret ? "" : declared.default) ?? ""
        };
      });
      await this.credentials.write(`draft-${id}`, Object.fromEntries(rows.map((row) => [row.key, row.value])));
      scope.assertCurrent();
      const priorBindings = job.configDraft?.storageBindings ?? {};
      const existingMounts = Array.isArray(remote.storage_mounts) ? remote.storage_mounts : [];
      const storageBindings = {};
      for (const mount of job.proposal.contract.storage_mounts ?? []) {
        const path = mount.container_path;
        const fromDraft = typeof path === "string" ? priorBindings[path] : void 0;
        const fromRemote = typeof path === "string" ? existingMounts.find((old) => old.container_path === path)?.resource_id : void 0;
        if (typeof fromDraft === "string" && fromDraft) storageBindings[path] = fromDraft;
        else if (typeof fromRemote === "string" && fromRemote) storageBindings[path] = fromRemote;
      }
      job.configDraft = {
        artifactHash: fingerprint(job.hashes),
        rows: rows.map(({ value: _value, ...row }) => row),
        versionNote: job.configDraft?.versionNote ?? job.versionNote ?? "",
        ...Object.keys(storageBindings).length > 0 ? { storageBindings } : {}
      };
      job.confirmationToken = void 0;
      job.status = "ready";
      if (!job.deploymentProgress && job.published) job.upgrade = true;
      job.deploymentProgress = void 0;
      job.published = void 0;
      job.superseded = void 0;
      job.events.push("\u5DF2\u6062\u590D\u5931\u8D25\u7248\u672C\u7684\u4EA4\u4ED8\u5305\u548C\u8FD0\u884C\u914D\u7F6E\uFF0C\u8BF7\u6838\u5BF9\u540E\u91CD\u65B0\u90E8\u7F72");
      await this.save(root, job);
      return this.public(job, root);
    });
  }
  async exclusive(id, fn) {
    if (this.busy.has(id)) throw new Error("\u4EFB\u52A1\u6B63\u5728\u6267\u884C\uFF0C\u8BF7\u7A0D\u5019");
    this.busy.add(id);
    try {
      return await fn();
    } finally {
      this.busy.delete(id);
    }
  }
  async checkSourceDrift(id, expected) {
    const scope = this.scope(expected);
    const { root, job } = await this.open(scope.directory, id);
    await this.assertCurrentDelivery(scope.directory, job);
    const res = await worker({ action: "check_source_drift", root }, scope.signal);
    scope.assertCurrent();
    return normalizeSourceDrift(res);
  }
  async startAnalysis(id, feedback, expected, session, options) {
    const scope = this.scope(expected);
    const { root, job } = await this.open(scope.directory, id);
    await this.assertCurrentDelivery(scope.directory, job);
    if (job.failureStage === "deployment" && job.deploymentProgress && !job.deploymentProgress.retry_safe) {
      throw new Error("\u8BF7\u5148\u786E\u8BA4\u672C\u6B21\u90E8\u7F72\u5DF2\u7ED3\u675F\u5E76\u5B8C\u6210\u6E05\u7406");
    }
    if (!this.analyze) throw new Error("\u6B64 DSH \u7248\u672C\u672A\u63D0\u4F9B\u5E94\u7528\u5206\u6790\u6240\u9700\u7684 Agent \u6269\u5C55");
    if (this.busy.has(id) || ["building", "publishing", "unknown"].includes(job.status)) throw new Error("\u8BF7\u5148\u5B8C\u6210\u5F53\u524D\u90E8\u7F72\u72B6\u6001\u6838\u5BF9");
    if (job.assessmentPending && job.archivedRevision && options?.fromChat) {
      return this.exclusive(id, () => this.advancePreparedDelivery(root, job, expected, options.onChatReady));
    }
    const resume = options?.mode === "resume";
    const waitingForReply = resume && job.status === "review" && analysisQuestions(job.proposal).length > 0;
    const editing = options?.fromChat && ["review", "ready"].includes(job.status);
    if (resume && (!waitingForReply && !editing && !["failed", "cancelled"].includes(job.status) || feedback.trim())) throw new Error("\u53EA\u80FD\u7EE7\u7EED\u5DF2\u6682\u505C\u7684\u5E94\u7528\u51C6\u5907");
    const shouldOpenNewSession = options?.mode !== "repair" && (job.sessionPaused || !options?.fromChat && this.isIdleLocalDraft(job) && Date.now() - (job.activityAt ?? Date.now()) >= DELIVERY_SESSION_IDLE_MS);
    this.busy.add(id);
    if (options?.mode === "repair") {
      job.sessionPaused = void 0;
    }
    if (shouldOpenNewSession) {
      job.sessionPaused = void 0;
      job.keepCurrentSession = false;
      job.analysisSessionId = void 0;
      job.analysisSessions = [];
    }
    if (session && !job.analysisSessionId && !job.analysisSessions?.includes(session)) job.session = session;
    let trimmedFeedback;
    try {
      await this.renewReservation(job, expected);
      if (options?.mode === "repair" && job.failureStage === "deployment" && job.archivedRevision && job.requestId) {
        const receipt = await this.platform(`/${job.slug}/requests/${job.requestId}`, expected, { query: { live_logs: "1" } });
        scope.assertCurrent();
        checkPublishReceipt(job, receipt);
        if (receipt.status !== "failed" || (receipt.progress || job.deploymentProgress) && receipt.progress?.retry_safe !== true) {
          throw new Error("\u8BF7\u5148\u786E\u8BA4\u672C\u6B21\u90E8\u7F72\u5DF2\u7ED3\u675F\u5E76\u5B8C\u6210\u6E05\u7406");
        }
        const evidence = [receipt.error_message, receipt.build_log, receipt.runtime_logs].filter(Boolean).join("\n");
        if (evidence && job.revision && /^[a-f0-9]{32}$/.test(job.revision)) {
          try {
            await writeFile4(join5(root, job.revision, "failed-deployment.log"), evidence, { mode: 384 });
            job.deploymentLogRevision = job.revision;
          } catch {
            job.events.push("\u672C\u5730\u672A\u80FD\u66F4\u65B0\u5B8C\u6574\u90E8\u7F72\u65E5\u5FD7\uFF0C\u5DF2\u4FDD\u7559\u5931\u8D25\u6458\u8981");
          }
        }
        if (evidence) this.recordFailureState(job, receipt.error_message || job.error || "\u5E94\u7528\u90E8\u7F72\u5931\u8D25", evidence.slice(-8e3), job.version);
      }
      trimmedFeedback = feedback.slice(0, 2e4);
      if (options?.sourceSyncStrategy === "refresh") {
        const refreshed = await worker({ action: "refresh_staged_source", root }, scope.signal);
        scope.assertCurrent();
        job.sourceSyncDisabled = void 0;
        job.sourceDrift = void 0;
        const driftSummary = formatDriftFeedbackSummary(normalizeSourceDrift(refreshed.drift));
        if (driftSummary) {
          trimmedFeedback = (trimmedFeedback ? `${trimmedFeedback}
${driftSummary}` : driftSummary).slice(0, 2e4);
          job.events.push("\u5DF2\u540C\u6B65\u672C\u673A\u6700\u65B0\u6E90\u7801\u81F3\u9694\u79BB\u5206\u6790\u5DE5\u4F5C\u533A");
        }
      } else if (options?.sourceSyncStrategy === "snapshot_only") {
        job.sourceSyncDisabled = true;
        job.sourceDrift = void 0;
        job.events.push("\u5DF2\u9501\u5B9A\u4EC5\u57FA\u4E8E\u4E0A\u6B21\u5FEB\u7167\u6392\u67E5\u4FEE\u590D\uFF08\u672C\u6B21\u4E0D\u4F1A\u5199\u56DE\u672C\u673A\u6E90\u7801\u76EE\u5F55\uFF09");
      }
    } catch (error) {
      this.busy.delete(id);
      throw error;
    }
    const controller = new AbortController();
    const analysisSignal = AbortSignal.any([scope.signal, controller.signal]);
    this.analyses.set(id, controller);
    if (resume && job.failureStage === "preparation") job.analysisFailure ??= job.error;
    if (!resume && job.status !== "failed") {
      job.analysisFailure = void 0;
      if (!job.proposal) await rm2(join5(root, "draft_files.json"), { force: true }).catch(() => {
      });
    }
    if (!resume && (options?.mode === "repair" || job.revision && (job.published || job.status === "failed"))) {
      job.analysisMode = "repair";
      job.failedRevision = job.revision || job.failedRevision;
      const prevFailure = job.failureContext || job.error || "";
      job.failureContext = mergeFailureContext({
        currentFailure: prevFailure,
        buildLog: trimmedFeedback
      });
      job.failedSnapshot = {
        artifactHashes: job.hashes,
        version: job.version,
        configKeys: job.configKeys ?? [],
        resourceIds: job.resourceIds ?? [],
        storageMounts: job.proposal?.contract?.storage_mounts ?? [],
        verificationError: job.error || job.failureContext
      };
    } else if (!resume) {
      job.analysisMode = job.analysisMode || "analysis";
      job.failureContext = job.error || job.failureContext;
    }
    job.confirmationToken = void 0;
    if (!resume) {
      job.revisionCount = (job.revisionCount ?? 0) + 1;
      if (trimmedFeedback.trim()) appendAnalysisFeedback(job, trimmedFeedback.trim());
    }
    job.status = waitingForReply ? "review" : "analyzing";
    job.failureStage = void 0;
    job.error = void 0;
    job.checks = void 0;
    job.events.push(
      waitingForReply ? "\u6B63\u5728\u6062\u590D\u5DE6\u4FA7\u5206\u6790\u4F1A\u8BDD" : resume ? "\u{1F504} \u6B63\u5728\u7EE7\u7EED\u51C6\u5907\u5E94\u7528" : job.analysisMode === "repair" ? "\u{1F527} AI \u6B63\u5728\u8BFB\u53D6\u5931\u8D25\u5236\u54C1\u4E0E\u65E5\u5FD7\u8FDB\u884C\u4E13\u9879\u4FEE\u590D\u5206\u6790" : "\u{1F680} AI \u6B63\u5728\u5206\u6790\u6E90\u7801\uFF1B\u5C1A\u672A\u6267\u884C\u53D1\u5E03"
    );
    try {
      await rm2(join5(root, "failed_files_read.json"), { force: true });
      await this.save(root, job);
    } catch (error) {
      this.analyses.delete(id);
      this.busy.delete(id);
      throw error;
    }
    void (async () => {
      try {
        await this.analyze(job, root, trimmedFeedback, analysisSignal, async (sessionId) => {
          analysisSignal.throwIfAborted();
          scope.assertCurrent();
          const analysisSessions = [...(job.analysisSessions ?? []).filter((id2) => id2 !== sessionId), sessionId];
          await this.save(root, { ...job, analysisSessions, analysisSessionId: sessionId });
          job.analysisSessions = analysisSessions;
          job.analysisSessionId = sessionId;
          options?.onChatReady?.();
        }, options?.fromChat);
        analysisSignal.throwIfAborted();
        scope.assertCurrent();
        if (!job.proposal || job.status === "analyzing") throw new Error("AI \u672A\u63D0\u4EA4\u6709\u6548\u6539\u9020\u65B9\u6848\uFF0C\u8BF7\u8865\u5145\u8BF4\u660E\u540E\u91CD\u8BD5");
        if (job.analysisSessionId && job.status === "review" && !analysisQuestions(job.proposal).length) {
          await this.prepareJob(root, job, analysisSignal, scope.assertCurrent, expected, true);
        }
      } catch (error) {
        const msg = controller.signal.aborted ? "\u7528\u6237\u53D6\u6D88\u5206\u6790" : error instanceof Error ? error.message : String(error);
        job.status = controller.signal.aborted ? "cancelled" : "failed";
        if (!controller.signal.aborted) job.failureStage = "analysis";
        job.error = msg;
        if (!controller.signal.aborted && !job.analysisFailure) job.analysisFailure = msg;
      }
      try {
        await this.save(root, job);
      } finally {
        const unused = this.preparedProposals.get(id);
        this.preparedProposals.delete(id);
        if (unused) await rm2(join5(root, unused.revision), { recursive: true, force: true }).catch(() => {
        });
        if (job.status !== "review" || !job.proposal?.adminAccountPending) this.adminReplies.delete(id);
        this.analyses.delete(id);
        this.busy.delete(id);
        options?.onChatReady?.();
        this.core.emit("change");
      }
    })().catch(() => {
    });
    return this.public(job, root);
  }
  async recordAnalysisReply(job, root, text3, signal) {
    if (job.status !== "analyzing" && job.status !== "review") throw new Error("\u5F53\u524D\u5E94\u7528\u51C6\u5907\u9636\u6BB5\u65E0\u6CD5\u63A5\u6536\u56DE\u590D");
    const account = job.proposal?.contract?.admin_account;
    const adminReply = job.proposal?.adminAccountPending && account ? readAdminReply(account, text3) : void 0;
    const proposalWithAccount = adminReply && job.proposal ? { ...job.proposal, adminAccountPending: false } : void 0;
    if (job.status === "review" && adminReply && proposalWithAccount && !analysisQuestions(proposalWithAccount).length) {
      const next2 = {
        ...job,
        proposal: proposalWithAccount,
        analysisFailure: void 0,
        events: [...job.events, "\u5DF2\u6536\u5230\u7BA1\u7406\u5458\u8D26\u5BC6\uFF0C\u7EE7\u7EED\u751F\u6210\u4EA4\u4ED8\u5305"]
      };
      signal.throwIfAborted();
      await this.save(root, { ...next2, proposal: job.proposal });
      this.adminReplies.set(job.id, adminReply);
      Object.assign(job, next2);
      return "";
    }
    const reply = adminReply ? "\u7528\u6237\u5DF2\u7ECF\u5728\u5F53\u524D\u5BF9\u8BDD\u63D0\u4F9B\u7BA1\u7406\u5458\u8D26\u53F7\u548C\u5BC6\u7801\u3002\u4FDD\u7559\u4E0A\u4E00\u7248 admin_account \u8BA4\u8BC1\u65B9\u6848\u4E0E\u5B9E\u9645\u5B58\u50A8\u4F4D\u7F6E\u5E76\u91CD\u65B0\u63D0\u4EA4\uFF0COPC \u4F1A\u6309\u65B9\u6848\u914D\u7F6E\u5E94\u7528\u3002" : text3.slice(0, 2e4);
    signal.throwIfAborted();
    const next = {
      ...job,
      status: "analyzing",
      revisionCount: (job.revisionCount ?? 0) + 1,
      analysisFailure: void 0,
      events: [...job.events, "\u5DF2\u6536\u5230\u5DE6\u4FA7\u4F1A\u8BDD\u7684\u56DE\u590D\uFF0CAI \u7EE7\u7EED\u6539\u9020"]
    };
    appendAnalysisFeedback(next, reply.trim());
    await this.save(root, next);
    if (adminReply) this.adminReplies.set(job.id, adminReply);
    Object.assign(job, next);
    return reply;
  }
  async cancelAnalysis(id, expected) {
    const scope = this.scope(expected);
    await this.open(scope.directory, id);
    scope.assertCurrent();
    const controller = this.analyses.get(id);
    if (!controller) throw new Error("\u5F53\u524D\u6CA1\u6709\u53EF\u53D6\u6D88\u7684\u5206\u6790");
    controller.abort();
  }
  async configDraft(id, expected) {
    const scope = this.scope(expected);
    const { root, job } = await this.open(scope.directory, id);
    if (job.status !== "ready") return null;
    await this.renewReservation(job, expected);
    const sourceConfiguration = await worker({ action: "source_configuration", root, values_visible: true }, scope.signal);
    const dockerfile = job.dockerfileContent ?? "";
    const authored = job.proposal?.delivery_format === 1;
    const catalog = authored ? await this.platform("/resources", expected, { query: { slug: job.slug } }) : void 0;
    let resources = catalog?.resources;
    const values = job.configDraft ? await this.credentials.read(`draft-${id}`) : {};
    const origAll = await this.credentials.read(`orig-${id}`);
    scope.assertCurrent();
    const originalValues = origAll;
    if (catalog?.visible_config_values === true && Array.isArray(resources)) {
      const declarations = job.proposal?.contract?.configs ?? [];
      const expectedKeys = new Set(declarations.flatMap((c) => [c.key, c.resource_key].filter(Boolean)));
      const readyResources = /* @__PURE__ */ new Map();
      for (const resource of resources) {
        const selected = resource.provision_per_application === true && resource.env_keys?.some((key) => expectedKeys.has(key)) ? await this.prepareApplicationPostgres(job.slug, resource.id, expected, scope.signal) : resource;
        readyResources.set(selected.id, selected);
      }
      resources = [...readyResources.values()];
      const requested = resources.flatMap((resource, index) => (resource.env_keys ?? []).filter((key) => expectedKeys.has(key)).map((key) => ({
        key: `R${index}_${key}`,
        resource_id: resource.id,
        resource_key: key,
        index
      })));
      for (let start = 0; start < requested.length; start += 256) {
        const batch = requested.slice(start, start + 256);
        const actual = await this.resolveResourceValues(job.slug, batch, expected);
        for (const entry of batch) {
          if (typeof actual[entry.key] !== "string") continue;
          const resource = resources[entry.index];
          resource.env_preview = { ...resource.env_preview, [entry.resource_key]: actual[entry.key] };
        }
      }
    }
    return {
      ...job.configDraft,
      artifactHash: fingerprint(job.hashes),
      rows: (job.configDraft?.rows ?? []).filter((row) => !authored || job.proposal?.contract.configs?.some((config) => config.key === row.key)).map((row) => ({ ...row, value: values[row.key] ?? "" })),
      originalValues,
      sourceConfiguration,
      dockerfile,
      resources
    };
  }
  async saveConfigDraft(id, input, expected) {
    const scope = this.scope(expected);
    return this.exclusive(id, async () => {
      const { root, job } = await this.open(scope.directory, id);
      if (job.status !== "ready" || input.artifactHash !== fingerprint(job.hashes)) throw new Error("\u4EA4\u4ED8\u7248\u672C\u5DF2\u53D8\u5316\uFF0C\u8BF7\u91CD\u65B0\u6838\u5BF9\u914D\u7F6E");
      const rows = input.rows;
      if (!Array.isArray(rows) || rows.some((row) => !row || typeof row.key !== "string" || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(row.key) || typeof row.value !== "string" || row.resource_id !== void 0 && typeof row.resource_id !== "string") || new Set(rows.map((row) => row.key)).size !== rows.length) throw new Error("\u914D\u7F6E\u8349\u7A3F\u683C\u5F0F\u65E0\u6548");
      if (input.protectedInputs === true) {
        const declarations = job.proposal?.contract?.configs ?? [];
        const allowed = new Map(declarations.filter((c) => c.value_plan?.kind === "input").map((c) => [c.key, c]));
        if (!rows.length || rows.some((row) => !allowed.has(row.key) || !row.value || row.value.includes("\0") || row.value.length > 16384)) {
          throw new Error("\u8868\u5355\u53EA\u63A5\u6536\u5F53\u524D\u63D0\u6848\u58F0\u660E\u7684\u5F85\u586B\u5199\u914D\u7F6E");
        }
        const priorValues = job.configDraft ? await this.credentials.read(`draft-${id}`) : {};
        await this.credentials.write(`draft-${id}`, { ...priorValues, ...Object.fromEntries(rows.map((row) => [row.key, row.value])) });
        scope.assertCurrent();
        const priorRows = (job.configDraft?.rows ?? []).filter((row) => !rows.some((inputRow) => inputRow.key === row.key));
        job.configDraft = {
          artifactHash: input.artifactHash,
          protectedOnly: job.configDraft?.protectedOnly || job.configDraft?.artifactHash !== input.artifactHash,
          rows: [...priorRows, ...rows.map((row) => ({ key: row.key, has_value: true, value_source: "manual", secret: Boolean(allowed.get(row.key)?.secret) }))],
          versionNote: job.configDraft?.versionNote ?? job.versionNote ?? "",
          storageBindings: job.configDraft?.storageBindings
        };
        job.confirmationToken = void 0;
        await this.save(root, job);
        return;
      }
      await this.credentials.write(`draft-${id}`, Object.fromEntries(rows.map((row) => [row.key, row.value])));
      scope.assertCurrent();
      job.configDraft = {
        artifactHash: input.artifactHash,
        rows: rows.map((row) => ({
          key: row.key,
          resource_id: row.resource_id,
          resource_key: row.resource_key,
          local_connection_confirmed: row.local_connection_confirmed === true,
          has_value: row.has_value === true || Boolean(row.value),
          ...row.value_source === "original" || row.value_source === "manual" || row.value_source === "resource" || row.value_source === "configured" || row.value_source === "generated" ? { value_source: row.value_source } : {},
          ...row.secret === true ? { secret: true } : {}
        })),
        storageBindings: readStorageBindings(input.storageBindings),
        versionNote: typeof input.versionNote === "string" ? input.versionNote.slice(0, 1024) : ""
      };
      job.confirmationToken = void 0;
      await this.save(root, job);
    });
  }
  async localArtifact(id, filename, expected) {
    const scope = this.scope(expected);
    const { root, job } = await this.open(scope.directory, id);
    if (!["ready", "building", "verifying", "awaiting_page_verification", "verified", "failed"].includes(job.status) || !job.revision || !/^[a-z0-9]+$/i.test(job.revision) || !["app.tar", "app-manifest.json", "summary.json", "delivery.json"].includes(filename)) throw new Error("\u5F53\u524D\u4EA4\u4ED8\u6587\u4EF6\u4E0D\u53EF\u7528");
    const path = join5(root, job.revision, "bundle", filename);
    const size = (await stat(path)).size;
    if (size > 64 * 1024 * 1024) throw new Error("\u6587\u4EF6\u8D85\u8FC7\u63D2\u4EF6\u4E0B\u8F7D\u4E0A\u9650 64 MiB");
    const bytes = await readFile3(path);
    scope.assertCurrent();
    if (filename !== "summary.json" && hash(bytes) !== job.hashes?.[filename]) throw new Error("\u4EA4\u4ED8\u6587\u4EF6\u5DF2\u53D1\u751F\u53D8\u5316");
    return { filename: `${job.slug}-${filename}`, base64: bytes.toString("base64") };
  }
  async saveLocalArtifact(id, filename, expected, downloads = join5(homedir2(), "Downloads")) {
    const scope = this.scope(expected);
    const { root, job } = await this.open(scope.directory, id);
    if (!["ready", "building", "verifying", "awaiting_page_verification", "verified", "failed"].includes(job.status) || !job.revision || !/^[a-z0-9]+$/i.test(job.revision) || !["app.tar", "app-manifest.json", "summary.json", "delivery.json"].includes(filename)) throw new Error("\u5F53\u524D\u4EA4\u4ED8\u6587\u4EF6\u4E0D\u53EF\u7528");
    const src = join5(root, job.revision, "bundle", filename);
    const bytes = await readFile3(src);
    scope.assertCurrent();
    if (filename !== "summary.json" && hash(bytes) !== job.hashes?.[filename]) throw new Error("\u4EA4\u4ED8\u6587\u4EF6\u5DF2\u53D1\u751F\u53D8\u5316");
    await mkdir4(downloads, { recursive: true, mode: 448 });
    const outName = `${job.slug}-${filename}`;
    const temp = join5(downloads, `.opc-${randomUUID4()}.artifact`);
    await writeFile4(temp, bytes, { mode: 384 });
    try {
      const preferred = join5(downloads, outName);
      let dest = preferred;
      try {
        await link(temp, dest);
      } catch (error) {
        if (error.code !== "EEXIST") throw error;
        dest = join5(downloads, `${randomUUID4().slice(0, 8)}-${outName}`);
        await link(temp, dest);
      }
      return { filename: outName, path: dest };
    } finally {
      await rm2(temp, { force: true }).catch(() => {
      });
    }
  }
  async handoff(id, expected) {
    const scope = this.scope(expected);
    const { root, job } = await this.open(scope.directory, id);
    if (!["review", "ready", "failed"].includes(job.status)) throw new Error("\u8BF7\u7B49\u5F85\u6539\u9020\u5206\u6790\u7ED3\u675F");
    return worker({ action: "handoff", root, job: {
      name: job.name,
      slug: job.slug,
      url: job.url,
      port: job.port,
      revision: job.status === "ready" ? job.revision : void 0,
      status: job.status,
      proposal: this.public(job).proposal,
      failure: job.analysisFailure || job.error || "",
      update: job.deliveryMode ? job.deliveryMode === "update" : Boolean(job.upgrade),
      revision_count: job.revisionCount ?? 1,
      feedback: job.feedbackHistory ?? ""
    } }, scope.signal);
  }
  async prepareApplicationPostgres(slug, resourceId, expected, signal) {
    const resource = await this.platform(`/${slug}/postgres-resource`, expected, { body: { resource_id: resourceId }, signal });
    if (typeof resource.id !== "string" || !Array.isArray(resource.env_keys)) throw new Error("Platform \u672A\u8FD4\u56DE\u6709\u6548\u7684 PostgreSQL \u8D44\u6E90");
    return resource;
  }
  async bindApplicationPostgres(slug, configs, resources, expected, signal) {
    const allocated = /* @__PURE__ */ new Map();
    for (const resource of resources.filter((item) => item.provision_per_application === true && configs.some((config) => config.resource_id === item.id))) {
      allocated.set(resource.id, await this.prepareApplicationPostgres(slug, resource.id, expected, signal));
    }
    for (const config of configs) {
      const resource = allocated.get(config.resource_id);
      if (resource) config.resource_id = resource.id;
    }
    return allocated;
  }
  async validateProposedResources(job, contract, expected, existingMounts, signal) {
    const bindings = (contract.configs ?? []).filter((config) => config.resource_id);
    const previous = new Map(existingMounts.map((mount) => [mount.container_path, mount]));
    const mounts = contract.storage_mounts ?? [];
    const conflicts = mounts.filter((mount) => {
      const old = previous.get(mount.container_path);
      return old && mount.resource_id && mount.resource_id !== old.resource_id;
    });
    if (conflicts.length) {
      throw new Error(`\u4EE5\u4E0B\u76EE\u5F55\u5DF2\u6709\u7EBF\u4E0A\u6302\u8F7D\uFF0C\u8BF7\u6CBF\u7528\u5176\u8D44\u6E90\uFF1A${conflicts.map((mount) => mount.container_path).join("\u3001")}\u3002`);
    }
    const newMounts = mounts.filter((mount) => !previous.has(mount.container_path));
    if (!bindings.length && !newMounts.length) return;
    const { resources = [] } = await this.platform("/resources", expected, {
      query: { slug: job.slug },
      signal
    });
    if (!Array.isArray(resources)) throw new Error("Platform \u672A\u8FD4\u56DE\u6709\u6548\u7684\u8D44\u6E90\u76EE\u5F55\uFF0C\u8BF7\u91CD\u65B0\u8BFB\u53D6 resources\u3002");
    const byId = new Map(resources.map((resource) => [resource.id, resource]));
    const allocated = await this.bindApplicationPostgres(job.slug, bindings, resources, expected, signal);
    for (const resource of allocated.values()) byId.set(resource.id, resource);
    if (allocated.size && Array.isArray(contract.resources)) {
      contract.resources = contract.resources.map((resource) => {
        const dedicated = allocated.get(resource.id);
        return dedicated ? { ...resource, id: dedicated.id, type: dedicated.type } : resource;
      });
    }
    const errors = [];
    const readable = [];
    for (const row of bindings) {
      const resource = byId.get(row.resource_id);
      if (!resource || !resource.env_keys?.includes(row.resource_key)) {
        errors.push(`\u914D\u7F6E ${row.key} \u7684\u7ED1\u5B9A ${row.resource_id} / ${row.resource_key} \u4E0D\u5728\u5F53\u524D\u8D44\u6E90\u76EE\u5F55\u4E2D\u3002\u8BF7\u7528 resources \u8FD4\u56DE\u7684 id \u548C env_keys\u3002`);
      } else if (resource.type !== "minio-app-storage") {
        readable.push(row);
      }
    }
    for (const mount of newMounts) {
      const resource = byId.get(mount.resource_id);
      if (!resource || !["local-directory", "docker-volume", "aliyun-oss-volume"].includes(resource.type)) {
        errors.push(`\u65B0\u589E\u6302\u8F7D ${mount.container_path} \u9700\u8981\u5728 storage_mounts.resource_id \u586B\u5199\u5DF2\u6838\u5BF9\u7684\u5377\u8D44\u6E90\u3002\u8BF7\u7528 resources \u67E5\u770B\u53EF\u7528\u5377\u5E76\u4F18\u5148\u6838\u5BF9\u517C\u5BB9\u7684\u9ED8\u8BA4\u5377\u3002`);
      } else if (mount.kind === "sqlite" && resource.type === "aliyun-oss-volume") {
        errors.push(`SQLite \u6302\u8F7D ${mount.container_path} \u9700\u8981\u4F7F\u7528\u672C\u5730\u78C1\u76D8\u5377\u3002`);
      }
    }
    if (errors.length) throw new Error(errors.join("\n"));
    const values = await this.resolveResourceValues(job.slug, readable, expected, signal);
    const missing = readable.filter((row) => typeof values[row.key] !== "string" || !values[row.key]);
    if (missing.length) {
      throw new Error(`\u5E73\u53F0\u8D44\u6E90\u672A\u63D0\u4F9B\u914D\u7F6E\u503C\uFF1A${missing.map((row) => row.key).join("\u3001")}\u3002\u8BF7\u6838\u5BF9 config_values\uFF0C\u518D\u63D0\u4EA4\u53EF\u7528\u7ED1\u5B9A\u6216\u8BF4\u660E\u5B9E\u9645\u963B\u585E\u3002`);
    }
  }
  keepUnchangedResourceDraft(job, contract) {
    const draft = job.configDraft;
    if (!draft) return;
    const previous = job.proposal?.contract;
    const resource = (row) => row?.resource_id ? [row.resource_id, row.resource_key || row.key].join("/") : void 0;
    const previousConfigs = new Map((previous?.configs ?? []).map((row) => [row.key, row]));
    const nextConfigs = new Map((contract.configs ?? []).map((row) => [row.key, row]));
    draft.rows = draft.rows.filter((row) => {
      const chosen = resource(nextConfigs.get(row.key));
      return !chosen || chosen === resource(previousConfigs.get(row.key)) || chosen === resource(row);
    });
    const previousMounts = new Map((previous?.storage_mounts ?? []).map((mount) => [mount.container_path, mount.resource_id]));
    for (const mount of contract.storage_mounts ?? []) {
      if (draft.storageBindings && mount.resource_id && mount.resource_id !== previousMounts.get(mount.container_path)) {
        delete draft.storageBindings[mount.container_path];
      }
    }
  }
  async submit(job, root, proposal, signal, options) {
    if (proposal.contract?.slug !== job.slug || proposal.contract?.base_url !== job.url) throw new Error("\u5E94\u7528\u6807\u8BC6\u6216\u5730\u5740\u4E0E\u5BFC\u5165\u65F6\u4E0D\u4E00\u81F4");
    if (job.status !== "analyzing") throw new Error("\u672C\u8F6E\u5DF2\u63D0\u4EA4\u65B9\u6848");
    if (!Array.isArray(proposal.unresolved) || proposal.contract.unresolved !== void 0 && !Array.isArray(proposal.contract.unresolved)) {
      throw new Error("unresolved \u5FC5\u987B\u4E3A\u6570\u7EC4");
    }
    const account = proposal.contract.admin_account;
    const adminReply = this.adminReplies.get(job.id);
    if (adminReply && (!account || account.profile !== adminReply.profile || account.mode !== adminReply.mode)) {
      throw new Error("\u7528\u6237\u5DF2\u63D0\u4EA4\u7BA1\u7406\u5458\u8D26\u5BC6\uFF0C\u8BF7\u4FDD\u7559\u539F\u65B9\u6848\u7684 admin_account \u53CA\u5BF9\u5E94\u767B\u5F55\u65B9\u5F0F");
    }
    if ((job.upgrade || job.published) && account?.mode === "create") throw new Error("\u5DF2\u6709\u90E8\u7F72\u8BF7\u4F7F\u7528\u5E94\u7528\u73B0\u6709\u8D26\u53F7\uFF0C\u6539\u9020\u526F\u672C\u4E0D\u80FD\u66FF\u6362\u7EBF\u4E0A\u8D26\u53F7");
    const savedReply = account && !job.failedSnapshot?.verificationError ? (await this.credentials.read(`admin-reply-${job.id}`)).reply : void 0;
    const previousReply = savedReply ? JSON.parse(savedReply) : void 0;
    const reusableReply = previousReply && previousReply.profile === account?.profile && previousReply.mode === account?.mode ? previousReply : void 0;
    const adminAccountPending = Boolean(account && !account.source && !adminReply && !reusableReply);
    const hasQuestions = Boolean(proposal.unresolved.length || proposal.contract.unresolved?.length);
    if (!hasQuestions) {
      const expectedPort = job.port ?? 8080;
      const actualPort = proposal.contract.runtime?.port;
      const field = "\u4EA4\u4ED8\u5951\u7EA6 runtime.port";
      if (actualPort == null) {
        throw new Error(job.portAuto ? `${field} \u7F3A\u5931\u3002\u8BF7\u8865\u5168 runtime.port\uFF081\u201365535 \u6574\u6570\uFF0C\u4F18\u5148\u586B\u5E94\u7528\u9ED8\u8BA4\u7AEF\u53E3\uFF0C\u65E0\u9ED8\u8BA4\u7AEF\u53E3\u65F6\u586B ${expectedPort}\uFF09` : `${field} \u7F3A\u5931\u3002\u8BF7\u8865\u5168 runtime \u5E76\u586B\u5199\u5DF2\u9501\u5B9A\u7684\u6570\u5B57 ${expectedPort}`);
      }
      if (!Number.isInteger(actualPort) || actualPort < 1 || actualPort > 65535) {
        throw new Error(`${field} \u5FC5\u987B\u662F 1 \u81F3 65535 \u7684\u6574\u6570`);
      }
      if (!job.portAuto && actualPort !== expectedPort) throw new Error(`${field} \u586B\u4E86 ${actualPort}\uFF0C\u4E0E\u5DF2\u9501\u5B9A\u7684\u5BB9\u5668\u7AEF\u53E3 ${expectedPort} \u4E0D\u4E00\u81F4\u3002\u6A21\u578B\u4E0D\u80FD\u9759\u9ED8\u6539\u53D8\u7528\u6237\u9009\u62E9\u7684\u5BB9\u5668\u7AEF\u53E3`);
    }
    const allowUnresolved = hasQuestions || adminAccountPending;
    const preparedRevision = !job.sourcePath && options?.dockerfileOnly && !allowUnresolved && proposal.config_format !== 1 ? randomUUID4().replaceAll("-", "") : void 0;
    const validated = await worker({
      action: preparedRevision ? "bundle" : "validate",
      revision: preparedRevision,
      sync_to_source: false,
      root,
      proposal,
      allow_unresolved: allowUnresolved,
      dockerfile_only: options?.dockerfileOnly === true,
      reuse_source_admin: !job.upgrade && !job.published && !adminReply && !reusableReply,
      admin_reply: adminReply ?? reusableReply,
      repair: Boolean(job.failedRevision),
      failed_revision: job.failedRevision ?? "",
      failure_feedback: job.failureContext ?? "",
      revision_count: job.revisionCount ?? 1,
      feedback: job.feedbackHistory ?? "",
      expected_port: job.portAuto ? null : job.port ?? 8080
    }, signal).catch(async (error) => {
      if (preparedRevision) await rm2(join5(root, preparedRevision), { recursive: true, force: true }).catch(() => {
      });
      throw error;
    });
    const accepted = validated?.proposal ?? proposal;
    if (options?.resourceReview && !allowUnresolved) {
      const { contextId: contextId2, existingMounts } = options.resourceReview;
      await this.validateProposedResources(job, accepted.contract, contextId2, existingMounts, signal);
    }
    if (preparedRevision) {
      this.preparedProposals.set(job.id, { revision: preparedRevision, proposalHash: fingerprint(validated.proposal), result: validated });
    }
    signal.throwIfAborted();
    if (job.status !== "analyzing") throw new Error("\u672C\u8F6E\u5DF2\u63D0\u4EA4\u65B9\u6848");
    if (options?.resourceReview && !allowUnresolved) this.keepUnchangedResourceDraft(job, accepted.contract);
    job.proposal = accepted;
    const validatedPort = job.proposal?.contract?.runtime?.port;
    if (job.portAuto && Number.isInteger(validatedPort) && validatedPort >= 1 && validatedPort <= 65535) {
      job.port = validatedPort;
    }
    if (adminAccountPending && !job.proposal.contract.admin_account?.source) job.proposal.adminAccountPending = true;
    else delete job.proposal.adminAccountPending;
    job.discoveryReport = validated?.discovery_report ?? job.discoveryReport;
    job.transformationReport = validated?.transformation_report ?? job.transformationReport;
    job.diffs = validated?.diffs ?? job.diffs;
    job.hasOriginalKeys = validated?.has_original_keys ?? job.hasOriginalKeys;
    if (job.proposal?.summary) {
      job.conversation = [...job.conversation ?? [], { role: "assistant", text: job.proposal.summary, revision: job.revisionCount ?? 1 }];
    }
    job.status = "review";
    job.analysisFailure = void 0;
    job.events.push(analysisQuestions(job.proposal).length ? "\u7B49\u5F85\u4F60\u5728\u5DE6\u4FA7\u4F1A\u8BDD\u56DE\u590D" : "\u6539\u9020\u65B9\u6848\u5DF2\u901A\u8FC7\u6821\u9A8C");
    await this.save(root, job);
  }
  async prepare(id, proposalHash, expected, options) {
    const scope = this.scope(expected);
    return this.exclusive(id, async () => {
      const { root, job } = await this.open(scope.directory, id);
      await this.assertCurrentDelivery(scope.directory, job);
      const retry = job.status === "failed" && job.failureStage === "preparation";
      const currentHash = job.proposal ? fingerprint(job.proposal) : void 0;
      const pendingSync = Boolean(
        !job.sourceSyncDisabled && job.status === "ready" && job.sourcePath && (job.proposal?.changes?.length ?? 0) > 0 && (!job.sourceSync || job.sourceSync.undone || job.sourceSync.proposalHash !== currentHash)
      );
      if (job.status !== "review" && !retry && !pendingSync || !job.proposal || currentHash !== proposalHash) {
        throw new Error("\u65B9\u6848\u5DF2\u53D8\u5316\uFF0C\u8BF7\u5237\u65B0\u540E\u6838\u5BF9");
      }
      if (analysisQuestions(job.proposal).length) throw new Error("\u8BF7\u5148\u5728\u5DE6\u4FA7\u4F1A\u8BDD\u5904\u7406\u5F85\u786E\u8BA4\u4E8B\u9879");
      await this.prepareJob(
        root,
        job,
        scope.signal,
        scope.assertCurrent,
        expected,
        false,
        void 0,
        options?.forceOverwrite === true,
        options?.syncToSource,
        options?.allowSourceDrift === true
      );
      return this.public(job, root);
    });
  }
  async undoSourceSync(id, expected, options) {
    const scope = this.scope(expected);
    return this.exclusive(id, async () => {
      const { root, job } = await this.open(scope.directory, id);
      if (!job.sourceSync || job.sourceSync.undone) {
        throw new Error("\u5F53\u524D\u4EFB\u52A1\u6CA1\u6709\u53EF\u64A4\u9500\u7684\u672C\u5730\u6E90\u7801\u540C\u6B65\u8BB0\u5F55");
      }
      await worker({
        action: "undo_source_sync",
        root,
        revision: job.sourceSync.revision,
        force: options?.force === true
      }, scope.signal);
      scope.assertCurrent();
      job.sourceSync = { ...job.sourceSync, undone: true, undoneAt: Date.now() };
      job.events.push("\u5DF2\u64A4\u9500\u672C\u6B21\u5BF9\u672C\u673A\u6E90\u7801\u76EE\u5F55\u7684\u6539\u9020\u5199\u5165\uFF0C\u539F\u6587\u4EF6\u5DF2\u6062\u590D");
      await this.save(root, job);
      return this.public(job, root);
    });
  }
  async prepareJob(root, job, signal, assertCurrent, expected, autoPrepared = false, confirmedConfigs, forceOverwrite = false, syncToSource, allowSourceDrift = false) {
    job.status = "preparing";
    job.failureStage = void 0;
    job.error = void 0;
    job.sourceSyncConflicts = void 0;
    job.sourceDrift = void 0;
    const hasLocalChanges = Boolean(job.sourcePath && (job.proposal?.changes?.length ?? 0) > 0);
    const shouldSyncSource = !job.sourceSyncDisabled && Boolean(job.sourcePath) && (syncToSource ?? !(autoPrepared && hasLocalChanges));
    const effectiveAllowDrift = allowSourceDrift || Boolean(job.sourceSyncDisabled);
    job.events.push(shouldSyncSource ? "\u6B63\u5728\u540C\u6B65\u6539\u9020\u81F3\u672C\u673A\u6E90\u7801\u5E76\u751F\u6210\u5B9A\u7248\u4EA4\u4ED8\u5305" : "\u6B63\u5728\u751F\u6210\u5E76\u68C0\u67E5\u4EA4\u4ED8\u5305");
    await this.save(root, job);
    try {
      if (job.proposal?.config_format === 1) {
        job.proposal = { ...job.proposal, effective_configs: confirmedConfigs ?? await this.previewDeliveryConfig(job, root, expected, signal, true) };
      }
      const savedReply = job.proposal?.contract?.admin_account && !job.failedSnapshot?.verificationError ? (await this.credentials.read(`admin-reply-${job.id}`)).reply : void 0;
      const adminReply = this.adminReplies.get(job.id) ?? (savedReply ? JSON.parse(savedReply) : void 0);
      const prepared = this.preparedProposals.get(job.id);
      const reusable = !job.sourcePath && prepared && prepared.proposalHash === fingerprint(job.proposal) ? prepared : void 0;
      const revision = reusable?.revision ?? randomUUID4().replaceAll("-", "");
      const result = reusable?.result ?? await worker({
        action: "bundle",
        root,
        revision,
        proposal: job.proposal,
        admin_reply: adminReply,
        repair: Boolean(job.failedRevision),
        failed_revision: job.failedRevision ?? "",
        failure_feedback: job.failureContext ?? "",
        expected_port: job.portAuto ? null : job.port ?? 8080,
        revision_count: job.revisionCount ?? 1,
        feedback: job.feedbackHistory ?? "",
        sync_to_source: shouldSyncSource,
        force_overwrite: forceOverwrite,
        check_source_drift: !autoPrepared && !effectiveAllowDrift,
        allow_source_drift: effectiveAllowDrift
      }, signal);
      signal.throwIfAborted();
      assertCurrent();
      if (reusable) this.preparedProposals.delete(job.id);
      job.revision = revision;
      job.hashes = result.summary.files;
      job.proposal = result.proposal ?? job.proposal;
      if (result.source_sync?.synced) {
        job.sourceSync = {
          revision,
          sourceRoot: result.source_sync.source_root,
          files: Array.isArray(result.source_sync.files) ? result.source_sync.files : [],
          syncedAt: Number(result.source_sync.synced_at) || Date.now(),
          proposalHash: job.proposal ? fingerprint(job.proposal) : void 0
        };
        job.events.push(`\u5DF2\u5C06 ${job.sourceSync.files.length} \u4E2A\u6539\u9020\u6587\u4EF6\u540C\u6B65\u81F3\u672C\u673A\u6E90\u7801\u76EE\u5F55\uFF0C\u5E76\u751F\u6210\u5B9A\u7248\u4EA4\u4ED8\u5FEB\u7167`);
      }
      const bundledPort = job.proposal?.contract?.runtime?.port;
      if (Number.isInteger(bundledPort) && bundledPort >= 1 && bundledPort <= 65535) {
        job.port = bundledPort;
      }
      job.discoveryReport = result.discovery_report ?? job.discoveryReport;
      job.transformationReport = result.transformation_report ?? job.transformationReport;
      job.preparationChecks = result.preparation_checks ?? job.preparationChecks;
      if (adminReply) await this.credentials.write(`admin-reply-${job.id}`, { reply: JSON.stringify(adminReply) });
      this.adminReplies.delete(job.id);
      job.dockerfileContent = result.dockerfile_content || job.dockerfileContent;
      job.hasOriginalKeys = result.has_original_keys ?? job.hasOriginalKeys;
      job.diffs = result.diffs ?? job.diffs;
      if (result.original_config_values && typeof result.original_config_values === "object") {
        await this.credentials.write(`orig-${job.id}`, result.original_config_values);
      }
      if (Object.keys(result.verification_credentials ?? {}).length) {
        await this.credentials.write(`verification-credentials-${job.id}-${revision}`, result.verification_credentials);
      }
      if (job.proposal?.delivery_format === 1) {
        const generated = await this.generatedConfigValues(job, true);
        job.generatedConfigKeys = Object.keys(generated);
        job.archivedRevision = await this.archivePreparedRevision(root, job, revision, expected);
        job.events.push("\u672C\u8F6E\u6539\u9020\u5236\u54C1\u5DF2\u5F52\u6863");
      }
      signal.throwIfAborted();
      assertCurrent();
      job.autoPrepared = autoPrepared;
      job.status = "ready";
      if (job.published) {
        job.upgrade = true;
        if (!job.configDraft && job.requestId) {
          const priorPublished = await this.credentials.read(`publish-config-${job.requestId}`);
          const declaredResources = new Set(job.proposal?.delivery_format === 1 ? (job.proposal.contract?.configs ?? []).filter((config) => config.resource_id).map((config) => config.key) : []);
          const previousRows = priorPublished.rows ? JSON.parse(priorPublished.rows) : [];
          const rows = previousRows.filter((row) => !declaredResources.has(row.key));
          if (rows.length > 0) {
            await this.credentials.write(`draft-${job.id}`, Object.fromEntries(rows.map((row) => [row.key, row.value ?? ""])));
            job.configDraft = {
              artifactHash: fingerprint(job.hashes),
              rows: rows.map(({ value: _value, ...row }) => ({
                key: row.key,
                resource_id: row.resource_id,
                resource_key: row.resource_key,
                local_connection_confirmed: row.local_connection_confirmed === true
              })),
              versionNote: job.versionNote ?? ""
            };
          }
        }
      }
      job.version = void 0;
      job.published = void 0;
      job.requestId = randomUUID4().replaceAll("-", "");
      job.deploymentProgress = void 0;
      job.confirmationToken = void 0;
      job.assessment = void 0;
      job.assessmentPending = void 0;
      job.configFingerprint = void 0;
      job.events.push("\u90E8\u7F72\u5305\u5DF2\u751F\u6210\uFF0C\u7B49\u5F85\u7528\u6237\u786E\u8BA4\u540E\u63D0\u4EA4\u670D\u52A1\u5668\u6784\u5EFA");
    } catch (error) {
      signal.throwIfAborted();
      job.status = "failed";
      job.failureStage = "preparation";
      const rawMsg = error instanceof Error ? error.message : String(error);
      const conflictPrefix = "SOURCE_CONFLICT:";
      const driftPrefix = "SOURCE_DRIFT:";
      const missingPrefix = "SOURCE_MISSING:";
      if (rawMsg.includes(conflictPrefix)) {
        try {
          const parsed = JSON.parse(rawMsg.slice(rawMsg.indexOf(conflictPrefix) + conflictPrefix.length));
          const conflicts = Array.isArray(parsed?.conflicts) ? parsed.conflicts.map(String) : [];
          job.sourceSyncConflicts = conflicts;
          job.error = `\u672C\u673A\u6E90\u7801\u76EE\u5F55\u4E2D\u4EE5\u4E0B\u6587\u4EF6\u5728\u5206\u6790\u671F\u95F4\u5DF2\u88AB\u4FEE\u6539\uFF1A${conflicts.join("\u3001")}\u3002\u4E3A\u907F\u514D\u8986\u76D6\u4F60\u7684\u6539\u52A8\uFF0C\u672C\u6B21\u672A\u81EA\u52A8\u5199\u5165\uFF1B\u4F60\u53EF\u4EE5\u786E\u8BA4\u8986\u76D6\u540E\u7EE7\u7EED\uFF0C\u6216\u8FD4\u56DE\u91CD\u65B0\u5206\u6790\u3002`;
        } catch {
          job.error = rawMsg;
        }
      } else if (rawMsg.includes(driftPrefix)) {
        try {
          const parsed = JSON.parse(rawMsg.slice(rawMsg.indexOf(driftPrefix) + driftPrefix.length));
          const drift = normalizeSourceDrift(parsed);
          job.sourceDrift = drift;
          const sample = [...drift.modified, ...drift.added, ...drift.removed].slice(0, 6).join("\u3001");
          job.error = `\u672C\u673A\u6E90\u7801\u76EE\u5F55\u5728\u5F53\u524D\u526F\u672C\u751F\u6210\u540E\u53D1\u751F\u4E86 ${drift.totalChanges} \u5904\u53D8\u66F4\uFF08${sample}${drift.totalChanges > 6 ? " \u7B49" : ""}\uFF09\u3002\u4E3A\u907F\u514D\u9759\u9ED8\u6253\u5305\u65E7\u7248\u672C\u4EE3\u7801\uFF0C\u5DF2\u6682\u505C\u6253\u5305\uFF1B\u5EFA\u8BAE\u91CD\u65B0\u540C\u6B65\u6700\u65B0\u6E90\u7801\u5E76\u5206\u6790\uFF0C\u6216\u786E\u8BA4\u4ECD\u6309\u5F53\u524D\u5FEB\u7167\u6253\u5305\u3002`;
        } catch {
          job.error = rawMsg;
        }
      } else if (rawMsg.includes(missingPrefix)) {
        try {
          const parsed = JSON.parse(rawMsg.slice(rawMsg.indexOf(missingPrefix) + missingPrefix.length));
          job.sourceDrift = {
            status: "missing",
            changed: true,
            sourceExists: false,
            sourceRoot: typeof parsed?.source_root === "string" ? parsed.source_root : job.sourcePath ?? "",
            added: [],
            modified: [],
            removed: [],
            totalChanges: 0
          };
          job.error = `\u539F\u6E90\u7801\u76EE\u5F55\u5DF2\u4E0D\u5B58\u5728\u6216\u4E0D\u53EF\u8BBF\u95EE\uFF08${job.sourceDrift.sourceRoot}\uFF09\u3002\u4F60\u53EF\u4EE5\u9009\u62E9\u4EC5\u57FA\u4E8E\u5DF2\u4FDD\u5B58\u5FEB\u7167\u7EE7\u7EED\u6253\u5305\uFF08\u4E0D\u5199\u56DE\u672C\u673A\uFF09\u3002`;
        } catch {
          job.error = rawMsg;
        }
      } else {
        job.error = String(error);
      }
    }
    await this.save(root, job);
  }
  async archivePreparedRevision(root, job, revision, contextId2) {
    const form = new FormData();
    form.append("slug", job.slug);
    form.append("revision", revision);
    if (job.reservationId) form.append("reservation_id", job.reservationId);
    if (job.retryAppId) form.append("retry_app_id", job.retryAppId);
    for (const [name2, field] of [["app.tar", "app_tar"], ["delivery.json", "delivery_plan"]]) {
      const bytes = await readFile3(join5(root, revision, "bundle", name2));
      if (hash(bytes) !== job.hashes?.[name2]) throw new Error("\u5F85\u5F52\u6863\u5236\u54C1\u6458\u8981\u53D1\u751F\u53D8\u5316");
      form.append(field, new Blob([new Uint8Array(bytes)]), name2);
    }
    const receipt = await this.platform("/deliveries", contextId2, { form });
    if (receipt?.revision?.replaceAll("-", "") !== revision || receipt.slug !== job.slug || receipt.delivery_plan_sha256 !== job.hashes?.["delivery.json"] || receipt.app_tar_sha256 !== job.hashes?.["app.tar"]) {
      throw new Error("\u5E73\u53F0\u5F52\u6863\u56DE\u6267\u4E0E\u672C\u6B21\u5236\u54C1\u4E0D\u4E00\u81F4");
    }
    return String(receipt.revision);
  }
  async resolveResourceValues(slug, bindings, expected, signal) {
    if (!bindings.length) return {};
    const result = await this.platform(`/${slug}/config-values`, expected, {
      body: { bindings: bindings.map(({ key, resource_id, resource_key }) => ({ key, resource_id, resource_key })) },
      signal
    });
    return result.values ?? {};
  }
  async previewDeliveryConfig(job, root, expected, signal, allocate = false) {
    const declarations = job.proposal?.contract?.configs ?? [];
    if (!declarations.length) return [];
    const [original, generated, manual, active] = await Promise.all([
      worker({ action: "original_config_values", root, configs: declarations }, signal),
      this.generatedConfigValues(job, allocate),
      job.configDraft ? this.credentials.read(`draft-${job.id}`) : {},
      declarations.some((c) => c.value_plan?.kind === "inherit") ? this.platform(`/${job.slug}`, expected) : void 0
    ]);
    const inputs = new Map(job.configDraft?.rows.map((row) => [row.key, row]));
    const prior = new Map((active?.app_config ?? []).map((row) => [row.key, row]));
    const rows = declarations.map((c) => {
      const draft = inputs.get(c.key);
      const kind = c.value_plan?.kind;
      const old = kind === "inherit" ? prior.get(c.key) : void 0;
      if (kind === "inherit" && !old) {
        throw new Error(`\u914D\u7F6E ${c.key} \u65E0\u6CD5\u6CBF\u7528\uFF1A\u5F53\u524D\u751F\u6548\u7248\u672C\u6CA1\u6709\u8BE5\u914D\u7F6E\u9879\u3002\u8BF7\u7531\u6240\u9009 AI \u91CD\u65B0\u58F0\u660E\u672C\u6B21\u7684\u53D6\u503C\u65B9\u5F0F\u3002`);
      }
      const resource_id = draft ? draft.resource_id : old?.resource_id ?? c.resource_id;
      const resource_key = draft ? draft.resource_key : old?.resource_key ?? c.resource_key;
      const value = resource_id ? "" : draft?.value_source === "manual" ? manual[c.key] ?? "" : old ? old.value ?? "" : kind === "generate" ? generated[c.key] ?? "" : kind === "default" ? c.value ?? (c.default || c.app_default || "") : c.value ?? (kind === "input" ? "" : original[c.key] ?? c.default ?? c.app_default ?? "");
      return {
        key: c.key,
        description: c.description ?? "",
        required: Boolean(c.required),
        secret: Boolean(c.secret),
        value,
        resource_id,
        resource_key,
        value_source: resource_id ? "resource" : draft?.value_source ?? (old ? "configured" : kind === "generate" ? "generated" : original[c.key] !== void 0 ? "original" : "manual")
      };
    });
    const resolved = await this.resolveResourceValues(job.slug, rows.filter((row) => row.resource_id), expected, signal);
    return rows.map((row) => row.resource_id ? { ...row, value: resolved[row.key] ?? "" } : row);
  }
  async generatedConfigValues(job, allocate = false) {
    const plans = (job.proposal?.contract?.configs ?? []).filter((c) => c.value_plan?.kind === "generate");
    if (!plans.length) return {};
    const namespace = `generated-config-${job.id}`;
    const prior = await this.credentials.read(namespace);
    const stored = { ...prior };
    const values = /* @__PURE__ */ Object.create(null);
    for (const { key, value_plan: { bytes, encoding } } of plans) {
      if (!Number.isInteger(bytes) || bytes < 16 || bytes > 128 || !["base64", "base64url", "hex"].includes(encoding)) {
        throw new Error(`\u914D\u7F6E ${key} \u7684\u751F\u6210\u89C4\u683C\u65E0\u6548`);
      }
      const id = fingerprint({ key, bytes, encoding });
      if (allocate && !stored[id]) stored[id] = randomBytes4(bytes).toString(encoding);
      if (stored[id]) values[key] = stored[id];
    }
    if (Object.keys(stored).length !== Object.keys(prior).length) await this.credentials.write(namespace, stored);
    return values;
  }
  async deploymentConfiguration(job, input, expected) {
    if (this.options.requireStructuredDelivery && job.proposal?.delivery_format !== 1) {
      throw new Error("\u6B64\u4EA4\u4ED8\u7A3F\u7F3A\u5C11\u7ED3\u6784\u5316\u90E8\u7F72\u65B9\u6848\u3002\u8BF7\u4FDD\u7559\u6E90\u7801\u5E76\u7531\u6240\u9009 AI \u91CD\u65B0\u51C6\u5907\u540E\u518D\u53D1\u5E03");
    }
    const migrationApproved = job.proposal?.contract?.data_plan?.strategy === "postgres_copy" && input.migrationApproved === true;
    if (job.proposal?.contract?.data_plan?.strategy === "postgres_copy" && !migrationApproved) throw new Error("\u8BF7\u786E\u8BA4\u672C\u8F6E\u6570\u636E\u5E93\u8FC1\u79FB\u548C\u505C\u5199\u7A97\u53E3");
    const rawConfigs = input.config;
    if (!Array.isArray(rawConfigs) || rawConfigs.some((c) => !c || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(c.key) || typeof c.value !== "string" || c.resource_id !== void 0 && typeof c.resource_id !== "string") || new Set(rawConfigs.map((c) => c.key)).size !== rawConfigs.length) throw new Error("\u914D\u7F6E\u683C\u5F0F\u65E0\u6548");
    const declarations = job.proposal.contract.configs ?? [];
    if (job.proposal.delivery_format === 1 && rawConfigs.some((row) => !declarations.some((item) => item.key === row.key))) {
      throw new Error("\u90E8\u7F72\u914D\u7F6E\u5FC5\u987B\u6765\u81EA\u5F53\u524D\u4EA4\u4ED8\u6E05\u5355\u3002\u5982\u9700\u65B0\u589E\u914D\u7F6E\uFF0C\u8BF7\u8FD4\u56DE\u6539\u9020\u4F1A\u8BDD\u66F4\u65B0\u65B9\u6848\u3002");
    }
    const origValues = await this.credentials.read(`orig-${job.id}`);
    const generated = await this.generatedConfigValues(job);
    const configs = rawConfigs.map((c) => {
      if (!c.resource_id && !c.value && c.value_source === "generated") {
        if (!generated[c.key]) throw new Error(`\u914D\u7F6E ${c.key} \u7684\u751F\u6210\u503C\u4E0D\u53EF\u7528\uFF0C\u8BF7\u91CD\u65B0\u751F\u6210\u4EA4\u4ED8\u5305`);
        return { ...c, value: generated[c.key], value_source: "generated" };
      }
      if (!c.resource_id && !c.value && (c.value_source === "original" || !c.has_value && c.value_source !== "manual") && origValues[c.key]) return { ...c, value: origValues[c.key], value_source: "original" };
      return { ...c, value_source: c.resource_id ? "resource" : "manual" };
    });
    const storageBindings = readStorageBindings(input.storageBindings);
    const declaredMounts = job.proposal.contract.storage_mounts ?? [];
    if (Object.keys(storageBindings).some((path) => !declaredMounts.some((mount) => mount.container_path === path))) {
      throw new Error("\u5B58\u50A8\u9009\u62E9\u5FC5\u987B\u5BF9\u5E94\u5DF2\u786E\u8BA4\u7684\u6301\u4E45\u5316\u76EE\u5F55");
    }
    const existingMounts = (job.upgrade || job.published) && declaredMounts.length ? (await this.platform("/" + job.slug, expected)).storage_mounts ?? [] : [];
    if (job.proposal.delivery_format === 1) {
      for (const mount of declaredMounts) {
        if (mount.resource_id && !storageBindings[mount.container_path] && !existingMounts.some((old) => old.container_path === mount.container_path)) {
          storageBindings[mount.container_path] = mount.resource_id;
        }
      }
    }
    const needsDefaultMountResolution = (job.proposal.delivery_format === 1 || input.storageBindings !== void 0) && declaredMounts.some((mount) => !storageBindings[mount.container_path] && !existingMounts.some((old) => old.container_path === mount.container_path));
    if (needsDefaultMountResolution && job.proposal.delivery_format === 1) {
      throw new Error("\u65B0\u589E\u6302\u8F7D\u5FC5\u987B\u4F7F\u7528 AI \u65B9\u6848\u58F0\u660E\u7684\u8D44\u6E90\uFF0C\u6216\u7531\u7528\u6237\u5728\u6838\u5BF9\u9875\u9009\u62E9");
    }
    const available = configs.some((c) => c.resource_id) || Object.keys(storageBindings).length || needsDefaultMountResolution ? (await this.platform("/resources", expected, { query: { slug: job.slug } })).resources ?? [] : [];
    const allocated = await this.bindApplicationPostgres(job.slug, configs, available, expected);
    const effectiveResources = [...available, ...allocated.values()];
    const ids = [...new Set(configs.flatMap((c) => c.resource_id ? [c.resource_id] : []))].sort();
    if (needsDefaultMountResolution) {
      for (const mount of declaredMounts) {
        if (storageBindings[mount.container_path] || existingMounts.some((old) => old.container_path === mount.container_path)) continue;
        const compatibleDefault = available.find((resource) => resource.is_default === true && (resource.type === "local-directory" || resource.type === "aliyun-oss-volume" && mount.kind !== "sqlite"));
        if (compatibleDefault) {
          storageBindings[mount.container_path] = compatibleDefault.id;
        } else {
          throw new Error("\u8BF7\u4E3A\u65B0\u589E\u6301\u4E45\u5316\u76EE\u5F55\u9009\u62E9 Platform \u5377\u8D44\u6E90");
        }
      }
    }
    for (const [path, id] of Object.entries(storageBindings)) {
      const resource = available.find((resource2) => resource2.id === id && ["local-directory", "aliyun-oss-volume", "docker-volume"].includes(resource2.type));
      if (!resource) throw new Error(`\u6301\u4E45\u5316\u76EE\u5F55\u7684\u5B58\u50A8\u8D44\u6E90\u4E0D\u53EF\u7528\uFF1A${path}`);
      if (resource.type === "aliyun-oss-volume" && declaredMounts.find((mount) => mount.container_path === path)?.kind === "sqlite") {
        throw new Error(`SQLite \u76EE\u5F55\u5FC5\u987B\u4F7F\u7528\u672C\u5730\u78C1\u76D8\u5377\uFF1A${path}`);
      }
    }
    const storageMounts = declaredMounts.map((mount) => {
      const { resource_id: _resource, storage_node_id: _node, ...declaration } = mount;
      return { ...declaration, resource_id: storageBindings[mount.container_path] };
    });
    for (const item of configs) {
      if (item.resource_id && (item.value || !effectiveResources.some((r) => r.id === item.resource_id && r.env_keys?.includes(item.resource_key || item.key)))) {
        throw new Error(`\u914D\u7F6E\u9879\u7684\u8D44\u6E90\u9009\u62E9\u65E0\u6548\uFF1A${item.key}`);
      }
      if (job.proposal.delivery_format !== 1 && !item.resource_id && loopbackConnection(item.key, item.value) && item.local_connection_confirmed !== true) {
        throw new Error(`\u8FDE\u63A5\u4ECD\u6307\u5411\u5E94\u7528\u5BB9\u5668\u81EA\u5DF1\uFF0C\u8BF7\u66F4\u6362\u4E3A\u670D\u52A1\u5668\u53EF\u8BBF\u95EE\u5730\u5740\uFF1B\u82E5\u670D\u52A1\u786E\u5B9E\u5C31\u5728\u540C\u4E00\u5BB9\u5668\u5185\uFF0C\u8BF7\u660E\u786E\u786E\u8BA4\uFF1A${item.key}`);
      }
      if (item.key === "PORT" && (item.resource_id || item.value && item.value !== String(job.port ?? 8080))) {
        throw new Error("PORT \u5FC5\u987B\u4E0E\u5DF2\u786E\u8BA4\u7684\u5BB9\u5668\u7AEF\u53E3\u4E00\u81F4\uFF1B\u5982\u9700\u66F4\u6362\u7AEF\u53E3\uFF0C\u8BF7\u91CD\u65B0\u5206\u6790\u751F\u6210\u4EA4\u4ED8\u5305");
      }
    }
    const missing = declarations.filter((c) => {
      const selected = configs.find((i) => i.key === c.key);
      const preservedOnlineSecret = Boolean((job.upgrade || job.published) && selected?.has_value);
      return c.required && c.key !== "PORT" && !selected?.value && !selected?.resource_id && !preservedOnlineSecret;
    });
    if (missing.length) throw new Error(`\u8BF7\u586B\u5199\u5FC5\u586B\u914D\u7F6E\uFF1A${missing.map((c) => c.key).join("\u3001")}\uFF0C\u6216\u9009\u62E9\u5339\u914D\u7684\u5E73\u53F0\u6258\u7BA1\u8D44\u6E90\u3002`);
    const bindings = configs.map((c) => ({
      key: c.key,
      value: c.value,
      ...declarations.some((item) => item.key === c.key && item.secret) ? { secret: true } : {},
      ...declarations.some((item) => item.key === c.key && item.preserve_on_upgrade) ? { preserve_on_upgrade: true } : {},
      value_source: c.value_source,
      ...c.has_value === true && !c.value && !c.resource_id ? { has_value: true } : {},
      resource_id: c.resource_id,
      resource_key: c.resource_id ? c.resource_key : void 0,
      required: declarations.some((item) => item.key === c.key && item.required)
    }));
    const note = input.versionNote ?? input.version_note;
    const versionNote = typeof note === "string" && note.trim() ? note.trim() : job.versionNote ?? "";
    const digest = fingerprint({ hashes: job.hashes, url: job.url, port: job.port, bindings, ids, storageMounts, versionNote, migrationApproved });
    return { bindings, configs, ids, storageMounts, versionNote, digest, migrationApproved };
  }
  async confirmDeployment(id, input, expected) {
    const scope = this.scope(expected);
    return this.exclusive(id, async () => {
      const { root, job } = await this.open(scope.directory, id);
      if (job.status !== "ready" || !job.proposal || input.artifactHash !== fingerprint(job.hashes)) throw new Error("\u4EA4\u4ED8\u5305\u5DF2\u53D8\u5316\uFF0C\u8BF7\u91CD\u65B0\u6838\u5BF9");
      await this.renewReservation(job, expected);
      await worker({ action: "validate_deployment_scope", root, proposal: job.proposal }, scope.signal);
      let config = await this.deploymentConfiguration(job, input, expected);
      if (job.proposal.config_format === 1) {
        const resources = await this.resolveResourceValues(job.slug, config.bindings.filter((row) => row.resource_id), expected);
        const byKey = new Map(config.bindings.map((row) => [row.key, row]));
        const finalValues = (job.proposal.contract.configs ?? []).map((c) => {
          const row = byKey.get(c.key);
          return {
            key: c.key,
            description: c.description ?? "",
            required: Boolean(c.required),
            secret: Boolean(c.secret),
            value: row?.resource_id ? resources[c.key] ?? "" : row?.value ?? "",
            resource_id: row?.resource_id,
            resource_key: row?.resource_key,
            value_source: row?.value_source ?? "manual"
          };
        });
        const existing = job.proposal.effective_configs ?? [];
        if (fingerprint(finalValues) !== fingerprint(existing)) {
          await this.prepareJob(root, job, scope.signal, scope.assertCurrent, expected, false, finalValues, false, false);
          if (job.status !== "ready" || job.error) throw new Error(job.error || "\u65E0\u6CD5\u6309\u786E\u8BA4\u503C\u91CD\u65B0\u751F\u6210\u4EA4\u4ED8\u5305");
          config = await this.deploymentConfiguration(job, input, expected);
        }
      }
      const digest = config.digest;
      const prior = await this.credentials.read(`confirm-${id}`);
      scope.assertCurrent();
      if (!job.confirmationToken || prior.digest !== digest) {
        job.confirmationToken = randomUUID4();
        job.requestId = randomUUID4().replaceAll("-", "");
        await this.credentials.write(`confirm-${id}`, { digest });
        await this.save(root, job);
      }
      return { confirmationToken: job.confirmationToken, requestId: job.requestId, artifactHash: fingerprint(job.hashes) };
    });
  }
  async publish(id, input, expected) {
    const scope = this.scope(expected);
    return this.exclusive(id, async () => {
      const { root, job } = await this.open(scope.directory, id);
      await this.assertCurrentDelivery(scope.directory, job);
      if (job.status === "unknown") throw new Error("\u4E0A\u6B21\u53D1\u5E03\u7ED3\u679C\u4ECD\u5F85\u786E\u8BA4\uFF0C\u8BF7\u5148\u68C0\u67E5\u90E8\u7F72\u72B6\u6001");
      if (job.status !== "ready" || input.artifactHash !== fingerprint(job.hashes) || !job.proposal || !job.revision) throw new Error("\u4EA4\u4ED8\u5305\u5DF2\u53D8\u5316\uFF0C\u8BF7\u91CD\u65B0\u6838\u5BF9");
      if (job.proposal.contract.runtime?.port !== (job.port ?? 8080)) throw new Error("\u4EA4\u4ED8\u5305\u7AEF\u53E3\u4E0E\u5DF2\u786E\u8BA4\u7AEF\u53E3\u4E0D\u4E00\u81F4\uFF0C\u8BF7\u91CD\u65B0\u5206\u6790\u5E76\u6253\u5305");
      await worker({ action: "validate_deployment_scope", root, proposal: job.proposal }, scope.signal);
      await worker({ action: "validate_credential_references", root, contract: job.proposal.contract }, scope.signal);
      const { bindings, configs, ids, storageMounts, versionNote, digest, migrationApproved } = await this.deploymentConfiguration(job, input, expected);
      if (!job.confirmationToken || input.confirmationToken !== job.confirmationToken || (await this.credentials.read(`confirm-${id}`)).digest !== digest) {
        throw new Error("\u4EA4\u4ED8\u5305\u3001\u914D\u7F6E\u6216\u8D44\u6E90\u4E0E\u6700\u7EC8\u786E\u8BA4\u4E0D\u4E00\u81F4\uFF0C\u8BF7\u91CD\u65B0\u786E\u8BA4");
      }
      const requestId = job.requestId || randomUUID4().replaceAll("-", "");
      job.versionNote = versionNote;
      job.requestId = requestId;
      job.configKeys = bindings.map((c) => c.key);
      job.resourceIds = ids;
      const form = new FormData(), contract = job.proposal.contract;
      const folder = join5(root, job.revision, "bundle");
      const appTar = await readFile3(join5(folder, "app.tar"));
      if (hash(appTar) !== job.hashes?.["app.tar"]) throw new Error("\u5236\u54C1\u6458\u8981\u4E0D\u4E00\u81F4\uFF0C\u62D2\u7EDD\u53D1\u5E03");
      form.append("app_tar", new Blob([new Uint8Array(appTar)]), "app.tar");
      if (job.proposal.delivery_format === 1) {
        if (job.archivedRevision?.replaceAll("-", "") !== job.revision) throw new Error("\u672C\u8F6E\u4EA4\u4ED8\u5C1A\u672A\u5F52\u6863\uFF0C\u8BF7\u91CD\u65B0\u51C6\u5907");
        const capabilities = await this.platform("/resources", expected, { query: { slug: job.slug } });
        if (capabilities.delivery_format !== 1) throw new Error("\u5F53\u524D Platform \u7248\u672C\u4E0D\u652F\u6301\u7ED3\u6784\u5316\u5E94\u7528\u4EA4\u4ED8\uFF0C\u8BF7\u5347\u7EA7\u5E73\u53F0\u540E\u91CD\u65B0\u53D1\u5E03");
        if (capabilities.domain_deployment_check !== true) throw new Error("\u5F53\u524D Platform \u7248\u672C\u4E0D\u652F\u6301\u57DF\u540D\u90E8\u7F72\u68C0\u67E5\uFF0C\u8BF7\u5347\u7EA7\u5E73\u53F0\u540E\u91CD\u65B0\u53D1\u5E03");
        if (job.proposal.config_format === 1 && (capabilities.config_format !== 1 || capabilities.visible_config_values !== true)) {
          throw new Error("\u5F53\u524D Platform \u7248\u672C\u4E0D\u652F\u6301\u660E\u6587\u914D\u7F6E\u786E\u8BA4\u548C\u7248\u672C\u5F52\u6863\uFF0C\u8BF7\u5148\u5347\u7EA7\u5E73\u53F0");
        }
        const plan = await readFile3(join5(folder, "delivery.json"));
        if (hash(plan) !== job.hashes?.["delivery.json"]) throw new Error("\u4EA4\u4ED8\u6E05\u5355\u6458\u8981\u4E0D\u4E00\u81F4\uFF0C\u62D2\u7EDD\u53D1\u5E03");
        form.append("delivery_plan", new Blob([new Uint8Array(plan)], { type: "application/json" }), "");
        form.append("delivery_revision", job.archivedRevision);
        form.append("deployment_check", "domain");
        job.deploymentCheck = "domain";
        job.assessment = void 0;
        job.assessmentPending = void 0;
        if (migrationApproved) form.append("migration_approved", "true");
      }
      let dockerfileContent = job.dockerfileContent ?? "";
      if (!dockerfileContent) {
        dockerfileContent = await readFile3(join5(root, job.revision, "approved/source/Dockerfile"), "utf8").catch(() => "");
      }
      for (const [key, value] of Object.entries({
        slug: job.slug,
        name: job.name,
        ...job.reservationId ? { reservation_id: job.reservationId } : {},
        ...job.retryAppId ? { retry_app_id: job.retryAppId } : {},
        description: contract.description || job.description || "",
        container_port: String(contract.runtime.port),
        language: contract.runtime.language,
        runtime_version: contract.runtime.version,
        dockerfile_content: dockerfileContent,
        request_id: requestId,
        version_note: versionNote,
        app_config: JSON.stringify(bindings),
        resource_ids: JSON.stringify(ids),
        storage_mounts: JSON.stringify(storageMounts)
      })) form.append(key, String(value));
      scope.assertCurrent();
      await this.credentials.write(`publish-config-${requestId}`, { rows: JSON.stringify(configs) });
      scope.assertCurrent();
      job.status = "publishing";
      job.deploymentProgress = void 0;
      job.failureStage = void 0;
      job.error = void 0;
      job.checks = void 0;
      await this.save(root, job);
      try {
        const result = await this.platform("/publish", expected, { form });
        if (result.app_url !== job.url) throw new Error("\u5E73\u53F0\u8FD4\u56DE\u5730\u5740\u4E0E\u786E\u8BA4\u5730\u5740\u4E0D\u540C");
        if (!await this.applyPublishReceipt(scope.directory, root, job, result)) throw new Error("\u5E73\u53F0\u5C1A\u672A\u786E\u8BA4\u53D1\u5E03\u8BF7\u6C42");
        job.events.push(job.deploymentCheck === "domain" ? "\u5DF2\u4E0A\u4F20\u786E\u8BA4\u7684\u4EA4\u4ED8\u5305\uFF0C\u7B49\u5F85\u670D\u52A1\u5668\u6784\u5EFA\u3001\u542F\u52A8\u5E76\u68C0\u67E5\u5E94\u7528\u57DF\u540D" : "\u5DF2\u4E0A\u4F20\u7ECF\u8FC7\u786E\u8BA4\u7684\u540C\u4E00\u4EA4\u4ED8\u5305\uFF0C\u7B49\u5F85\u670D\u52A1\u5668\u6784\u5EFA\u4E0E\u4E1A\u52A1\u9A8C\u8BC1");
      } catch (error) {
        if (error instanceof AppRequestError && [400, 401, 403, 404, 409, 413, 422].includes(error.status)) {
          job.status = "ready";
          if (job.deploymentCheck === "domain") {
            job.deploymentProgress = error.code === "APP_DELIVERY_PENDING" ? { phase: "blocked_previous", blocking_request_id: error.blockingRequestId } : { phase: "submission_rejected" };
          }
          job.error = formatPublishRejectionError(error.status, error.message);
        } else {
          let reconciled = false;
          try {
            const reqState = await this.platform(`/${job.slug}/requests/${requestId}`, expected);
            reconciled = await this.applyPublishReceipt(scope.directory, root, job, reqState);
            if (reconciled && reqState.status !== "failed") {
              job.events.push("\u4E0A\u4F20\u8FDE\u63A5\u4E2D\u65AD\u540E\u5DF2\u901A\u8FC7\u5E42\u7B49\u8BF7\u6C42\u53F7\u6838\u5B9E\u5E73\u53F0\u63A5\u6536\u72B6\u6001");
            }
          } catch {
          }
          if (!reconciled) {
            job.status = "unknown";
            if (job.deploymentCheck === "domain") job.deploymentProgress = { phase: "unknown" };
            job.error = "\u53D1\u5E03\u7ED3\u679C\u672A\u786E\u8BA4\uFF0C\u7981\u6B62\u81EA\u52A8\u91CD\u8BD5\uFF1A" + String(error);
          }
        }
      }
      await this.save(root, job);
      return this.public(job, root);
    });
  }
  async verify(id, expected, options) {
    const scope = this.scope(expected);
    if (options?.automatic === true && this.busy.has(id)) {
      const { root, job } = await this.open(scope.directory, id);
      if (job.deploymentProgress?.phase === "blocked_previous") {
        const previous = job.deploymentProgress.blocking_request_id;
        if (!previous) return this.public(job, root);
        const receipt = await this.platform(`/${job.slug}/requests/${previous}`, expected);
        if (receipt.request_id !== previous) throw new Error("\u5E73\u53F0\u8FD4\u56DE\u4E86\u5176\u4ED6\u90E8\u7F72\u4EFB\u52A1");
        if (receipt.progress?.retry_safe === true || receipt.progress?.phase === "succeeded") {
          job.deploymentProgress = { phase: "submission_rejected" };
          job.error = "\u4E0A\u4E00\u8F6E\u90E8\u7F72\u5DF2\u7ED3\u675F\uFF0C\u53EF\u4EE5\u8FD4\u56DE\u7B2C\u4E09\u6B65\u91CD\u65B0\u786E\u8BA4\u3002";
          await this.save(root, job);
        }
        return this.public(job, root);
      }
      return this.public(job, root);
    }
    return this.exclusive(id, async () => {
      const { root, job } = await this.open(scope.directory, id);
      if (options?.checkStartup === true) {
        if (!job.requestId) throw new Error("\u7F3A\u5C11\u672C\u6B21\u53D1\u5E03\u8BF7\u6C42\u53F7\uFF0C\u65E0\u6CD5\u91CD\u65B0\u68C0\u67E5\u5E94\u7528\u542F\u52A8\u72B6\u6001");
        const receipt = await this.platform(`/${job.slug}/requests/${job.requestId}`, expected, { query: { startup_check: "1" } });
        if (receipt.status === "unknown") throw new Error("\u5E73\u53F0\u8FD8\u672A\u8FD4\u56DE\u672C\u6B21\u53D1\u5E03\u56DE\u6267\uFF0C\u8BF7\u7A0D\u540E\u518D\u68C0\u67E5");
        checkPublishReceipt(job, receipt);
        const startupCheck = receipt.startup_check;
        if (!startupCheck || typeof startupCheck.target_running !== "boolean" || typeof startupCheck.domain_reachable !== "boolean" || typeof startupCheck.active_version_running !== "boolean" || !Number.isSafeInteger(startupCheck.active_version) || startupCheck.active_version < 0) {
          throw new Error("\u5E73\u53F0\u6682\u672A\u63D0\u4F9B\u672C\u6B21\u53D1\u5E03\u7684\u542F\u52A8\u68C0\u67E5\u7ED3\u679C");
        }
        if (job.deploymentCheck === "domain" && receipt.status === "running" && startupCheck.target_running && startupCheck.domain_reachable && startupCheck.active_version_running && startupCheck.active_version === receipt.published_version) {
          await this.completePreparedDelivery(root, job, receipt, expected);
        }
        return { ...this.public(job, root), startupCheck };
      }
      if (options?.automatic === true && !followsDeploymentAttempt(job.deploymentProgress) && !["building", "unknown"].includes(job.status)) {
        const view2 = this.public(job, root);
        return view2;
      }
      if (!["building", "unknown", "awaiting_page_verification", "verified", "failed", "cancelled", "publishing", "verifying"].includes(job.status) || !job.hashes || !job.proposal) throw new Error("\u5E94\u7528\u5C1A\u672A\u53D1\u5E03");
      if (job.proposal.delivery_format === 1) {
        if (this.analyses.has(id) || options?.automatic && job.assessmentPending) return this.public(job, root);
        if (!job.archivedRevision || !job.requestId) throw new Error("\u7F3A\u5C11\u672C\u8F6E\u4EA4\u4ED8\u5F52\u6863\u6216\u53D1\u5E03\u8BF7\u6C42\u53F7\uFF0C\u65E0\u6CD5\u6838\u5BF9\u90E8\u7F72\u7ED3\u679C");
        return this.advancePreparedDelivery(root, job, expected);
      }
      if (job.status === "unknown" || job.status === "publishing" || job.status === "building" && !job.version && job.requestId) {
        if (!job.requestId) throw new Error("\u7F3A\u5C11\u4E0A\u6B21\u53D1\u5E03\u8BF7\u6C42\u53F7\uFF0C\u65E0\u6CD5\u6838\u5BF9\u7ED3\u679C");
        const receipt = await this.platform(`/${job.slug}/requests/${job.requestId}`, expected);
        if (!await this.applyPublishReceipt(scope.directory, root, job, receipt)) return this.public(job, root);
        await this.save(root, job);
        if (receipt.status === "failed" || !job.version) return this.public(job, root);
      }
      const contract = job.proposal.contract;
      const supplied = {};
      if (options?.credentials !== void 0) {
        if (!options.credentials || typeof options.credentials !== "object" || Array.isArray(options.credentials)) {
          throw new Error("\u4E1A\u52A1\u9A8C\u8BC1\u51ED\u636E\u683C\u5F0F\u65E0\u6548");
        }
        const authKeys = new Set(verificationCredentialFields(contract).map((field) => field.key));
        for (const [key, value] of Object.entries(options.credentials)) {
          if (!authKeys.has(key) || typeof value !== "string" || value.length > 16384 || /[\r\n\0]/.test(value)) {
            throw new Error("\u4E1A\u52A1\u9A8C\u8BC1\u51ED\u636E\u65E0\u6548\uFF0C\u8BF7\u4EC5\u586B\u5199\u672C\u5E94\u7528\u58F0\u660E\u7684\u767B\u5F55\u51ED\u636E");
          }
          supplied[key] = value;
        }
      }
      const remote = await this.platform("/" + job.slug, expected);
      if (remote.status === "running" && job.version && remote.current_version !== job.version) {
        const history = await this.platform("/" + job.slug + "/versions", expected);
        const attempted = history.versions?.find((version) => version.version === job.version);
        if (attempted?.status === "failed" && attempted.app_tar_sha256 === job.hashes["app.tar"]) {
          this.recordFailureState(job, attempted.error_message || "\u672C\u6B21\u53D1\u5E03\u5931\u8D25\uFF0C\u65E7\u7248\u672C\u4ECD\u5728\u8FD0\u884C", attempted.build_log?.slice(-8e3), job.version);
          await this.save(root, job);
          return this.public(job, root);
        }
        if (attempted && ["accepted", "building"].includes(attempted.status) && attempted.app_tar_sha256 === job.hashes["app.tar"]) {
          return this.public(job, root);
        }
      }
      if (remote.status !== "running") {
        if (!["failed", "unhealthy"].includes(remote.status)) return this.public(job, root);
        if (job.version && remote.current_version !== job.version) throw new Error("\u7EBF\u4E0A\u7248\u672C\u53D1\u751F\u53D8\u5316\uFF0C\u65E0\u6CD5\u9A8C\u8BC1\u6B64\u4EA4\u4ED8\u4EFB\u52A1");
        this.recordFailureState(job, remote.error_message || "\u5E94\u7528\u6784\u5EFA\u6216\u542F\u52A8\u5931\u8D25", remote.build_log?.slice(-8e3), job.version);
        await this.save(root, job);
        return this.public(job, root);
      }
      if (remote.app_url !== job.url || job.version && remote.current_version !== job.version) throw new Error("\u7EBF\u4E0A\u7248\u672C\u6216\u5730\u5740\u4E0D\u4E00\u81F4\uFF0C\u65E0\u6CD5\u6838\u9A8C\u5E94\u7528");
      if (!matchesReceipt(remote.build_log, job.hashes)) throw new Error("\u670D\u52A1\u5668\u5236\u54C1\u56DE\u6267\u4E0D\u4E00\u81F4");
      job.status = "verifying";
      job.failureStage = void 0;
      job.error = void 0;
      job.checks = void 0;
      job.pagesVerified = void 0;
      await this.save(root, job);
      try {
        await worker({ action: "validate_verification_contract", root, contract }, scope.signal);
        const credentials = { ...await this.readVersionCredentials(job, expected, remote.app_config), ...supplied };
        const healthPath = contract.health?.path;
        const checks = [];
        for (const test of contract.verification?.cases ?? []) {
          const api = contract.apis.find((a) => a.id === test.operation);
          if (!api) throw new Error(`\u4E1A\u52A1\u9A8C\u8BC1\u63A5\u53E3\u4E0D\u5B58\u5728\uFF1A${test.operation}`);
          if (api.path === healthPath) {
            continue;
          }
          if (api.effect !== "read") throw new Error("\u4E1A\u52A1\u9A8C\u8BC1\u53EA\u80FD\u4F7F\u7528\u53EA\u8BFB\u63A5\u53E3");
          const result = await worker({
            action: "probe",
            root,
            contract,
            operation: test.operation,
            params: test.params ?? {},
            body: test.body,
            credentials
          }, scope.signal);
          if (!probeMatches(result, test.status ?? 200, test.json_contains)) throw new Error(`\u4E1A\u52A1\u9A8C\u8BC1\u5931\u8D25\uFF1A${test.operation}`);
          checks.push({ operation: test.operation, status: result.status });
        }
        const latest = await this.platform("/" + job.slug, expected);
        if (latest.status !== "running" || latest.current_version !== remote.current_version || latest.app_url !== job.url || latest.config_fingerprint !== remote.config_fingerprint || !matchesReceipt(latest.build_log, job.hashes)) {
          throw new Error("\u4E1A\u52A1\u9A8C\u8BC1\u671F\u95F4\u7EBF\u4E0A\u90E8\u7F72\u53D1\u751F\u53D8\u5316");
        }
        if (!checks.length) {
          const hasPages = Array.isArray(contract.pages) && contract.pages.length > 0;
          const hasNonHealthApis = (contract.apis ?? []).some((a) => a.path !== healthPath);
          if (hasPages && !hasNonHealthApis && options?.confirmPageVerification === true) {
            scope.assertCurrent();
            await this.demoteOtherJobsForSlug(scope.directory, job.slug, job.id);
            job.configFingerprint = latest.config_fingerprint;
            job.published = true;
            job.superseded = void 0;
            job.checks = [{ operation: "page_verification", status: 200 }];
            job.pagesVerified = true;
            job.version = remote.current_version;
            job.status = "verified";
            job.events.push("\u5DF2\u5B8C\u6210\u4EBA\u5DE5\u9875\u9762\u9A8C\u6536");
          } else if (hasPages && !hasNonHealthApis) {
            scope.assertCurrent();
            job.configFingerprint = latest.config_fingerprint;
            job.published = true;
            job.superseded = void 0;
            job.version = remote.current_version;
            job.status = "awaiting_page_verification";
            job.events.push("\u5E94\u7528\u5DF2\u90E8\u7F72\uFF0C\u8BF7\u5728\u5E94\u7528\u7BA1\u7406\u4E2D\u5B8C\u6210\u9875\u9762\u9A8C\u6536");
          } else {
            throw new Error("\u7F3A\u5C11\u53EA\u8BFB\u4E1A\u52A1\u9A8C\u8BC1\uFF1B\u9875\u9762\u5E94\u7528\u9700\u8981\u5355\u72EC\u9A8C\u6536\uFF0C\u4E0D\u80FD\u81EA\u52A8\u542F\u7528");
          }
        } else {
          scope.assertCurrent();
          await this.demoteOtherJobsForSlug(scope.directory, job.slug, job.id);
          job.configFingerprint = latest.config_fingerprint;
          job.published = true;
          job.superseded = void 0;
          if (options?.rememberCredentials === true && Object.keys(supplied).length) {
            await this.credentials.write(`version-${job.id}-${remote.current_version}`, credentials);
          }
          job.checks = checks;
          job.version = remote.current_version;
          job.status = "verified";
          job.events.push("\u53EA\u8BFB\u4E1A\u52A1\u9A8C\u8BC1\u901A\u8FC7\uFF1B\u9875\u9762\u5C1A\u672A\u9A8C\u8BC1");
        }
      } catch (error) {
        this.recordFailureState(job, String(error), remote.build_log?.slice(-8e3), remote.current_version ?? job.version, "verification");
      }
      await this.save(root, job);
      const view = this.public(job, root);
      return view;
    });
  }
  async advancePreparedDelivery(root, job, expected, onChatReady) {
    const scope = this.scope(expected);
    const path = `/${job.slug}/requests/${job.requestId}`;
    let receipt;
    try {
      receipt = await this.platform(path, expected);
    } catch (error) {
      scope.assertCurrent();
      if (!job.deploymentProgress && job.deploymentCheck !== "domain") throw error;
      onChatReady?.();
      return this.unconfirmedDeployment(job, root);
    }
    checkPublishReceipt(job, receipt);
    if (receipt.status === "unknown") {
      onChatReady?.();
      return receipt.progress || job.deploymentProgress || job.deploymentCheck === "domain" ? this.unconfirmedDeployment(job, root) : this.public(job, root);
    }
    if (receipt.status === "running") {
      await this.completePreparedDelivery(root, job, receipt, expected);
      onChatReady?.();
      return this.public(job, root);
    }
    if (receipt.status === "failed" || receipt.status === "cancelled") {
      await this.applyPublishReceipt(scope.directory, root, job, receipt);
      job.assessmentPending = void 0;
      await this.save(root, job);
      onChatReady?.();
      return this.public(job, root);
    }
    if (job.deploymentCheck === "domain" || receipt.status !== "built" && receipt.status !== "runtime_ready") {
      if ((job.status !== "building" || receipt.progress) && await this.applyPublishReceipt(scope.directory, root, job, receipt)) {
        job.assessmentPending = void 0;
        job.failureStage = void 0;
        await this.save(root, job);
      }
      onChatReady?.();
      return this.public(job, root);
    }
    if (!this.analyze) throw new Error("\u5F53\u524D DSH \u7248\u672C\u4E0D\u652F\u6301\u5E94\u7528 AI \u9A8C\u6536");
    const controller = new AbortController();
    const signal = AbortSignal.any([scope.signal, controller.signal]);
    const run = { phase: receipt.status === "built" ? "build" : "runtime" };
    job.status = "verifying";
    job.assessmentPending = void 0;
    job.events.push(run.phase === "build" ? "AI \u6B63\u5728\u6838\u5BF9\u5019\u9009\u6784\u5EFA" : "AI \u6B63\u5728\u9A8C\u6536\u8FD0\u884C\u4E2D\u7684\u5019\u9009\u7248\u672C");
    this.analyses.set(job.id, controller);
    try {
      await this.save(root, job);
    } catch (error) {
      this.analyses.delete(job.id);
      throw error;
    }
    void (async () => {
      try {
        await this.analyze(job, root, "", signal, async (sessionId) => {
          signal.throwIfAborted();
          job.analysisSessionId = sessionId;
          job.analysisSessions = [.../* @__PURE__ */ new Set([...job.analysisSessions ?? [], sessionId])];
          await this.save(root, job);
          onChatReady?.();
        }, Boolean(onChatReady), run);
        if (!run.result) throw new Error("AI \u5C1A\u672A\u63D0\u4EA4\u9A8C\u6536\u7ED3\u8BBA");
        job.assessment = run.result;
        await this.save(root, job);
        const result = await this.platform(path + "/assessment", expected, { body: run.result });
        if (result.status === "running") {
          await this.completePreparedDelivery(root, job, result, expected);
        } else {
          if (!await this.applyPublishReceipt(scope.directory, root, job, result)) throw new Error("\u5E73\u53F0\u672A\u786E\u8BA4\u672C\u8F6E\u9A8C\u6536");
          await this.save(root, job);
        }
      } catch (error) {
        if (scope.signal.aborted) return;
        job.assessmentPending = true;
        this.recordFailureState(job, String(error), void 0, job.version, "verification");
        await this.save(root, job);
      } finally {
        this.analyses.delete(job.id);
        onChatReady?.();
        this.core.emit("change");
      }
    })().catch(() => {
    });
    return this.public(job, root);
  }
  unconfirmedDeployment(job, root) {
    const known = job.deploymentProgress;
    const deploymentProgress = {
      ...known,
      phase: "unknown",
      can_cancel: false,
      retry_safe: false,
      last_observed_phase: known?.phase === "unknown" ? known?.last_observed_phase : known?.phase
    };
    return { ...this.public(job, root), deploymentProgress };
  }
  async cancelDeployment(id, requestId, expected) {
    const scope = this.scope(expected);
    return this.exclusive(id, async () => {
      const { root, job } = await this.open(scope.directory, id);
      if (!job.archivedRevision || !job.requestId || job.requestId !== requestId) throw new Error("\u90E8\u7F72\u4EFB\u52A1\u5DF2\u53D8\u5316\uFF0C\u8BF7\u91CD\u65B0\u68C0\u67E5");
      const receipt = await this.platform(`/${job.slug}/requests/${job.requestId}/cancel`, expected, { body: {} });
      if (!await this.applyPublishReceipt(scope.directory, root, job, receipt)) throw new Error("\u5E73\u53F0\u5C1A\u672A\u786E\u8BA4\u53D6\u6D88\u8BF7\u6C42");
      await this.save(root, job);
      return this.public(job, root);
    });
  }
  async completePreparedDelivery(root, job, receipt, expected) {
    const scope = this.scope(expected);
    checkPublishReceipt(job, receipt);
    let assessment;
    if (job.deploymentCheck === "domain") {
      if (receipt.is_active !== true) throw new Error("\u5E73\u53F0\u56DE\u6267\u672A\u786E\u8BA4\u672C\u6B21\u7248\u672C\u5DF2\u751F\u6548");
    } else {
      const reports = typeof receipt.delivery_assessment === "string" ? JSON.parse(receipt.delivery_assessment || "{}") : {};
      assessment = reports.runtime;
      if (reports.build?.outcome !== "passed" || !reports.build.evidence?.length || assessment?.outcome !== "passed" || !assessment.evidence?.length) {
        throw new Error("\u53D1\u5E03\u8BB0\u5F55\u7F3A\u5C11\u672C\u7248\u672C\u7684 AI \u6784\u5EFA\u6216\u4E1A\u52A1\u9A8C\u6536\u7ED3\u8BBA");
      }
    }
    const remote = await this.platform(`/${job.slug}`, expected);
    if (remote.current_version !== receipt.published_version || remote.app_url !== job.url || job.deploymentCheck === "domain" && remote.status !== "running" || !matchesReceipt(remote.build_log, job.hashes)) {
      throw new Error("\u90E8\u7F72\u56DE\u6267\u4E0E\u5F53\u524D\u751F\u6548\u7248\u672C\u4E0D\u4E00\u81F4");
    }
    if (job.configFingerprint && job.configFingerprint !== remote.config_fingerprint) {
      throw new Error("\u8FD0\u884C\u914D\u7F6E\u5DF2\u53D8\u5316\uFF0C\u8BF7\u901A\u8FC7\u5E94\u7528\u66F4\u65B0\u5411\u5BFC\u786E\u8BA4\u5E76\u91CD\u65B0\u90E8\u7F72\u3002");
    }
    if (job.deploymentCheck === "domain") {
      let runtimeLogs = typeof receipt.runtime_logs === "string" ? receipt.runtime_logs : "";
      if (!runtimeLogs.trim()) {
        const logsRes = await this.platform(`/${job.slug}/logs`, expected).catch(() => void 0);
        runtimeLogs = typeof logsRes?.runtime_logs === "string" ? logsRes.runtime_logs : typeof logsRes?.logs === "string" ? logsRes.logs : typeof logsRes?.content === "string" ? logsRes.content : "";
      }
      const crashMessage = detectRuntimeLogFailure(runtimeLogs);
      if (crashMessage) {
        this.recordFailureState(
          job,
          crashMessage,
          runtimeLogs.slice(-8e3),
          receipt.published_version ?? job.version,
          "deployment"
        );
        await this.save(root, job);
        return;
      }
    }
    await this.applyPublishReceipt(scope.directory, root, job, receipt);
    await this.demoteOtherJobsForSlug(scope.directory, job.slug, job.id);
    job.status = "verified";
    job.assessment = assessment;
    job.assessmentPending = void 0;
    job.configFingerprint = remote.config_fingerprint;
    job.checks = [{ operation: job.deploymentCheck === "domain" ? "deployment_domain" : "ai_delivery_assessment" }];
    job.superseded = void 0;
    await this.save(root, job);
  }
  async observeDeployment(job, root, input, expected, signal) {
    const request = `/${job.slug}/requests/${job.requestId}`;
    const modern = job.proposal?.delivery_format === 1;
    const receipt = await this.platform(request, expected, { signal });
    checkPublishReceipt(job, receipt);
    if (input.kind === "rehearsal") {
      if (receipt.status !== "built" || job.proposal?.contract?.data_plan?.strategy !== "postgres_copy") throw new Error("\u672C\u8F6E\u4EA4\u4ED8\u6CA1\u6709\u5F85\u6F14\u7EC3\u7684\u6570\u636E\u8FC1\u79FB");
      const path2 = `${request}/rehearsal`;
      let rehearsal = await this.platform(path2, expected, { body: {}, signal });
      while (rehearsal.status === "running") {
        await delay2(2e3, void 0, { signal });
        rehearsal = await this.platform(path2, expected, { signal });
      }
      return rehearsal;
    }
    if (input.kind === "state") {
      const logs = receipt.status === "runtime_ready" ? await this.platform(modern ? `${request}/probe` : `/${job.slug}/logs`, expected, { signal }).catch(() => ({})) : {};
      signal.throwIfAborted();
      const log = [receipt.build_log, receipt.error_message, modern ? logs.logs : logs.runtime_logs].filter(Boolean).join("\n").slice(-8e3);
      return {
        status: receipt.status,
        image: receipt.image,
        delivery_step: receipt.delivery_step,
        rehearsal: receipt.migration_rehearsal || void 0,
        migration: receipt.migration_execution || void 0,
        logs: await worker({ action: "redact_feedback", root, text: log }, signal)
      };
    }
    if (receipt.status !== "runtime_ready") throw new Error("\u5019\u9009\u7248\u672C\u8FD8\u6CA1\u6709\u8FDB\u5165\u8FD0\u884C\u6001");
    const targets = job.proposal?.contract?.verification?.targets ?? [];
    const target = modern ? targets.find((item) => item.id === input.target && item.kind === input.kind) : void 0;
    if (modern && !target) throw new Error("\u8BF7\u9009\u62E9\u5F53\u524D AI \u65B9\u6848\u4E2D\u58F0\u660E\u7684\u53EA\u8BFB\u4E1A\u52A1\u9A8C\u6536\u76EE\u6807");
    if (input.kind === "operation") {
      const contract = job.proposal.contract;
      const operation = target?.operation ?? input.operation;
      const api = contract.apis.find((item) => item.id === operation);
      if (!api || api.effect !== "read") throw new Error("\u9A8C\u6536\u53EA\u5141\u8BB8\u8C03\u7528\u5DF2\u58F0\u660E\u7684\u53EA\u8BFB\u4E1A\u52A1\u64CD\u4F5C");
      const credentials = await this.readVersionCredentials(job, expected, void 0, operation, signal);
      const candidateProbe = modern ? {
        url: new URL(`/integration/v1/apps${request}/probe`, this.core.auth.http.base).href,
        token: await this.core.auth.token(),
        target: target?.id
      } : void 0;
      if (modern) this.scope(expected).assertCurrent();
      const result = await worker({
        action: "probe",
        root,
        contract,
        operation,
        params: input.params ?? {},
        body: input.body,
        candidate_probe: candidateProbe,
        credentials
      }, signal);
      let content = String(result.content ?? "").slice(0, 4e3);
      for (const value of Object.values(credentials)) if (typeof value === "string" && value) content = content.replaceAll(value, "[REDACTED]");
      return {
        operation,
        status: result.status,
        content_type: result.content_type,
        content: await worker({ action: "redact_feedback", root, text: content }, signal),
        ...typeof result.proof === "string" ? { proof: result.proof } : {}
      };
    }
    const path = String(target?.path ?? input.path ?? "/");
    if (!path.startsWith("/") || path.startsWith("//") || /[\\\0\r\n#]/.test(path)) throw new Error("\u8BF7\u63D0\u4F9B\u8BE5\u5E94\u7528\u7684\u7AD9\u5185\u8DEF\u5F84");
    const url = new URL(path, job.url);
    if (url.origin !== new URL(job.url).origin) throw new Error("\u9A8C\u6536\u8BF7\u6C42\u5FC5\u987B\u7559\u5728\u5E94\u7528\u57DF\u540D\u5185");
    const expectedStatuses = input.expected_statuses ?? [];
    const waitSeconds = input.within_seconds ?? 0;
    if (!Array.isArray(expectedStatuses) || expectedStatuses.length > 20 || expectedStatuses.some((status) => !Number.isInteger(status) || status < 100 || status > 599) || !Number.isInteger(waitSeconds) || waitSeconds < 0 || waitSeconds > 90 || waitSeconds > 0 && !expectedStatuses.length) {
      throw new Error("\u7B49\u5F85\u5165\u53E3\u5C31\u7EEA\u65F6\u9700\u63D0\u4F9B\u9884\u671F HTTP \u72B6\u6001\u53CA 1\u201390 \u79D2\u7684\u7B49\u5F85\u65F6\u95F4");
    }
    const deadline = Date.now() + waitSeconds * 1e3;
    const method = (target?.method ?? input.method) === "HEAD" ? "HEAD" : "GET";
    let last = { path };
    do {
      signal.throwIfAborted();
      const timeout = waitSeconds ? Math.min(1e4, Math.max(1, deadline - Date.now())) : 1e4;
      try {
        const attemptSignal = AbortSignal.any([signal, AbortSignal.timeout(timeout)]);
        let status;
        let contentType;
        let location;
        let content;
        let proof;
        if (modern) {
          const response = await this.platform(`${request}/probe`, expected, { body: { method, path, target: target?.id }, signal: attemptSignal });
          if (!Number.isInteger(response.status) || response.status < 100 || response.status > 599) throw new Error("\u5019\u9009\u5165\u53E3\u8FD4\u56DE\u4E86\u65E0\u6548\u56DE\u6267");
          const entries = new Map(Object.entries(response.headers ?? {}).map(([key, value]) => [key.toLowerCase(), value]));
          status = response.status;
          contentType = entries.get("content-type")?.[0];
          location = entries.get("location")?.[0];
          if (typeof response.proof === "string") proof = response.proof;
          if (method === "GET" && typeof response.body === "string" && response.body) {
            content = await worker({ action: "redact_feedback", root, text: response.body.slice(0, 4e3) }, signal);
          }
        } else {
          const response = await fetch(url, { method, redirect: "manual", signal: attemptSignal });
          await response.body?.cancel();
          status = response.status;
          contentType = response.headers.get("content-type") ?? void 0;
          location = response.headers.get("location") ?? void 0;
        }
        const redirectPath = location ? URL.parse(location, url) : void 0;
        last = {
          path,
          status,
          content_type: contentType,
          ...content === void 0 ? {} : { content },
          ...proof === void 0 ? {} : { proof },
          redirect_path: redirectPath?.origin === url.origin ? redirectPath?.pathname : void 0
        };
        if (!expectedStatuses.length || expectedStatuses.includes(status)) return last;
      } catch {
        signal.throwIfAborted();
        last = { path, connection_error: "\u672A\u6536\u5230\u6709\u6548\u7684 HTTP \u54CD\u5E94" };
      }
      if (Date.now() < deadline) await delay2(Math.min(1e3, deadline - Date.now()), void 0, { signal });
    } while (Date.now() < deadline);
    return last;
  }
  async versions(slug, expected) {
    if (!/^[a-z][a-z0-9-]{2,39}$/.test(slug)) throw new Error("\u65E0\u6548\u5E94\u7528\u6807\u8BC6");
    return this.platform(`/${slug}/versions`, expected);
  }
  async logs(slug, expected) {
    if (!/^[a-z][a-z0-9-]{2,39}$/.test(slug)) throw new Error("\u65E0\u6548\u5E94\u7528\u6807\u8BC6");
    return this.platform(`/${slug}/logs`, expected);
  }
  async deploymentLogs(id, expected) {
    const scope = this.scope(expected);
    const { job } = await this.open(scope.directory, id);
    scope.assertCurrent();
    if (!job.archivedRevision) return this.logs(job.slug, expected);
    if (!job.requestId) return {};
    const receipt = await this.platform(`/${job.slug}/requests/${job.requestId}`, expected, { query: { live_logs: "1" } });
    if (receipt.status === "unknown") return {};
    checkPublishReceipt(job, receipt);
    return { build_log: receipt.build_log, runtime_logs: receipt.runtime_logs, logs_unavailable: receipt.logs_unavailable };
  }
  async storage(slug, expected) {
    if (!/^[a-z][a-z0-9-]{2,39}$/.test(slug)) throw new Error("\u65E0\u6548\u5E94\u7528\u6807\u8BC6");
    return this.platform(`/${slug}/storage`, expected);
  }
  async metrics(slug, expected) {
    if (!/^[a-z][a-z0-9-]{2,39}$/.test(slug)) throw new Error("\u65E0\u6548\u5E94\u7528\u6807\u8BC6");
    return this.platform(`/${slug}/metrics`, expected);
  }
  downloadTarget(slug, selection) {
    if (!/^[a-z][a-z0-9-]{2,39}$/.test(slug)) throw new Error("\u65E0\u6548\u5E94\u7528\u6807\u8BC6");
    if (selection.storage === true || typeof selection.mount === "string" && selection.mount) {
      return {
        path: `/${slug}/storage/backup`,
        filename: `${slug}-storage-backup.tar.gz`,
        query: selection.mount ? { mount: String(selection.mount) } : void 0
      };
    }
    const { version, artifact } = selection;
    if (!Number.isSafeInteger(version) || version < 1 || !["app.tar", "Dockerfile", "manifest.json", "delivery.json", "confirmed-deployment.json"].includes(artifact)) {
      throw new Error("\u65E0\u6548\u7248\u672C\u6587\u4EF6");
    }
    return { path: `/${slug}/versions/${version}/artifacts/${artifact}`, filename: `${slug}-v${version}-${artifact}` };
  }
  async download(slug, selection, expected) {
    const scope = this.scope(expected);
    const { filename, path, query } = this.downloadTarget(slug, selection);
    const result = await this.platform(path, expected, { query, download: true });
    scope.assertCurrent();
    if (!Buffer.isBuffer(result.bytes) || !result.bytes.length || result.sha256 && hash(result.bytes) !== result.sha256) {
      throw new Error("\u5E73\u53F0\u8FD4\u56DE\u6587\u4EF6\u4E3A\u7A7A\u6216\u6458\u8981\u4E0D\u5339\u914D");
    }
    return { filename, base64: result.bytes.toString("base64") };
  }
  async saveDownload(slug, selection, expected, downloads = join5(homedir2(), "Downloads")) {
    const scope = this.scope(expected);
    const { filename, path, query } = this.downloadTarget(slug, selection);
    await mkdir4(downloads, { recursive: true, mode: 448 });
    const temp = join5(downloads, `.opc-${randomUUID4()}.download`);
    const response = await this.platform(path, expected, { query, stream: true });
    if (!response.body) throw new Error("\u5E73\u53F0\u672A\u8FD4\u56DE\u6587\u4EF6\u5185\u5BB9");
    try {
      const digest = createHash6("sha256");
      let bytes = 0;
      const checksum = new Transform({ transform(chunk, _encoding, callback) {
        bytes += chunk.length;
        digest.update(chunk);
        callback(null, chunk);
      } });
      await pipeline2(response.body, checksum, createWriteStream(temp, { flags: "wx", mode: 384 }), { signal: scope.signal });
      const expectedHash = response.headers.get("x-artifact-sha256");
      if (!bytes || expectedHash && digest.digest("hex") !== expectedHash) throw new Error("\u5E73\u53F0\u8FD4\u56DE\u6587\u4EF6\u4E3A\u7A7A\u6216\u6458\u8981\u4E0D\u5339\u914D");
      scope.assertCurrent();
      const preferred = join5(downloads, filename);
      let dest = preferred;
      try {
        await link(temp, dest);
      } catch (error) {
        if (error.code !== "EEXIST") throw error;
        dest = join5(downloads, `${randomUUID4().slice(0, 8)}-${filename}`);
        await link(temp, dest);
      }
      return { path: dest };
    } finally {
      await rm2(temp, { force: true });
    }
  }
  async recheck(slug, expected) {
    if (!/^[a-z][a-z0-9-]{2,39}$/.test(slug)) throw new Error("\u65E0\u6548\u5E94\u7528\u6807\u8BC6");
    return this.platform(`/${slug}/recheck`, expected, { method: "POST", body: {} });
  }
  async runtimeManagement(slug, expected, command) {
    if (!/^[a-z][a-z0-9-]{2,39}$/.test(slug)) throw new Error("\u65E0\u6548\u5E94\u7528\u6807\u8BC6");
    return this.platform(`/${slug}/runtime-management`, expected, command ? { method: "POST", body: command } : {});
  }
  async searchAppUsers(keyword, expected, limit = 20) {
    const trimmed = keyword.trim();
    if (!trimmed) return { users: [] };
    const clamped = Math.min(20, Math.max(1, Math.trunc(Number(limit) || 20)));
    return this.platform("/users", expected, { query: { keyword: trimmed, limit: String(clamped) } });
  }
  async updateAppAdmin(slug, payload, expected) {
    if (!/^[a-z][a-z0-9-]{2,39}$/.test(slug)) throw new Error("\u65E0\u6548\u5E94\u7528\u6807\u8BC6");
    const userId = typeof payload?.user_id === "string" ? payload.user_id.trim() : "";
    const action = typeof payload?.action === "string" ? payload.action.trim().toLowerCase() : "";
    if (!userId || action !== "add" && action !== "remove") throw new Error("\u65E0\u6548\u7BA1\u7406\u5458\u53C2\u6570");
    return this.platform(`/${slug}/admins`, expected, { method: "POST", body: { user_id: userId, action } });
  }
  async updateConfig(slug, body, expected) {
    if (!/^[a-z][a-z0-9-]{2,39}$/.test(slug)) throw new Error("\u65E0\u6548\u5E94\u7528\u6807\u8BC6");
    const scope = this.scope(expected);
    const current = await this.platform(`/${slug}`, expected);
    if (current.delivery_format === 1 || /\[Artifact\] delivery\.json:[a-f0-9]{64}/.test(current.build_log ?? "")) {
      throw new Error("\u8BF7\u5728\u5E94\u7528\u66F4\u65B0\u5411\u5BFC\u4E2D\u7531\u6240\u9009 AI \u5206\u6790\u914D\u7F6E\u53D8\u66F4\u3002");
    }
    const result = await this.platform(`/${slug}/config`, expected, { method: "PUT", body });
    const activeVersion = result.current_version ?? result.version;
    for (const parent of await this.directories(scope.directory)) {
      const entries = await readdir2(parent).catch(() => []);
      for (const id of entries.filter((e) => /^[a-f0-9-]{36}$/.test(e))) {
        const opened = await this.open(scope.directory, id).catch(() => void 0);
        const eligibleStatus = ["verified", "awaiting_page_verification"].includes(opened?.job.status ?? "") || opened?.job.published && opened.job.status === "failed" && opened.job.failureStage === "verification";
        if (opened && opened.job.slug === slug && !opened.job.superseded && eligibleStatus) {
          if (activeVersion && opened.job.version && opened.job.version !== activeVersion) continue;
          if (Number.isInteger(body.container_port) && body.container_port >= 1 && body.container_port <= 65535) {
            opened.job.port = body.container_port;
          }
          if (Array.isArray(body.app_config)) {
            const secretKeys = new Set(
              (opened.job.proposal?.contract?.configs ?? []).filter((cfg) => cfg.secret).map((cfg) => cfg.key)
            );
            const requestId = opened.job.requestId ||= randomUUID4().replaceAll("-", "");
            const existingSaved = await this.credentials.read(`publish-config-${requestId}`);
            const existingRows = existingSaved.rows ? JSON.parse(existingSaved.rows) : [];
            const existingByKey = new Map(existingRows.map((row) => [row.key, row]));
            const nextRows = body.app_config.map((row) => {
              const prior = existingByKey.get(row.key);
              const keepSecret = secretKeys.has(row.key) && !row.resource_id && !row.value && prior && !prior.resource_id && prior.value;
              return {
                ...row,
                value: row.resource_id ? "" : keepSecret ? prior.value : row.value ?? ""
              };
            });
            await this.credentials.write(`publish-config-${requestId}`, { rows: JSON.stringify(nextRows) });
            if (opened.job.version) {
              const versionKey = `version-${opened.job.id}-${opened.job.version}`;
              const versionCreds = await this.credentials.read(versionKey);
              const updatedVersionCreds = { ...versionCreds };
              let touchedVersionCreds = false;
              for (const row of nextRows) {
                if (row.key in updatedVersionCreds && !row.resource_id && typeof row.value === "string" && row.value) {
                  updatedVersionCreds[row.key] = row.value;
                  touchedVersionCreds = true;
                }
              }
              if (touchedVersionCreds) await this.credentials.write(versionKey, updatedVersionCreds);
            }
          }
          opened.job.status = "building";
          opened.job.failureStage = void 0;
          opened.job.error = void 0;
          opened.job.configFingerprint = void 0;
          opened.job.pagesVerified = void 0;
          opened.job.events.push("\u8FD0\u884C\u914D\u7F6E\u5DF2\u66F4\u65B0\uFF0C\u9700\u91CD\u65B0\u6838\u9A8C\u5E94\u7528");
          await this.save(opened.root, opened.job);
        }
      }
    }
    return result;
  }
  async createVolumeBackup(slug, expected) {
    if (!/^[a-z][a-z0-9-]{2,39}$/.test(slug)) throw new Error("\u65E0\u6548\u5E94\u7528\u6807\u8BC6");
    return this.platform(`/${slug}/storage/backups`, expected, { method: "POST", body: {} });
  }
  async listVolumeBackups(expected, all = false) {
    return this.platform("/backups", expected, all ? { query: { all: "true" } } : {});
  }
  async saveVolumeBackupDownload(id, filename, expected, downloads = join5(homedir2(), "Downloads")) {
    const cleanId = String(id || "").trim();
    if (!cleanId) throw new Error("\u65E0\u6548\u5907\u4EFD ID");
    const scope = this.scope(expected);
    const safeName = (String(filename || "").trim() || `app-backup-${cleanId}.tar.gz`).replace(/[/\\]/g, "_");
    await mkdir4(downloads, { recursive: true, mode: 448 });
    const temp = join5(downloads, `.opc-${randomUUID4()}.download`);
    const response = await this.platform(`/backups/${encodeURIComponent(cleanId)}/download`, expected, { stream: true });
    if (!response.body) throw new Error("\u5E73\u53F0\u672A\u8FD4\u56DE\u5907\u4EFD\u6587\u4EF6\u5185\u5BB9");
    try {
      let bytes = 0;
      const counter = new Transform({ transform(chunk, _encoding, callback) {
        bytes += chunk.length;
        callback(null, chunk);
      } });
      await pipeline2(response.body, counter, createWriteStream(temp, { flags: "wx", mode: 384 }), { signal: scope.signal });
      if (!bytes) throw new Error("\u5E73\u53F0\u8FD4\u56DE\u5907\u4EFD\u6587\u4EF6\u4E3A\u7A7A");
      scope.assertCurrent();
      const preferred = join5(downloads, safeName);
      let dest = preferred;
      try {
        await link(temp, dest);
      } catch (error) {
        if (error.code !== "EEXIST") throw error;
        dest = join5(downloads, `${randomUUID4().slice(0, 8)}-${safeName}`);
        await link(temp, dest);
      }
      return { path: dest, filename: safeName };
    } finally {
      await rm2(temp, { force: true });
    }
  }
  async deleteVolumeBackup(id, expected) {
    const cleanId = String(id || "").trim();
    if (!cleanId) throw new Error("\u65E0\u6548\u5907\u4EFD ID");
    return this.platform(`/backups/${encodeURIComponent(cleanId)}`, expected, { method: "DELETE" });
  }
  async deleteApp(slug, optionsOrPurge, expected) {
    if (!/^[a-z][a-z0-9-]{2,39}$/.test(slug)) throw new Error("\u65E0\u6548\u5E94\u7528\u6807\u8BC6");
    const opts = typeof optionsOrPurge === "boolean" ? { purgeVolumes: optionsOrPurge } : optionsOrPurge ?? {};
    const query = {};
    if (opts.purgeVolumes) query.purge_volumes = "true";
    if (opts.exportMode) query.export_mode = opts.exportMode;
    if (opts.backupId) query.backup_id = opts.backupId;
    if (opts.draftId) query.draft_id = opts.draftId;
    if (opts.appId) query.app_id = opts.appId;
    if (opts.databaseAction) query.database_action = opts.databaseAction;
    if (opts.volumeAction) query.volume_action = opts.volumeAction;
    const result = await this.platform(`/${slug}`, expected, {
      method: "DELETE",
      query: Object.keys(query).length ? query : void 0
    });
    if (result?.discarded_reservation_id) {
      const scope = this.scope(expected);
      for (const id of await this.localJobIds(scope.directory)) {
        await this.exclusive(id, async () => {
          const { root, job } = await this.open(scope.directory, id);
          if (job.slug === slug && job.reservationId === result.discarded_reservation_id) {
            job.superseded = true;
            job.confirmationToken = void 0;
            await this.save(root, job);
          }
        }).catch(() => {
        });
      }
    }
    return result;
  }
  async rollback(slug, targetVersion, reason, expected) {
    if (!/^[a-z][a-z0-9-]{2,39}$/.test(slug) || !Number.isInteger(targetVersion) || targetVersion <= 0) throw new Error("\u56DE\u6EDA\u53C2\u6570\u65E0\u6548");
    const scope = this.scope(expected);
    const rbResult = await this.platform(`/${slug}/rollback`, expected, {
      method: "POST",
      body: { target_version: targetVersion, reason: reason || `\u56DE\u9000\u81F3\u7248\u672C v${targetVersion}` }
    });
    try {
      const current = await this.platform(`/${slug}`, expected, { signal: scope.signal });
      const version = rbResult.version;
      if (current.status !== "running" || current.current_version !== targetVersion || rbResult.app_url && current.app_url !== rbResult.app_url || rbResult.config_fingerprint && current.config_fingerprint !== rbResult.config_fingerprint || version?.app_tar_sha256 && !matchesReceipt(current.build_log, {
        "app.tar": version.app_tar_sha256,
        "delivery.json": version.delivery_plan_sha256
      })) {
        throw new Error("\u56DE\u9000\u540E\u7EBF\u4E0A\u7248\u672C\u3001\u914D\u7F6E\u6216\u5236\u54C1\u56DE\u6267\u4E0D\u4E00\u81F4");
      }
      const jobs = await this.localJobIds(scope.directory);
      let activeJobId;
      for (const id of jobs) {
        const opened = await this.open(scope.directory, id).catch(() => void 0);
        const job = opened?.job;
        if (!opened || !job?.published || job.slug !== slug || job.version !== targetVersion || !version?.app_tar_sha256 || job.hashes?.["app.tar"] !== version.app_tar_sha256 || version.delivery_plan_sha256 && job.hashes?.["delivery.json"] !== version.delivery_plan_sha256) continue;
        scope.assertCurrent();
        job.status = "verified";
        job.superseded = void 0;
        job.error = void 0;
        job.failureStage = void 0;
        job.configFingerprint = current.config_fingerprint;
        job.events.push(`\u5DF2\u6838\u5BF9\u56DE\u9000\u540E\u7684\u751F\u6548\u7248\u672C v${targetVersion}`);
        await this.save(opened.root, job);
        activeJobId = id;
        break;
      }
      scope.assertCurrent();
      await this.demoteOtherJobsForSlug(scope.directory, slug, activeJobId);
      return {
        ...rbResult,
        active_version: targetVersion,
        job_id: activeJobId,
        verification: { status: "verified-rolled-back" },
        rollback_notice: ROLLBACK_NOTICE
      };
    } catch (error) {
      scope.assertCurrent();
      return {
        ...rbResult,
        verification: { status: "probe-warning", detail: `\u5E73\u53F0\u5DF2\u6267\u884C\u56DE\u9000\uFF0C\u7EBF\u4E0A\u72B6\u6001\u590D\u6838\u672A\u5B8C\u6210\uFF1A${String(error)}` },
        rollback_notice: ROLLBACK_NOTICE
      };
    }
  }
  async readVersionCredentials(job, expected, runtimeConfigs, operation, signal) {
    if (!job.version && !job.requestId) return {};
    const config = job.requestId ? await this.credentials.read(`publish-config-${job.requestId}`) : {};
    const contract = job.proposal.contract;
    const api = operation ? (contract.apis ?? []).find((item) => item.id === operation) : void 0;
    const auth = api?.auth;
    let credentialContract = contract;
    if (operation) {
      credentialContract = auth?.type === "header" || auth?.type === "bearer" ? { apis: [api], auth_profile: auth.profile ? contract.auth_profiles?.[auth.profile] : contract.auth_profile } : {};
    }
    const authKeys = new Set(verificationCredentialFields(credentialContract).map((field) => field.key));
    const rows = config.rows ? JSON.parse(config.rows) : [];
    const selected = new Map(rows.filter((row) => authKeys.has(row.key)).map((row) => [row.key, row]));
    for (const row of runtimeConfigs ?? []) {
      if (authKeys.has(row.key) && (row.resource_id || row.value || !selected.has(row.key))) selected.set(row.key, row);
    }
    const configured = Object.fromEntries([...selected.values()].filter((row) => !row.resource_id && row.value).map((row) => [row.key, row.value]));
    const bound = [...selected.values()].filter((row) => row.resource_id);
    const resolved = await this.resolveResourceValues(job.slug, bound.filter((row) => typeof row.effective_value !== "string"), expected, signal);
    for (const row of bound) {
      const value = row.effective_value ?? resolved[row.key];
      if (!value && job.proposal?.delivery_format === 1) throw new Error(`\u672C\u5E94\u7528\u7684\u51ED\u636E\u8D44\u6E90\u672A\u63D0\u4F9B\u914D\u7F6E ${row.key}`);
      if (typeof value !== "string" || !value) continue;
      configured[row.key] = value;
    }
    const version = job.version ? await this.credentials.read(`version-${job.id}-${job.version}`) : {};
    const source = job.revision ? await this.credentials.read(`verification-credentials-${job.id}-${job.revision}`) : {};
    const legacy = job.confirmationToken ? {} : await this.credentials.read(job.id);
    const current = job.proposal?.delivery_format === 1 ? { ...legacy, ...source, ...version, ...configured } : { ...legacy, ...source, ...configured, ...version };
    return operation ? Object.fromEntries(Object.entries(current).filter(([key]) => authKeys.has(key))) : current;
  }
};
function readStorageBindings(input) {
  if (input === void 0) return {};
  if (input === null || typeof input !== "object" || Array.isArray(input)) throw new Error("\u5B58\u50A8\u914D\u7F6E\u683C\u5F0F\u65E0\u6548");
  const entries = Object.entries(input);
  if (entries.some(([path, id]) => !path.startsWith("/") || typeof id !== "string" || !/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,63}$/.test(id))) {
    throw new Error("\u5B58\u50A8\u914D\u7F6E\u683C\u5F0F\u65E0\u6548");
  }
  return Object.fromEntries(entries);
}

// src/host/app-agent.ts
import { randomUUID as randomUUID5 } from "node:crypto";
import { mkdirSync as mkdirSync2, readFileSync as readFileSync3 } from "node:fs";
import { join as join6 } from "node:path";
import { fileURLToPath as fileURLToPath3 } from "node:url";
import { defineTool as defineTool2 } from "@deepseek-ai/dsh-tools";
import { ReasoningEffortId } from "@deepseek-ai/dsh-llm";

// src/host/app-proposal-schema.ts
var str = { type: "string" };
var text2 = { ...str, required: true };
var bool = { type: "boolean" };
var strings = { type: "array", items: str };
var object2 = { type: "object", additionalProperties: true };
var objects = { type: "array", items: object2 };
var routeAuth = { ...object2, properties: {
  evidence: { ...strings, description: "\u8BE5\u8DEF\u7531\u7684\u8BA4\u8BC1\u6E90\u7801\u4F4D\u7F6E\uFF0C\u4F7F\u7528\u6E90\u7801\u8BFB\u53D6\u5DE5\u5177\u8FD4\u56DE\u7684\u6587\u4EF6\u8DEF\u5F84\u548C\u884C\u53F7" }
} };
function deliveryDataStrategies(updating) {
  return updating ? ["reuse", "postgres_copy"] : ["initialize"];
}
function proposalParameters(port, portLocked, updating) {
  return {
    summary: { ...str, description: "\u4E2D\u6587\u6539\u9020\u6458\u8981\uFF1B\u4F7F\u7528\u7ED3\u6784\u5316\u53C2\u6570\u65F6\u5FC5\u586B" },
    readiness: { ...object2, description: "\u7531\u5F53\u524D AI \u6839\u636E\u6E90\u7801\u548C\u5DE5\u5177\u8BC1\u636E\u5224\u65AD\uFF0C\u662F\u5426\u53EF\u4EE5\u4EA4\u7ED9\u7528\u6237\u6838\u5BF9\u5E76\u5F00\u59CB\u5019\u9009\u6784\u5EFA\u3002", properties: {
      outcome: { ...text2, enum: ["ready", "blocked"] },
      reason: text2
    } },
    issues: { ...objects, items: { ...object2, properties: {
      id: text2,
      evidence: text2,
      impact: text2,
      recommendation: text2
    } } },
    unresolved: { ...strings, description: "\u4EC5\u586B\u5199\u5FC5\u987B\u7531\u7528\u6237\u5148\u505A\u67B6\u6784\u6216\u6570\u636E\u51B3\u7B56\u7684\u90E8\u7F72\u963B\u585E\u3002\u7F3A\u503C\u8FD0\u884C\u914D\u7F6E\u653E\u5165 contract.configs\uFF08value_plan.kind=input\uFF09\u7559\u5230\u7B2C 3 \u6B65\uFF1B\u4E0A\u7EBF\u540E\u6838\u9A8C\u51ED\u636E\u53EF\u540E\u8865\uFF0C\u4E0D\u8981\u5199\u5165\u6B64\u9879\u3002\u5916\u90E8\u6388\u6743\u6216\u89D2\u8272\u53D8\u66F4\u963B\u585E\u987B\u4E0E contract.auth_blockers \u7684 question \u4FDD\u6301\u4E00\u81F4\u3002" },
    changes: { ...objects, items: { ...object2, properties: {
      id: text2,
      path: text2,
      reason: text2,
      group: str,
      content: { ...str, description: "\u5B8C\u6574\u6587\u4EF6\u5185\u5BB9\uFF1B\u5DF2\u901A\u8FC7 opc_delivery_propose_file \u6682\u5B58\u7684\u6587\u4EF6\u7701\u7565\u8BE5\u5B57\u6BB5" },
      executable: bool
    } } },
    contract: { ...object2, description: "\u63D0\u4EA4\u5B8C\u6574\u5951\u7EA6\uFF1B\u4FEE\u6B63\u5176\u4ED6\u5B57\u6BB5\u65F6\u4E5F\u4FDD\u7559\u5DF2\u786E\u5B9A\u7684\u8FD0\u884C\u914D\u7F6E", properties: {
      schema_version: { type: "integer", required: true, description: "\u5F53\u524D\u4EA4\u4ED8\u5951\u7EA6\u7248\u672C\u4E3A 1" },
      slug: str,
      name: text2,
      description: text2,
      base_url: str,
      runtime: { ...object2, required: true, properties: {
        language: text2,
        version: text2,
        port: {
          type: "integer",
          required: true,
          description: portLocked ? `\u5FC5\u987B\u662F\u5411\u5BFC\u5DF2\u9501\u5B9A\u7684\u6570\u5B57 ${port}\uFF0C\u4E0D\u662F\u5B57\u7B26\u4E32\u6216\u5BBF\u4E3B\u673A\u7AEF\u53E3` : `\u4F18\u5148\u586B\u5199\u5E94\u7528\u81EA\u8EAB\u9ED8\u8BA4\u76D1\u542C\u7AEF\u53E3\uFF08\u6574\u6570 1-65535\uFF09\uFF1B\u82E5\u5E94\u7528\u65E0\u9ED8\u8BA4\u7AEF\u53E3\uFF0C\u586B\u5199 OPC \u9ED8\u8BA4\u7AEF\u53E3 ${port}`
        }
      } },
      build_context: { ...strings, required: true },
      build_exclude: { ...strings, description: "\u586B\u672C\u6B21\u5E94\u6392\u9664\u7684\u6587\u4EF6\u6216\u76EE\u5F55\u7684\u5B9E\u9645\u76F8\u5BF9\u8DEF\u5F84\u3002\u76EE\u5F55\u6392\u9664\u5176\u5168\u90E8\u540E\u4EE3\u3002\u6839\u636E .gitignore \u548C\u5B9E\u9645\u7528\u9014\u5217\u51FA\u7F13\u5B58\u3001\u5907\u4EFD\u53CA\u5176\u4ED6\u672C\u5730\u6587\u4EF6\uFF0C\u4E0D\u586B\u901A\u914D\u7B26\u3002" },
      build_inputs: {
        ...objects,
        description: "\u53EA\u58F0\u660E Dockerfile \u5B9E\u9645\u4F7F\u7528\u7684\u975E\u79D8\u5BC6\u6784\u5EFA ARG\u3002\u5F15\u7528\u672C\u6B21\u7528\u6237\u786E\u8BA4\u7684\u914D\u7F6E\u952E\uFF0C\u63D0\u4F9B\u6839 Dockerfile \u884C\u53F7\uFF1B\u79C1\u6709\u4F9D\u8D56\u51ED\u636E\u6CA1\u6709\u6784\u5EFA\u79D8\u5BC6\u901A\u9053\u65F6\u586B\u5199\u963B\u585E\u3002",
        items: { ...object2, properties: { arg: text2, key: text2, evidence: { ...strings, required: true } } }
      },
      data_plan: { ...object2, required: true, properties: {
        strategy: { ...text2, enum: deliveryDataStrategies(updating) },
        summary: text2,
        recovery: text2,
        ...updating ? {
          source_resource_id: str,
          target_resource_id: str,
          rehearsal_resource_id: str,
          migration_files: strings
        } : {}
      } },
      health: { ...object2, description: "\u53EF\u9009\u3002\u4EC5\u7528\u4E8E\u6807\u8BC6\u6E90\u7801\u5DF2\u6709\u7684\u5065\u5EB7\u5165\u53E3\uFF0C\u4E1A\u52A1\u9A8C\u8BC1\u4E0D\u5F97\u4F7F\u7528\u8BE5\u5165\u53E3\u3002\u6CA1\u6709\u5219\u7701\u7565\u3002", properties: { path: text2, status: { type: "integer" }, json_contains: object2 } },
      configs: { ...objects, description: "\u5B8C\u6574\u5217\u51FA\u672C\u6B21\u90E8\u7F72\u4F7F\u7528\u7684\u8FD0\u884C\u914D\u7F6E\u3002\u5DF2\u6838\u5B9E\u6CA1\u6709\u8FD0\u884C\u914D\u7F6E\u65F6\u586B []\u3002\u9ED8\u8BA4\u503C\u987B\u6709\u6E90\u7801\u4F9D\u636E\uFF0C\u7528\u6237\u7ED9\u5B9A\u7684\u503C\u5199 value\uFF1B\u5E73\u53F0\u6CE8\u5165\u9879\u586B\u5199 resource_id \u548C resource_key\u3002", items: { ...object2, properties: {
        key: text2,
        default: text2,
        value: { ...str, description: "\u672C\u6B21\u90E8\u7F72\u5DF2\u786E\u5B9A\u7684\u5B9E\u9645\u503C\uFF0C\u5305\u62EC\u7528\u6237\u7ED9\u51FA\u7684\u53E3\u4EE4\u6216\u8FDE\u63A5\u4E32\u3002\u672A\u786E\u5B9A\u65F6\u7701\u7565\u3002" },
        secret: { ...bool, required: true },
        required: { ...bool, required: true },
        description: str,
        app_default: { ...str, description: "\u586B\u5199\u5DF2\u8BC1\u5B9E\u7684\u6E90\u7801\u515C\u5E95\u503C\u3002value_plan.kind \u4E3A default \u4E14\u672A\u63D0\u4F9B\u8986\u76D6\u503C\u6216\u975E\u7A7A default \u65F6\uFF0C\u6B64\u503C\u4F5C\u4E3A\u7B2C\u4E09\u6B65\u751F\u6548\u503C\u3002" },
        source: { ...object2, description: "\u4F7F\u7528 path \u548C keys \u5B9A\u4F4D\u6E90\u914D\u7F6E" },
        resource_id: { ...str, description: "\u539F\u6837\u586B\u5199 resources \u8FD4\u56DE\u7684 id\u3002" },
        resource_key: { ...str, description: "\u539F\u6837\u586B\u5199\u8BE5\u8D44\u6E90 env_keys \u4E2D\u7684\u5B57\u6BB5\u540D\uFF0C\u533A\u5206\u5927\u5C0F\u5199\u3002" },
        preserve_on_upgrade: { ...bool, description: "\u8BE5\u503C\u7528\u4E8E\u8BFB\u53D6\u5386\u53F2\u6570\u636E\u65F6\u8BBE\u4E3A true\uFF0C\u4F8B\u5982\u5B57\u6BB5\u52A0\u5BC6\u5BC6\u94A5\u6216\u67E5\u8BE2\u76D0\u3002" },
        value_plan: { ...object2, description: "\u6BCF\u4E2A\u5FC5\u586B\u9879\u58F0\u660E\u53D6\u503C\u65B9\u5F0F\u3002generate \u7531\u7CFB\u7EDF\u6309\u89C4\u683C\u751F\u6210\u3002input \u7559\u7ED9\u7528\u6237\u5728\u7B2C 3 \u6B65\u8FD0\u884C\u914D\u7F6E\u8868\u5355\u586B\u5199\uFF0C\u53EF\u5148\u63D0\u4EA4\u65B9\u6848\u3002", properties: {
          kind: { ...text2, enum: ["default", "source", "resource", "input", "generate", ...updating ? ["inherit"] : []] },
          bytes: { type: "integer", description: "generate \u65F6\u5FC5\u586B\uFF0C\u968F\u673A\u5B57\u8282\u6570\uFF0816\u2013128\uFF09" },
          encoding: { ...str, enum: ["base64", "base64url", "hex"] }
        } }
      } } },
      resources: {
        ...objects,
        description: "\u5217\u51FA\u672C\u6B21\u9009\u62E9\u7684\u8D44\u6E90\uFF0C\u6CA1\u6709\u5219\u586B []\u3002\u4F7F\u7528\u8D44\u6E90\u76EE\u5F55\u8FD4\u56DE\u7684\u539F\u59CB\u5B57\u6BB5\uFF1B\u586B\u5199 id \u65F6\uFF0C\u987B\u5728\u914D\u7F6E\u3001\u6302\u8F7D\u6216\u6570\u636E\u8FC1\u79FB\u8BA1\u5212\u4E2D\u58F0\u660E\u5BF9\u5E94\u7ED1\u5B9A\u3002",
        items: { ...object2, properties: { id: str, type: { ...text2, description: "resources \u5DE5\u5177\u8FD4\u56DE\u7684\u539F\u59CB type\u3002" } } }
      },
      storage_mounts: {
        ...objects,
        description: "\u6BCF\u9879\u5FC5\u987B\u6709 name\u3001kind\u3001container_path\uFF0C\u4F7F\u7528\u5BB9\u5668\u5185\u7EDD\u5BF9\u8DEF\u5F84\u3002\u65B0\u589E\u76EE\u5F55\u987B\u586B\u5199 resources \u4E2D\u5DF2\u6838\u5BF9\u7684 resource_id\u3002\u540C\u8DEF\u5F84\u5347\u7EA7\u6CBF\u7528\u7EBF\u4E0A\u7ED1\u5B9A\u3002\u6CA1\u6709\u6302\u8F7D\u65F6\u586B []\u3002",
        items: { ...object2, properties: {
          name: str,
          kind: str,
          container_path: str,
          purpose: str,
          resource_id: str
        } }
      },
      credential_sources: { ...object2, description: "\u53EF\u9009\u3002\u4EC5\u5F53\u6E90\u7801\u4E2D\u5DF2\u6709\u53EF\u7528\u4E8E\u90E8\u7F72\u6838\u9A8C\u7684\u660E\u6587\u51ED\u636E\u65F6\u586B\u5199\u3002\u952E\u662F\u767B\u5F55\u51ED\u636E\u5F15\u7528\u540D\uFF0C\u503C\u4E3A {path,keys} \u6216 {path,line,name}\u3002auth_profiles \u4E2D\u7684\u73AF\u5883\u53D8\u91CF\u5F15\u7528\u65E0\u9700\u5F3A\u5236\u5199\u5165 configs \u6216\u672C\u5BF9\u8C61\u3002" },
      auth_profile: { ...object2, description: "\u4FDD\u7559\u539F\u8BA4\u8BC1\uFF1B\u51ED\u636E\u53EA\u5199\u8FD0\u884C\u65F6\u73AF\u5883\u53D8\u91CF\u540D", properties: {
        page_auth_required: bool,
        api_auth_required: bool,
        username_env: str,
        password_env: str,
        token_env: str,
        login_url: str,
        login_method: str,
        token_json_path: str
      } },
      auth_profiles: { ...object2, description: '\u6309 ID \u4FDD\u5B58\u767B\u5F55\u65B9\u5F0F\u3002\u4F8B\uFF1A{"account":{"login_url":"/api/session","login_method":"POST","username_env":"APP_USER","password_env":"APP_PASSWORD"}}\u3002profile ID \u53EA\u51FA\u73B0\u4E00\u5C42\uFF0C\u63A5\u53E3\u901A\u8FC7 auth.profile \u5F15\u7528\u3002\u975E\u6807\u51C6\u767B\u5F55\u5B57\u6BB5\u7528 login_body_template\uFF0C\u4EC5\u5141\u8BB8\u8D26\u53F7\u548C\u5BC6\u7801\u5360\u4F4D\u7B26\u3002' },
      auth_rules: { ...objects, description: "\u5171\u7528\u9274\u6743\u5199\u4E00\u6761 prefix \u89C4\u5219\uFF1B\u516C\u5F00\u767B\u5F55\u7B49\u4F8B\u5916\u7528 path \u548C method\u3002\u767B\u5F55\u65B9\u5F0F\u5199\u5728\u53D7\u4FDD\u62A4\u89C4\u5219\u7684 auth.profile\uFF0C\u4E0D\u80FD\u53EA\u5199\u5728\u516C\u5F00\u767B\u5F55\u63A5\u53E3\u4E0A\u3002evidence \u5728\u89C4\u5219\u9876\u5C42\u3002", items: { ...object2, properties: {
        target: { ...text2, enum: ["api", "page"] },
        path: str,
        prefix: str,
        method: str,
        auth: { ...object2, required: true, properties: { type: { ...text2, enum: ["none", "header", "bearer"] }, profile: str, header: str, env: str } },
        evidence: { ...strings, required: true, description: '\u8BFB\u53D6\u5DE5\u5177\u8FD4\u56DE\u7684\u6E90\u7801\u4F4D\u7F6E\u6570\u7EC4\uFF0C\u4F8B\u5982 ["server.mjs:42"]' }
      } } },
      auth_blockers: { ...objects, description: "\u53EA\u586B\u786E\u5B9E\u963B\u585E\u6539\u9020\u7684\u5916\u90E8\u6388\u6743\u6216\u89D2\u8272\u51B3\u5B9A\uFF1B\u7F3A\u503C\u8FD0\u884C\u914D\u7F6E\u8BF7\u7559\u5230\u7B2C 3 \u6B65\uFF0C\u6838\u9A8C\u51ED\u636E\u53EF\u540E\u8865\u3002", items: { ...object2, properties: {
        question: text2,
        evidence: { ...strings, required: true },
        affected: { ...strings, required: true },
        action: text2,
        reason: { ...text2, enum: ["external_authorization", "role_change"] }
      } } },
      apis: { ...objects, required: true, description: "\u586B\u5199\u7528\u4E8E\u90E8\u7F72\u6838\u9A8C\u7684\u771F\u5B9E\u63A5\u53E3\uFF0C\u6CA1\u6709\u65F6\u4E3A []\u3002auth \u5199\u5165\u5B9E\u9645\u89C4\u5219\uFF0C\u4EC5\u6CBF\u7528\u5171\u540C\u89C4\u5219\u65F6\u53EF\u7701\u7565\u3002", items: { ...object2, properties: {
        id: text2,
        method: text2,
        path: text2,
        purpose: text2,
        evidence: { ...strings, required: true },
        parameters: { ...objects, required: true, items: { ...object2, properties: {
          name: text2,
          in: { ...text2, enum: ["path", "query", "header"] },
          type: { ...text2, enum: ["string", "integer", "number", "boolean"] },
          description: text2,
          required: { ...bool, required: true }
        } } },
        request_body: { oneOf: [{ type: "null" }, { ...object2, properties: {
          schema: { type: "json", required: true },
          required: { ...bool, required: true },
          description: str
        } }], required: true },
        responses: { ...object2, required: true },
        auth: routeAuth,
        effect: { ...text2, enum: ["read", "write", "destructive", "external"] },
        confirmation_required: { ...bool, required: true, description: "effect \u4E3A write\u3001destructive \u6216 external \u65F6\u5FC5\u987B\u4E3A true" }
      } } },
      pages: {
        ...objects,
        required: true,
        description: "\u586B\u5199\u7528\u4E8E\u90E8\u7F72\u6838\u9A8C\u7684\u771F\u5B9E\u9875\u9762\uFF0C\u6CA1\u6709\u65F6\u4E3A []\u3002",
        items: { ...object2, properties: {
          path: text2,
          purpose: text2,
          evidence: { ...strings, required: true },
          actions: { type: "array", required: true, items: { oneOf: [str, object2] } },
          auth: routeAuth
        } }
      },
      configuration_review: { ...object2, description: "\u53EF\u9009\u7684\u914D\u7F6E\u6838\u5BF9\u8BF4\u660E\uFF0C\u53EF\u63D0\u4F9B\u5B9E\u9645\u8BFB\u53D6\u7684\u6587\u4EF6\u548C\u884C\u53F7\u3002", properties: {
        summary: str,
        evidence: { ...strings, description: "\u5B9E\u9645\u8BFB\u53D6\u7684\u6E90\u7801\u6587\u4EF6:\u884C\u53F7" }
      } },
      verification: { ...object2, description: "\u53EF\u9009\u7684\u53EA\u8BFB\u4E1A\u52A1\u9A8C\u8BC1\u8BA1\u5212\uFF0C\u4F9B\u90E8\u7F72\u5B8C\u6210\u540E\u4F7F\u7528\u3002", properties: {
        targets: { ...objects, required: true, items: { ...object2, properties: {
          id: text2,
          kind: { ...text2, enum: ["http", "operation"] },
          path: { ...str, description: "http \u4F7F\u7528\u5DF2\u6838\u5B9E\u4E3A\u53EA\u8BFB\u7684\u7AD9\u5185\u8DEF\u5F84" },
          method: { ...str, enum: ["GET", "HEAD"], description: "http \u5FC5\u586B\uFF1B\u5FC5\u987B\u6709\u6E90\u7801\u8BC1\u636E" },
          operation: { ...str, description: "operation \u5FC5\u987B\u5F15\u7528\u5951\u7EA6\u4E2D effect=read \u7684\u64CD\u4F5C ID" },
          expected: { ...text2, description: "\u4ECE\u5B9E\u9645\u54CD\u5E94\u6838\u5BF9\u7684\u4E1A\u52A1\u73B0\u8C61\u6216\u8EAB\u4EFD\u4F9D\u636E" },
          evidence: { ...strings, description: "http \u5FC5\u586B\uFF0C\u8BC1\u636E\u4E3A\u6E90\u7801\u76F8\u5BF9\u8DEF\u5F84:\u884C\u53F7" }
        } } }
      } },
      unresolved: { ...strings, description: "\u4EC5\u4FDD\u7559\u963B\u585E\u90E8\u7F72\u4E14\u9700\u7528\u6237\u51B3\u5B9A\u7684\u95EE\u9898\u3002\u53EF\u9009\u96C6\u6210\u914D\u7F6E\u3001\u6539\u5BC6\u5EFA\u8BAE\u3001\u90E8\u7F72\u540E\u624D\u80FD\u786E\u8BA4\u7684\u4E8B\u9879\u653E\u5728\u6458\u8981\u3002" }
    } },
    decisions: { ...objects, items: { ...object2, properties: {
      id: text2,
      question: text2,
      impact: text2,
      options: { ...strings, required: true }
    } } },
    proposal: { ...str, description: "\u65E7\u7248\u5B8C\u6574\u63D0\u6848 JSON \u5B57\u7B26\u4E32\uFF0C\u4EC5\u5728\u6CA1\u6709\u7ED3\u6784\u5316\u53C2\u6570\u65F6\u4F7F\u7528" },
    draft_id: { ...str, description: "\u517C\u5BB9\u65E7\u7248\u5206\u6BB5\u63D0\u4EA4\u3002\u5F53\u524D\u8349\u7A3F\u4F7F\u7528 opc_delivery_submit_draft\u3002" }
  };
}

// src/host/app-agent.ts
var REPLY_TIMEOUT_MS = 30 * 6e4;
var MAX_REPEATED_VALIDATION_ERRORS = 3;
var MAX_VALIDATION_FAILURES = 12;
function loadBundledSkillText(relativePath) {
  const fromSrc = fileURLToPath3(new URL(`../../runtime/app_delivery/${relativePath}`, import.meta.url));
  const fromLib = fileURLToPath3(new URL(`../runtime/app_delivery/${relativePath}`, import.meta.url));
  const target = import.meta.url.endsWith("/lib/index.js") ? fromLib : fromSrc;
  try {
    return readFileSync3(target, "utf8");
  } catch {
    return readFileSync3(fromSrc, "utf8");
  }
}
function normalizeDisplayPath(raw) {
  if (!raw) return "";
  let cleaned = raw.replace(/\\/g, "/");
  cleaned = cleaned.replace(/^[^/]+(?=\/(?:src|bff|app|lib|config|packages|server|client|api|doc|Dockerfile|package\.json))/i, "");
  cleaned = cleaned.replace(/^[^\s/]*[^\x00-\x7f\u4e00-\u9fa5\s/]+[^\s/]*\/+/g, "");
  return cleaned.replace(/^\/+/, "") || raw;
}
function formatToolStep(action, rawPath, language) {
  const path = normalizeDisplayPath(rawPath);
  if (action === "inventory") return `\u{1F50D} \u6B63\u5728\u626B\u63CF\u6E90\u7801\u76EE\u5F55\u7ED3\u6784${path ? ` (${path})` : ""}`;
  if (action === "source_overview") return "\u{1F50D} \u6B63\u5728\u6838\u5BF9\u6E90\u7801\u5165\u53E3\u548C\u7248\u672C\u5DEE\u5F02";
  if (action === "scan_routes_and_pages") return "\u{1F9ED} \u6B63\u5728\u5168\u91CF\u626B\u63CF\u5E94\u7528\u540E\u7AEF API \u8DEF\u7531\u4E0E\u524D\u7AEF\u9875\u9762\u89C6\u56FE";
  if (action === "read") return path ? `\u{1F4D6} \u6B63\u5728\u6DF1\u5165\u5206\u6790\u6E90\u7801\u6587\u4EF6: ${path}` : "\u{1F4D6} \u6B63\u5728\u8BFB\u53D6\u6E90\u7801\u6587\u4EF6";
  if (action === "read_current_proposal") return "\u{1F4CB} \u6B63\u5728\u8BFB\u53D6\u5F53\u524D\u5DF2\u63D0\u4EA4\u65B9\u6848";
  if (action === "read_failed") return path ? `\u{1FA79} \u6B63\u5728\u8BFB\u53D6\u4E0A\u6B21\u5931\u8D25\u90E8\u7F72\u5236\u54C1\u6587\u4EF6: ${path}` : "\u{1FA79} \u6B63\u5728\u8BFB\u53D6\u5931\u8D25\u90E8\u7F72\u5236\u54C1";
  if (action === "reference") return "\u{1F50D} \u53C2\u8003\u6807\u51C6\u9002\u914D\u5951\u7EA6\u4E0E\u67B6\u6784\u6A21\u5F0F";
  if (action === "read_go_dependency") return "\u{1F4E6} \u5206\u6790 Go \u6A21\u5757\u4F9D\u8D56\u5951\u7EA6 (go.mod)";
  if (action === "template") return `\u{1F433} \u5339\u914D\u5B98\u65B9\u9002\u914D Dockerfile \u5BB9\u5668\u6A21\u677F${language ? ` (${language})` : ""}`;
  if (action === "inspect_local_storage") return "\u{1F4BE} \u68C0\u6D4B\u672C\u5730\u6570\u636E\u5B58\u50A8\u4E0E\u6301\u4E45\u5316\u5377\u9700\u6C42";
  if (action === "propose_file") return path ? `\u270F\uFE0F \u89C4\u5212\u6587\u4EF6\u4FEE\u6539\u5EFA\u8BAE: ${path}` : "\u270F\uFE0F \u89C4\u5212\u6587\u4EF6\u4FEE\u6539\u65B9\u6848";
  if (action === "submit") return "\u{1F4CB} \u6C47\u603B\u6280\u672F\u6539\u9020\u65B9\u6848\u4E0E\u90E8\u7F72\u5951\u7EA6";
  return `\u26A1 \u6267\u884C\u5206\u6790\u5DE5\u5177: ${action}${path ? ` (${path})` : ""}`;
}
function compactPreviousPlan(proposal) {
  if (!proposal || typeof proposal !== "object") return void 0;
  const prevContract = proposal.contract ?? {};
  const compactContract = {};
  for (const key of [
    "schema_version",
    "slug",
    "name",
    "description",
    "base_url",
    "runtime",
    "build_context",
    "auth_profile",
    "auth_profiles",
    "auth_rules",
    "auth_blockers",
    "admin_account",
    "resources",
    "storage_mounts",
    "verification",
    "data_plan"
  ]) {
    if (key in prevContract) compactContract[key] = prevContract[key];
  }
  const profileFields = ["login_url", "login_method", "token_json_path", "username_env", "password_env", "token_env"];
  const references = (profile) => Object.fromEntries(
    profileFields.filter((field) => typeof profile?.[field] === "string").map((field) => [field, profile[field]])
  );
  if (compactContract.auth_profile) compactContract.auth_profile = references(compactContract.auth_profile);
  if (compactContract.auth_profiles) compactContract.auth_profiles = Object.fromEntries(
    Object.entries(compactContract.auth_profiles).map(([id, profile]) => [id, references(profile)])
  );
  return {
    summary: proposal.summary,
    readiness: proposal.readiness,
    issues: proposal.issues ?? [],
    unresolved: [...proposal.unresolved ?? [], ...prevContract.unresolved ?? []],
    decisions: proposal.decisions ?? [],
    changes: (proposal.changes ?? []).map((c) => ({ id: c.id, path: c.path, reason: c.reason, group: c.group })),
    contract: compactContract
  };
}
var jsonOutput = { schema: { type: "string" }, render: (_, value) => [{ type: "text", text: value }] };
function deliveryAgentOptions(job) {
  const model = job.modelSelection;
  return model ? {
    provider: model.provider,
    model: model.model,
    reasoningEffort: model.reasoningEffort ? ReasoningEffortId(model.reasoningEffort) : void 0
  } : void 0;
}
function readCurrentProposal(proposal, path = "", start = 1) {
  if (!proposal) return { available: false };
  let value = proposal;
  for (const section of path ? path.split(".") : []) {
    if (!section || !value || typeof value !== "object" || !Object.hasOwn(value, section)) {
      throw new Error(`\u5F53\u524D\u65B9\u6848\u6CA1\u6709\u5B57\u6BB5 ${path}`);
    }
    value = value[section];
  }
  const json = JSON.stringify(value, null, 2) ?? "null";
  if (!Number.isSafeInteger(start) || start < 1) throw new Error("start \u5FC5\u987B\u662F\u4ECE 1 \u5F00\u59CB\u7684\u5B57\u7B26\u4F4D\u7F6E");
  const end = start + 2e4;
  return { path, start, text: json.slice(start - 1, end - 1), next_start: end <= json.length ? end : void 0 };
}
function attachAppAgent(ctx, delivery, options) {
  const resolveAutoModelSelection = async () => {
    const enterpriseDefault = options?.getEnterpriseDefaultModel?.() ?? await options?.ensureEnterpriseDefaultModel?.();
    const llm = ctx.llm;
    const availableGroups = [];
    if (llm?.listProviders && llm?.listModels) {
      const providers = llm.listProviders();
      const groups = await Promise.all(providers.map(async (provider) => {
        const models = await llm.listModels(provider.id).catch(() => []);
        return {
          id: provider.id,
          models: models.map((model) => ({
            id: model.id,
            ...enterpriseDefault?.provider === provider.id && enterpriseDefault.model === model.id ? { isDefault: true } : {}
          }))
        };
      }));
      availableGroups.push(...groups);
    }
    return resolveDefaultDeliveryModel({ enterpriseDefault, availableGroups });
  };
  const sessions = /* @__PURE__ */ new Map();
  const sessionBindings = /* @__PURE__ */ new WeakMap();
  const borrowedSessions = /* @__PURE__ */ new Set();
  ctx.on("agent/pre-step", async ({ agent, messages, signal }, next) => {
    const context = delivery.core.auth.contexts.applicationContextId;
    const session = String(agent.session.id);
    if (!context || borrowedSessions.has(session) || messages.length !== 1) return next();
    const message = messages[0];
    if (message.source.kind !== "user" || !("rpcId" in message.source) || message.content.some((part) => part.type !== "text")) return next();
    const text3 = message.content.map((part) => part.type === "text" ? part.text : "").join("\n").trim();
    if (!/^(?:请)?继续(?:(?:准备|分析|改造)(?:这个应用|应用)?|这次(?:应用)?改造)?[。！!]?$/u.test(text3)) return next();
    const job = await delivery.getJobByAnalysisSession(session, context).catch(() => null);
    if (!job || job.analysisSessionId !== session || job.superseded || job.assessmentPending || sessions.get(job.id)?.round || !(job.status === "cancelled" && !job.published || job.status === "failed" && (job.failureStage === "analysis" || job.failureStage === "preparation"))) return next();
    signal.throwIfAborted();
    void agent.whenIdle().then(async () => {
      if (signal.aborted || ctx.agents.get(agent.session.id) !== agent || delivery.core.auth.contexts.applicationContextId !== context) return;
      await delivery.startAnalysis(job.id, "", context, void 0, {
        mode: "resume",
        fromChat: true,
        onChatReady: () => {
          if (sessions.get(job.id)?.round) agent.followup(message);
        }
      });
    }).catch(() => {
    });
    return { kind: "reject" };
  });
  delivery.validateSessionReuse = (session) => {
    const agent = ctx.agents.get(session);
    if (!agent) return false;
    if (agent.status === "running" || borrowedSessions.has(session)) throw new Error("\u6B64\u4F1A\u8BDD\u6B63\u5728\u5904\u7406\u6D88\u606F\uFF0C\u8BF7\u7B49\u5F85\u5B8C\u6210\u6216\u5728\u65B0\u4F1A\u8BDD\u90E8\u7F72 [SESSION_BUSY]");
    return true;
  };
  delivery.validateModelAvailability = async (session, keepCurrentSession, modelSelection) => {
    if (modelSelection?.provider && modelSelection?.model) return;
    if (keepCurrentSession) {
      const existing = ctx.agents.get(session);
      const current = existing?.model.current() ?? existing?.session.requestHeader()?.config;
      if (current?.provider && current.model) return;
    }
    const resolved = await resolveAutoModelSelection();
    if (!resolved) throw new Error(NO_AVAILABLE_DELIVERY_MODEL_ERROR);
  };
  const getSession = (id, context) => {
    const live = sessions.get(id) ?? { context };
    live.context = context;
    sessions.set(id, live);
    return live;
  };
  const openSession = async (job, live, options2, root, fallbackAgentOptions) => {
    if (live.handle) return live.handle;
    live.opening ??= (async () => {
      const setup = (child) => {
        setupSession(child, job, live);
      };
      const sessionCwd = resolvePersistentSessionCwd(root);
      if (sessionCwd) mkdirSync2(sessionCwd, { recursive: true });
      const sessionId = job.analysisSessionId;
      const existing = sessionId ? ctx.agents.get(sessionId) : void 0;
      const existingModel = existing?.model.current() ?? existing?.session.requestHeader()?.config;
      const freshAgentOptions = resolveFreshAgentOptions(
        options2.agentOptions,
        existingModel,
        fallbackAgentOptions
      );
      const createFresh = () => {
        job.keepCurrentSession = false;
        return ctx.agents.create({
          ...options2,
          ...freshAgentOptions ? { agentOptions: freshAgentOptions } : {},
          setup,
          sessionId: randomUUID5(),
          ...sessionCwd ? { meta: { cwd: sessionCwd } } : {}
        });
      };
      if (job.keepCurrentSession) {
        if (delivery.validateSessionReuse?.(String(sessionId)) === false || !existing) return createFresh();
        if (!hasUsableSessionCwd(existing)) return createFresh();
        const previous = existing.model.current() ?? existing.session.requestHeader()?.config;
        const next = options2.agentOptions ?? (!previous ? fallbackAgentOptions : void 0);
        if (!previous && !next?.provider && !next?.model) throw new Error(NO_AVAILABLE_DELIVERY_MODEL_ERROR);
        const dispose = setupSession(existing.ctx, job, live);
        const key = String(sessionId);
        borrowedSessions.add(key);
        try {
          if (next?.provider && next.model) {
            existing.model.select({ provider: next.provider, model: next.model, reasoningEffort: next.reasoningEffort });
          }
        } catch (error) {
          borrowedSessions.delete(key);
          dispose();
          throw error;
        }
        let disposed = false;
        return { agent: existing, dispose: async () => {
          if (disposed) return;
          disposed = true;
          try {
            dispose();
            const current = existing.model.current();
            if (previous && next?.provider === current?.provider && next?.model === current?.model && next?.reasoningEffort === current?.reasoningEffort) existing.model.select(previous);
          } finally {
            borrowedSessions.delete(key);
          }
        } };
      }
      if (existing && hasUsableSessionCwd(existing)) {
        const dispose = setupSession(existing.ctx, job, live);
        try {
          if (options2.agentOptions?.provider && options2.agentOptions.model) {
            existing.model.select({
              provider: options2.agentOptions.provider,
              model: options2.agentOptions.model,
              reasoningEffort: options2.agentOptions.reasoningEffort
            });
          }
          return { agent: existing, dispose: async () => dispose() };
        } catch (error) {
          dispose();
          throw error;
        }
      }
      if (sessionId) {
        try {
          const resumed = await ctx.agents.resume({ ...options2, setup, resumeSessionId: sessionId });
          if (hasUsableSessionCwd(resumed.agent)) return resumed;
          await resumed.dispose().catch(() => {
          });
        } catch (error) {
          if (!isMissingSessionResumeError(error)) throw error;
        }
      }
      return createFresh();
    })();
    const opening = live.opening;
    try {
      return live.handle = await opening;
    } finally {
      if (live.opening === opening) live.opening = void 0;
    }
  };
  function setupSession(child, job, live) {
    const previous = sessionBindings.get(child);
    if (previous && previous.live !== live && previous.live.round) {
      throw new Error("\u6B64\u4F1A\u8BDD\u6B63\u5728\u5904\u7406\u53E6\u4E00\u4E2A\u90E8\u7F72\u4EFB\u52A1\uFF0C\u8BF7\u7B49\u5F85\u5B8C\u6210\u6216\u4E3A\u672C\u6B21\u53E6\u5F00\u4F1A\u8BDD");
    }
    previous?.dispose();
    const disposers = [];
    const binding = {
      live,
      dispose() {
        if (sessionBindings.get(child) !== binding) return;
        sessionBindings.delete(child);
        live.handle = void 0;
        live.registerRound = void 0;
        live.clearRound = void 0;
        for (const dispose of disposers.reverse()) dispose();
      }
    };
    sessionBindings.set(child, binding);
    try {
      registerSession(child, job, live, disposers);
    } catch (error) {
      binding.dispose();
      throw error;
    }
    return binding.dispose;
  }
  function registerSession(child, job, live, disposers) {
    const updating = job.deliveryMode ? job.deliveryMode === "update" : Boolean(job.upgrade);
    const deliveryPrompt = loadBundledSkillText(updating ? "UPDATE.md" : "SKILL.md") + "\n" + loadBundledSkillText("references/delivery-files.md");
    const assessmentPrompt = loadBundledSkillText("references/assessment.md");
    disposers.push(child.tools.restrict({ allow: [] }));
    if (typeof child.tools.guard === "function") {
      disposers.push(child.tools.guard(createDeliveryToolGuard(() => live.round ? new Set(live.round.tools.keys()) : void 0)));
    }
    disposers.push(child.systemPrompt.section({
      name: "opc-delivery",
      order: 1,
      text: () => live.followupPrompt ?? (live.round?.assessment ? assessmentPrompt : deliveryPrompt),
      complete: true,
      interpolate: false
    }));
    const roundDisposers = [];
    const clearRound = () => {
      for (const dispose of roundDisposers.splice(0)) dispose();
    };
    disposers.push(clearRound);
    live.clearRound = clearRound;
    live.registerRound = (round) => {
      clearRound();
      for (const [name2, tool] of round.tools) {
        const dispose = child.tools.register({ ...tool, execute: (...args) => {
          const current = live.round?.tools.get(name2);
          if (!current) throw new Error("\u8BF7\u5148\u7EE7\u7EED\u5F53\u524D\u5E94\u7528\u51C6\u5907");
          return current.execute(...args);
        } });
        if (typeof dispose === "function") roundDisposers.push(dispose);
      }
    };
    if (live.round) live.registerRound(live.round);
    disposers.push(child.on("agent/pre-step", async ({ signal: turnSignal }, next) => {
      const decision = await next();
      if (decision.kind !== "enter" || !decision.messages.length) return decision;
      if (!live.round && decision.messages.some((message) => message.source.kind === "user" && "rpcId" in message.source)) {
        const deployed = await delivery.getDeploymentFollowup(job.id, live.context);
        turnSignal.throwIfAborted();
        if (deployed && !live.round) {
          live.followupPrompt = [
            "\u4F60\u6B63\u5728\u539F\u90E8\u7F72\u4F1A\u8BDD\u4E2D\u63D0\u4F9B\u90E8\u7F72\u540E\u7B54\u7591\u3002\u6839\u636E\u672C\u4F1A\u8BDD\u7684\u90E8\u7F72\u8BB0\u5F55\u548C\u5E94\u7528\u8BF4\u660E\uFF0C\u76F4\u63A5\u56DE\u7B54\u7528\u6237\u7684\u95EE\u9898\u3002",
            "\u7528\u666E\u901A\u7528\u6237\u80FD\u7406\u89E3\u7684\u8BDD\u8BF4\u660E\u767B\u5F55\u5165\u53E3\u3001\u914D\u7F6E\u9879\u7528\u9014\u3001\u5728\u54EA\u91CC\u64CD\u4F5C\u4EE5\u53CA\u600E\u6837\u786E\u8BA4\u7ED3\u679C\u3002\u4FE1\u606F\u4E0D\u8DB3\u65F6\u8BF4\u660E\u9700\u8981\u6838\u5B9E\u7684\u5185\u5BB9\u3002",
            "\u90E8\u7F72\u8BB0\u5F55\u4E2D\u7684 verified \u8868\u793A\u53D1\u5E03\u6D41\u7A0B\u5DF2\u5B8C\u6210\uFF0Cawaiting_page_verification \u8868\u793A\u90E8\u7F72\u5DF2\u5B8C\u6210\u4F46\u4ECD\u5F85\u9875\u9762\u9A8C\u8BC1\uFF0Csuperseded \u8868\u793A\u8FD9\u662F\u5386\u53F2\u90E8\u7F72\u3002",
            `\u672C\u4F1A\u8BDD\u5173\u8054\u7684\u90E8\u7F72\u8BB0\u5F55\uFF1A${JSON.stringify(deployed)}`
          ].join("\n");
          return decision;
        }
        const configReview = await delivery.getConfigReviewContext(job.id, live.context);
        turnSignal.throwIfAborted();
        if (configReview && !live.round) {
          const phase = configReview.deployment_progress?.phase;
          const hasSubmissionIssue = phase === "submission_rejected" || phase === "blocked_previous" || Boolean(configReview.deployment_error);
          live.followupPrompt = hasSubmissionIssue ? [
            "\u4F60\u6B63\u5728\u539F\u90E8\u7F72\u4F1A\u8BDD\u4E2D\u5411\u7528\u6237\u89E3\u91CA\u5F53\u524D\u5E94\u7528\u7B2C 4 \u6B65\u53D1\u5E03\u88AB\u5E73\u53F0\u62E6\u622A\u6216\u963B\u585E\u7684\u539F\u56E0\u3002",
            "\u672C\u6B21\u53D1\u5E03\u5728\u63D0\u4EA4\u9636\u6BB5\u5373\u88AB\u5E73\u53F0\u62D2\u7EDD\u6216\u963B\u585E\uFF0C\u5C1A\u672A\u8FDB\u5165\u955C\u50CF\u6784\u5EFA\u3001\u5BB9\u5668\u542F\u52A8\u6216\u8FD0\u884C\u9A8C\u6536\u9636\u6BB5\uFF0C\u56E0\u6B64\u4E0D\u5B58\u5728\u6784\u5EFA\u65E5\u5FD7\u3001\u5BB9\u5668\u8FD0\u884C\u65E5\u5FD7\u6216\u53EF\u9A8C\u6536\u9636\u6BB5\u3002",
            "\u76F4\u63A5\u6839\u636E\u4E0B\u65B9\u8BB0\u5F55\u4E2D\u7684 deployment_error \u4E0E deployment_progress \u5411\u7528\u6237\u8BF4\u660E\u771F\u5B9E\u539F\u56E0\u548C\u4E0B\u4E00\u6B65\u5904\u7406\u5EFA\u8BAE\uFF1B\u4E25\u7981\u731C\u6D4B\u5BB9\u5668\u542F\u52A8\u3001\u5065\u5EB7\u68C0\u67E5\u3001\u7AEF\u53E3\u6216 worker \u4E89\u62A2\u7B49\u8FD0\u884C\u65F6\u95EE\u9898\uFF0C\u4E5F\u4E0D\u8981\u8981\u6C42\u7528\u6237\u91CD\u65B0\u7C98\u8D34\u53F3\u4FA7\u62A5\u9519\u3002",
            "\u5982\u679C\u62A5\u9519\u8868\u660E\u5E73\u53F0\u4FA7\u6570\u636E\u8D44\u6E90\u76EE\u6807\u53D8\u66F4\u6216\u9700\u8981\u8FD0\u7EF4\u5BF9\u8D26\uFF08\u4F8B\u5982\u6570\u636E\u8D44\u6E90\u7ED1\u5B9A\u6458\u8981\u4E0D\u4E00\u81F4\uFF09\uFF0C\u8BF7\u660E\u786E\u544A\u77E5\u7528\u6237\u4FEE\u6539\u7B2C 3 \u6B65\u8868\u5355\u65E0\u6CD5\u89E3\u51B3\uFF0C\u9700\u8054\u7CFB\u8FD0\u7EF4\u6216\u5E73\u53F0\u7BA1\u7406\u5458\u6838\u5BF9\u8D44\u6E90\u914D\u7F6E\u4E0E\u7EBF\u4E0A\u7248\u672C\u8BB0\u5F55\u540E\u518D\u91CD\u65B0\u53D1\u5E03\u3002",
            "\u5982\u679C\u62A5\u9519\u5C5E\u4E8E\u914D\u7F6E\u503C\u6216\u4EA4\u4ED8\u5305\u53EF\u8C03\u6574\u7684\u95EE\u9898\uFF0C\u8BF7\u5F15\u5BFC\u7528\u6237\u70B9\u51FB\u53F3\u4FA7\u300C\u8FD4\u56DE\u7B2C\u4E09\u6B65\u300D\u4FEE\u6539\u914D\u7F6E\uFF0C\u6216\u70B9\u51FB\u300C\u8FD4\u56DE\u6838\u5BF9\u65B9\u6848\u300D\u56DE\u5230\u7B2C 2 \u6B65\u8C03\u6574\u3002",
            `\u5F53\u524D\u53D1\u5E03\u72B6\u6001\u4E0E\u914D\u7F6E\u6982\u89C8\uFF1A${JSON.stringify(configReview)}`
          ].join("\n") : [
            "\u4F60\u6B63\u5728\u539F\u90E8\u7F72\u4F1A\u8BDD\u4E2D\u534F\u52A9\u7528\u6237\u6838\u5BF9\u5F53\u524D\u5E94\u7528\u7684\u7B2C 3 \u6B65\u90E8\u7F72\u914D\u7F6E\u3002\u7528\u666E\u901A\u7528\u6237\u542C\u5F97\u61C2\u7684\u8BDD\u76F4\u63A5\u56DE\u7B54\u914D\u7F6E\u9879\u7528\u9014\u3001\u586B\u5199\u65B9\u5F0F\u4EE5\u53CA\u5E94\u8BE5\u5728\u53F3\u4FA7\u8868\u5355\u4E2D\u4FEE\u6539\u54EA\u4E00\u9879\u3002",
            "\u4F60\u53EA\u80FD\u63D0\u4F9B\u89E3\u7B54\u548C\u4FEE\u6539\u5EFA\u8BAE\uFF0C\u65E0\u6CD5\u76F4\u63A5\u4FEE\u6539\u53F3\u4FA7\u8868\u5355\uFF1B\u8BF7\u5F15\u5BFC\u7528\u6237\u5728\u53F3\u4FA7\u914D\u7F6E\u8868\u5355\u4E2D\u624B\u52A8\u4FEE\u6539\u5E76\u6700\u7EC8\u786E\u8BA4\u53D1\u5E03\u3002",
            "\u5982\u679C\u7528\u6237\u8981\u6C42\u4FEE\u6539\u6E90\u7801\u3001Dockerfile\u3001\u76D1\u542C\u7AEF\u53E3\u3001\u5DF2\u7ED1\u5B9A\u5E73\u53F0\u8D44\u6E90\u3001\u6570\u636E\u5E93\u8FDE\u63A5\u3001\u6301\u4E45\u5316\u6302\u8F7D\u6216\u65B0\u589E\u914D\u7F6E\u9879\uFF0C\u8BF7\u89E3\u91CA\u5F71\u54CD\u5E76\u5F15\u5BFC\u7528\u6237\u70B9\u51FB\u53F3\u4FA7\u7684\u300C\u8FD4\u56DE\u6838\u5BF9\u65B9\u6848\u300D\uFF0C\u8FD4\u56DE\u7B2C 2 \u6B65\u7EE7\u7EED\u8C03\u6574\u3002",
            `\u5F53\u524D\u5F85\u53D1\u5E03\u914D\u7F6E\u6982\u89C8\uFF1A${JSON.stringify(configReview)}`
          ].join("\n");
          return decision;
        }
      }
      live.followupPrompt = void 0;
      if (!live.round && !await delivery.canResumeFromChat(job.id, live.context)) {
        return decision;
      }
      const messages = [];
      for (const message of decision.messages) {
        if (message.source.kind !== "user" || !("rpcId" in message.source)) {
          messages.push(message);
          continue;
        }
        const text3 = message.content.flatMap((part) => part.type === "text" ? [part.text] : []).join("\n").trim();
        if (!text3) continue;
        if (!live.round) {
          await new Promise((resolve2, reject) => {
            delivery.startAnalysis(job.id, "", live.context, void 0, {
              mode: "resume",
              fromChat: true,
              onChatReady: resolve2
            }).catch(reject);
          });
        }
        const current = live.round;
        if (!current || !await current.ready) throw new Error("\u5F53\u524D\u5E94\u7528\u4F1A\u8BDD\u672A\u6062\u590D\uFF0C\u8BF7\u6838\u5BF9\u4EFB\u52A1\u72B6\u6001\u540E\u91CD\u8BD5");
        const safeText = await current.reply(text3, turnSignal);
        if (safeText) messages.push({ ...message, content: [{ type: "text", text: safeText }] });
      }
      return messages.length ? { ...decision, messages } : { kind: "reject" };
    }));
  }
  delivery.analyze = async (job, root, feedback, signal, onSessionReady, fromChat, assessment) => {
    const parent = ctx.agents.get(job.session);
    const currentAgent = job.analysisSessionId ? ctx.agents.get(job.analysisSessionId) : void 0;
    const chatSelection = currentAgent?.model.current() ?? currentAgent?.session.requestHeader()?.config;
    const explicitSelection = chatSelection ?? deliveryAgentOptions(job) ?? (!job.analysisSessionId || job.keepCurrentSession ? parent?.model.current() ?? parent?.session.requestHeader()?.config : void 0);
    const selection = explicitSelection ?? await resolveAutoModelSelection();
    if (!selection && !job.analysisSessionId) throw new Error(NO_AVAILABLE_DELIVERY_MODEL_ERROR);
    const appCtxId = delivery.core.auth.contexts.applicationContextId;
    const isRepair = Boolean(job.failedRevision || job.failedSnapshot || job.failureContext || job.analysisMode === "repair");
    const port = job.port ?? 8080;
    const portLocked = job.portAuto !== true;
    const updating = job.deliveryMode ? job.deliveryMode === "update" : Boolean(job.upgrade);
    const inspectActions = [
      "source_overview",
      "inventory",
      "scan_routes_and_pages",
      "read",
      "read_current_proposal",
      "read_failed",
      "reference",
      "template",
      "inspect_local_storage",
      "read_go_dependency",
      "resources",
      "config_values",
      "read_source_connection",
      ...updating ? ["active_version", "version_file", "database_schema"] : []
    ];
    const observationKinds = ["state", "http", "operation", ...updating ? ["rehearsal"] : []];
    const repairInstructions = isRepair ? "\n\u4FEE\u590D\u5931\u8D25\u90E8\u7F72\u65F6\uFF0C\u5148\u6838\u5BF9\u5931\u8D25\u9636\u6BB5\u548C\u8BC1\u636E\uFF0C\u9700\u8981\u65F6\u7528 read_failed \u8BFB\u53D6\u5931\u8D25\u5236\u54C1\u3002\u7528 read_current_proposal \u53D6\u5F97\u5DF2\u63A5\u53D7\u7684\u5B8C\u6574\u5B57\u6BB5\uFF1B\u7531\u4F60\u5224\u65AD\u53EA\u6539\u914D\u7F6E\u3001\u91CD\u8BD5\uFF0C\u8FD8\u662F\u63D0\u4EA4\u5FC5\u8981\u7684\u5B8C\u6574\u66FF\u6362\u6587\u4EF6\u3002" : "";
    const hasDeploymentLog = Boolean(job.failedRevision && job.failedRevision === job.deploymentLogRevision);
    const portInstructions = portLocked ? `\u672C\u4EFB\u52A1\u9501\u5B9A\u7684\u5BB9\u5668\u7AEF\u53E3\u4E3A ${port}\u3002` : `\u5BB9\u5668\u7AEF\u53E3\u7B56\u7565\uFF1A\u4F18\u5148\u8BC6\u522B\u5E76\u6CBF\u7528\u5E94\u7528\u81EA\u8EAB\u9ED8\u8BA4\u76D1\u542C\u7AEF\u53E3\uFF08\u4ECE\u6E90\u7801\u3001\u73B0\u6709 Dockerfile \u6216\u771F\u5B9E\u914D\u7F6E\u6587\u4EF6\u6838\u5B9E\uFF09\uFF1B\u82E5\u5E94\u7528\u65E0\u9ED8\u8BA4\u7AEF\u53E3\uFF08\u6216\u4F9D\u8D56\u5916\u90E8\u6CE8\u5165 PORT \u4E14\u65E0\u515C\u5E95\u503C\uFF09\uFF0C\u5219\u4F7F\u7528 OPC \u9ED8\u8BA4\u7AEF\u53E3 ${port}\u3002${job.upgrade ? `\u672C\u6B21\u4E3A\u5347\u7EA7\u90E8\u7F72\uFF0C\u5982\u65B0\u7248\u672A\u53D8\u66F4\u7AEF\u53E3\u4F18\u5148\u6CBF\u7528\u7EBF\u4E0A\u5F53\u524D\u7AEF\u53E3 ${port}\u3002` : ""}\u5BB9\u5668\u5185\u5FC5\u987B\u76D1\u542C 0.0.0.0\uFF08\u7981\u6B62\u76D1\u542C 127.0.0.1\uFF09\uFF0C\u4E14\u5951\u7EA6 configs \u4E2D\u7684 PORT \u5FC5\u987B\u4E0E runtime.port \u4E00\u81F4\uFF0C\u4E0D\u8981\u5F15\u7528 *.example \u793A\u4F8B\u6587\u4EF6\u4E2D\u51B2\u7A81\u7684 PORT \u6216\u5360\u4F4D\u5BC6\u94A5\u3002`;
    const previousPlan = compactPreviousPlan(job.proposal);
    const prevPlan = previousPlan && Buffer.byteLength(JSON.stringify(previousPlan)) <= 16e3 ? previousPlan : void 0;
    const taskInstruction = assessment ? `\u5F53\u524D\u662F${assessment.phase === "build" ? "\u6784\u5EFA\u4EA7\u7269" : "\u8FD0\u884C\u7248\u672C"}\u9A8C\u6536\u9636\u6BB5\u3002\u5148\u901A\u8FC7 opc_delivery_observe \u8BFB\u53D6\u4E8B\u5B9E\uFF0C\u7136\u540E\u63D0\u4EA4 opc_delivery_assess \u7ED3\u8BBA\u3002` : job.analysisFailure || previousPlan ? "\u6839\u636E\u672C\u8F6E\u5DF2\u4FDD\u5B58\u7684\u8349\u7A3F\u3001\u6682\u5B58\u6587\u4EF6\u548C\u4E0A\u6B21\u53CD\u9988\u7EE7\u7EED\uFF0C\u53EA\u8865\u7F3A\u9879\u548C\u5931\u8D25\u76F8\u5173\u8BC1\u636E\u3002" : isRepair ? "\u5148\u6838\u5BF9\u672C\u6B21\u5931\u8D25\u65E5\u5FD7\u548C\u5BF9\u5E94\u4EA4\u4ED8\u6587\u4EF6\uFF0C\u6CBF\u7528\u5DF2\u786E\u8BA4\u65B9\u6848\uFF0C\u53EA\u4FEE\u590D\u5BFC\u81F4\u4E2D\u65AD\u7684\u95EE\u9898\u3002" : "\u6309\u90E8\u7F72\u6307\u5357\u5B8C\u6210\u672C\u6B21\u5E94\u7528\u6539\u9020\u3002";
    const timeout = new AbortController();
    const abort = AbortSignal.any([signal, timeout.signal]);
    const budget = new AnalysisBudget({ assessment: Boolean(assessment) });
    let deadline;
    const setDeadline = (ms) => {
      clearTimeout(deadline);
      deadline = setTimeout(() => timeout.abort(new Error(ms === REPLY_TIMEOUT_MS ? "\u7B49\u5F85\u786E\u8BA4\u8D85\u65F6\u3002\u5DF2\u4FDD\u7559\u5F53\u524D\u65B9\u6848\uFF0C\u53EF\u4EE5\u7EE7\u7EED\u51C6\u5907\u3002" : assessment ? "AI \u90E8\u7F72\u9A8C\u6536\u8FBE\u5230 15 \u5206\u949F\u4E0A\u9650\uFF0C\u53EF\u4EE5\u91CD\u65B0\u9A8C\u6536\u3002" : "AI \u5206\u6790\u8FBE\u5230 15 \u5206\u949F\u4E0A\u9650\u3002\u5DF2\u4FDD\u7559\u5F53\u524D\u8349\u7A3F\u548C\u56DE\u7B54\uFF0C\u53EF\u4EE5\u7EE7\u7EED\u51C6\u5907\u3002")), ms);
      deadline.unref();
    };
    const extendAnalysisDeadline = () => {
      const nextMs = budget.extendOnProgress();
      if (nextMs !== void 0) setDeadline(nextMs);
    };
    let wakeReply;
    let replyCount = 0;
    const sessionReady = Promise.withResolvers();
    const validationErrors = [];
    const observations = /* @__PURE__ */ new Map();
    let activeVersion;
    const readActiveVersion = () => activeVersion ??= (async () => {
      if (!updating) throw new Error("\u9996\u6B21\u90E8\u7F72\u6CA1\u6709\u53EF\u6CBF\u7528\u7684\u5E94\u7528\u7248\u672C");
      const app = await delivery.platform(`/${job.slug}`, appCtxId);
      if (!app.can_manage) throw new Error("\u6CA1\u6709\u8BFB\u53D6\u6B64\u5E94\u7528\u7248\u672C\u7684\u6743\u9650");
      const { versions } = await delivery.platform(`/${job.slug}/versions`, appCtxId);
      const releases = Array.isArray(versions) ? versions : [];
      const active = releases.find((item) => item.is_active === true && item.status === "running") ?? (app.status === "running" ? releases.find((item) => item.version === app.current_version && item.status === "running") : void 0);
      if (!active) throw new Error("\u627E\u4E0D\u5230\u5F53\u524D\u751F\u6548\u7248\u672C");
      return { ...active, storage_mounts: app.storage_mounts ?? active.storage_mounts };
    })().catch((error) => {
      activeVersion = void 0;
      throw error;
    });
    const activePlans = /* @__PURE__ */ new Map();
    const readActivePlan = (active) => {
      if (!active.download_urls?.["delivery.json"]) return void 0;
      const existing = activePlans.get(active.version);
      if (existing) return existing;
      const plan = delivery.platform(`/${job.slug}/versions/${active.version}/artifacts/delivery.json`, appCtxId, { signal: abort }).catch((error) => {
        activePlans.delete(active.version);
        throw error;
      });
      activePlans.set(active.version, plan);
      return plan;
    };
    const readActiveSnapshot = async (active) => {
      if (!active.download_urls?.["confirmed-deployment.json"]) return void 0;
      const snapshot = await delivery.platform(`/${job.slug}/versions/${active.version}/artifacts/confirmed-deployment.json`, appCtxId);
      if (snapshot.config_revision !== active.config_revision) {
        activeVersion = void 0;
        throw new Error("\u751F\u6548\u914D\u7F6E\u5728\u8BFB\u53D6\u671F\u95F4\u5DF2\u53D8\u5316\uFF0C\u8BF7\u91CD\u65B0\u8BFB\u53D6\u57FA\u7EBF");
      }
      return snapshot;
    };
    const rejectedProposals = /* @__PURE__ */ new Set();
    let consecutiveValidationErrors = 0;
    let validationStopped = false;
    let draftFileChanges = [];
    try {
      const draftsRaw = JSON.parse(readFileSync3(join6(root, "draft_files.json"), "utf8"));
      if (draftsRaw && typeof draftsRaw === "object") {
        draftFileChanges = Object.values(draftsRaw).map((c) => ({ id: c?.id, path: c?.path, reason: c?.reason }));
      }
    } catch {
    }
    const agentOptions = selection && !job.analysisSessionId ? { provider: selection.provider, model: selection.model, reasoningEffort: selection.reasoningEffort } : void 0;
    const live = getSession(job.id, appCtxId);
    if (live.round) throw new Error("\u6B64\u4F1A\u8BDD\u6B63\u5728\u5904\u7406\u6D88\u606F\uFF0C\u8BF7\u7B49\u5F85\u5B8C\u6210\u540E\u7EE7\u7EED");
    const round = {
      tools: /* @__PURE__ */ new Map(),
      assessment: Boolean(assessment),
      ready: sessionReady.promise,
      async reply(text3, turnSignal) {
        if (assessment) return worker({ action: "redact_feedback", root, text: text3.slice(0, 2e4) }, AbortSignal.any([abort, turnSignal]));
        const safeText = await delivery.recordAnalysisReply(job, root, text3, AbortSignal.any([abort, turnSignal]));
        validationErrors.length = 0;
        rejectedProposals.clear();
        consecutiveValidationErrors = 0;
        validationStopped = false;
        replyCount++;
        wakeReply?.();
        return safeText;
      }
    };
    const register = (tool) => {
      if (!assessment || ["opc_delivery_observe", "opc_delivery_assess"].includes(tool.name)) round.tools.set(tool.name, tool);
    };
    const output = jsonOutput;
    register(defineTool2({
      name: "opc_delivery_observe",
      description: "\u8BFB\u53D6\u5019\u9009\u7248\u672C\u5B9E\u9645\u4E8B\u5B9E\u3002state \u8BFB\u53D6\u72B6\u6001\u548C\u65E5\u5FD7\uFF1B\u8FD0\u884C\u6001 http \u6216 operation \u5FC5\u987B\u7528 target \u6307\u5B9A\u4EA4\u4ED8\u5951\u7EA6\u4E2D\u7684\u53EA\u8BFB\u9A8C\u6536\u76EE\u6807 ID\u3002" + (updating ? "\u5DF2\u786E\u8BA4 PostgreSQL \u8FC1\u79FB\u65F6\uFF0Crehearsal \u5728\u9694\u79BB\u5E93\u6F14\u7EC3\u3002" : ""),
      parameters: {
        kind: { type: "string", enum: observationKinds, required: true },
        target: { type: "string" },
        expected_statuses: { type: "array", items: { type: "number" } },
        within_seconds: { type: "number" },
        params: { type: "object", additionalProperties: true },
        body: { type: "object", additionalProperties: true }
      },
      output,
      async execute(args) {
        if (!assessment || assessment.result) throw new Error("\u5F53\u524D\u6CA1\u6709\u53EF\u9A8C\u6536\u7684\u90E8\u7F72\u9636\u6BB5");
        if (!observationKinds.includes(args.kind)) throw new Error("\u5F53\u524D\u90E8\u7F72\u4EFB\u52A1\u4E0D\u652F\u6301\u8BE5\u9A8C\u6536\u64CD\u4F5C");
        if (!job.requestId) throw new Error("\u5F53\u524D\u6CA1\u6709\u53EF\u6838\u5BF9\u7684\u90E8\u7F72\u8BF7\u6C42\u56DE\u6267");
        if (args.kind === "http" || args.kind === "operation") {
          const targets = job.proposal?.contract?.verification?.targets ?? [];
          if (!args.target || !targets.some((target) => target.id === args.target && target.kind === args.kind)) {
            throw new Error("\u8BF7\u4F7F\u7528\u5F53\u524D\u4EA4\u4ED8\u5951\u7EA6\u58F0\u660E\u7684\u540C\u7C7B\u578B\u53EA\u8BFB\u9A8C\u6536\u76EE\u6807 ID");
          }
        }
        if (observations.size >= 30) throw new Error("\u672C\u8F6E\u4E8B\u5B9E\u8BFB\u53D6\u5DF2\u8FBE\u5230\u4E0A\u9650\uFF0C\u8BF7\u636E\u6B64\u63D0\u4EA4\u7ED3\u8BBA");
        const result = await delivery.observeDeployment(job, root, args, appCtxId, abort);
        const id = randomUUID5();
        observations.set(id, { kind: args.kind, target: args.target, request_id: job.requestId, result });
        return JSON.stringify({ id, result });
      }
    }));
    register(defineTool2({
      name: "opc_delivery_assess",
      description: "\u6839\u636E\u672C\u8F6E\u5B9E\u9645\u89C2\u5BDF\u63D0\u4EA4\u6784\u5EFA\u6216\u8FD0\u884C\u9A8C\u6536\u7ED3\u8BBA\u3002\u4F7F\u7528 opc_delivery_observe \u8FD4\u56DE\u7684\u8BC1\u636E ID\u3002",
      parameters: {
        outcome: { type: "string", required: true, enum: ["passed", "failed"] },
        report: { type: "string", required: true },
        evidence: { type: "array", items: { type: "string" }, required: true }
      },
      output,
      async execute(args) {
        if (!assessment || assessment.result) throw new Error("\u5F53\u524D\u6CA1\u6709\u53EF\u63D0\u4EA4\u7684\u90E8\u7F72\u9A8C\u6536");
        const ids = [...new Set(args.evidence)];
        if (!args.report.trim() || args.report.length > 2e3 || !ids.length || ids.length > 12 || ids.some((id) => !observations.has(id))) {
          throw new Error("\u8BF7\u63D0\u4EA4\u7B80\u77ED\u7ED3\u8BBA\u4EE5\u53CA\u672C\u8F6E\u5DE5\u5177\u8BFB\u53D6\u7684\u8BC1\u636E ID");
        }
        const evidence = ids.map((id) => observations.get(id));
        if (args.outcome === "passed") {
          const enough = assessment.phase === "build" ? evidence.some((item) => item.kind === "state" && item.result.status === "built") : evidence.some((item) => (item.kind === "http" || item.kind === "operation") && item.target && Number.isInteger(item.result.status) && item.result.status >= 100 && item.result.status <= 599);
          if (!enough) throw new Error(assessment.phase === "build" ? "\u6784\u5EFA\u901A\u8FC7\u9700\u8981\u672C\u8F6E\u5B9E\u9645 built \u56DE\u6267" : "\u8FD0\u884C\u9A8C\u6536\u901A\u8FC7\u9700\u8981\u5DF2\u58F0\u660E\u9A8C\u6536\u76EE\u6807\u7684\u5B9E\u9645\u54CD\u5E94\uFF1B\u72B6\u6001\u3001\u65E5\u5FD7\u548C\u8FDE\u63A5\u5931\u8D25\u4E0D\u80FD\u4F5C\u4E3A\u4E1A\u52A1\u54CD\u5E94");
        }
        assessment.result = {
          phase: assessment.phase,
          outcome: args.outcome,
          report: await worker({ action: "redact_feedback", root, text: args.report }, abort),
          evidence: evidence.map((item) => JSON.stringify(item))
        };
        return "\u9A8C\u6536\u7ED3\u8BBA\u4E0E\u8BC1\u636E\u5DF2\u8BB0\u5F55\u3002";
      }
    }));
    register(defineTool2({
      name: "opc_delivery_inspect",
      description: "\u53EA\u8BFB\u68C0\u67E5\u5E94\u7528\u3002source_overview \u67E5\u770B\u91CD\u70B9\u6587\u4EF6\u3001ignore_files \u548C\u53EF\u7528\u7684\u7248\u672C\u53D8\u66F4\uFF1Binventory \u5206\u9875\u8BFB\u53D6\u5B8C\u6574\u6E90\u7801\u6E05\u5355\uFF1Bread \u6216 read_failed \u4F20 path\uFF1Bread_current_proposal \u8BFB\u53D6\u5DF2\u63A5\u53D7\u7684\u65B9\u6848\uFF0C\u53EF\u4F20 contract.configs \u7B49\u5B57\u6BB5\u53CA next_start\u3002resources \u8BFB\u53D6\u5E73\u53F0\u8D44\u6E90\uFF1Bconfig_values \u8BFB\u53D6\u914D\u7F6E\u751F\u6548\u503C\uFF1Breference \u4F20\u6587\u4EF6\u540D\uFF0C\u4F8B\u5982 contract.md\uFF1Btemplate \u4F20 language \u548C version\u3002\u4E5F\u53EF\u7528 scan_routes_and_pages\u3001inspect_local_storage\u3001read_go_dependency \u548C read_source_connection\u3002" + (updating ? "active_version \u8BFB\u53D6\u7EBF\u4E0A\u57FA\u7EBF\uFF1Bversion_file \u4F20 path \u8BFB\u53D6\u8BE5\u7248\u672C\u6587\u4EF6\uFF1Bdatabase_schema \u8BFB\u53D6\u5E94\u7528\u4E13\u5C5E PostgreSQL \u7684\u7ED3\u6784\u3002" : ""),
      parameters: {
        action: { type: "string", enum: inspectActions, required: true },
        path: { type: "string" },
        proposed: { type: "boolean" },
        language: { type: "string" },
        version: { type: "string" },
        name: { type: "string" },
        schema: { type: "string" },
        table: { type: "string" },
        key: { type: "string" },
        source: { type: "object", additionalProperties: true },
        bindings: { type: "array", items: { type: "object", additionalProperties: false, properties: {
          key: { type: "string", required: true },
          resource_id: { type: "string", required: true },
          resource_key: { type: "string", required: true }
        } } },
        module: { type: "string" },
        start: { type: "number" }
      },
      output,
      async execute(args) {
        if (!inspectActions.includes(args.action)) throw new Error("\u5F53\u524D\u90E8\u7F72\u4EFB\u52A1\u4E0D\u652F\u6301\u8BE5\u8BFB\u53D6\u64CD\u4F5C");
        const referenceName = args.name?.endsWith(".md") ? args.name : `${args.name ?? ""}.md`;
        if (args.action === "reference" && !["delivery-files.md", "contract.md", "framework-checks.md"].includes(referenceName)) {
          throw new Error("\u8BF7\u8BFB\u53D6 delivery-files.md\u3001contract.md \u6216 framework-checks.md");
        }
        job.events.push(formatToolStep(args.action, args.path, args.language));
        delivery.core.emit("change");
        if (args.action === "read_current_proposal") return JSON.stringify(readCurrentProposal(job.proposal, args.path, args.start));
        if (args.action === "source_overview") {
          const baseline = updating ? await readActiveVersion().then((active) => delivery.localAnalysisBaseline(job.slug, active, appCtxId)).catch(() => void 0) : void 0;
          try {
            return JSON.stringify(await worker({ action: "source_overview", root, start: args.start, baseline_inventory: baseline?.inventory }, abort));
          } catch (error) {
            if (!baseline?.inventory || abort.aborted) throw error;
            return JSON.stringify(await worker({ action: "source_overview", root, start: args.start }, abort));
          }
        }
        if (args.action === "resources") {
          const response = await delivery.platform("/resources", appCtxId, { query: { slug: job.slug } });
          return JSON.stringify((response.resources ?? []).map(({ id, name: name2, type, env_keys, is_default, supports_auto_migration, host, port: port2, database_name }) => ({ id, name: name2, type, env_keys, is_default, supports_auto_migration, host, port: port2, database_name })));
        }
        if (args.action === "config_values") {
          const values = await delivery.previewDeliveryConfig(job, root, appCtxId, abort, job.status === "review");
          return JSON.stringify({ configs: values, resources: await delivery.resolveResourceValues(job.slug, args.bindings ?? [], appCtxId) });
        }
        if (args.action === "active_version") {
          const active = await readActiveVersion();
          const plan = await readActivePlan(active);
          const snapshot = await readActiveSnapshot(active);
          const baseline = {
            version: active.version,
            config_revision: active.config_revision,
            container_port: active.container_port,
            configs: (active.app_config ?? snapshot?.app_config ?? []).map(({ key, value, effective_value, secret, resource_id, resource_key, has_value, preserve_on_upgrade }) => ({ key, value: effective_value ?? value, secret, resource_id, resource_key, has_value, preserve_on_upgrade })),
            mounts: (snapshot?.storage_mounts ?? active.storage_mounts ?? []).map(({ name: name2, container_path, resource_id, volume_name, storage_backend, kind, purpose }) => ({ name: name2, container_path, resource_id, volume_name, storage_backend, kind, purpose })),
            delivery: plan
          };
          if (args.path || args.start !== void 0) return JSON.stringify(readCurrentProposal(baseline, args.path, args.start));
          const result = JSON.stringify(baseline, null, 2);
          if (Buffer.byteLength(result) <= 24e3) return result;
          return JSON.stringify({
            version: active.version,
            config_revision: active.config_revision,
            container_port: active.container_port,
            paged: true,
            sections: ["configs", "mounts", ...plan ? ["delivery"] : []],
            message: "\u7EBF\u4E0A\u57FA\u7EBF\u8F83\u5927\u3002\u7EE7\u7EED\u8C03\u7528 active_version\uFF0C\u6309 path \u5206\u522B\u8BFB\u53D6 configs\u3001mounts \u6216 delivery \u4E0B\u7684\u5177\u4F53\u5B57\u6BB5\uFF0C\u4F7F\u7528 next_start \u7EED\u8BFB\u3002"
          });
        }
        if (args.action === "version_file") {
          const active = await readActiveVersion();
          if (!args.path) throw new Error("\u8BF7\u63D0\u4F9B\u4E0A\u4E00\u7248\u4EA4\u4ED8\u6587\u4EF6\u8DEF\u5F84");
          const normalizedPath = args.path.replace(/\\/g, "/").replace(/^(?:\.\/)+/, "");
          const file = await delivery.platform(`/${job.slug}/versions/${active.version}/artifacts/app.tar`, appCtxId, { query: { file: normalizedPath } });
          if (typeof file?.text !== "string") throw new Error("\u5E73\u53F0\u5C1A\u672A\u63D0\u4F9B\u4E0A\u4E00\u7248\u4EA4\u4ED8\u6587\u4EF6\u8BFB\u53D6\u63A5\u53E3");
          const text3 = file.text;
          const start = Math.max(0, (args.start ?? 1) - 1);
          return JSON.stringify({ path: normalizedPath, text: text3.split("\n").slice(start, start + 200).join("\n") });
        }
        if (args.action === "database_schema") {
          await readActiveVersion();
          return JSON.stringify(await delivery.platform(`/${job.slug}/database-schema`, appCtxId, {
            query: {
              ...args.name ? { resource_id: args.name } : {},
              ...job.requestId ? { request_id: job.requestId } : {},
              ...args.table ? { table: args.table } : {},
              ...args.schema ? { schema: args.schema } : {}
            }
          }));
        }
        if (args.action === "template") {
          abort.throwIfAborted();
          const result = await delivery.platform("/dockerfile-templates", appCtxId, { query: { language: args.language ?? "", version: args.version ?? "" } });
          abort.throwIfAborted();
          return JSON.stringify(result.matched_template ?? null);
        }
        if (args.action === "read_failed") {
          const revision = job.failedRevision || job.revision;
          if (!revision) {
            const detail = job.error || job.failureContext;
            throw new Error(detail ? `\u5F53\u524D\u6CA1\u6709\u5DF2\u843D\u76D8\u7684\u5931\u8D25\u90E8\u7F72\u5236\u54C1\u6216\u65E5\u5FD7\uFF08\u6700\u8FD1\u9519\u8BEF\uFF1A${detail}\uFF09\u3002` : "\u5F53\u524D\u8FD8\u6CA1\u6709\u5DF2\u843D\u76D8\u7684\u5931\u8D25\u90E8\u7F72\u5236\u54C1\u6216\u65E5\u5FD7\uFF0C\u56E0\u6B64\u65E0\u6CD5\u8BFB\u53D6 @deployment/logs \u6216\u5386\u53F2\u4EA4\u4ED8\u6587\u4EF6\u3002");
          }
          if (args.path === "@deployment/logs" && !job.deploymentLogRevision && (job.deploymentProgress?.phase === "submission_rejected" || job.deploymentProgress?.phase === "blocked_previous")) {
            throw new Error(job.error ? `\u672C\u6B21\u53D1\u5E03\u5728\u63D0\u4EA4\u9636\u6BB5\u5373\u88AB\u5E73\u53F0\u62E6\u622A\uFF0C\u5C1A\u672A\u8FDB\u5165\u955C\u50CF\u6784\u5EFA\u6216\u5BB9\u5668\u542F\u52A8\uFF0C\u56E0\u6B64\u6CA1\u6709\u90E8\u7F72\u65E5\u5FD7\u3002\u5E73\u53F0\u62A5\u9519\uFF1A${job.error}` : "\u672C\u6B21\u53D1\u5E03\u5728\u63D0\u4EA4\u9636\u6BB5\u5373\u88AB\u5E73\u53F0\u62E6\u622A\uFF0C\u5C1A\u672A\u8FDB\u5165\u955C\u50CF\u6784\u5EFA\u6216\u5BB9\u5668\u542F\u52A8\uFF0C\u56E0\u6B64\u6CA1\u6709\u90E8\u7F72\u65E5\u5FD7\u3002");
          }
        }
        return JSON.stringify(await worker({
          ...args,
          ...args.action === "reference" ? { name: referenceName } : {},
          root,
          values_visible: true,
          revision: job.failedRevision || job.revision
        }, abort));
      }
    }));
    register(defineTool2({
      name: "opc_delivery_propose_file",
      description: "\u6682\u5B58\u6539\u9020\u6240\u9700\u7684 Dockerfile\u3001\u914D\u7F6E\u6216 SQL \u6587\u4EF6\u3002\u5728 opc_delivery_submit \u7684 changes \u4E2D\u5F15\u7528 ID \u548C\u5B9E\u9645\u90E8\u7F72\u8DEF\u5F84\u3002",
      parameters: {
        id: { type: "string", required: true },
        path: { type: "string", required: true },
        reason: { type: "string", required: true },
        content: { type: "string", required: true },
        executable: { type: "boolean" },
        group: { type: "string" }
      },
      output,
      async execute(args) {
        if (assessment) throw new Error("\u5F53\u524D\u6B63\u5728\u9A8C\u6536\uFF0C\u6539\u9020\u9700\u56DE\u5230\u539F\u4EFB\u52A1\u7EE7\u7EED");
        if (job.status !== "analyzing") throw new Error("\u672C\u8F6E\u5DF2\u63D0\u4EA4\u65B9\u6848");
        job.events.push(formatToolStep("propose_file", args.path));
        delivery.core.emit("change");
        const res = await worker({ action: "propose_file", root, ...args, structured_delivery: true }, abort);
        budget.markDraftSaved();
        extendAnalysisDeadline();
        return JSON.stringify(res);
      }
    }));
    register(defineTool2({
      name: "opc_delivery_draft",
      description: "\u6309\u6BB5\u6682\u5B58\u8F83\u5927\u7684\u63D0\u6848\u3002status \u67E5\u8BE2\u5DF2\u4FDD\u5B58\u6BB5\u53F7\uFF1Bsave \u4F20 section\u3001part\u3001last\uFF0C\u4EE5\u53CA content \u6216 items\uFF1Bclear \u6E05\u7A7A\u6307\u5B9A section\u3002\u5B8C\u6574\u540E\u8C03\u7528 opc_delivery_submit_draft\u3002",
      parameters: {
        action: { type: "string", enum: ["status", "save", "clear"], required: true },
        section: { type: "string", description: "proposal \u6216\u5355\u4E2A\u5B57\u6BB5\uFF0C\u5982 contract.configs\u3001file.docker" },
        part: { type: "integer", description: "\u540C\u4E00\u5B57\u6BB5\u4ECE 1 \u5F00\u59CB\u8FDE\u7EED\u7F16\u53F7" },
        content: { type: "string", description: "\u8BE5\u6BB5\u539F\u6587\u3002proposal/\u5951\u7EA6\u5B57\u6BB5\u62FC\u63A5\u540E\u5E94\u4E3A\u5408\u6CD5 JSON\uFF0C\u6539\u9020\u6587\u4EF6\u4F7F\u7528\u539F\u59CB\u6587\u672C" },
        items: { type: "array", items: { type: "json" }, description: "\u4E3A contract.configs\u3001contract.apis \u7B49\u6570\u7EC4\u5206\u6279\u63D0\u4F9B\u7ED3\u6784\u5316\u6761\u76EE\u3002\u5B57\u6BB5\u4FDD\u6301\u540C\u4E00\u79CD\u683C\u5F0F\u3002" },
        last: { type: "boolean", description: "\u6700\u540E\u4E00\u6BB5\u4F20 true" },
        replace: { type: "boolean", description: "\u4FEE\u6539\u5DF2\u4FDD\u5B58\u7684\u6307\u5B9A\u6BB5\u65F6\u4F20 true" }
      },
      output,
      async execute(args) {
        if (assessment || job.status !== "analyzing") throw new Error("\u8BF7\u5148\u7EE7\u7EED\u5F53\u524D\u5E94\u7528\u51C6\u5907");
        const action = { status: "proposal_draft_status", save: "stage_proposal", clear: "clear_proposal_section" }[args.action];
        if (!action) throw new Error("\u672A\u77E5\u7684\u8349\u7A3F\u64CD\u4F5C");
        const result = await worker({ ...args, action, root, draft_revision: job.revisionCount ?? 0 }, abort);
        if (args.action === "save") {
          budget.markDraftSaved();
          extendAnalysisDeadline();
          if (args.last) {
            job.events.push(`\u5DF2\u6682\u5B58\u63D0\u6848\u5185\u5BB9\uFF1A${args.section}`);
            delivery.core.emit("change");
          }
        }
        return JSON.stringify(result);
      }
    }));
    let submitting = false;
    async function submitProposal(args, currentDraft = false, inherit = []) {
      if (assessment) throw new Error("\u5F53\u524D\u6B63\u5728\u9A8C\u6536\uFF0C\u6539\u9020\u9700\u56DE\u5230\u539F\u4EFB\u52A1\u7EE7\u7EED");
      if (submitting) throw new Error("\u5F53\u524D\u63D0\u6848\u6B63\u5728\u6821\u9A8C\uFF0C\u8BF7\u7B49\u5F85\u6821\u9A8C\u7ED3\u679C");
      submitting = true;
      try {
        if (job.status !== "analyzing") throw new Error("\u672C\u8F6E\u5DF2\u63D0\u4EA4\u65B9\u6848");
        if (validationStopped) throw new Error("\u6280\u672F\u65B9\u6848\u8FDE\u7EED\u6821\u9A8C\u672A\u901A\u8FC7\uFF0C\u5DF2\u505C\u6B62\u81EA\u52A8\u91CD\u8BD5");
        job.events.push(formatToolStep("submit"));
        delivery.core.emit("change");
        const { draft_id, proposal, ...fields } = args;
        let candidate;
        try {
          if (draft_id && (proposal || Object.values(fields).some((value) => value !== void 0))) {
            throw new Error("\u8BF7\u7528 opc_delivery_submit_draft \u63D0\u4EA4\u5F53\u524D\u8349\u7A3F");
          }
          const savedDraft = currentDraft || draft_id ? await worker({
            action: currentDraft ? "assemble_current_proposal" : "assemble_proposal",
            root,
            draft_revision: job.revisionCount ?? 0,
            draft_id
          }, abort) : void 0;
          try {
            candidate = proposal ? JSON.parse(proposal) : { issues: [], unresolved: [], changes: [], decisions: [], ...savedDraft ?? fields };
          } catch (error) {
            if (error instanceof SyntaxError) throw new Error("\u63D0\u4EA4\u7684\u63D0\u6848 JSON \u683C\u5F0F\u65E0\u6548\u3002\u8BF7\u7528 opc_delivery_draft \u5206\u6BB5\u4FDD\u5B58\uFF0C\u6700\u540E\u53EA\u63D0\u4EA4\u8349\u7A3F\u7F16\u53F7\u3002");
            throw error;
          }
          if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) throw new Error("\u63D0\u6848\u5FC5\u987B\u662F\u5B8C\u6574\u7684 JSON \u5BF9\u8C61");
          if (Object.hasOwn(candidate, "data_plan") && candidate.contract?.data_plan === void 0) {
            throw new Error("data_plan \u653E\u5728\u4E86\u63D0\u6848\u9876\u5C42\u3002\u8BF7\u5C06\u5B83\u79FB\u5230 contract.data_plan\uFF0C\u5E76\u8865\u9F50 contract \u540E\u63D0\u4EA4\u5B8C\u6574\u63D0\u6848\u3002");
          }
          if (!candidate.contract || typeof candidate.contract !== "object" || Array.isArray(candidate.contract)) {
            throw new Error("\u7F3A\u5C11\u6709\u6548\u7684 contract \u5BF9\u8C61\u3002\u8BF7\u8865\u9F50 schema_version\u3001runtime\u3001build_context \u7B49\u5FC5\u586B\u5B57\u6BB5\uFF0C\u5E76\u63D0\u4EA4\u5B8C\u6574\u63D0\u6848\u3002");
          }
          if (inherit.length) {
            if (!updating) throw new Error("\u53EA\u6709\u5E94\u7528\u66F4\u65B0\u53EF\u4EE5\u7EE7\u627F\u7EBF\u4E0A\u5951\u7EA6\u5B57\u6BB5");
            const active = await readActiveVersion();
            const baseline = await readActivePlan(active);
            for (const field of new Set(inherit)) {
              if (!["configs", "apis", "pages"].includes(field)) throw new Error("\u4E0D\u652F\u6301\u7EE7\u627F\u8BE5\u5B57\u6BB5");
              if (Object.hasOwn(candidate.contract, field)) throw new Error(`\u5DF2\u63D0\u4F9B contract.${field}\uFF0C\u8BF7\u4ECE\u7EE7\u627F\u6E05\u5355\u4E2D\u5220\u53BB\u8BE5\u5B57\u6BB5`);
              const original = baseline?.contract?.[field];
              if (!Array.isArray(original)) throw new Error(`\u7EBF\u4E0A\u7F3A\u5C11 contract.${field}\uFF0C\u8BF7\u8865\u9F50\u672C\u6B21\u63D0\u6848\u7684\u8BE5\u5B57\u6BB5`);
              if (field === "configs") {
                const snapshot = active.app_config == null ? await readActiveSnapshot(active) : void 0;
                const rows = active.app_config ?? snapshot?.app_config ?? [];
                const live2 = new Map(rows.map((row) => [row.key, row]));
                const missing = original.filter((config) => {
                  const row = live2.get(config.key);
                  return !row || (row.resource_id ? !row.resource_key : !row.has_value && row.value == null);
                }).map((config) => config.key);
                if (missing.length) throw new Error(`\u8FD9\u4E9B\u914D\u7F6E\u7F3A\u5C11\u53EF\u6CBF\u7528\u7684\u751F\u6548\u503C\uFF0C\u8BF7\u6682\u5B58\u5B8C\u6574\u914D\u7F6E\u53CA\u5404\u81EA\u7684\u53D6\u503C\u6765\u6E90\uFF1A${missing.join("\u3001")}`);
                candidate.contract.configs = original.map(({
                  value: _value,
                  value_plan: _valuePlan,
                  resource_id: _resourceId,
                  resource_key: _resourceKey,
                  ...declaration
                }) => {
                  const current = live2.get(declaration.key);
                  return current.resource_id ? { ...declaration, resource_id: current.resource_id, resource_key: current.resource_key, value_plan: { kind: "resource" } } : { ...declaration, value_plan: { kind: "inherit" } };
                });
              } else candidate.contract[field] = original;
            }
          }
          if (savedDraft) {
            const missing = ["summary", "readiness"].filter((field) => candidate[field] == null);
            const blocked = candidate.unresolved?.length || candidate.contract.unresolved?.length;
            const required = ["schema_version", "name", "description", "runtime", "build_context", "storage_mounts", "apis", "pages"];
            if (!blocked) required.push("data_plan", "configs");
            for (const field of required) {
              if (candidate.contract[field] == null) missing.push(`contract.${field}`);
            }
            if (missing.length) throw new Error(`\u63D0\u6848\u8349\u7A3F\u7F3A\u5C11\u4EE5\u4E0B\u5B57\u6BB5\uFF0C\u8BF7\u8865\u9F50\u540E\u63D0\u4EA4\uFF1A${missing.join("\u3001")}`);
          }
          candidate.contract = { ...candidate.contract, slug: job.slug, base_url: job.url };
          candidate.delivery_format = 1;
          candidate.config_format = 1;
          candidate.verification_format = 1;
          const strategy = candidate.contract?.data_plan?.strategy;
          const strategies = deliveryDataStrategies(updating);
          const waitingForDecision = candidate.unresolved?.length || candidate.contract?.unresolved?.length;
          if ((strategy !== void 0 || !waitingForDecision) && !strategies.includes(strategy)) {
            const allowed = strategies.join("\u3001");
            if (strategy == null || strategy === "") {
              throw new Error(`\u7F3A\u5C11 contract.data_plan.strategy\u3002\u8BF7\u5728\u5B8C\u6574 contract \u7684 data_plan \u4E2D\u586B\u5199 ${allowed}\uFF0C\u5E76\u8865\u9F50 summary \u548C recovery\u3002`);
            }
            throw new Error(`${updating ? "\u5E94\u7528\u66F4\u65B0" : "\u9996\u6B21\u90E8\u7F72"}\u7684 contract.data_plan.strategy \u53EA\u5141\u8BB8 ${allowed}`);
          }
          const readiness = candidate.readiness;
          if (!readiness || !["ready", "blocked"].includes(readiness.outcome) || typeof readiness.reason !== "string" || !readiness.reason.trim()) {
            throw new Error("\u8BF7\u6839\u636E\u5B9E\u9645\u8BC1\u636E\u63D0\u4EA4 readiness.outcome\uFF08ready \u6216 blocked\uFF09\u53CA readiness.reason");
          }
          if (readiness.outcome === "blocked" !== Boolean(waitingForDecision)) {
            throw new Error("readiness \u5FC5\u987B\u4E0E unresolved \u4E00\u81F4\u3002\u5F85\u5904\u7406\u7684\u963B\u585E\u8981\u5217\u660E\u539F\u56E0\uFF0C\u51C6\u5907\u5C31\u7EEA\u65F6\u6E05\u7A7A\u5DF2\u89E3\u51B3\u9879");
          }
          let existingMounts = [];
          if (updating) {
            const active = await readActiveVersion();
            candidate.base_version = active.version;
            candidate.base_config_revision = active.config_revision ?? "";
            const needsSnapshot = active.app_config == null || Array.isArray(candidate.contract?.storage_mounts) && candidate.contract.storage_mounts.length > 0 && active.storage_mounts == null;
            const snapshot = needsSnapshot ? await readActiveSnapshot(active) : void 0;
            const activeConfig = active.app_config ?? snapshot?.app_config ?? [];
            existingMounts = snapshot?.storage_mounts ?? active.storage_mounts ?? [];
            const previous = new Map(activeConfig.map((c) => [c.key, c]));
            for (const config of candidate.contract?.configs ?? []) {
              if (!previous.has(config.key) && config.value_plan?.kind === "inherit") {
                throw new Error(`\u7EBF\u4E0A\u751F\u6548\u7248\u672C\u4E0D\u5B58\u5728\u914D\u7F6E ${config.key}\uFF0C\u8BF7\u58F0\u660E\u6B64\u9879\u5B9E\u9645\u53D6\u503C\u6765\u6E90`);
              }
              if (previous.get(config.key)?.has_value && config.value_plan?.kind === "generate") {
                throw new Error(`\u73B0\u6709\u914D\u7F6E ${config.key} \u5DF2\u6709\u503C\uFF0C\u5347\u7EA7\u8BF7\u7EE7\u627F\u7EBF\u4E0A\u914D\u7F6E\uFF0C\u4E0D\u80FD\u81EA\u52A8\u91CD\u65B0\u751F\u6210`);
              }
            }
          } else {
            candidate.base_version = 0;
            if (job.retryAppId) {
              const app = await delivery.platform(`/${job.slug}`, appCtxId);
              if (!app.can_manage || app.id !== job.retryAppId || app.current_version !== 0) throw new Error("\u5E94\u7528\u5DF2\u53D8\u5316\uFF0C\u8BF7\u5237\u65B0\u540E\u91CD\u65B0\u90E8\u7F72");
              existingMounts = app.storage_mounts ?? [];
            }
          }
          await delivery.submit(job, root, candidate, abort, { dockerfileOnly: true, resourceReview: { contextId: appCtxId, existingMounts } });
          budget.markSubmitted();
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          const detail = await worker({ action: "redact_feedback", root, text: message.slice(0, 2e3) }, abort);
          const duplicateError = validationErrors.includes(detail);
          consecutiveValidationErrors = validationErrors.at(-1) === detail ? consecutiveValidationErrors + 1 : 1;
          validationErrors.push(detail);
          job.analysisFailure = detail;
          let referencedDrafts = [];
          if (Array.isArray(candidate?.changes) && candidate.changes.length) {
            try {
              const drafts = JSON.parse(readFileSync3(join6(root, "draft_files.json"), "utf8"));
              referencedDrafts = candidate.changes.map((change) => change?.id ? drafts[change.id] : change?.path ? Object.values(drafts).findLast((draft) => draft.path === change.path) : void 0);
            } catch {
            }
          }
          const rejected = candidate ? fingerprint({ proposal: candidate, referencedDrafts, reason: detail }) : void 0;
          validationStopped = rejected !== void 0 && rejectedProposals.has(rejected) || consecutiveValidationErrors >= MAX_REPEATED_VALIDATION_ERRORS || validationErrors.length >= MAX_VALIDATION_FAILURES;
          if (rejected) rejectedProposals.add(rejected);
          if (!duplicateError) job.events.push(`\u63D0\u6848\u6821\u9A8C\u672A\u901A\u8FC7\uFF1A${detail}`);
          delivery.core.emit("change");
          if (validationStopped) cancel();
          throw new Error(detail);
        }
        const questions = analysisQuestions(job.proposal);
        return questions.length ? `\u65B9\u6848\u5DF2\u4FDD\u5B58\uFF0C\u7B49\u5F85\u7528\u6237\u56DE\u590D\u3002\u8BF7\u5728\u5F53\u524D\u5BF9\u8BDD\u4E2D\u5217\u51FA\u5F85\u786E\u8BA4\u7684\u95EE\u9898\u4E0E\u53EF\u9009\u65B9\u6848\uFF0C\u518D\u7ED3\u675F\u672C\u8F6E\uFF1A
${questions.join("\n")}` : "\u65B9\u6848\u5DF2\u901A\u8FC7\u6821\u9A8C\u5E76\u4FDD\u5B58\u3002\u8BF7\u5411\u7528\u6237\u8BF4\u660E\u5173\u952E\u6539\u9020\u548C\u5F85\u586B\u9879\u3002OPC \u968F\u540E\u751F\u6210\u4EA4\u4ED8\u5305\uFF0C\u5B9E\u9645\u51C6\u5907\u7ED3\u679C\u4EE5\u4EFB\u52A1\u72B6\u6001\u4E3A\u51C6\u3002";
      } finally {
        submitting = false;
      }
    }
    register(defineTool2({
      name: "opc_delivery_submit",
      description: "\u76F4\u63A5\u63D0\u4EA4\u5C0F\u578B\u5B8C\u6574\u63D0\u6848\u3002\u7ED3\u6784\u5316\u53C2\u6570\u5305\u542B\u5B8C\u6574 contract\uFF0C\u6570\u636E\u8BA1\u5212\u653E\u5728 contract.data_plan\u3002\u5927\u578B\u63D0\u6848\u8BF7\u8C03\u7528 opc_delivery_submit_draft\u3002",
      parameters: proposalParameters(port, portLocked, updating),
      output,
      execute: (args) => submitProposal(args)
    }));
    register(defineTool2({
      name: "opc_delivery_submit_draft",
      description: "\u63D0\u4EA4\u5F53\u524D\u4EFB\u52A1\u4E2D\u7531 opc_delivery_draft \u4FDD\u5B58\u7684\u8349\u7A3F\u3002\u7CFB\u7EDF\u81EA\u52A8\u8BFB\u53D6\u672C\u8F6E\u8349\u7A3F\u3002" + (updating ? "\u4EC5\u5F53\u4F60\u5DF2\u9A8C\u8BC1\u4E0E\u7EBF\u4E0A\u7248\u672C\u517C\u5BB9\u65F6\uFF0C\u7528 inherit \u6307\u5B9A\u7701\u7565\u5E76\u6CBF\u7528\u7684\u5B57\u6BB5\u3002" : ""),
      parameters: { ...updating ? { inherit: { type: "array", items: { type: "string", enum: ["configs", "apis", "pages"] } } } : {} },
      output,
      execute: (args) => submitProposal({}, true, args.inherit)
    }));
    const fallbackAgentOptions = selection ? { provider: selection.provider, model: selection.model, reasoningEffort: selection.reasoningEffort } : void 0;
    live.followupPrompt = void 0;
    live.round = round;
    let analysis;
    try {
      live.registerRound?.(round);
      analysis = await openSession(job, live, { agentOptions, signal: abort }, root, fallbackAgentOptions);
      if (!(analysis.agent.model?.current() ?? analysis.agent.session?.requestHeader?.()?.config) && fallbackAgentOptions) {
        analysis.agent.model?.select(fallbackAgentOptions);
      }
    } catch (error) {
      if (live.round === round) {
        live.round = void 0;
        live.clearRound?.();
      }
      if (!live.handle) sessions.delete(job.id);
      sessionReady.resolve(false);
      throw error;
    }
    const turnOutcome = {};
    const getTurnOutcome = () => ({ ...turnOutcome });
    const injectNudge = (nudge) => {
      scheduleAnalysisInject(
        () => !abort.aborted && job.status === "analyzing" && !assessment,
        () => {
          analysis.agent.inject({
            id: randomUUID5(),
            role: "user",
            source: { kind: "opc-app-delivery", form: "notice", summary: nudge.summary },
            content: [{ type: "text", text: nudge.message }]
          });
        }
      );
    };
    const stopObserving = ctx.on("session/event", (session, event) => {
      if (session !== analysis.agent.session) return;
      if (event.type === "tool/call" && job.status === "analyzing" && !assessment) {
        const toolName = typeof event.data?.name === "string" ? event.data.name : "";
        const nudge = budget.onUnexpectedToolCall(toolName);
        if (nudge) injectNudge(nudge);
        return;
      }
      if (event.type === "step/end" && job.status === "analyzing" && !assessment) {
        const nudge = budget.onStep();
        if (nudge) injectNudge(nudge);
        return;
      }
      if (event.type !== "turn/end") return;
      const reason = event.data.reason;
      turnOutcome.failure = reason.kind === "error" ? reason.error : void 0;
      turnOutcome.truncated = reason.kind === "max-tokens";
      turnOutcome.stopped = reason.kind === "aborted" && reason.reason.kind === "user";
    });
    const cancel = () => {
      analysis.agent.cancel({ kind: "user" }, job.keepCurrentSession ? { keepInbox: true } : void 0);
    };
    const onAbort = () => {
      sessionReady.resolve(false);
      cancel();
      wakeReply?.();
    };
    abort.addEventListener("abort", onAbort, { once: true });
    const send = (text3) => {
      analysis.agent.followup({
        id: randomUUID5(),
        role: "user",
        source: { kind: "user" },
        content: [{
          type: "text",
          text: text3
        }]
      });
    };
    try {
      abort.throwIfAborted();
      setDeadline(ANALYSIS_TIMEOUT_MS);
      const session = analysis.agent.session;
      const selectedModel = analysis.agent.model?.current() ?? session.requestHeader?.()?.config ?? selection;
      if (selectedModel) {
        const { provider, model, reasoningEffort } = selectedModel;
        job.modelSelection = { provider, model, ...reasoningEffort === void 0 ? {} : { reasoningEffort } };
      }
      const titles = ctx.get("sessionTitle");
      if (!job.keepCurrentSession && titles && titles.get(session)?.source.kind !== "user") {
        titles.rename(session, `\u90E8\u7F72${job.name}`);
      }
      const previous = !assessment && (job.published || job.upgrade) ? await delivery.platform("/" + job.slug, appCtxId).catch(() => void 0) : void 0;
      const runtimeLogs = !assessment && job.published && (!hasDeploymentLog || needsFallbackRuntimeLogs(job.failureContext)) ? await delivery.platform("/" + job.slug + "/logs", appCtxId).catch(() => void 0) : void 0;
      if (!assessment && (isRepair || job.published && (previous?.error_message || previous?.build_log || runtimeLogs?.runtime_logs))) {
        const mergedFailure = mergeFailureContext({
          currentFailure: job.failureContext,
          errorMessage: !hasDeploymentLog ? previous?.error_message : void 0,
          buildLog: !hasDeploymentLog ? previous?.build_log : void 0,
          runtimeLogs: runtimeLogs?.runtime_logs
        });
        if (mergedFailure) {
          job.failureContext = await worker({ action: "redact_feedback", root, text: mergedFailure }, abort);
        }
      }
      const deployedBaseline = job.upgrade && previous ? {
        current_version: previous.current_version,
        container_port: previous.container_port,
        language: previous.language,
        runtime_version: previous.runtime_version,
        storage_mounts: Array.isArray(previous.storage_mounts) ? previous.storage_mounts.map((m) => ({
          id: m.id,
          kind: m.kind,
          container_path: m.container_path,
          resource_id: m.resource_id,
          seed_subpath: m.seed_subpath,
          description: m.description
        })) : [],
        resource_ids: Array.isArray(previous.resource_ids) ? previous.resource_ids : [],
        config_keys: Array.isArray(previous.app_config) ? previous.app_config.map((c) => ({
          key: c.key,
          has_value: Boolean(c.has_value || c.value || c.resource_id),
          resource_id: c.resource_id || void 0
        })) : []
      } : void 0;
      abort.throwIfAborted();
      const waitingForReply = !assessment && job.status === "review" && analysisQuestions(job.proposal).length > 0;
      const draft = !assessment && Boolean(job.analysisFailure || job.proposal || job.events.includes("\u{1F504} \u6B63\u5728\u7EE7\u7EED\u51C6\u5907\u5E94\u7528")) ? await worker({ action: "proposal_draft_status", root, draft_revision: job.revisionCount ?? 0 }, abort).catch(() => void 0) : void 0;
      abort.throwIfAborted();
      const taskContext = JSON.stringify(assessment ? {
        name: job.name,
        slug: job.slug,
        request_id: job.requestId,
        assessment_phase: assessment.phase,
        task: taskInstruction,
        contract: {
          verification: { targets: job.proposal?.contract?.verification?.targets ?? [] },
          data_plan: { strategy: job.proposal?.contract?.data_plan?.strategy }
        }
      } : {
        name: job.name,
        description: job.description ?? "",
        slug: job.slug,
        base_url: job.url,
        container_port: port,
        port_policy: portLocked ? "locked" : "prefer_app_default_else_opc_default",
        default_container_port: port,
        upgrade: Boolean(job.upgrade),
        deployed_baseline: deployedBaseline,
        instructions: portInstructions + repairInstructions,
        user_answers: job.feedbackHistory || feedback,
        previous_validation_failure: job.analysisFailure ?? "",
        draft_sections: draft?.available ? draft.sections : void 0,
        draft_file_changes: draftFileChanges,
        analysis_mode: isRepair ? "repair" : "analysis",
        existing_deployment: Boolean(job.upgrade || job.published),
        previous_plan: prevPlan,
        previous_plan_available: Boolean(job.proposal),
        failed_snapshot: job.failedSnapshot,
        failure_log: job.failureContext ?? "",
        deployment_log: hasDeploymentLog ? "\u5148\u8C03\u7528 opc_delivery_inspect\uFF0Caction=read_failed\uFF0Cpath=@deployment/logs\uFF0C\u8BFB\u53D6\u672C\u6B21\u6784\u5EFA\u3001\u90E8\u7F72\u4E0E\u542F\u52A8\u65E5\u5FD7\u3002\u7528\u8FD4\u56DE\u7684 next_start \u7EE7\u7EED\u8BFB\u53D6\uFF0C\u76F4\u5230\u5B9A\u4F4D\u62A5\u9519\u548C\u6839\u56E0\u3002" : void 0,
        task: waitingForReply ? "\u8BF7\u7ED3\u5408 previous_plan \u4E2D\u7684\u5F85\u786E\u8BA4\u4E8B\u9879\u5904\u7406\u63A5\u4E0B\u6765\u6536\u5230\u7684\u7528\u6237\u56DE\u590D\u3002" : taskInstruction
      });
      analysis.agent.inject({
        id: randomUUID5(),
        role: "user",
        source: { kind: "opc-app-delivery", form: "notice", summary: "OPC \u5E94\u7528\u6539\u9020\u4EFB\u52A1\u5DF2\u8F7D\u5165" },
        content: [{ type: "text", text: taskContext }]
      });
      const pendingQuestions = waitingForReply ? analysisQuestions(job.proposal) : [];
      if (pendingQuestions.length > 0) {
        analysis.agent.inject({
          id: randomUUID5(),
          role: "user",
          source: { kind: "opc-app-delivery", form: "notice", summary: `\u7B49\u5F85\u786E\u8BA4\u7684\u95EE\u9898\uFF1A${pendingQuestions.join("\uFF1B")}` },
          content: [{ type: "text", text: pendingQuestions.map((q, i) => `${i + 1}. ${q}`).join("\n") }]
        });
      }
      await onSessionReady(String(analysis.agent.session.id));
      sessionReady.resolve(true);
      let prompt = taskInstruction;
      for (let attempt = 0; ; attempt++) {
        turnOutcome.failure = void 0;
        turnOutcome.truncated = false;
        turnOutcome.stopped = false;
        const repliesBeforeTurn = replyCount;
        let errorMessage = "";
        try {
          if (job.status === "review") {
            if (!analysisQuestions(job.proposal).length) return;
            setDeadline(REPLY_TIMEOUT_MS);
            if (!abort.aborted) await new Promise((resolve2) => {
              wakeReply = resolve2;
            });
            wakeReply = void 0;
            signal.throwIfAborted();
            if (abort.aborted && replyCount === repliesBeforeTurn) return;
            abort.throwIfAborted();
            if (job.status === "review" && !analysisQuestions(job.proposal).length) return;
            setDeadline(budget.resetWindow());
          } else {
            abort.throwIfAborted();
            if (!fromChat || attempt > 0) send(prompt);
          }
          await analysis.agent.whenIdle();
          if (assessment?.result) return;
        } catch (err) {
          if (signal.aborted || abort.aborted && !validationStopped) throw err;
          errorMessage = err instanceof Error ? err.message : String(err);
        }
        if (job.status === "review") {
          if (!analysisQuestions(job.proposal).length) return;
          attempt = -1;
          continue;
        }
        if (validationStopped) {
          throw new Error(validationErrors.at(-1) ?? "\u6280\u672F\u65B9\u6848\u8FDE\u7EED\u6821\u9A8C\u672A\u901A\u8FC7\uFF0C\u5DF2\u505C\u6B62\u81EA\u52A8\u91CD\u8BD5");
        }
        abort.throwIfAborted();
        const { failure, truncated, stopped } = getTurnOutcome();
        if (stopped) throw new Error("\u5DF2\u505C\u6B62 AI \u5206\u6790\uFF0C\u539F\u6E90\u7801\u548C\u5DF2\u6709\u56DE\u7B54\u5DF2\u4FDD\u7559\u3002");
        if (replyCount !== repliesBeforeTurn) attempt = 0;
        const providerMessage = failure?.message ?? errorMessage;
        const badToolJson = /tool input is invalid JSON/i.test(providerMessage) || failure?.code === "MALFORMED_RESPONSE" && /tool call.*JSON/i.test(providerMessage);
        const invalidOutput = badToolJson || truncated;
        const networkError = /(?:timed?\s*out|timeout|connection\s*reset|ECONNRESET|ETIMEDOUT|fetch failed|network|terminated)/i.test(providerMessage);
        const reason = invalidOutput ? badToolJson ? "\u6A21\u578B\u8FD4\u56DE\u7684\u5DE5\u5177\u53C2\u6570\u4E0D\u662F\u5408\u6CD5 JSON" : "\u6A21\u578B\u8F93\u51FA\u8FBE\u5230\u957F\u5EA6\u4E0A\u9650" : providerMessage ? await worker({ action: "redact_feedback", root, text: providerMessage.slice(0, 2e3) }, abort) : validationErrors.at(-1) || (assessment ? "AI \u5C1A\u672A\u63D0\u4EA4\u9A8C\u6536\u7ED3\u8BBA" : "AI \u5C1A\u672A\u63D0\u4EA4\u5B8C\u6574\u63D0\u6848");
        job.analysisFailure = reason;
        if (providerMessage && !invalidOutput && !networkError) throw new Error(reason);
        if (attempt === 2) {
          if (/(?:timed?\s*out|timeout|AI.*超时)/i.test(reason)) {
            throw new Error("AI \u670D\u52A1\u8BF7\u6C42\u8D85\u65F6\u3002\u5DF2\u4FDD\u7559\u5F53\u524D\u8349\u7A3F\uFF0C\u53EF\u4EE5\u7EE7\u7EED\u51C6\u5907\u6216\u5207\u6362\u6A21\u578B\u3002");
          }
          if (/(?:connection\s*error|connection\s*reset|connect\s*timeout|ECONNRESET|ETIMEDOUT|fetch failed)/i.test(reason)) {
            throw new Error("AI \u670D\u52A1\u8FDE\u63A5\u4E2D\u65AD\uFF0C\u539F\u6E90\u7801\u548C\u5DF2\u6709\u56DE\u7B54\u5DF2\u4FDD\u7559\u3002\u8BF7\u68C0\u67E5\u6A21\u578B\u8FDE\u63A5\u540E\u91CD\u65B0\u5206\u6790\u3002");
          }
          throw new Error(reason);
        }
        job.events.push(invalidOutput ? `\u{1F504} ${reason}\uFF0C\u6B63\u5728\u7EE7\u7EED\u63D0\u4EA4\u5DF2\u4FDD\u5B58\u7684\u63D0\u6848\uFF08${attempt + 1}/2\uFF09` : networkError ? `\u{1F504} AI \u670D\u52A1\u6682\u65F6\u4E2D\u65AD\uFF0C\u6B63\u5728\u7EE7\u7EED\u51C6\u5907\uFF08${attempt + 1}/2\uFF09` : `\u{1F504} \u6B63\u5728\u4FEE\u6B63\u5E94\u7528\u51C6\u5907\u68C0\u67E5\uFF08${attempt + 1}/2\uFF09`);
        delivery.core.emit("change");
        prompt = invalidOutput && !assessment ? `${reason}\u3002\u7528 opc_delivery_draft \u7684 status \u67E5\u770B\u5DF2\u4FDD\u5B58\u7684\u5B57\u6BB5\u548C\u4E0B\u4E00\u6BB5\u7F16\u53F7\uFF0C\u8865\u9F50\u540E\u8C03\u7528 opc_delivery_submit_draft\u3002\u82E5\u7EE7\u7EED\u53D7\u9650\uFF0C\u51CF\u5C11\u6BCF\u6BB5\u5185\u5BB9\u3002` : !assessment && !job.proposal ? `\u7528 opc_delivery_draft \u7684 status \u786E\u8BA4\u5DF2\u6709\u5185\u5BB9\u3002\u6CBF\u7528\u5DF2\u4FDD\u5B58\u7684\u6BB5\uFF0C\u53EA\u8865\u53CD\u9988\u6307\u51FA\u7684\u95EE\u9898\u3002\u63D0\u4EA4\u8349\u7A3F\u7528 opc_delivery_submit_draft\uFF0C\u5C0F\u578B\u5B8C\u6574\u63D0\u6848\u53EF\u76F4\u63A5\u63D0\u4EA4\uFF1A${reason}` : `\u5148\u7528 read_current_proposal \u8BFB\u53D6\u5DF2\u63A5\u53D7\u7684\u76F8\u5173\u5B57\u6BB5\u5E76\u4FDD\u7559\u5B8C\u6574\u65B9\u6848\uFF0C\u6309\u4EE5\u4E0B\u53CD\u9988\u53EA\u4FEE\u6B63\u9700\u8981\u6539\u52A8\u7684\u5B57\u6BB5\u3002\u9700\u8981\u8865\u8BC1\u636E\u65F6\u53EA\u91CD\u8BFB\u5BF9\u5E94\u4F4D\u7F6E\uFF1A${reason}`;
      }
    } finally {
      sessionReady.resolve(false);
      clearTimeout(deadline);
      stopObserving();
      abort.removeEventListener("abort", onAbort);
      if (live.round === round) {
        live.round = void 0;
        live.clearRound?.();
      }
      if (job.keepCurrentSession) {
        sessions.delete(job.id);
        await analysis.dispose();
      }
    }
  };
  ctx.effect(() => async () => {
    delivery.analyze = void 0;
    delivery.validateSessionReuse = void 0;
    delivery.validateModelAvailability = void 0;
    await Promise.allSettled([...sessions.values()].map((session) => session.handle?.dispose()));
    sessions.clear();
  });
}

// src/host/enterprise-prompt.ts
function shortText(raw, max = 40) {
  if (typeof raw !== "string") return "";
  const clean = raw.replace(/\s+/gu, " ").trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}\u2026` : clean;
}
var EnterprisePromptCache = class {
  constructor(core) {
    this.core = core;
    core.auth.on("change", () => {
      if (!core.auth.state.signedIn || !core.auth.contexts.current) {
        this.clear();
        return;
      }
      if (this.#epoch !== core.auth.contexts.epoch) {
        this.clear();
        void this.warm();
      }
    });
    if (core.auth.state.signedIn && core.auth.contexts.current) {
      void this.warm();
    }
  }
  core;
  #epoch = -1;
  #mcpItems = [];
  #mcpTotal = 0;
  #kbItems = [];
  #kbTotal = 0;
  #loading;
  clear() {
    this.#epoch = -1;
    this.#mcpItems = [];
    this.#mcpTotal = 0;
    this.#kbItems = [];
    this.#kbTotal = 0;
  }
  warm() {
    if (!this.core.auth.state.signedIn || !this.core.auth.contexts.current) return Promise.resolve();
    const targetEpoch = this.core.auth.contexts.epoch;
    if (this.#epoch === targetEpoch && this.#loading) return this.#loading;
    this.#epoch = targetEpoch;
    this.#loading = this.load(targetEpoch).finally(() => {
      if (this.#epoch === targetEpoch) this.#loading = void 0;
    });
    return this.#loading;
  }
  async refreshNow() {
    this.#epoch = -1;
    await this.warm();
  }
  async load(targetEpoch) {
    const captured = this.core.auth.contexts.current;
    if (!captured) return;
    const spaceNames = new Map((captured.spacesDetail ?? []).map((item) => [item.id, item.name]));
    const [mcpResult, kbResult] = await Promise.allSettled([
      this.core.listMcpServices(),
      this.core.catalog("knowledge-bases")
    ]);
    if (this.core.auth.contexts.epoch !== targetEpoch || !this.core.auth.state.signedIn) return;
    if (mcpResult.status === "fulfilled") {
      const rows = mcpResult.value.data?.services ?? [];
      this.#mcpTotal = rows.length;
      this.#mcpItems = rows.slice(0, 20).map((svc) => {
        const tid = typeof svc.tenant_id === "string" ? svc.tenant_id : "";
        const space = typeof svc.tenant_name === "string" && svc.tenant_name.trim() || spaceNames.get(tid) || tid;
        const name2 = typeof svc.name === "string" && svc.name.trim() || String(svc.service_id ?? "");
        const summary = typeof svc.description === "string" && svc.description.trim() ? svc.description : svc.usage_instructions;
        return { name: name2, space, description: shortText(summary, 80) };
      });
    }
    if (kbResult.status === "fulfilled") {
      const items = kbResult.value;
      this.#kbTotal = items.length;
      this.#kbItems = items.slice(0, 20).map((item) => ({
        name: item.name,
        space: item.tenant_name || spaceNames.get(item.tenant_id) || item.tenant_id
      }));
    }
  }
  render() {
    const current = this.core.auth.contexts.current;
    if (!this.core.auth.state.signedIn || !current) return "";
    if (this.#epoch !== this.core.auth.contexts.epoch && !this.#loading) {
      void this.warm();
    }
    const userLabel = current.displayName || current.email || current.wecomId || current.subject;
    const lines = [
      `\u5F53\u524D\u5DF2\u767B\u5F55 OPC \u4F01\u4E1A\u5E73\u53F0\uFF08\u7528\u6237\uFF1A${userLabel}\uFF09\u3002`,
      "\u5F53\u7528\u6237\u7684\u95EE\u9898\u6D89\u53CA\u516C\u53F8\u5185\u90E8\u5236\u5EA6\u3001\u6587\u6863\u3001\u9700\u6C42\u3001\u9879\u76EE\u3001\u5BA1\u6279\u6216\u4E1A\u52A1\u6570\u636E\u65F6\uFF0C\u5373\u4F7F\u7528\u6237\u6CA1\u6709\u4F7F\u7528 @ \u5F15\u7528\uFF0C\u4E5F\u8BF7\u4E3B\u52A8\u4F18\u5148\u8C03\u7528 opc_knowledge_* \u6216 opc_mcp_* \u5DE5\u5177\u67E5\u8BC1\uFF0C\u4E0D\u8981\u76F4\u63A5\u56DE\u7B54\u201C\u65E0\u6CD5\u8BBF\u95EE\u4F01\u4E1A\u7CFB\u7EDF\u201D\u3002",
      "\u77E5\u8BC6\u5E93\u68C0\u7D22\u65E0\u7ED3\u679C\u65F6\u6700\u591A\u66F4\u6362 1\uFF5E2 \u7EC4\u5173\u952E\u8BCD\uFF0C\u4E25\u7981\u5728\u4EE3\u7801\u4E2D sleep \u7B49\u5F85\u6216\u5B9A\u65F6\u5FAA\u73AF\u91CD\u8BD5\u3002",
      "\u5F15\u7528\u4F01\u4E1A\u77E5\u8BC6\u5E93\u6587\u6863\u4F5C\u4E3A\u53C2\u8003\u65F6\uFF0C\u82E5\u5DE5\u5177\u8FD4\u56DE\u5305\u542B reference_url\uFF0C\u8BF7\u539F\u6837\u4F7F\u7528\u8BE5 reference_url \u8F93\u51FA\u53EF\u70B9\u51FB\u7684 Markdown \u94FE\u63A5 [\u6587\u6863\u6807\u9898](reference_url)\uFF0C\u4E0D\u8981\u81EA\u884C\u7F16\u9020\u94FE\u63A5\u3002"
    ];
    if (this.#mcpTotal > 0) {
      const summary = this.#mcpItems.map((item) => item.description ? `${item.name}\uFF08${item.space}\uFF1A${item.description}\uFF09` : `${item.name}\uFF08${item.space}\uFF09`).join("\uFF1B");
      const suffix = this.#mcpTotal > this.#mcpItems.length ? ` \u7B49\uFF08\u5171 ${this.#mcpTotal} \u4E2A\uFF0C\u5B8C\u6574\u6E05\u5355\u53EF\u8C03 opc_mcp_list_services\uFF09` : "";
      lines.push(`\u53EF\u7528\u4F01\u4E1A MCP \u670D\u52A1\uFF1A${summary}${suffix}\u3002`);
    }
    if (this.#kbTotal > 0) {
      const summary = this.#kbItems.map((item) => `${item.name}\uFF08${item.space}\uFF09`).join("\uFF1B");
      const suffix = this.#kbTotal > this.#kbItems.length ? ` \u7B49\uFF08\u5171 ${this.#kbTotal} \u4E2A\uFF0C\u5B8C\u6574\u6E05\u5355\u53EF\u8C03 opc_knowledge_list_bases\uFF09` : "";
      lines.push(`\u53EF\u7528\u4F01\u4E1A\u77E5\u8BC6\u5E93\uFF1A${summary}${suffix}\u3002`);
    }
    return lines.join("\n");
  }
};
function attachEnterprisePrompt(ctx, core) {
  const cache = new EnterprisePromptCache(core);
  ctx.systemPrompt.context({
    name: "opc-enterprise-capabilities",
    order: 500,
    interpolate: false,
    text: () => cache.render()
  });
}

// src/host/llm-provider.ts
import {
  attributionHeaders,
  contentHasImage,
  LlmAdapter,
  LlmError,
  offloadedImageText,
  projectImagesForTextModel,
  projectOffloadedImages,
  ReasoningEffortId as ReasoningEffortId2
} from "@deepseek-ai/dsh-llm";
var BENLAI_PROVIDER_ID = "opc-benlai-ai";
var DEFAULT_BENLAI_PROVIDER_NAME = "\u672C\u6765 AI";
var DEFAULT_LITELLM_PUBLIC_URL = "https://opc-litellm.benlai.com";
var MINIMAX_FLASH_REASONING = {
  efforts: [
    { id: ReasoningEffortId2("low"), name: "Low" },
    { id: ReasoningEffortId2("medium"), name: "Medium" },
    { id: ReasoningEffortId2("high"), name: "High" },
    { id: ReasoningEffortId2("xhigh"), name: "Extra High" },
    { id: ReasoningEffortId2("max"), name: "Max" }
  ]
};
function normalizeBaseUrl(raw) {
  return raw.replace(/\/+$/, "");
}
function extractText(blocks) {
  const parts = [];
  for (const block of blocks) {
    if (block.type === "text") parts.push(block.text);
  }
  return parts.join("\n");
}
async function serializeMessages(options, supportsVision, attachments) {
  const messages = supportsVision ? projectOffloadedImages(options.messages, (ref) => offloadedImageText(ref)) : projectImagesForTextModel(options.messages);
  const images = /* @__PURE__ */ new Map();
  const readImage = async (ref) => {
    const cached = images.get(ref.attachmentId);
    if (cached) return cached;
    if (!attachments) throw new LlmError("\u672C\u6765 AI \u65E0\u6CD5\u8BFB\u53D6\u56FE\u7247\u9644\u4EF6\uFF1A\u9644\u4EF6\u670D\u52A1\u4E0D\u53EF\u7528", "UNSUPPORTED_CONTENT");
    const stored = await attachments.readImage(ref, options.signal);
    const part = {
      type: "image_url",
      image_url: { url: `data:${stored.ref.mediaType};base64,${Buffer.from(stored.data).toString("base64")}` }
    };
    images.set(ref.attachmentId, part);
    return part;
  };
  const out = [];
  let toolImages = [];
  const flushToolImages = () => {
    if (toolImages.length === 0) return;
    out.push({ role: "user", content: toolImages });
    toolImages = [];
  };
  if (typeof options.system === "string" && options.system.length > 0) {
    out.push({ role: "system", content: options.system });
  }
  for (const msg of messages) {
    if (msg.role !== "tool") flushToolImages();
    if (msg.role === "system" || msg.role === "developer") {
      const content = extractText(msg.content);
      if (content.length > 0) out.push({ role: "system", content });
      continue;
    }
    if (msg.role === "user") {
      if (!contentHasImage(msg.content)) {
        out.push({ role: "user", content: extractText(msg.content) });
        continue;
      }
      const content = [];
      for (const item of msg.content) {
        if (item.type === "text" && item.text.length > 0) content.push({ type: "text", text: item.text });
        if (item.type === "image") content.push(await readImage(item.attachment));
      }
      out.push({ role: "user", content });
      continue;
    }
    if (msg.role === "tool") {
      out.push({
        role: "tool",
        tool_call_id: msg.toolCallId,
        content: extractText(msg.content)
      });
      if (contentHasImage(msg.content)) {
        toolImages.push({ type: "text", text: `Images from tool result ${msg.toolCallId}:` });
        for (const item of msg.content) {
          if (item.type === "image") toolImages.push(await readImage(item.attachment));
        }
      }
      continue;
    }
    if (msg.role === "assistant") {
      const text3 = extractText(msg.content);
      const toolCalls = [];
      for (const block of msg.content) {
        if (block.type === "tool-call") {
          toolCalls.push({
            id: block.id,
            type: "function",
            function: { name: block.name, arguments: block.arguments }
          });
        }
      }
      const entry = {
        role: "assistant",
        content: text3.length > 0 ? text3 : toolCalls.length > 0 ? null : ""
      };
      if (toolCalls.length > 0) entry.tool_calls = toolCalls;
      out.push(entry);
    }
  }
  flushToolImages();
  return out;
}
function reasoningInfo(entry) {
  return entry?.model_name?.trim().toLowerCase() === "minimax/minimax-m3.1-flash" && entry.supports_reasoning !== false ? MINIMAX_FLASH_REASONING : void 0;
}
function mapHttpError(status, body) {
  const detail = body.trim().slice(0, 300) || `HTTP ${status}`;
  if (status === 401 || status === 403) {
    return new LlmError(`\u672C\u6765 AI \u9274\u6743\u5931\u8D25\uFF1A${detail}`, "AUTH", { status });
  }
  if (status === 429) {
    return new LlmError(`\u672C\u6765 AI \u8BF7\u6C42\u9891\u7387\u53D7\u9650\uFF1A${detail}`, "RATE_LIMIT", { status });
  }
  if (status === 400 || status === 422) {
    return new LlmError(`\u672C\u6765 AI \u8BF7\u6C42\u53C2\u6570\u9519\u8BEF\uFF1A${detail}`, "INVALID_REQUEST", { status });
  }
  return new LlmError(`\u672C\u6765 AI \u670D\u52A1\u5F02\u5E38\uFF1A${detail}`, `HTTP_${status}`, { status });
}
function resolveDirectEndpoint(rawBaseUrl, fallbackPublicUrl) {
  const base = normalizeBaseUrl(rawBaseUrl?.trim() || "");
  if (base) {
    return base.endsWith("/chat/completions") ? base : `${base}/chat/completions`;
  }
  const pub = normalizeBaseUrl(fallbackPublicUrl || DEFAULT_LITELLM_PUBLIC_URL);
  return pub.endsWith("/v1") ? `${pub}/chat/completions` : `${pub}/v1/chat/completions`;
}
function matchesLiteLLMGateway(endpoint, publicUrl) {
  const target = URL.parse(endpoint);
  const gateway = URL.parse(publicUrl);
  if (!target || !gateway || target.origin !== gateway.origin) return false;
  const basePath = normalizeBaseUrl(gateway.pathname);
  return target.pathname === basePath || target.pathname.startsWith(`${basePath}/`);
}
var BenlaiLlmAdapter = class extends LlmAdapter {
  constructor(client) {
    super();
    this.client = client;
  }
  client;
  providerName = DEFAULT_BENLAI_PROVIDER_NAME;
  defaultPublicUrl = DEFAULT_LITELLM_PUBLIC_URL;
  catalog = [];
  wecomId = "";
  keyExpiresAtMs = 0;
  providerInfo(provider) {
    return { id: provider, name: this.providerName };
  }
  async listModels(provider) {
    return this.catalog.map((entry) => ({
      provider,
      id: entry.id,
      name: entry.name || entry.id,
      inputModalities: entry.supports_vision ? ["text", "image"] : ["text"]
    }));
  }
  async resolveModel(provider, model) {
    const entry = this.catalog.find((item) => item.id === model);
    const reasoning = reasoningInfo(entry);
    return {
      provider,
      id: model,
      name: entry?.name || model,
      ...entry?.context_window && entry.context_window > 0 ? { context: { contextWindow: entry.context_window } } : {},
      inputModalities: entry?.supports_vision ? ["text", "image"] : ["text"],
      ...reasoning ? { reasoning } : {}
    };
  }
  clearModels() {
    this.catalog = [];
    this.wecomId = "";
    this.keyExpiresAtMs = 0;
    this.providerName = DEFAULT_BENLAI_PROVIDER_NAME;
    this.defaultPublicUrl = this.client.defaultLiteLLMUrl?.()?.trim() || DEFAULT_LITELLM_PUBLIC_URL;
  }
  getDefaultModel() {
    if (this.catalog.length === 0) return void 0;
    const preferred = this.catalog.find((item) => item.is_default === true) ?? this.catalog[0];
    return preferred?.id ? { provider: BENLAI_PROVIDER_ID, model: preferred.id } : void 0;
  }
  async refreshModels(signal) {
    const token = await this.client.token();
    const base = normalizeBaseUrl(this.client.baseUrl());
    const response = await fetch(`${base}/integration/v1/llm/models`, {
      method: "GET",
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
        "X-OPC-App": "workopc",
        "x-from": "workopc",
        ...attributionHeaders()
      },
      signal
    });
    if (!response.ok) {
      throw mapHttpError(response.status, await response.text().catch(() => ""));
    }
    const payload = await response.json();
    this.wecomId = typeof payload.wecom_id === "string" ? payload.wecom_id.trim() : "";
    this.keyExpiresAtMs = typeof payload.key_expires_at === "string" && payload.key_expires_at.trim() ? Date.parse(payload.key_expires_at.trim()) || 0 : 0;
    this.providerName = typeof payload.provider_name === "string" && payload.provider_name.trim() ? payload.provider_name.trim() : DEFAULT_BENLAI_PROVIDER_NAME;
    this.defaultPublicUrl = typeof payload.default_public_url === "string" && payload.default_public_url.trim() ? normalizeBaseUrl(payload.default_public_url.trim()) : this.client.defaultLiteLLMUrl?.()?.trim() || DEFAULT_LITELLM_PUBLIC_URL;
    this.catalog = payload.configured === false || !Array.isArray(payload.models) ? [] : payload.models.filter((item) => Boolean(item && typeof item.id === "string" && item.id.trim()));
    return this.catalog.length;
  }
  async *stream(options) {
    const isCredentialNearExpiry = this.keyExpiresAtMs > 0 && Date.now() >= this.keyExpiresAtMs - 6e4;
    let entry = isCredentialNearExpiry ? void 0 : this.catalog.find((item) => item.id === options.model || item.model_name === options.model);
    if (!entry) {
      await this.refreshModels(options.signal);
      entry = this.catalog.find((item) => item.id === options.model || item.model_name === options.model);
    }
    if (!entry || !entry.api_key?.trim()) {
      throw new LlmError(`\u672C\u6765 AI \u6A21\u578B\u672A\u914D\u7F6E\u6216\u5DF2\u65E0\u6743\u9650\uFF1A${options.model}`, "AUTH", { status: 403 });
    }
    const effort = options.reasoningEffort;
    if (effort !== void 0 && !reasoningInfo(entry)?.efforts.some((level) => level.id === effort)) {
      throw new LlmError(`\u672C\u6765 AI \u6A21\u578B ${options.model} \u4E0D\u652F\u6301\u63A8\u7406\u6863\u4F4D ${effort}`, "UNSUPPORTED_REASONING_EFFORT");
    }
    const messages = await serializeMessages(options, entry.supports_vision === true, this.client.attachments?.());
    const resolvedUserId = this.client.userId?.()?.trim() || this.wecomId;
    const buildRequestBody = (target) => {
      const metadata = { team_id: "workopc" };
      const body = {
        model: target.model_name?.trim() || target.id,
        messages,
        stream: true,
        stream_options: { include_usage: true }
      };
      if (effort !== void 0) body.reasoning_effort = effort;
      if (resolvedUserId) {
        body.user = resolvedUserId;
        metadata.user_id = resolvedUserId;
      }
      body.metadata = metadata;
      if (options.tools && options.tools.length > 0) {
        body.tools = options.tools.map((tool) => ({
          type: "function",
          function: {
            name: tool.name,
            description: tool.description,
            parameters: tool.parameters
          }
        }));
      }
      if (typeof options.temperature === "number") body.temperature = options.temperature;
      if (typeof options.maxTokens === "number") body.max_tokens = options.maxTokens;
      if (options.stop && options.stop.length > 0) body.stop = options.stop;
      return body;
    };
    const sendDirect = (target) => {
      const endpoint = resolveDirectEndpoint(target.base_url, this.defaultPublicUrl);
      const headers = {
        Authorization: `Bearer ${target.api_key?.trim() ?? ""}`,
        "Content-Type": "application/json",
        Accept: "text/event-stream",
        "X-OPC-App": "workopc",
        "x-from": "workopc",
        "x-team-id": "workopc",
        "x-litellm-customer-team-id": "workopc",
        ...attributionHeaders()
      };
      if (this.client.hostClientName === "WorkOPC" && matchesLiteLLMGateway(endpoint, this.defaultPublicUrl)) {
        headers["x-litellm-tags"] = "workopc";
      }
      if (resolvedUserId) {
        headers["x-user-id"] = resolvedUserId;
        headers["x-litellm-customer-member-id"] = resolvedUserId;
      }
      return fetch(endpoint, {
        method: "POST",
        headers,
        body: JSON.stringify(buildRequestBody(target)),
        signal: options.signal
      });
    };
    let response = await sendDirect(entry);
    if (response.status === 401 || response.status === 403) {
      await response.text().catch(() => "");
      await this.refreshModels(options.signal);
      const refreshed = this.catalog.find((item) => item.id === options.model || item.model_name === options.model);
      if (!refreshed || !refreshed.api_key?.trim()) {
        throw new LlmError(`\u6A21\u578B ${options.model} \u8BBF\u95EE\u88AB\u62D2\u7EDD\u6216\u5DF2\u5BF9 WorkOPC \u505C\u7528`, "AUTH", { status: 403 });
      }
      response = await sendDirect(refreshed);
    }
    if (!response.ok) {
      if (response.status === 403) {
        await response.text().catch(() => "");
        throw new LlmError(`\u6A21\u578B ${options.model} \u8BBF\u95EE\u88AB\u62D2\u7EDD\uFF08403\uFF09\uFF0C\u8BF7\u786E\u8BA4\u5E94\u7528\u6743\u9650`, "AUTH", { status: 403 });
      }
      throw mapHttpError(response.status, await response.text().catch(() => ""));
    }
    if (!response.body) {
      throw new LlmError("\u672C\u6765 AI \u672A\u8FD4\u56DE\u6D41\u5F0F\u54CD\u5E94\u4F53", `HTTP_${response.status}`, { status: response.status });
    }
    let nextBlockIndex = 0;
    let reasoningBlock;
    let textBlock;
    const toolBlocks = /* @__PURE__ */ new Map();
    let finishKind = "stop";
    const closeReasoning = function* () {
      if (!reasoningBlock) return;
      yield { type: "block-end", index: reasoningBlock.index, block: { type: "reasoning", text: reasoningBlock.text } };
      reasoningBlock = void 0;
    };
    const closeText = function* () {
      if (!textBlock) return;
      yield { type: "block-end", index: textBlock.index, block: { type: "text", text: textBlock.text } };
      textBlock = void 0;
    };
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let emittedUsage;
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        let newlineIdx = buffer.indexOf("\n");
        while (newlineIdx !== -1) {
          const line = buffer.slice(0, newlineIdx).trim();
          buffer = buffer.slice(newlineIdx + 1);
          newlineIdx = buffer.indexOf("\n");
          if (!line.startsWith("data:")) continue;
          const data = line.slice(5).trim();
          if (!data || data === "[DONE]") continue;
          let parsed;
          try {
            parsed = JSON.parse(data);
          } catch {
            continue;
          }
          if (parsed.usage) {
            const cached = parsed.usage.prompt_tokens_details?.cached_tokens ?? 0;
            const rawInput = parsed.usage.prompt_tokens ?? 0;
            emittedUsage = {
              inputTokens: Math.max(0, rawInput - cached),
              outputTokens: parsed.usage.completion_tokens ?? 0,
              ...typeof parsed.usage.total_tokens === "number" ? { totalTokens: parsed.usage.total_tokens } : {},
              ...cached > 0 ? { cacheReadTokens: cached } : {},
              ...typeof parsed.usage.completion_tokens_details?.reasoning_tokens === "number" ? { reasoningTokens: parsed.usage.completion_tokens_details.reasoning_tokens } : {}
            };
          }
          const choice = parsed.choices?.[0];
          if (!choice) continue;
          const delta = choice.delta;
          if (delta) {
            const reasoningChunk = typeof delta.reasoning_content === "string" ? delta.reasoning_content : typeof delta.reasoning === "string" ? delta.reasoning : "";
            if (reasoningChunk) {
              yield* closeText();
              if (!reasoningBlock) {
                reasoningBlock = { index: nextBlockIndex++, text: "" };
                yield { type: "block-start", index: reasoningBlock.index, blockType: "reasoning" };
              }
              reasoningBlock.text += reasoningChunk;
              yield { type: "reasoning-delta", index: reasoningBlock.index, text: reasoningChunk };
            }
            if (typeof delta.content === "string" && delta.content.length > 0) {
              yield* closeReasoning();
              if (!textBlock) {
                textBlock = { index: nextBlockIndex++, text: "" };
                yield { type: "block-start", index: textBlock.index, blockType: "text" };
              }
              textBlock.text += delta.content;
              yield { type: "text-delta", index: textBlock.index, text: delta.content };
            }
            if (Array.isArray(delta.tool_calls) && delta.tool_calls.length > 0) {
              yield* closeReasoning();
              yield* closeText();
              for (const tc of delta.tool_calls) {
                const slot = tc.index ?? 0;
                let entry2 = toolBlocks.get(slot);
                if (!entry2) {
                  const id = tc.id || `call_${slot}`;
                  entry2 = {
                    index: nextBlockIndex++,
                    id,
                    name: tc.function?.name ?? "",
                    arguments: ""
                  };
                  toolBlocks.set(slot, entry2);
                  yield { type: "block-start", index: entry2.index, blockType: "tool-call" };
                } else {
                  if (tc.id) entry2.id = tc.id;
                  if (tc.function?.name) entry2.name += tc.function.name;
                }
                const argDelta = tc.function?.arguments ?? "";
                if (argDelta || tc.function?.name) {
                  entry2.arguments += argDelta;
                  yield {
                    type: "tool-call-delta",
                    index: entry2.index,
                    id: entry2.id,
                    ...tc.function?.name ? { name: entry2.name } : {},
                    argumentsDelta: argDelta
                  };
                }
              }
            }
          }
          if (choice.finish_reason === "tool_calls") finishKind = "tool-calls";
          else if (choice.finish_reason === "length") finishKind = "max-tokens";
          else if (choice.finish_reason === "stop") finishKind = "stop";
        }
      }
    } finally {
      reader.releaseLock();
    }
    yield* closeReasoning();
    yield* closeText();
    for (const entry2 of toolBlocks.values()) {
      yield {
        type: "block-end",
        index: entry2.index,
        block: { type: "tool-call", id: entry2.id, name: entry2.name, arguments: entry2.arguments }
      };
    }
    if (emittedUsage) {
      yield { type: "usage", usage: emittedUsage };
    }
    if (toolBlocks.size > 0 && finishKind === "stop") {
      finishKind = "tool-calls";
    }
    const reason = finishKind === "tool-calls" ? { kind: "tool-calls" } : finishKind === "max-tokens" ? { kind: "max-tokens" } : { kind: "stop" };
    yield { type: "finish", reason };
  }
};
function mountBenlaiLlmProvider(ctx, auth, core) {
  const adapter = new BenlaiLlmAdapter({
    baseUrl: () => auth.http.base.origin,
    token: () => auth.token(),
    hostClientName: auth.state.hostClientName,
    userId: () => auth.state.context?.wecomId || auth.state.context?.subject,
    defaultLiteLLMUrl: () => process.env.LITELLM_PUBLIC_URL?.trim() || DEFAULT_LITELLM_PUBLIC_URL,
    attachments: () => ctx.get("attachments")
  });
  let registration;
  let active = false;
  let disposed = false;
  let generation = 0;
  let inFlightRefresh;
  const setActive = (next) => {
    if (disposed) return;
    if (next) {
      if (!registration) {
        registration = ctx.llm.registerAdapter([BENLAI_PROVIDER_ID], adapter);
      } else if (!active) {
        registration.replace([BENLAI_PROVIDER_ID]);
      }
      active = true;
      ctx.emit("llm/models-updated", BENLAI_PROVIDER_ID);
    } else {
      if (registration && active) {
        registration.replace([]);
      }
      active = false;
    }
  };
  const sync = () => {
    const rev = ++generation;
    if (!auth.state.signedIn) {
      inFlightRefresh = void 0;
      adapter.clearModels();
      setActive(false);
      return;
    }
    const refresh = adapter.refreshModels();
    inFlightRefresh = refresh;
    void refresh.then((count) => {
      if (inFlightRefresh === refresh) inFlightRefresh = void 0;
      if (disposed || rev !== generation) return;
      setActive(count > 0);
    }).catch(() => {
      if (inFlightRefresh === refresh) inFlightRefresh = void 0;
      if (disposed || rev !== generation) return;
      adapter.clearModels();
      setActive(false);
    });
  };
  const ensureDefaultModel = async () => {
    if (disposed || !auth.state.signedIn) return void 0;
    if (active) return adapter.getDefaultModel();
    try {
      const count = await (inFlightRefresh ?? adapter.refreshModels(AbortSignal.timeout(5e3)));
      if (!disposed && auth.state.signedIn) setActive(count > 0);
      return active ? adapter.getDefaultModel() : void 0;
    } catch {
      return void 0;
    }
  };
  auth.on("change", sync);
  core.on("change", sync);
  sync();
  return {
    dispose: () => {
      disposed = true;
      inFlightRefresh = void 0;
      auth.off("change", sync);
      core.off("change", sync);
      if (registration) {
        registration();
        registration = void 0;
      }
      active = false;
    },
    getDefaultModel: () => active ? adapter.getDefaultModel() : void 0,
    ensureDefaultModel
  };
}

// src/remote-contract.ts
import { z } from "zod";
var contribution = { package: "dsh-plugin-opc", descriptors: [
  { id: "dsh-plugin-opc#opc/appList", service: "opc", namespace: "opc", method: "appList", invocation: { kind: "direct" }, parameters: [{ name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/appList:expectedContextId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/appList:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/appJob", service: "opc", namespace: "opc", method: "appJob", invocation: { kind: "direct" }, parameters: [{ name: "id", wire: "id", source: "json", codec: { mode: "strict", typeSymbol: "opc/appJob:id", create: () => z.string() } }, { name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/appJob:expectedContextId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/appJob:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/appJobByAnalysisSession", service: "opc", namespace: "opc", method: "appJobByAnalysisSession", invocation: { kind: "direct" }, parameters: [{ name: "sessionId", wire: "sessionId", source: "json", codec: { mode: "strict", typeSymbol: "opc/appJobByAnalysisSession:sessionId", create: () => z.string() } }, { name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/appJobByAnalysisSession:expectedContextId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/appJobByAnalysisSession:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/appCheckSlug", service: "opc", namespace: "opc", method: "appCheckSlug", invocation: { kind: "direct" }, parameters: [{ name: "slug", wire: "slug", source: "json", codec: { mode: "strict", typeSymbol: "opc/appCheckSlug:slug", create: () => z.string() } }, { name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/appCheckSlug:expectedContextId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/appCheckSlug:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/appOpcConfig", service: "opc", namespace: "opc", method: "appOpcConfig", invocation: { kind: "direct" }, parameters: [{ name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/appOpcConfig:expectedContextId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/appOpcConfig:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/appPickSourceFolder", service: "opc", namespace: "opc", method: "appPickSourceFolder", invocation: { kind: "direct" }, parameters: [{ name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/appPickSourceFolder:expectedContextId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/appPickSourceFolder:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/appModels", service: "opc", namespace: "opc", method: "appModels", invocation: { kind: "direct" }, parameters: [{ name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/appModels:expectedContextId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/appModels:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/appCatalog", service: "opc", namespace: "opc", method: "appCatalog", invocation: { kind: "direct" }, parameters: [{ name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/appCatalog:expectedContextId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/appCatalog:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/appCreate", service: "opc", namespace: "opc", method: "appCreate", invocation: { kind: "direct" }, parameters: [{ name: "inputJson", wire: "inputJson", source: "json", codec: { mode: "strict", typeSymbol: "opc/appCreate:inputJson", create: () => z.string() } }, { name: "sessionId", wire: "sessionId", source: "json", codec: { mode: "strict", typeSymbol: "opc/appCreate:sessionId", create: () => z.string() } }, { name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/appCreate:expectedContextId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/appCreate:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/appAnalyze", service: "opc", namespace: "opc", method: "appAnalyze", invocation: { kind: "direct" }, parameters: [{ name: "id", wire: "id", source: "json", codec: { mode: "strict", typeSymbol: "opc/appAnalyze:id", create: () => z.string() } }, { name: "feedback", wire: "feedback", source: "json", codec: { mode: "strict", typeSymbol: "opc/appAnalyze:feedback", create: () => z.string() } }, { name: "sessionId", wire: "sessionId", source: "json", codec: { mode: "strict", typeSymbol: "opc/appAnalyze:sessionId", create: () => z.string() } }, { name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/appAnalyze:expectedContextId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/appAnalyze:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/appAnalyzeWithMode", service: "opc", namespace: "opc", method: "appAnalyzeWithMode", invocation: { kind: "direct" }, parameters: [{ name: "id", wire: "id", source: "json", codec: { mode: "strict", typeSymbol: "opc/appAnalyzeWithMode:id", create: () => z.string() } }, { name: "feedback", wire: "feedback", source: "json", codec: { mode: "strict", typeSymbol: "opc/appAnalyzeWithMode:feedback", create: () => z.string() } }, { name: "sessionId", wire: "sessionId", source: "json", codec: { mode: "strict", typeSymbol: "opc/appAnalyzeWithMode:sessionId", create: () => z.string() } }, { name: "mode", wire: "mode", source: "json", codec: { mode: "strict", typeSymbol: "opc/appAnalyzeWithMode:mode", create: () => z.string() } }, { name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/appAnalyzeWithMode:expectedContextId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/appAnalyzeWithMode:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/appCheckSourceDrift", service: "opc", namespace: "opc", method: "appCheckSourceDrift", invocation: { kind: "direct" }, parameters: [{ name: "id", wire: "id", source: "json", codec: { mode: "strict", typeSymbol: "opc/appCheckSourceDrift:id", create: () => z.string() } }, { name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/appCheckSourceDrift:expectedContextId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/appCheckSourceDrift:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/appAnalyzeWithOptions", service: "opc", namespace: "opc", method: "appAnalyzeWithOptions", invocation: { kind: "direct" }, parameters: [{ name: "id", wire: "id", source: "json", codec: { mode: "strict", typeSymbol: "opc/appAnalyzeWithOptions:id", create: () => z.string() } }, { name: "feedback", wire: "feedback", source: "json", codec: { mode: "strict", typeSymbol: "opc/appAnalyzeWithOptions:feedback", create: () => z.string() } }, { name: "sessionId", wire: "sessionId", source: "json", codec: { mode: "strict", typeSymbol: "opc/appAnalyzeWithOptions:sessionId", create: () => z.string() } }, { name: "optionsJson", wire: "optionsJson", source: "json", codec: { mode: "strict", typeSymbol: "opc/appAnalyzeWithOptions:optionsJson", create: () => z.string() } }, { name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/appAnalyzeWithOptions:expectedContextId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/appAnalyzeWithOptions:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/appPrepare", service: "opc", namespace: "opc", method: "appPrepare", invocation: { kind: "direct" }, parameters: [{ name: "id", wire: "id", source: "json", codec: { mode: "strict", typeSymbol: "opc/appPrepare:id", create: () => z.string() } }, { name: "proposalHash", wire: "proposalHash", source: "json", codec: { mode: "strict", typeSymbol: "opc/appPrepare:proposalHash", create: () => z.string() } }, { name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/appPrepare:expectedContextId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/appPrepare:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/appPrepareWithOptions", service: "opc", namespace: "opc", method: "appPrepareWithOptions", invocation: { kind: "direct" }, parameters: [{ name: "id", wire: "id", source: "json", codec: { mode: "strict", typeSymbol: "opc/appPrepareWithOptions:id", create: () => z.string() } }, { name: "proposalHash", wire: "proposalHash", source: "json", codec: { mode: "strict", typeSymbol: "opc/appPrepareWithOptions:proposalHash", create: () => z.string() } }, { name: "optionsJson", wire: "optionsJson", source: "json", codec: { mode: "strict", typeSymbol: "opc/appPrepareWithOptions:optionsJson", create: () => z.string() } }, { name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/appPrepareWithOptions:expectedContextId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/appPrepareWithOptions:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/appUndoSourceSync", service: "opc", namespace: "opc", method: "appUndoSourceSync", invocation: { kind: "direct" }, parameters: [{ name: "id", wire: "id", source: "json", codec: { mode: "strict", typeSymbol: "opc/appUndoSourceSync:id", create: () => z.string() } }, { name: "optionsJson", wire: "optionsJson", source: "json", codec: { mode: "strict", typeSymbol: "opc/appUndoSourceSync:optionsJson", create: () => z.string() } }, { name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/appUndoSourceSync:expectedContextId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/appUndoSourceSync:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/appReopenReview", service: "opc", namespace: "opc", method: "appReopenReview", invocation: { kind: "direct" }, parameters: [{ name: "id", wire: "id", source: "json", codec: { mode: "strict", typeSymbol: "opc/appReopenReview:id", create: () => z.string() } }, { name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/appReopenReview:expectedContextId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/appReopenReview:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/appReopenDeployment", service: "opc", namespace: "opc", method: "appReopenDeployment", invocation: { kind: "direct" }, parameters: [{ name: "id", wire: "id", source: "json", codec: { mode: "strict", typeSymbol: "opc/appReopenDeployment:id", create: () => z.string() } }, { name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/appReopenDeployment:expectedContextId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/appReopenDeployment:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/appCancelDeployment", service: "opc", namespace: "opc", method: "appCancelDeployment", invocation: { kind: "direct" }, parameters: [{ name: "id", wire: "id", source: "json", codec: { mode: "strict", typeSymbol: "opc/appCancelDeployment:id", create: () => z.string() } }, { name: "requestId", wire: "requestId", source: "json", codec: { mode: "strict", typeSymbol: "opc/appCancelDeployment:requestId", create: () => z.string() } }, { name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/appCancelDeployment:expectedContextId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/appCancelDeployment:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/appCancelAnalysis", service: "opc", namespace: "opc", method: "appCancelAnalysis", invocation: { kind: "direct" }, parameters: [{ name: "id", wire: "id", source: "json", codec: { mode: "strict", typeSymbol: "opc/appCancelAnalysis:id", create: () => z.string() } }, { name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/appCancelAnalysis:expectedContextId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/appCancelAnalysis:result", create: () => z.void() } },
  { id: "dsh-plugin-opc#opc/appConfigDraft", service: "opc", namespace: "opc", method: "appConfigDraft", invocation: { kind: "direct" }, parameters: [{ name: "id", wire: "id", source: "json", codec: { mode: "strict", typeSymbol: "opc/appConfigDraft:id", create: () => z.string() } }, { name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/appConfigDraft:expectedContextId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/appConfigDraft:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/appSaveConfigDraft", service: "opc", namespace: "opc", method: "appSaveConfigDraft", invocation: { kind: "direct" }, parameters: [{ name: "id", wire: "id", source: "json", codec: { mode: "strict", typeSymbol: "opc/appSaveConfigDraft:id", create: () => z.string() } }, { name: "body", wire: "body", source: "json", codec: { mode: "strict", typeSymbol: "opc/appSaveConfigDraft:body", create: () => z.string() } }, { name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/appSaveConfigDraft:expectedContextId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/appSaveConfigDraft:result", create: () => z.void() } },
  { id: "dsh-plugin-opc#opc/appLocalArtifact", service: "opc", namespace: "opc", method: "appLocalArtifact", invocation: { kind: "direct" }, parameters: [{ name: "id", wire: "id", source: "json", codec: { mode: "strict", typeSymbol: "opc/appLocalArtifact:id", create: () => z.string() } }, { name: "filename", wire: "filename", source: "json", codec: { mode: "strict", typeSymbol: "opc/appLocalArtifact:filename", create: () => z.string() } }, { name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/appLocalArtifact:expectedContextId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/appLocalArtifact:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/appSaveLocalArtifact", service: "opc", namespace: "opc", method: "appSaveLocalArtifact", invocation: { kind: "direct" }, parameters: [{ name: "id", wire: "id", source: "json", codec: { mode: "strict", typeSymbol: "opc/appSaveLocalArtifact:id", create: () => z.string() } }, { name: "filename", wire: "filename", source: "json", codec: { mode: "strict", typeSymbol: "opc/appSaveLocalArtifact:filename", create: () => z.string() } }, { name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/appSaveLocalArtifact:expectedContextId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/appSaveLocalArtifact:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/appHandoff", service: "opc", namespace: "opc", method: "appHandoff", invocation: { kind: "direct" }, parameters: [{ name: "id", wire: "id", source: "json", codec: { mode: "strict", typeSymbol: "opc/appHandoff:id", create: () => z.string() } }, { name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/appHandoff:expectedContextId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/appHandoff:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/appConfirmDeployment", service: "opc", namespace: "opc", method: "appConfirmDeployment", invocation: { kind: "direct" }, parameters: [{ name: "id", wire: "id", source: "json", codec: { mode: "strict", typeSymbol: "opc/appConfirmDeployment:id", create: () => z.string() } }, { name: "inputJson", wire: "inputJson", source: "json", codec: { mode: "strict", typeSymbol: "opc/appConfirmDeployment:inputJson", create: () => z.string() } }, { name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/appConfirmDeployment:expectedContextId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/appConfirmDeployment:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/appPublish", service: "opc", namespace: "opc", method: "appPublish", invocation: { kind: "direct" }, parameters: [{ name: "id", wire: "id", source: "json", codec: { mode: "strict", typeSymbol: "opc/appPublish:id", create: () => z.string() } }, { name: "confirmationJson", wire: "confirmationJson", source: "json", codec: { mode: "strict", typeSymbol: "opc/appPublish:confirmationJson", create: () => z.string() } }, { name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/appPublish:expectedContextId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/appPublish:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/appVerify", service: "opc", namespace: "opc", method: "appVerify", invocation: { kind: "direct" }, parameters: [{ name: "id", wire: "id", source: "json", codec: { mode: "strict", typeSymbol: "opc/appVerify:id", create: () => z.string() } }, { name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/appVerify:expectedContextId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/appVerify:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/appVerifyWithOptions", service: "opc", namespace: "opc", method: "appVerifyWithOptions", invocation: { kind: "direct" }, parameters: [{ name: "id", wire: "id", source: "json", codec: { mode: "strict", typeSymbol: "opc/appVerifyWithOptions:id", create: () => z.string() } }, { name: "optionsJson", wire: "optionsJson", source: "json", codec: { mode: "strict", typeSymbol: "opc/appVerifyWithOptions:optionsJson", create: () => z.string() } }, { name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/appVerifyWithOptions:expectedContextId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/appVerifyWithOptions:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/appResources", service: "opc", namespace: "opc", method: "appResources", invocation: { kind: "direct" }, parameters: [{ name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/appResources:expectedContextId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/appResources:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/appDetails", service: "opc", namespace: "opc", method: "appDetails", invocation: { kind: "direct" }, parameters: [{ name: "slug", wire: "slug", source: "json", codec: { mode: "strict", typeSymbol: "opc/appDetails:slug", create: () => z.string() } }, { name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/appDetails:expectedContextId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/appDetails:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/appSearchUsers", service: "opc", namespace: "opc", method: "appSearchUsers", invocation: { kind: "direct" }, parameters: [{ name: "keyword", wire: "keyword", source: "json", codec: { mode: "strict", typeSymbol: "opc/appSearchUsers:keyword", create: () => z.string() } }, { name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/appSearchUsers:expectedContextId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/appSearchUsers:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/appUpdateAdmin", service: "opc", namespace: "opc", method: "appUpdateAdmin", invocation: { kind: "direct" }, parameters: [{ name: "slug", wire: "slug", source: "json", codec: { mode: "strict", typeSymbol: "opc/appUpdateAdmin:slug", create: () => z.string() } }, { name: "payloadJson", wire: "payloadJson", source: "json", codec: { mode: "strict", typeSymbol: "opc/appUpdateAdmin:payloadJson", create: () => z.string() } }, { name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/appUpdateAdmin:expectedContextId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/appUpdateAdmin:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/appVersions", service: "opc", namespace: "opc", method: "appVersions", invocation: { kind: "direct" }, parameters: [{ name: "slug", wire: "slug", source: "json", codec: { mode: "strict", typeSymbol: "opc/appVersions:slug", create: () => z.string() } }, { name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/appVersions:expectedContextId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/appVersions:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/appLogs", service: "opc", namespace: "opc", method: "appLogs", invocation: { kind: "direct" }, parameters: [{ name: "slug", wire: "slug", source: "json", codec: { mode: "strict", typeSymbol: "opc/appLogs:slug", create: () => z.string() } }, { name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/appLogs:expectedContextId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/appLogs:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/appDeploymentLogs", service: "opc", namespace: "opc", method: "appDeploymentLogs", invocation: { kind: "direct" }, parameters: [{ name: "id", wire: "id", source: "json", codec: { mode: "strict", typeSymbol: "opc/appDeploymentLogs:id", create: () => z.string() } }, { name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/appDeploymentLogs:expectedContextId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/appDeploymentLogs:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/appStorage", service: "opc", namespace: "opc", method: "appStorage", invocation: { kind: "direct" }, parameters: [{ name: "slug", wire: "slug", source: "json", codec: { mode: "strict", typeSymbol: "opc/appStorage:slug", create: () => z.string() } }, { name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/appStorage:expectedContextId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/appStorage:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/appMetrics", service: "opc", namespace: "opc", method: "appMetrics", invocation: { kind: "direct" }, parameters: [{ name: "slug", wire: "slug", source: "json", codec: { mode: "strict", typeSymbol: "opc/appMetrics:slug", create: () => z.string() } }, { name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/appMetrics:expectedContextId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/appMetrics:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/appDownload", service: "opc", namespace: "opc", method: "appDownload", invocation: { kind: "direct" }, parameters: [{ name: "slug", wire: "slug", source: "json", codec: { mode: "strict", typeSymbol: "opc/appDownload:slug", create: () => z.string() } }, { name: "selectionJson", wire: "selectionJson", source: "json", codec: { mode: "strict", typeSymbol: "opc/appDownload:selectionJson", create: () => z.string() } }, { name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/appDownload:expectedContextId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/appDownload:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/appSaveDownload", service: "opc", namespace: "opc", method: "appSaveDownload", invocation: { kind: "direct" }, parameters: [{ name: "slug", wire: "slug", source: "json", codec: { mode: "strict", typeSymbol: "opc/appSaveDownload:slug", create: () => z.string() } }, { name: "selectionJson", wire: "selectionJson", source: "json", codec: { mode: "strict", typeSymbol: "opc/appSaveDownload:selectionJson", create: () => z.string() } }, { name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/appSaveDownload:expectedContextId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/appSaveDownload:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/appClearLocalCache", service: "opc", namespace: "opc", method: "appClearLocalCache", invocation: { kind: "direct" }, parameters: [], result: { mode: "strict", typeSymbol: "opc/appClearLocalCache:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/appRecheck", service: "opc", namespace: "opc", method: "appRecheck", invocation: { kind: "direct" }, parameters: [{ name: "slug", wire: "slug", source: "json", codec: { mode: "strict", typeSymbol: "opc/appRecheck:slug", create: () => z.string() } }, { name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/appRecheck:expectedContextId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/appRecheck:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/appRuntimeStatus", service: "opc", namespace: "opc", method: "appRuntimeStatus", invocation: { kind: "direct" }, parameters: [{ name: "slug", wire: "slug", source: "json", codec: { mode: "strict", typeSymbol: "opc/appRuntimeStatus:slug", create: () => z.string() } }, { name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/appRuntimeStatus:expectedContextId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/appRuntimeStatus:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/appRuntimeChange", service: "opc", namespace: "opc", method: "appRuntimeChange", invocation: { kind: "direct" }, parameters: [{ name: "slug", wire: "slug", source: "json", codec: { mode: "strict", typeSymbol: "opc/appRuntimeChange:slug", create: () => z.string() } }, { name: "commandJson", wire: "commandJson", source: "json", codec: { mode: "strict", typeSymbol: "opc/appRuntimeChange:commandJson", create: () => z.string() } }, { name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/appRuntimeChange:expectedContextId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/appRuntimeChange:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/appUpdateConfig", service: "opc", namespace: "opc", method: "appUpdateConfig", invocation: { kind: "direct" }, parameters: [{ name: "slug", wire: "slug", source: "json", codec: { mode: "strict", typeSymbol: "opc/appUpdateConfig:slug", create: () => z.string() } }, { name: "bodyJson", wire: "bodyJson", source: "json", codec: { mode: "strict", typeSymbol: "opc/appUpdateConfig:bodyJson", create: () => z.string() } }, { name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/appUpdateConfig:expectedContextId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/appUpdateConfig:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/appDelete", service: "opc", namespace: "opc", method: "appDelete", invocation: { kind: "direct" }, parameters: [{ name: "slug", wire: "slug", source: "json", codec: { mode: "strict", typeSymbol: "opc/appDelete:slug", create: () => z.string() } }, { name: "purgeVolumes", wire: "purgeVolumes", source: "json", codec: { mode: "strict", typeSymbol: "opc/appDelete:purgeVolumes", create: () => z.boolean() } }, { name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/appDelete:expectedContextId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/appDelete:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/appDeleteWithOptions", service: "opc", namespace: "opc", method: "appDeleteWithOptions", invocation: { kind: "direct" }, parameters: [{ name: "slug", wire: "slug", source: "json", codec: { mode: "strict", typeSymbol: "opc/appDeleteWithOptions:slug", create: () => z.string() } }, { name: "optionsJson", wire: "optionsJson", source: "json", codec: { mode: "strict", typeSymbol: "opc/appDeleteWithOptions:optionsJson", create: () => z.string() } }, { name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/appDeleteWithOptions:expectedContextId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/appDeleteWithOptions:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/appCreateVolumeBackup", service: "opc", namespace: "opc", method: "appCreateVolumeBackup", invocation: { kind: "direct" }, parameters: [{ name: "slug", wire: "slug", source: "json", codec: { mode: "strict", typeSymbol: "opc/appCreateVolumeBackup:slug", create: () => z.string() } }, { name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/appCreateVolumeBackup:expectedContextId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/appCreateVolumeBackup:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/appVolumeBackupsList", service: "opc", namespace: "opc", method: "appVolumeBackupsList", invocation: { kind: "direct" }, parameters: [{ name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/appVolumeBackupsList:expectedContextId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/appVolumeBackupsList:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/appSaveVolumeBackupDownload", service: "opc", namespace: "opc", method: "appSaveVolumeBackupDownload", invocation: { kind: "direct" }, parameters: [{ name: "id", wire: "id", source: "json", codec: { mode: "strict", typeSymbol: "opc/appSaveVolumeBackupDownload:id", create: () => z.string() } }, { name: "filename", wire: "filename", source: "json", codec: { mode: "strict", typeSymbol: "opc/appSaveVolumeBackupDownload:filename", create: () => z.string() } }, { name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/appSaveVolumeBackupDownload:expectedContextId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/appSaveVolumeBackupDownload:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/appDeleteVolumeBackup", service: "opc", namespace: "opc", method: "appDeleteVolumeBackup", invocation: { kind: "direct" }, parameters: [{ name: "id", wire: "id", source: "json", codec: { mode: "strict", typeSymbol: "opc/appDeleteVolumeBackup:id", create: () => z.string() } }, { name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/appDeleteVolumeBackup:expectedContextId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/appDeleteVolumeBackup:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/appRollback", service: "opc", namespace: "opc", method: "appRollback", invocation: { kind: "direct" }, parameters: [{ name: "slug", wire: "slug", source: "json", codec: { mode: "strict", typeSymbol: "opc/appRollback:slug", create: () => z.string() } }, { name: "payloadJson", wire: "payloadJson", source: "json", codec: { mode: "strict", typeSymbol: "opc/appRollback:payloadJson", create: () => z.string() } }, { name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/appRollback:expectedContextId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/appRollback:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/opcConfigGet", service: "opc", namespace: "opc", method: "opcConfigGet", invocation: { kind: "direct" }, parameters: [], result: { mode: "strict", typeSymbol: "opc/opcConfigGet:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/opcConfigUpdate", service: "opc", namespace: "opc", method: "opcConfigUpdate", invocation: { kind: "direct" }, parameters: [{ name: "payloadJson", wire: "payloadJson", source: "json", codec: { mode: "strict", typeSymbol: "opc/opcConfigUpdate:payloadJson", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/opcConfigUpdate:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/opcConfigReset", service: "opc", namespace: "opc", method: "opcConfigReset", invocation: { kind: "direct" }, parameters: [], result: { mode: "strict", typeSymbol: "opc/opcConfigReset:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/opcConfigTest", service: "opc", namespace: "opc", method: "opcConfigTest", invocation: { kind: "direct" }, parameters: [{ name: "url", wire: "url", source: "json", codec: { mode: "strict", typeSymbol: "opc/opcConfigTest:url", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/opcConfigTest:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/getGuideImage", service: "opc", namespace: "opc", method: "getGuideImage", invocation: { kind: "direct" }, parameters: [{ name: "imageName", wire: "imageName", source: "json", codec: { mode: "strict", typeSymbol: "opc/getGuideImage:imageName", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/getGuideImage:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/checkPluginUpdate", service: "opc", namespace: "opc", method: "checkPluginUpdate", invocation: { kind: "direct" }, parameters: [], result: { mode: "strict", typeSymbol: "opc/checkPluginUpdate:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/state", service: "opc", namespace: "opc", method: "state", invocation: { kind: "direct" }, parameters: [], result: { mode: "strict", typeSymbol: "opc/state:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/watchState", service: "opc", namespace: "opc", method: "watchState", invocation: { kind: "direct" }, mode: "stream", cancellation: { parameter: "signal" }, parameters: [], result: { mode: "strict", typeSymbol: "opc/watchState:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/startLogin", service: "opc", namespace: "opc", method: "startLogin", invocation: { kind: "direct" }, parameters: [], result: { mode: "strict", typeSymbol: "opc/startLogin:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/startLoginEmbedded", service: "opc", namespace: "opc", method: "startLoginEmbedded", invocation: { kind: "direct" }, parameters: [], result: { mode: "strict", typeSymbol: "opc/startLoginEmbedded:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/cancelLogin", service: "opc", namespace: "opc", method: "cancelLogin", invocation: { kind: "direct" }, parameters: [], result: { mode: "strict", typeSymbol: "opc/cancelLogin:result", create: () => z.void() } },
  { id: "dsh-plugin-opc#opc/retryRestore", service: "opc", namespace: "opc", method: "retryRestore", invocation: { kind: "direct" }, parameters: [], result: { mode: "strict", typeSymbol: "opc/retryRestore:result", create: () => z.void() } },
  { id: "dsh-plugin-opc#opc/logout", service: "opc", namespace: "opc", method: "logout", invocation: { kind: "direct" }, parameters: [], result: { mode: "strict", typeSymbol: "opc/logout:result", create: () => z.void() } },
  { id: "dsh-plugin-opc#opc/syncSession", service: "opc", namespace: "opc", method: "syncSession", invocation: { kind: "direct" }, parameters: [], result: { mode: "strict", typeSymbol: "opc/syncSession:result", create: () => z.void() } },
  { id: "dsh-plugin-opc#opc/switchTenant", service: "opc", namespace: "opc", method: "switchTenant", invocation: { kind: "direct" }, parameters: [{ name: "tenantId", wire: "tenantId", source: "json", codec: { mode: "strict", typeSymbol: "opc/switchTenant:tenantId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/switchTenant:result", create: () => z.void() } },
  { id: "dsh-plugin-opc#opc/listKnowledgeBases", service: "opc", namespace: "opc", method: "listKnowledgeBases", invocation: { kind: "direct" }, parameters: [{ name: "q", wire: "q", source: "json", codec: { mode: "strict", typeSymbol: "opc/listKnowledgeBases:q", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/listKnowledgeBases:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/listSkillsCatalog", service: "opc", namespace: "opc", method: "listSkillsCatalog", invocation: { kind: "direct" }, parameters: [{ name: "q", wire: "q", source: "json", codec: { mode: "strict", typeSymbol: "opc/listSkillsCatalog:q", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/listSkillsCatalog:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/installSkill", service: "opc", namespace: "opc", method: "installSkill", invocation: { kind: "direct" }, parameters: [{ name: "catalogId", wire: "catalogId", source: "json", codec: { mode: "strict", typeSymbol: "opc/installSkill:catalogId", create: () => z.string() } }, { name: "expectedSha256", wire: "expectedSha256", source: "json", codec: { mode: "strict", typeSymbol: "opc/installSkill:expectedSha256", create: () => z.string() } }, { name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/installSkill:expectedContextId", create: () => z.string() } }, { name: "tenantId", wire: "tenantId", source: "json", codec: { mode: "strict", typeSymbol: "opc/installSkill:tenantId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/installSkill:result", create: () => z.void() } },
  { id: "dsh-plugin-opc#opc/setSkillEnabled", service: "opc", namespace: "opc", method: "setSkillEnabled", invocation: { kind: "direct" }, parameters: [{ name: "catalogId", wire: "catalogId", source: "json", codec: { mode: "strict", typeSymbol: "opc/setSkillEnabled:catalogId", create: () => z.string() } }, { name: "enabled", wire: "enabled", source: "json", codec: { mode: "strict", typeSymbol: "opc/setSkillEnabled:enabled", create: () => z.boolean() } }, { name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/setSkillEnabled:expectedContextId", create: () => z.string() } }, { name: "tenantId", wire: "tenantId", source: "json", codec: { mode: "strict", typeSymbol: "opc/setSkillEnabled:tenantId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/setSkillEnabled:result", create: () => z.void() } },
  { id: "dsh-plugin-opc#opc/uninstallSkill", service: "opc", namespace: "opc", method: "uninstallSkill", invocation: { kind: "direct" }, parameters: [{ name: "catalogId", wire: "catalogId", source: "json", codec: { mode: "strict", typeSymbol: "opc/uninstallSkill:catalogId", create: () => z.string() } }, { name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/uninstallSkill:expectedContextId", create: () => z.string() } }, { name: "tenantId", wire: "tenantId", source: "json", codec: { mode: "strict", typeSymbol: "opc/uninstallSkill:tenantId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/uninstallSkill:result", create: () => z.void() } },
  { id: "dsh-plugin-opc#opc/setPinnedKnowledgeScope", service: "opc", namespace: "opc", method: "setPinnedKnowledgeScope", invocation: { kind: "direct" }, parameters: [{ name: "sessionId", wire: "sessionId", source: "json", codec: { mode: "strict", typeSymbol: "opc/setPinnedKnowledgeScope:sessionId", create: () => z.string() } }, { name: "knowledgeBaseId", wire: "knowledgeBaseId", source: "json", codec: { mode: "strict", typeSymbol: "opc/setPinnedKnowledgeScope:knowledgeBaseId", create: () => z.string().nullable() } }, { name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/setPinnedKnowledgeScope:expectedContextId", create: () => z.string() } }, { name: "tenantId", wire: "tenantId", source: "json", codec: { mode: "strict", typeSymbol: "opc/setPinnedKnowledgeScope:tenantId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/setPinnedKnowledgeScope:result", create: () => z.void() } },
  { id: "dsh-plugin-opc#opc/searchKnowledge", service: "opc", namespace: "opc", method: "searchKnowledge", invocation: { kind: "direct" }, parameters: [{ name: "sessionId", wire: "sessionId", source: "json", codec: { mode: "strict", typeSymbol: "opc/searchKnowledge:sessionId", create: () => z.string() } }, { name: "query", wire: "query", source: "json", codec: { mode: "strict", typeSymbol: "opc/searchKnowledge:query", create: () => z.string() } }, { name: "knowledgeBaseId", wire: "knowledgeBaseId", source: "json", codec: { mode: "strict", typeSymbol: "opc/searchKnowledge:knowledgeBaseId", create: () => z.string() } }, { name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/searchKnowledge:expectedContextId", create: () => z.string() } }, { name: "tenantId", wire: "tenantId", source: "json", codec: { mode: "strict", typeSymbol: "opc/searchKnowledge:tenantId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/searchKnowledge:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/readKnowledgeDocument", service: "opc", namespace: "opc", method: "readKnowledgeDocument", invocation: { kind: "direct" }, parameters: [{ name: "sessionId", wire: "sessionId", source: "json", codec: { mode: "strict", typeSymbol: "opc/readKnowledgeDocument:sessionId", create: () => z.string() } }, { name: "knowledgeId", wire: "knowledgeId", source: "json", codec: { mode: "strict", typeSymbol: "opc/readKnowledgeDocument:knowledgeId", create: () => z.string() } }, { name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/readKnowledgeDocument:expectedContextId", create: () => z.string() } }, { name: "tenantId", wire: "tenantId", source: "json", codec: { mode: "strict", typeSymbol: "opc/readKnowledgeDocument:tenantId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/readKnowledgeDocument:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/getKnowledgePreviewInfo", service: "opc", namespace: "opc", method: "getKnowledgePreviewInfo", invocation: { kind: "direct" }, parameters: [{ name: "sessionId", wire: "sessionId", source: "json", codec: { mode: "strict", typeSymbol: "opc/getKnowledgePreviewInfo:sessionId", create: () => z.string() } }, { name: "knowledgeId", wire: "knowledgeId", source: "json", codec: { mode: "strict", typeSymbol: "opc/getKnowledgePreviewInfo:knowledgeId", create: () => z.string() } }, { name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/getKnowledgePreviewInfo:expectedContextId", create: () => z.string() } }, { name: "tenantId", wire: "tenantId", source: "json", codec: { mode: "strict", typeSymbol: "opc/getKnowledgePreviewInfo:tenantId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/getKnowledgePreviewInfo:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/openKnowledgeNative", service: "opc", namespace: "opc", method: "openKnowledgeNative", invocation: { kind: "direct" }, parameters: [{ name: "sessionId", wire: "sessionId", source: "json", codec: { mode: "strict", typeSymbol: "opc/openKnowledgeNative:sessionId", create: () => z.string() } }, { name: "knowledgeId", wire: "knowledgeId", source: "json", codec: { mode: "strict", typeSymbol: "opc/openKnowledgeNative:knowledgeId", create: () => z.string() } }, { name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/openKnowledgeNative:expectedContextId", create: () => z.string() } }, { name: "tenantId", wire: "tenantId", source: "json", codec: { mode: "strict", typeSymbol: "opc/openKnowledgeNative:tenantId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/openKnowledgeNative:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/listMcpServices", service: "opc", namespace: "opc", method: "listMcpServices", invocation: { kind: "direct" }, parameters: [], result: { mode: "strict", typeSymbol: "opc/listMcpServices:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/invokeMcpTool", service: "opc", namespace: "opc", method: "invokeMcpTool", invocation: { kind: "direct" }, parameters: [{ name: "serviceId", wire: "serviceId", source: "json", codec: { mode: "strict", typeSymbol: "opc/invokeMcpTool:serviceId", create: () => z.string() } }, { name: "toolName", wire: "toolName", source: "json", codec: { mode: "strict", typeSymbol: "opc/invokeMcpTool:toolName", create: () => z.string() } }, { name: "argumentsJson", wire: "argumentsJson", source: "json", codec: { mode: "strict", typeSymbol: "opc/invokeMcpTool:argumentsJson", create: () => z.string() } }, { name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/invokeMcpTool:expectedContextId", create: () => z.string() } }, { name: "tenantId", wire: "tenantId", source: "json", codec: { mode: "strict", typeSymbol: "opc/invokeMcpTool:tenantId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/invokeMcpTool:result", create: () => z.string() } },
  { id: "dsh-plugin-opc#opc/mountMcpService", service: "opc", namespace: "opc", method: "mountMcpService", invocation: { kind: "direct" }, parameters: [{ name: "serviceId", wire: "serviceId", source: "json", codec: { mode: "strict", typeSymbol: "opc/mountMcpService:serviceId", create: () => z.string() } }, { name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/mountMcpService:expectedContextId", create: () => z.string() } }, { name: "tenantId", wire: "tenantId", source: "json", codec: { mode: "strict", typeSymbol: "opc/mountMcpService:tenantId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/mountMcpService:result", create: () => z.void() } },
  { id: "dsh-plugin-opc#opc/unmountMcpService", service: "opc", namespace: "opc", method: "unmountMcpService", invocation: { kind: "direct" }, parameters: [{ name: "serviceId", wire: "serviceId", source: "json", codec: { mode: "strict", typeSymbol: "opc/unmountMcpService:serviceId", create: () => z.string() } }, { name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/unmountMcpService:expectedContextId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/unmountMcpService:result", create: () => z.void() } },
  { id: "dsh-plugin-opc#opc/decideDebugInvocation", service: "opc", namespace: "opc", method: "decideDebugInvocation", invocation: { kind: "direct" }, parameters: [{ name: "id", wire: "id", source: "json", codec: { mode: "strict", typeSymbol: "opc/decideDebugInvocation:id", create: () => z.string() } }, { name: "allowed", wire: "allowed", source: "json", codec: { mode: "strict", typeSymbol: "opc/decideDebugInvocation:allowed", create: () => z.boolean() } }, { name: "expectedContextId", wire: "expectedContextId", source: "json", codec: { mode: "strict", typeSymbol: "opc/decideDebugInvocation:expectedContextId", create: () => z.string() } }], result: { mode: "strict", typeSymbol: "opc/decideDebugInvocation:result", create: () => z.void() } }
] };
var TYPERT = { package: contribution.package, face: "host", schemas: [], invocations: contribution.descriptors, model: { services: [], events: [], objects: [] } };

// src/index.ts
var name = "dsh-plugin-opc";
var inject = ["credentials", "authorization", "skills", "tools", "agents", "approval", "typert", "llm"];
var Config = z2.object({ platformBaseUrl: z2.string().default("https://aiwork.benlai.com"), clientId: z2.string().default("work-desktop"), dataHome: z2.string().default(""), appDomainRoot: z2.string().default(""), appDefaultPort: z2.number().default(8080), workbenchName: z2.string().default(DEFAULT_WORKBENCH_NAME), requireLogin: z2.boolean().default(false) });
function readStoredGrant(record2) {
  if (record2?.kind !== "grant") return void 0;
  const payload = record2.payload;
  if (!payload || typeof payload.refreshToken !== "string" || typeof payload.platformBaseUrl !== "string" || !payload.lastContext) return void 0;
  return payload;
}
function apply(ctx, config) {
  const key = credentialKey(name, "enterprise");
  const home = config.dataHome || resolveDshHome();
  const configStore = new OpcConfigStore(home, {
    platformBaseUrl: config.platformBaseUrl,
    appDomainRoot: config.appDomainRoot,
    appDefaultPort: config.appDefaultPort,
    workbenchName: config.workbenchName
  });
  const initialConfig = configStore.loadSync();
  const auth = new AuthManager(new PlatformHttp(initialConfig.platform_base), {
    async read() {
      return readStoredGrant(await ctx.credentials.readRecord(key));
    },
    async write(payload) {
      await ctx.credentials.modifyRecord(key, async () => ({ kind: "grant", payload }));
    },
    async delete() {
      await ctx.credentials.deleteRecord(key);
    },
    async runExclusiveRefresh(task) {
      let outcome;
      let failed;
      let didFail = false;
      await ctx.credentials.modifyRecord(key, async (record2) => {
        try {
          outcome = await task(readStoredGrant(record2));
          return outcome.next === void 0 ? void 0 : { kind: "grant", payload: outcome.next };
        } catch (error) {
          failed = error;
          didFail = true;
          return void 0;
        }
      });
      if (didFail) throw failed;
      return outcome.result;
    }
  }, async (url) => {
    await open2(url);
  }, config.clientId, detectHostClientName({ homeDir: home }), { homeDir: home });
  const core = new OpcCore(auth, config.dataHome || resolveDshHome());
  const delivery = new AppDelivery(core, config.dataHome || resolveDshHome(), {
    async read(id) {
      const record2 = await ctx.credentials.readRecord(credentialKey(name, `app-${id}`));
      return record2?.kind === "grant" ? record2.payload : {};
    },
    async write(id, payload) {
      await ctx.credentials.modifyRecord(credentialKey(name, `app-${id}`), async () => ({ kind: "grant", payload }));
    },
    async delete(id) {
      await ctx.credentials.deleteRecord(credentialKey(name, `app-${id}`));
    }
  }, { appDomainRoot: configStore.getPayload().effective_app_domain_root, appDefaultPort: initialConfig.app_default_port, requireStructuredDelivery: true });
  const benlaiLlm = mountBenlaiLlmProvider(ctx, auth, core);
  const getEnterpriseDefaultModel = () => benlaiLlm.getDefaultModel();
  const ensureEnterpriseDefaultModel = () => benlaiLlm.ensureDefaultModel();
  ctx.plugin(OpcRemoteService, { core, delivery, configStore, getEnterpriseDefaultModel, requireLogin: config.requireLogin === true });
  ctx.inject(["systemPrompt"], (child) => {
    attachAppAgent(child, delivery, { getEnterpriseDefaultModel, ensureEnterpriseDefaultModel });
    attachEnterprisePrompt(child, core);
  });
  ctx.effect(() => {
    const changed = () => {
      ctx.emit("plugin-manager/changed", { reason: "plugin" });
    };
    core.on("skills-changed", changed);
    return () => {
      core.off("skills-changed", changed);
    };
  });
  ctx.effect(() => ctx.skills.registerProvider((control) => new EnterpriseSkillProvider(core, control)));
  registerTools(ctx, core);
  ctx.effect(() => ctx.authorization.registerFlow({
    key,
    label: "OPC \u4F01\u4E1A\u5E73\u53F0",
    methods: [{ id: "oauth", label: "\u4F01\u4E1A\u5FAE\u4FE1 / SSO \u767B\u5F55" }],
    async run(session) {
      const login = await auth.startLogin();
      session.notify({ message: "\u8BF7\u5728\u6D4F\u89C8\u5668\u5B8C\u6210\u4F01\u4E1A\u6388\u6743", url: login.authorizeUrl });
      await new Promise((resolve2, reject) => {
        const cleanup = () => {
          auth.off("change", changed);
          session.signal.removeEventListener("abort", cancelled);
        };
        const changed = () => {
          if (auth.state.loginInProgress) return;
          cleanup();
          if (auth.state.signedIn) resolve2();
          else reject(new Error(auth.state.loginError?.code ?? "LOGIN_CANCELLED"));
        };
        const cancelled = () => {
          auth.cancelLogin();
          cleanup();
          reject(new Error("LOGIN_CANCELLED"));
        };
        auth.on("change", changed);
        session.signal.addEventListener("abort", cancelled, { once: true });
        if (session.signal.aborted) cancelled();
        else changed();
      });
    }
  }));
  ctx.effect(() => ctx.on("credentials/record-updated", (updatedKey) => {
    if (updatedKey === key) void auth.syncExternalGrant().catch(() => {
    });
  }));
  ctx.effect(() => () => benlaiLlm.dispose());
  ctx.effect(() => {
    void auth.restore().catch(() => core.emit("change"));
    return () => auth.dispose();
  });
}
export {
  Config,
  TYPERT,
  apply,
  inject,
  name
};
