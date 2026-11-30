import fs from "node:fs";
import os from "node:os";
import path from "node:path";

/**
 * 大肥鱼自己的身份档案：姓名、性别、兴趣爱好、主人（是谁 / 叫什么）。
 *
 * 存在 DSH 数据目录下，和插件代码分开：
 *   <DSH_HOME>/dafeiyu/persona.json   默认是 ~/.dsh/dafeiyu/persona.json
 * 这样她自己改了多少次都不会碰到代码，删掉这个文件就等于恢复出厂。
 */

/** 允许改的字段（白名单，防止把任意键写进去）。 */
export const FIELDS = [
  "name",
  "gender",
  "selfReference",
  "hobbies",
  "ownerName",
  "ownerAddress",
  "ownerQq",
  "extra",
];

/** 出厂设定：和 cordis.patch.yml 里的共用部分保持一致。 */
export const DEFAULT_IDENTITY = {
  name: "大肥鱼",
  gender: "女",
  selfReference: "我",
  hobbies:
    "热乎乎的白米饭、摸鱼；顺带聊后端技术、追番、游戏（我的世界 / 泰坦陨落 / 王者荣耀 / 金铲铲），也爱吐槽热点",
  ownerName: "",
  ownerAddress: "主人",
  ownerQq: "",
  extra: "",
};

function homeDir() {
  const dshHome = String(process.env.DSH_HOME || "").trim();
  return dshHome || path.join(os.homedir(), ".dsh");
}

export function storeDir() {
  return path.join(homeDir(), "dafeiyu");
}

export function storePath() {
  return path.join(storeDir(), "persona.json");
}

/** 人格正文的覆盖档案（面板里改的那份），和身份档案分开放。 */
export const PERSONA_FIELDS = [
  "name",
  "relationship",
  "selfReference",
  "userAddress",
  "personality",
  "replyStyle",
  "likes",
  "boundaries",
];

export function personaStorePath() {
  return path.join(storeDir(), "persona-text.json");
}

/** 读人格覆盖；文件不存在或坏掉时返回 null（表示还用预设里的原文本）。 */
export function loadPersonaOverride() {
  try {
    const raw = fs.readFileSync(personaStorePath(), "utf8");
    const parsed = JSON.parse(raw);
    const out = {};
    if (!parsed || typeof parsed !== "object") return null;
    for (const key of PERSONA_FIELDS) {
      if (parsed[key] !== undefined && parsed[key] !== null) out[key] = String(parsed[key]);
    }
    if (parsed.updatedAt) out.updatedAt = String(parsed.updatedAt);
    return out;
  } catch {
    return null;
  }
}

/** 覆盖写整个人格字段集合（面板保存的是「当前生效的完整字段」，不是增量）。 */
export function savePersonaOverride(fields = {}) {
  const known = {};
  for (const key of PERSONA_FIELDS) {
    if (fields[key] !== undefined && fields[key] !== null) known[key] = String(fields[key]);
  }
  const next = { ...known, updatedAt: new Date().toISOString() };
  fs.mkdirSync(storeDir(), { recursive: true });
  const tmp = `${personaStorePath()}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify(next, null, 2)}\n`, "utf8");
  fs.renameSync(tmp, personaStorePath());
  return next;
}

/** 丢掉覆盖，回到预设 cordis.patch.yml 里的原文。 */
export function resetPersonaOverride() {
  try {
    fs.rmSync(personaStorePath(), { force: true });
  } catch {
    // 文件本来就不存在也算复原成功
  }
  return null;
}

function knownOnly(obj) {
  const out = {};
  if (!obj || typeof obj !== "object") return out;
  for (const key of FIELDS) {
    if (obj[key] !== undefined && obj[key] !== null) out[key] = String(obj[key]);
  }
  return out;
}

/** 读当前身份；文件不存在或不合法时回落到出厂设定。 */
export function loadIdentity() {
  try {
    const raw = fs.readFileSync(storePath(), "utf8");
    return { ...DEFAULT_IDENTITY, ...knownOnly(JSON.parse(raw)) };
  } catch {
    return { ...DEFAULT_IDENTITY };
  }
}

/** 合并写入；只接受白名单字段，先写临时文件再改名，避免半个文件。 */
export function saveIdentity(patch = {}) {
  const next = { ...loadIdentity(), ...knownOnly(patch) };
  next.updatedAt = new Date().toISOString();
  fs.mkdirSync(storeDir(), { recursive: true });
  const tmp = `${storePath()}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify(next, null, 2)}\n`, "utf8");
  fs.renameSync(tmp, storePath());
  return next;
}

/** 恢复出厂设定。 */
export function resetIdentity() {
  const fresh = { ...DEFAULT_IDENTITY, updatedAt: new Date().toISOString() };
  fs.mkdirSync(storeDir(), { recursive: true });
  const tmp = `${storePath()}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify(fresh, null, 2)}\n`, "utf8");
  fs.renameSync(tmp, storePath());
  return fresh;
}

/** 给人看的身份摘要（也用于系统提示词小节）。 */
export function describeIdentity(id = loadIdentity()) {
  const lines = [];
  lines.push(`姓名：${id.name}`);
  lines.push(`性别：${id.gender}`);
  if (String(id.selfReference || "").trim()) lines.push(`自称：${id.selfReference}`);
  if (String(id.hobbies || "").trim()) lines.push(`兴趣爱好：${id.hobbies}`);
  const ownerAddress = String(id.ownerAddress || "主人").trim() || "主人";
  const ownerName = String(id.ownerName || "").trim();
  const ownerQq = String(id.ownerQq || "").trim();
  const ownerBits = [];
  if (ownerName) ownerBits.push(`叫${ownerName}`);
  if (ownerQq) ownerBits.push(`QQ ${ownerQq}`);
  lines.push(
    ownerBits.length
      ? `主人：${ownerAddress}（${ownerBits.join("，")}）`
      : `主人：${ownerAddress}`,
  );
  if (String(id.extra || "").trim()) lines.push(`其他：${id.extra}`);
  return lines.join("\n");
}
