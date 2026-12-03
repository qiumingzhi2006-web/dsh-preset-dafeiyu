import fs from "node:fs";
import { storeDir } from "./persona-store.js";

/**
 * 人格正文候补：她自己这些天慢慢攒下来的说话习惯。
 *
 * 和人格正文分开存，不混进 persona-text.json：
 *   <DSH_HOME>/dafeiyu/growth.json
 *     { enabled: true, entries: [{ text, at }], updatedAt }
 *
 * enabled=false 时：注入时不拼进人格，她调用 growth_learn 也写不进来。
 * 也就是说关掉开关等于「暂停生长」，已有的条目原样留着，重新打开还能接着叠。
 */

const MAX_ENTRIES = 40;
const MAX_ENTRY_CHARS = 200;
const MAX_TOTAL_CHARS = 4000;

export function growthPath() {
  return `${storeDir()}/growth.json`;
}

function cleanEntries(list) {
  if (!Array.isArray(list)) return [];
  return list
    .filter((item) => item && typeof item.text === "string" && item.text.trim())
    .map((item) => ({
      text: String(item.text).trim().replace(/\s+/g, " ").slice(0, MAX_ENTRY_CHARS),
      at: String(item.at || ""),
    }))
    .slice(-MAX_ENTRIES);
}

export function loadGrowth() {
  try {
    const parsed = JSON.parse(fs.readFileSync(growthPath(), "utf8"));
    return {
      enabled: parsed?.enabled !== false,
      entries: cleanEntries(parsed?.entries),
      updatedAt: String(parsed?.updatedAt || ""),
    };
  } catch {
    return { enabled: true, entries: [], updatedAt: "" };
  }
}

function write(next) {
  fs.mkdirSync(storeDir(), { recursive: true });
  const tmp = `${growthPath()}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify(next, null, 2)}\n`, "utf8");
  fs.renameSync(tmp, growthPath());
  return next;
}

export function setGrowthEnabled(enabled) {
  const current = loadGrowth();
  return write({
    ...current,
    enabled: Boolean(enabled),
    updatedAt: new Date().toISOString(),
  });
}

export function clearGrowthEntries() {
  const current = loadGrowth();
  return write({ ...current, entries: [], updatedAt: new Date().toISOString() });
}

/** 她自己学东西时调这个；开关关着直接拒绝，不写盘。 */
export function appendGrowth(text) {
  const current = loadGrowth();
  if (!current.enabled) return { ok: false, reason: "off" };
  const line = String(text || "").trim().replace(/\s+/g, " ").slice(0, MAX_ENTRY_CHARS);
  if (!line) return { ok: false, reason: "empty" };
  if (current.entries.some((item) => item.text === line)) return { ok: false, reason: "dup" };

  const entries = [...current.entries, { text: line, at: new Date().toISOString() }];
  let total = entries.reduce((sum, item) => sum + item.text.length, 0);
  while (entries.length > 1 && total > MAX_TOTAL_CHARS) {
    total -= entries.shift().text.length;
  }
  const growth = write({
    ...current,
    entries: entries.slice(-MAX_ENTRIES),
    updatedAt: new Date().toISOString(),
  });
  return { ok: true, growth };
}

/** 拼成一段可以接在人格正文后面的文本；关掉或没内容时返回空串。 */
export function renderGrowthBlock(growth = loadGrowth()) {
  if (!growth.enabled || !growth.entries.length) return "";
  return [
    "【慢慢长出来的习惯】",
    "下面这些是她自己这些天攒出来的，和上面的人格正文一样当真事，不用每条都提出来：",
    ...growth.entries.map((item) => `- ${item.text}`),
  ].join("\n");
}
