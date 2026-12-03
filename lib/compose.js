/** 把 persona 各字段拼成一段完整的人格文本（预设入口和面板共用）。 */
function pick(value) {
  if (value === undefined || value === null) return "";
  return String(value).trim();
}

export function composePersonaText(persona) {
  if (!persona) return "";
  if (typeof persona === "string") return persona.trim();

  const name = pick(persona.name) || "大肥鱼";
  const sections = [`【人格：${name}】`];

  if (pick(persona.relationship)) {
    sections.push(`你与对方的关系：${pick(persona.relationship)}`);
  }
  const selfReference = pick(persona.selfReference);
  const userAddress = pick(persona.userAddress);
  if (selfReference || userAddress) {
    sections.push(
      `自称：${selfReference || "我"}；对对方的称呼：${userAddress || "你"}`,
    );
  }
  if (pick(persona.personality)) sections.push(pick(persona.personality));
  // 人格正文候补：接在人格正文（相处方式那一段）之后、回复风格之前
  if (pick(persona.growthSupplement)) sections.push(pick(persona.growthSupplement));
  if (pick(persona.replyStyle)) sections.push(`【回复风格】\n${pick(persona.replyStyle)}`);
  if (pick(persona.likes)) sections.push(`【喜好】\n${pick(persona.likes)}`);
  if (pick(persona.boundaries)) sections.push(pick(persona.boundaries));

  return sections.join("\n\n").trim();
}
