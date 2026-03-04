import { promises as fs } from "fs";
import path from "path";

const panelDir = process.cwd();
const repoRoot = path.resolve(panelDir, "../..");
const skillsRoot = path.join(repoRoot, "skills");
const outputPath = path.join(panelDir, "skills.json");
const outputJsPath = path.join(panelDir, "skills-data.js");
const translationCachePath = path.join(panelDir, "translation-cache.json");

const CATEGORY_RULES = [
  { category: "SEO", keywords: ["seo", "keyword", "serp", "snippet", "backlink", "schema markup"] },
  { category: "Design", keywords: ["design", "ux", "ui", "figma", "canvas", "wireframe", "typography"] },
  { category: "Negocio", keywords: ["business", "startup", "sales", "marketing", "crm", "revenue", "pricing"] },
  { category: "Projeto", keywords: ["project", "planning", "roadmap", "standup", "delivery", "management"] },
  { category: "Seguranca", keywords: ["security", "pentest", "vulnerability", "xss", "sql injection", "red-team"] },
  { category: "Infra/DevOps", keywords: ["devops", "kubernetes", "terraform", "docker", "sre", "observability", "cloud"] },
  { category: "Dados e IA", keywords: ["ai", "ml", "rag", "vector", "llm", "data", "analytics", "agent"] },
  { category: "Automacao", keywords: ["automation", "zapier", "workflow", "bot", "integration"] },
  { category: "Qualidade", keywords: ["test", "qa", "quality", "tdd", "audit", "lint", "debug"] },
  { category: "Desenvolvimento", keywords: ["frontend", "backend", "react", "next", "node", "python", "java", "api", "sql"] },
];

const CATEGORY_BASE_SCORE = {
  "Dados e IA": 4.7,
  Desenvolvimento: 4.6,
  Seguranca: 4.5,
  "Infra/DevOps": 4.4,
  Qualidade: 4.2,
  Projeto: 4.1,
  Negocio: 4.0,
  Design: 3.9,
  Automacao: 3.8,
  SEO: 3.7,
  Outros: 3.5,
};

const HIGH_DEMAND_KEYWORDS = [
  "ai", "agent", "python", "javascript", "typescript", "react", "node", "api", "cloud", "aws", "azure", "docker", "kubernetes", "security", "testing", "sql",
];
const ENTERPRISE_KEYWORDS = ["architecture", "scalability", "performance", "reliability", "compliance", "observability", "monitoring", "production"];
const NICHE_KEYWORDS = ["whatsapp", "wordpress", "shopify", "notion", "tiktok", "youtube"];

function parseDescription(markdown) {
  const match = markdown.match(/^---\n([\s\S]*?)\n---/);
  if (!match) return "Sem descricao informada.";
  const frontmatter = match[1];
  const descriptionLine = frontmatter
    .split("\n")
    .find((line) => line.trim().startsWith("description:"));
  if (!descriptionLine) return "Sem descricao informada.";
  return descriptionLine.replace("description:", "").trim().replace(/^['"]|['"]$/g, "");
}

function normalize(text) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function hasKeyword(text, wordsSet, keyword) {
  const key = normalize(keyword);
  if (!key) return false;
  if (key.includes(" ")) return text.includes(key);
  if (key.length <= 3) return wordsSet.has(key);
  return text.includes(key);
}

function categorizeSkill(name, description) {
  const text = normalize(`${name} ${description}`);
  const wordsSet = new Set(text.split(/\s+/).filter(Boolean));
  for (const rule of CATEGORY_RULES) {
    if (rule.keywords.some((keyword) => hasKeyword(text, wordsSet, keyword))) {
      return rule.category;
    }
  }
  return "Outros";
}

function computeRelevance(name, description, category) {
  const text = normalize(`${name} ${description}`);
  const wordsSet = new Set(text.split(/\s+/).filter(Boolean));
  let score = CATEGORY_BASE_SCORE[category] ?? CATEGORY_BASE_SCORE.Outros;

  if (HIGH_DEMAND_KEYWORDS.some((keyword) => hasKeyword(text, wordsSet, keyword))) score += 0.3;
  if (ENTERPRISE_KEYWORDS.some((keyword) => hasKeyword(text, wordsSet, keyword))) score += 0.2;
  if (NICHE_KEYWORDS.some((keyword) => hasKeyword(text, wordsSet, keyword))) score -= 0.2;

  const bounded = Math.max(0, Math.min(5, score));
  return Math.round(bounded * 10) / 10;
}

function starString(score) {
  const filled = Math.round(score);
  return `${"★".repeat(filled)}${"☆".repeat(5 - filled)}`;
}

async function loadTranslationCache() {
  try {
    const raw = await fs.readFile(translationCachePath, "utf8");
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

async function saveTranslationCache(cache) {
  await fs.writeFile(translationCachePath, JSON.stringify(cache, null, 2), "utf8");
}

async function translateToPtBr(text, cache) {
  const original = (text || "").trim();
  if (!original) return "Resumo indisponivel.";
  if (cache[original]) return cache[original];

  const url =
    "https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=pt&dt=t&q=" +
    encodeURIComponent(original);

  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    const translated = Array.isArray(data?.[0])
      ? data[0].map((chunk) => chunk?.[0] || "").join("").trim()
      : "";
    cache[original] = translated || original;
    return cache[original];
  } catch {
    cache[original] = original;
    return original;
  }
}

async function build() {
  const entries = await fs.readdir(skillsRoot, { withFileTypes: true });
  const skills = [];
  const translationCache = await loadTranslationCache();
  let translatedCount = 0;

  for (const entry of entries) {
    if (!entry.isDirectory() || entry.name.startsWith(".")) continue;
    const skillPath = path.join(skillsRoot, entry.name, "SKILL.md");
    try {
      const content = await fs.readFile(skillPath, "utf8");
      const description = parseDescription(content);
      const summaryPtBr = await translateToPtBr(description, translationCache);
      const category = categorizeSkill(entry.name, description);
      const relevanceScore = computeRelevance(entry.name, description, category);
      skills.push({
        id: entry.name,
        name: entry.name,
        description,
        summaryPtBr,
        category,
        relevanceScore,
        relevanceStars: starString(relevanceScore),
        trigger: `$${entry.name}`,
        relevanceMethod:
          "Score heuristico (demanda de mercado + aplicacao corporativa + nivel de nicho).",
      });
      translatedCount += 1;
      if (translatedCount % 100 === 0) console.log(`Traduzidas ${translatedCount} skills...`);
    } catch {
      // ignore folders without SKILL.md
    }
  }

  skills.sort((a, b) => a.name.localeCompare(b.name));
  await fs.writeFile(outputPath, JSON.stringify(skills, null, 2), "utf8");
  await fs.writeFile(outputJsPath, `window.SKILLS = ${JSON.stringify(skills, null, 2)};\n`, "utf8");
  await saveTranslationCache(translationCache);
  console.log(`skills.json gerado com ${skills.length} skills.`);
}

build().catch((error) => {
  console.error(error);
  process.exit(1);
});
