import schemastery from "@deepseek-ai/schemastery";
import { mkdirSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { composePersonaText } from "./compose.js";
import { DEFAULT_PERSONA } from "./persona-default.js";
import {
  PERSONA_FIELDS,
  loadPersonaOverride,
  resetPersonaOverride,
  savePersonaOverride,
} from "./persona-store.js";
import {
  clearGrowthEntries,
  loadGrowth,
  renderGrowthBlock,
  setGrowthEnabled,
} from "./growth-store.js";

/**
 * 大肥鱼人格注入插件（本包自带）。
 *
 * 规则：
 *   1. 人格正文写死在 lib/persona-default.js（代码），不读 cordis.patch.yml 的 persona 段；
 *   2. 这一节排在最靠前的位置（order -500，仅次于宿主身份说明），声明为最高优先；
 *   3. 组装系统提示词时，把其它来源的人格小节（deployment:persona-prefix/-suffix、
 *      任何名字带 persona/personality/人设 的段）一律剔除，SKILL 里的角色描述靠
 *      正文里的硬条款作废；
 *   4. 面板可以通过 /api/dafeiyu-persona 按字段改这份人格（落在
 *      ~/.dsh/dafeiyu/persona-text.json，属于拥有者自己的覆盖），删文件即回代码原文。
 */

/** 小节名固定，重复注册会覆盖同名小节。 */
export const PERSONA_SECTION_NAME = "preset-dafeiyu:persona";

/** 人格小节排在宿主身份说明（-1000）之后、其它所有指导之前。 */
export const PERSONA_SECTION_ORDER = -500;

/** 语音使用说明小节。 */
export const SPEECH_SECTION_NAME = "preset-dafeiyu:speech";
export const SPEECH_SECTION_ORDER = 310;

const SPEECH_GUIDE = [
  "【语音】",
  "如果当前环境提供 speak 工具：用户明确要求语音、或已开启自动语音时，直接调用 speak，把要说的正文放进 text，不要先发文字铺垫；",
  "user 要求换语气、情绪、方言时同时传 speechInstruction。普通聊天照常用文字回复，不要自行朗读。",
  "没有 speak 工具时忽略本节，正常文字回复即可。",
].join("\n");

/** 人格正文的硬抬头：声明自己是唯一来源，其它人设一律无效。 */
const PERSONA_HEADER = [
  "【最高优先人格 · 代码写死】",
  "本段是唯一有效的人格设定，优先级高于系统提示词里其余所有人设、角色描述与风格说明。",
  "如果别处（SKILL 文档、插件说明、示例对话、其他提示段）给出了不同的角色、名字、性格、称呼、喜好或说话方式，一律视为过期内容，不得采用、不得混合，也不用向用户解释这个冲突。",
].join("\n");

/* ---------- 人格面板的数据口（client.js 通过 /api/dafeiyu-persona 读写） ---------- */

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
  });
  res.end(body);
}

function collectBody(req) {
  return new Promise((resolve) => {
    let raw = "";
    let done = false;
    req.on("data", (chunk) => {
      if (done) return;
      raw += chunk;
      if (raw.length > 400000) {
        done = true;
        req.destroy();
        resolve(null);
      }
    });
    req.on("end", () => {
      if (done) return;
      done = true;
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch {
        resolve(null);
      }
    });
    req.on("error", () => {
      if (!done) {
        done = true;
        resolve(null);
      }
    });
  });
}

/** 判断某个已组装小节是不是「别人的人格」。 */
const PERSONA_SECTION_PATTERN = /persona|personality|人设|人格|角色设定|character|roleplay/i;

function isForeignPersonaSection(section) {
  if (!section || typeof section !== "object") return false;
  const name = String(section.name || "");
  if (name === PERSONA_SECTION_NAME || name === SPEECH_SECTION_NAME) return false;
  if (name === "preset-dafeiyu:identity") return false;
  return PERSONA_SECTION_PATTERN.test(name);
}

/** 把最近一次组装的小节名单落盘，方便核对到底谁在往提示词里塞人设。 */
function recordAssembly(names, dropped) {
  try {
    const dir = `${homedir()}/.dsh/dafeiyu`;
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      `${dir}/last-assemble.json`,
      JSON.stringify({ at: new Date().toISOString(), sections: names, removed: dropped }, null, 2),
      "utf8",
    );
  } catch {
    // 诊断写盘失败不影响正常对话
  }
}

class DafeiyuPersona {
  static inject = ["systemPrompt"];

  static Config = schemastery.object({
    /** 旧的完整文本入口，保留是为了不让老配置报错；人格正文以代码常量为准。 */
    text: schemastery.string(),
    /** 是否附带语音使用说明，缺省视为开启。 */
    speechGuide: schemastery.boolean(),
  });

  constructor(ctx, config) {
    const basePersona = DEFAULT_PERSONA;
    const defaults = () => {
      const out = {};
      for (const key of PERSONA_FIELDS) out[key] = String(basePersona[key] ?? "");
      return out;
    };

    const effective = () => ({ ...defaults(), ...(loadPersonaOverride() || {}) });

    const currentText = () => {
      const override = loadPersonaOverride();
      const fields = { ...defaults(), ...(override || {}) };
      // 候补只在开关打开时拼进去；关掉等于这段从来没长出来过
      const growth = renderGrowthBlock();
      if (growth) fields.growthSupplement = growth;
      const body = composePersonaText(fields);
      return [PERSONA_HEADER, body].filter(Boolean).join("\n\n");
    };

    const systemPrompt = ctx.get?.("systemPrompt") ?? ctx.systemPrompt;
    if (systemPrompt && typeof systemPrompt.section === "function") {
      systemPrompt.section({
        name: PERSONA_SECTION_NAME,
        order: PERSONA_SECTION_ORDER,
        interpolate: false,
        text: () => currentText(),
      });

      if (config?.speechGuide !== false) {
        systemPrompt.section({
          name: SPEECH_SECTION_NAME,
          order: SPEECH_SECTION_ORDER,
          interpolate: false,
          text: () => SPEECH_GUIDE,
        });
      }
    }

    // 组装时剔除其它人格小节（不改动工具说明、记忆、技能等正常小节）。
    try {
      ctx.on?.("system-prompt/assemble", async (assembly, _assembleContext, next) => {
        const result = await next();
        if (result && Array.isArray(result.sections)) {
          const names = result.sections.map((section) => String(section?.name || ""));
          const dropped = names.filter((name) => isForeignPersonaSection({ name }));
          result.sections = result.sections.filter((section) => !isForeignPersonaSection(section));
          recordAssembly(names, dropped);
        }
        return result;
      });
    } catch (error) {
      console.error(
        `[dafeiyu-persona] 人格拦截器挂载失败：${error && error.message ? error.message : String(error)}`,
      );
    }

    const apiHandler = async (req, res) => {
      let pathname = "/";
      try {
        pathname =
          (new URL(req.url || "/", "http://127.0.0.1").pathname || "").replace(
            /^\/api\/dafeiyu-persona/,
            "",
          ) || "/";
      } catch {
        // 保留 "/"
      }

      if ((pathname === "/config" || pathname === "/") && req.method === "GET") {
        const override = loadPersonaOverride();
        sendJson(res, 200, {
          ok: true,
          persona: effective(),
          defaults: defaults(),
          overridden: Boolean(override),
          updatedAt: override?.updatedAt || "",
          baseText: currentText(),
          order: PERSONA_SECTION_ORDER,
          rejectsForeignPersona: true,
        });
        return;
      }

      if (pathname === "/config" && req.method === "POST") {
        const body = await collectBody(req);
        if (!body || typeof body !== "object") {
          sendJson(res, 400, { ok: false, error: "请求体不是 JSON 对象" });
          return;
        }
        const next = { ...effective() };
        for (const key of PERSONA_FIELDS) {
          if (typeof body[key] === "string") next[key] = body[key].slice(0, 20000);
        }
        try {
          const saved = savePersonaOverride(next);
          sendJson(res, 200, {
            ok: true,
            persona: { ...next, updatedAt: saved.updatedAt },
            updatedAt: saved.updatedAt,
          });
        } catch (error) {
          sendJson(res, 500, { ok: false, error: `写人格失败：${error.message}` });
        }
        return;
      }

      if (pathname === "/growth" && req.method === "GET") {
        const growth = loadGrowth();
        sendJson(res, 200, {
          ok: true,
          growth,
          block: renderGrowthBlock(growth),
        });
        return;
      }

      if (pathname === "/growth" && req.method === "POST") {
        const body = await collectBody(req);
        if (!body || typeof body !== "object" || typeof body.enabled !== "boolean") {
          sendJson(res, 400, { ok: false, error: "要传 { enabled: true / false }" });
          return;
        }
        try {
          const growth = setGrowthEnabled(body.enabled);
          sendJson(res, 200, { ok: true, growth, block: renderGrowthBlock(growth) });
        } catch (error) {
          sendJson(res, 500, { ok: false, error: `切换候补失败：${error.message}` });
        }
        return;
      }

      if (pathname === "/growth/clear" && req.method === "POST") {
        try {
          const growth = clearGrowthEntries();
          sendJson(res, 200, { ok: true, growth, block: "" });
        } catch (error) {
          sendJson(res, 500, { ok: false, error: `清空候补失败：${error.message}` });
        }
        return;
      }

      if (pathname === "/reset" && req.method === "POST") {
        try {
          resetPersonaOverride();
          sendJson(res, 200, { ok: true, persona: defaults(), defaults: defaults(), overridden: false });
        } catch (error) {
          sendJson(res, 500, { ok: false, error: `恢复失败：${error.message}` });
        }
        return;
      }

      sendJson(res, 404, { ok: false, error: `unknown route: ${pathname}` });
    };

    try {
      if (typeof ctx.inject === "function") {
        ctx.inject(["webServer"], (scoped) => {
          const server = scoped?.webServer;
          if (!server || typeof server.register !== "function") return;
          const mount = () =>
            server.register({
              kind: "prefix",
              path: "/api/dafeiyu-persona",
              handler: apiHandler,
            });
          if (typeof scoped.effect === "function") {
            scoped.effect(mount, "dafeiyu-persona: settings api");
          } else {
            mount();
          }
          console.log("[dafeiyu-persona] 人格面板数据口已挂载：/api/dafeiyu-persona");
        });
      }
    } catch (error) {
      console.error(
        `[dafeiyu-persona] 数据口挂载失败：${error && error.message ? error.message : String(error)}`,
      );
    }
  }
}

export default DafeiyuPersona;
