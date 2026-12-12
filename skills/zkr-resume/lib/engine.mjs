// engine
var BASE = {
  sidebarText: "#ffffff",
  headingAlign: "left",
  uppercaseHeadings: true,
  accentHeadings: false,
  headingRule: "none",
  letterSpacing: 0,
  margins: { top: 54, bottom: 54, left: 54, right: 54 },
  nameSize: 22,
  headlineSize: 10.5,
  bodySize: 10,
  lineHeight: 1.38,
  sectionGap: 14,
  entryGap: 7,
  sidebarWidth: 190,
  bullet: "\u2022"
};
var TEMPLATE_THEMES = {
  modern: {
    ...BASE,
    id: "modern",
    layout: "band",
    font: "sans",
    accent: "#2563eb",
    sidebarBg: "#2563eb",
    headerAlign: "left",
    accentHeadings: true,
    headingRule: "short",
    nameSize: 25,
    headlineSize: 10.5,
    bodySize: 10,
    sectionGap: 15
  },
  corporate: {
    ...BASE,
    id: "corporate",
    layout: "classic",
    font: "serif",
    accent: "#1e293b",
    sidebarBg: "#1e293b",
    headerAlign: "left",
    uppercaseHeadings: true,
    accentHeadings: false,
    headingRule: "full",
    letterSpacing: 0.4,
    margins: { top: 48, bottom: 48, left: 48, right: 48 },
    nameSize: 20,
    bodySize: 9.8,
    lineHeight: 1.32,
    sectionGap: 12,
    entryGap: 6
  },
  elegant: {
    ...BASE,
    id: "elegant",
    layout: "centered",
    font: "serif",
    accent: "#9f1239",
    sidebarBg: "#9f1239",
    headerAlign: "center",
    headingAlign: "center",
    uppercaseHeadings: true,
    accentHeadings: true,
    headingRule: "short",
    letterSpacing: 1.6,
    margins: { top: 58, bottom: 58, left: 62, right: 62 },
    nameSize: 23,
    headlineSize: 10.5,
    bodySize: 10.2,
    lineHeight: 1.42,
    sectionGap: 17,
    entryGap: 8
  },
  creative: {
    ...BASE,
    id: "creative",
    layout: "sidebar",
    font: "sans",
    accent: "#a21caf",
    sidebarBg: "#a21caf",
    headerAlign: "left",
    accentHeadings: true,
    headingRule: "none",
    margins: { top: 44, bottom: 48, left: 30, right: 42 },
    nameSize: 22,
    headlineSize: 10,
    bodySize: 9.8,
    lineHeight: 1.36,
    sectionGap: 14,
    entryGap: 7,
    sidebarWidth: 186,
    bullet: "\u2022"
  },
  executive: {
    ...BASE,
    id: "executive",
    layout: "dense",
    font: "serif",
    accent: "#047857",
    sidebarBg: "#047857",
    headerAlign: "left",
    uppercaseHeadings: true,
    accentHeadings: true,
    headingRule: "accent",
    letterSpacing: 1.1,
    margins: { top: 46, bottom: 46, left: 54, right: 54 },
    nameSize: 21,
    headlineSize: 10,
    bodySize: 9.8,
    lineHeight: 1.3,
    sectionGap: 11,
    entryGap: 5
  },
  minimal: {
    ...BASE,
    id: "minimal",
    layout: "minimal",
    font: "sans",
    accent: "#475569",
    sidebarBg: "#475569",
    headerAlign: "left",
    uppercaseHeadings: false,
    accentHeadings: false,
    headingRule: "none",
    letterSpacing: 0,
    margins: { top: 66, bottom: 60, left: 66, right: 66 },
    nameSize: 23,
    headlineSize: 10.5,
    bodySize: 10.4,
    lineHeight: 1.55,
    sectionGap: 20,
    entryGap: 9,
    bullet: "\u2013"
  }
};
var DEFAULT_TEMPLATE_ID = "modern";
var TEMPLATE_IDS = Object.keys(TEMPLATE_THEMES);
function isTemplateId(id) {
  return Boolean(id && TEMPLATE_THEMES[id]);
}
function getTemplateTheme(templateId) {
  return templateId && TEMPLATE_THEMES[templateId] || TEMPLATE_THEMES[DEFAULT_TEMPLATE_ID];
}

// engine
var BULLET_PREFIXES = ["-", "\u2013", "\u2014", "\u2022", "\xB7", "*"];
function toText(value) {
  if (value === null || value === void 0) return "";
  if (typeof value === "string") return value;
  if (typeof value === "number" || typeof value === "boolean") return String(value);
  if (Array.isArray(value)) return value.map(toText).filter(Boolean).join(", ");
  if (typeof value === "object") {
    const record = value;
    for (const key of ["text", "name", "title", "label", "value"]) {
      if (typeof record[key] === "string" && record[key]) return record[key];
    }
  }
  return "";
}
function sanitizeText(value) {
  return toText(value).replace(/\r\n?/g, "\n").replace(/\t/g, "    ").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").replace(/[\u200B-\u200D\uFEFF]/g, "").replace(/\u00A0/g, " ").split("\n").map((line) => line.replace(/[ ]{2,}/g, " ").trim()).join("\n").replace(/\n{3,}/g, "\n\n").trim();
}
function splitLines(value) {
  return sanitizeText(value).split("\n").map((line) => line.trim()).filter(Boolean);
}
function stripBullet(line) {
  const trimmed = line.trimStart();
  for (const prefix of BULLET_PREFIXES) {
    if (trimmed.startsWith(prefix)) {
      const rest = trimmed.slice(prefix.length);
      if (!rest || rest.startsWith(" ")) return { text: rest.trim(), bullet: true };
    }
  }
  return { text: trimmed, bullet: false };
}
function humanizeKey(key) {
  return key.replace(/[_-]+/g, " ").replace(/([a-z0-9])([A-Z])/g, "$1 $2").replace(/\s+/g, " ").trim().replace(/^\w/, (c) => c.toUpperCase());
}
function humanizeSectionType(type) {
  return type.toLowerCase().split("_").map((word) => word.charAt(0).toUpperCase() + word.slice(1)).join(" ");
}
var RTL_STRONG = /[\u0590-\u05FF\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
var STRONG_LETTER = /\p{L}/u;
function isRtlText(text) {
  for (const char of text) {
    if (RTL_STRONG.test(char)) return true;
    if (STRONG_LETTER.test(char)) return false;
  }
  return false;
}
function containsArabic(text) {
  return /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/.test(text);
}
function containsCjk(text) {
  return /[\u2E80-\u2FDF\u3040-\u30FF\u3100-\u31BF\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\uFF66-\uFF9F\uAC00-\uD7AF]/.test(
    text
  );
}
function asRecord(value) {
  return value && typeof value === "object" && !Array.isArray(value) ? value : null;
}
function entryFromRecord(record) {
  const title = toText(record.title ?? record.role ?? record.name ?? record.degree);
  const subtitle = toText(
    record.subtitle ?? record.organization ?? record.company ?? record.institution ?? record.issuer
  );
  const period = toText(record.period ?? record.date ?? record.dates ?? record.year);
  const description = sanitizeText(record.description ?? record.summary ?? record.details ?? record.text);
  return { title, subtitle, period, description };
}
function blocksForContent(content) {
  const blocks = [];
  const consumed = /* @__PURE__ */ new Set();
  if (typeof content.text === "string" && sanitizeText(content.text)) {
    blocks.push({ kind: "text", text: sanitizeText(content.text) });
    consumed.add("text");
  }
  if (Array.isArray(content.items)) {
    const items = content.items.map(toText).map((item) => sanitizeText(item)).filter(Boolean);
    if (items.length > 0) blocks.push({ kind: "list", items });
    consumed.add("items");
  }
  if (Array.isArray(content.entries)) {
    const entries = content.entries.map(asRecord).filter((entry) => entry !== null).map(entryFromRecord).filter((entry) => entry.title || entry.subtitle || entry.description);
    if (entries.length > 0) blocks.push({ kind: "entries", entries });
    consumed.add("entries");
  }
  for (const [key, value] of Object.entries(content)) {
    if (consumed.has(key)) continue;
    const text = sanitizeText(value);
    if (!text) continue;
    blocks.push({ kind: "text", text: `${humanizeKey(key)}: ${text}` });
  }
  return blocks;
}
function normalizeResume(resume) {
  const data = resume.data ?? {};
  const name = sanitizeText(data.fullName) || sanitizeText(resume.title) || "Untitled Resume";
  const headline = sanitizeText(data.headline ?? data.jobTitle ?? data.headlineTitle);
  const contact = [data.email, data.phone, data.location, data.website, data.linkedin, data.github].map(toText).map((value) => sanitizeText(value)).filter((value, index, all) => Boolean(value) && all.indexOf(value) === index);
  const sections = resume.sections.slice().sort((a, b) => a.order - b.order).map((section2) => ({
    id: section2.id,
    type: section2.type,
    title: sanitizeText(section2.title) || humanizeSectionType(section2.type),
    blocks: blocksForContent(section2.content ?? {})
  })).filter((section2) => section2.type !== "PERSONAL_INFO" && section2.blocks.length > 0);
  return {
    title: sanitizeText(resume.title) || name,
    name,
    headline,
    contact,
    sections,
    templateId: resume.templateId ?? DEFAULT_TEMPLATE_ID
  };
}
var SIDEBAR_SECTION_TYPES = [
  "SKILLS",
  "LANGUAGES",
  "INTERESTS",
  "CERTIFICATIONS",
  "AWARDS"
];
function splitSectionsForSidebar(document) {
  const sidebar = document.sections.filter((section2) => SIDEBAR_SECTION_TYPES.includes(section2.type));
  const main = document.sections.filter((section2) => !SIDEBAR_SECTION_TYPES.includes(section2.type));
  return { sidebar, main };
}

// engine
var JSON_RESUME_SCHEMA_URL = "https://raw.githubusercontent.com/jsonresume/resume-schema/v1.0.0/schema.json";
var MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function formatJsonDate(value) {
  const text = sanitizeText(value);
  if (!text) return "";
  const match = text.match(/^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?$/);
  if (!match) return text;
  const [, year, month] = match;
  const index = month ? Number(month) - 1 : -1;
  return index >= 0 && index < 12 ? `${MONTHS[index]} ${year}` : year;
}
function jsonDateRange(startDate, endDate, fallback) {
  const start = formatJsonDate(startDate);
  const end = formatJsonDate(endDate);
  if (!start && !end) return sanitizeText(fallback);
  if (start && end) return `${start} \u2014 ${end}`;
  return start ? `${start} \u2014 Present` : end;
}
function sectionsByType(resume) {
  const map = /* @__PURE__ */ new Map();
  for (const section2 of resume.sections) map.set(section2.type, section2);
  return map;
}
function sectionText(section2) {
  if (!section2) return "";
  const content = section2.content ?? {};
  return sanitizeText(content.text);
}
function sectionItems(section2) {
  if (!section2) return [];
  const items = section2.content?.items;
  if (!Array.isArray(items)) return [];
  return items.map((item) => sanitizeText(item)).filter(Boolean);
}
function sectionEntries(section2) {
  const entries = section2?.content?.entries;
  if (!Array.isArray(entries)) return [];
  return entries.map((value) => value && typeof value === "object" ? value : null).filter((value) => value !== null).map((record) => ({
    title: sanitizeText(record.title ?? record.role ?? record.name ?? record.degree),
    subtitle: sanitizeText(
      record.subtitle ?? record.organization ?? record.company ?? record.institution ?? record.issuer
    ),
    period: sanitizeText(record.period ?? record.date ?? record.dates ?? record.year),
    description: sanitizeText(record.description ?? record.summary ?? record.details ?? record.text)
  })).filter((entry) => entry.title || entry.subtitle || entry.description);
}
function splitDescription(description) {
  const highlights = [];
  const plain = [];
  for (const line of splitLines(description)) {
    const { text, bullet } = stripBullet(line);
    if (!text) continue;
    if (bullet) highlights.push(text);
    else plain.push(text);
  }
  return { summary: plain.join("\n"), highlights };
}
function isoDates(period) {
  const matches = period.match(/\b\d{4}(?:-\d{2})?(?:-\d{2})?\b/g) ?? [];
  const [startDate, endDate] = matches;
  return { startDate, endDate };
}
function unique(values) {
  const result = [];
  for (const value of values) {
    const text = sanitizeText(value);
    if (text && !result.includes(text)) result.push(text);
  }
  return result;
}
function appResumeToJsonResume(resume) {
  const data = resume.data ?? {};
  const byType = sectionsByType(resume);
  const text = (key) => sanitizeText(data[key]);
  const summary = sectionText(byType.get("SUMMARY")) || text("summary");
  const profiles = [];
  for (const [network, key] of [
    ["LinkedIn", "linkedin"],
    ["GitHub", "github"]
  ]) {
    const url = text(key);
    if (url) profiles.push({ network, url });
  }
  const location = {};
  const locationText2 = text("location");
  if (locationText2) location.address = locationText2;
  const work = sectionEntries(byType.get("EXPERIENCE")).map((entry) => {
    const { summary: body, highlights } = splitDescription(entry.description);
    return {
      name: entry.subtitle || void 0,
      position: entry.title || void 0,
      ...isoDates(entry.period),
      x_period: entry.period || void 0,
      summary: body || void 0,
      highlights: highlights.length > 0 ? highlights : void 0
    };
  });
  const education = sectionEntries(byType.get("EDUCATION")).map((entry) => {
    const { summary: body, highlights } = splitDescription(entry.description);
    return {
      institution: entry.subtitle || void 0,
      area: entry.title || void 0,
      ...isoDates(entry.period),
      x_period: entry.period || void 0,
      score: body || void 0,
      courses: highlights.length > 0 ? highlights : void 0
    };
  });
  const projectEntries = sectionEntries(byType.get("PROJECTS"));
  const projectItems = sectionItems(byType.get("PROJECTS"));
  const projects = projectEntries.map((entry) => {
    const { summary: body, highlights } = splitDescription(entry.description);
    return {
      name: entry.title || void 0,
      description: body || void 0,
      highlights: highlights.length > 0 ? highlights : void 0,
      ...isoDates(entry.period),
      x_period: entry.period || void 0,
      entity: entry.subtitle || void 0
    };
  });
  if (projectItems.length > 0) {
    projects.push({ name: "Projects", keywords: projectItems });
  }
  const skills = sectionItems(byType.get("SKILLS")).map((item) => ({ name: item }));
  const languages = sectionItems(byType.get("LANGUAGES")).map((item) => {
    const match = item.match(/^(.*?)\s*\((.*)\)$/);
    return match ? { language: match[1].trim(), fluency: match[2].trim() } : { language: item };
  });
  const interests = sectionItems(byType.get("INTERESTS")).map((item) => ({ name: item }));
  const certificates = sectionItems(byType.get("CERTIFICATIONS")).map((item) => ({ name: item }));
  const awards = sectionItems(byType.get("AWARDS")).map((item) => ({ title: item }));
  const references = sectionEntries(byType.get("REFERENCES")).map((entry) => ({
    name: entry.title || void 0,
    reference: entry.description || void 0
  }));
  const knownTypes = /* @__PURE__ */ new Set([
    "PERSONAL_INFO",
    "SUMMARY",
    "EXPERIENCE",
    "EDUCATION",
    "SKILLS",
    "LANGUAGES",
    "PROJECTS",
    "CERTIFICATIONS",
    "AWARDS",
    "INTERESTS",
    "REFERENCES"
  ]);
  const customSections = resume.sections.filter((section2) => !knownTypes.has(section2.type)).map((section2) => ({ type: section2.type, title: section2.title, content: section2.content }));
  const json = {
    $schema: JSON_RESUME_SCHEMA_URL,
    basics: {
      name: text("fullName") || sanitizeText(resume.title) || void 0,
      label: text("headline") || text("jobTitle") || void 0,
      email: text("email") || void 0,
      phone: text("phone") || void 0,
      url: text("website") || void 0,
      summary: summary || void 0,
      location: Object.keys(location).length > 0 ? location : void 0,
      profiles: profiles.length > 0 ? profiles : void 0
    },
    work: work.length > 0 ? work : void 0,
    education: education.length > 0 ? education : void 0,
    projects: projects.length > 0 ? projects : void 0,
    skills: skills.length > 0 ? skills : void 0,
    languages: languages.length > 0 ? languages : void 0,
    interests: interests.length > 0 ? interests : void 0,
    certificates: certificates.length > 0 ? certificates : void 0,
    awards: awards.length > 0 ? awards : void 0,
    references: references.length > 0 ? references : void 0,
    meta: {
      version: "v1.0.0",
      x_title: sanitizeText(resume.title) || void 0,
      ...customSections.length > 0 ? { x_sections: customSections } : {}
    }
  };
  return json;
}
function entryBlocks(entries) {
  return entries.length > 0 ? [{ kind: "entries", entries }] : [];
}
function listBlock(items) {
  return items.length > 0 ? [{ kind: "list", items }] : [];
}
function textBlock(text) {
  return text ? [{ kind: "text", text }] : [];
}
function section(type, blocks, title) {
  return {
    id: `json-${type.toLowerCase()}`,
    type,
    title: sanitizeText(title) || humanizeSectionType(type),
    blocks
  };
}
function withHighlights(summary, highlights) {
  const lines = [...splitLines(summary)];
  for (const highlight of highlights ?? []) {
    const text = sanitizeText(highlight);
    if (text) lines.push(`- ${text}`);
  }
  return lines.join("\n");
}
function locationText(location) {
  if (!location) return "";
  return unique([location.city, location.region, location.address, location.postalCode, location.countryCode]).map(sanitizeText).filter(Boolean).join(", ");
}
function normalizeJsonResume(resume, options = {}) {
  const basics = resume.basics ?? {};
  const name = sanitizeText(basics.name) || sanitizeText(options.title) || "Untitled Resume";
  const contact = unique([
    sanitizeText(basics.email),
    sanitizeText(basics.phone),
    locationText(basics.location),
    sanitizeText(basics.url),
    ...(basics.profiles ?? []).map((profile) => sanitizeText(profile.url))
  ]).filter(Boolean);
  const sections = [];
  if (sanitizeText(basics.summary)) {
    sections.push(section("SUMMARY", textBlock(sanitizeText(basics.summary))));
  }
  const work = (resume.work ?? []).map((item) => ({
    title: sanitizeText(item.position),
    subtitle: sanitizeText(item.name),
    period: jsonDateRange(item.startDate, item.endDate, item.x_period),
    description: withHighlights(item.summary, item.highlights)
  }));
  if (work.some((entry) => entry.title || entry.subtitle)) sections.push(section("EXPERIENCE", entryBlocks(work)));
  const education = (resume.education ?? []).map((item) => {
    const study = [sanitizeText(item.studyType), sanitizeText(item.area)].filter(Boolean).join(" in ");
    return {
      title: study || sanitizeText(item.area),
      subtitle: sanitizeText(item.institution),
      period: jsonDateRange(item.startDate, item.endDate, item.x_period),
      description: withHighlights(sanitizeText(item.score), item.courses)
    };
  });
  if (education.some((entry) => entry.title || entry.subtitle)) sections.push(section("EDUCATION", entryBlocks(education)));
  const skillItems = unique(
    (resume.skills ?? []).flatMap((skill) => {
      const name2 = sanitizeText(skill.name);
      const keywords = (skill.keywords ?? []).map(sanitizeText).filter(Boolean);
      return name2 && keywords.length > 0 ? [`${name2}: ${keywords.join(", ")}`] : [name2 || keywords.join(", ")];
    })
  ).filter(Boolean);
  sections.push(...skillItems.length > 0 ? [section("SKILLS", listBlock(skillItems))] : []);
  const languageItems = (resume.languages ?? []).map((item) => {
    const language = sanitizeText(item.language);
    const fluency = sanitizeText(item.fluency);
    return language ? fluency ? `${language} (${fluency})` : language : "";
  }).filter(Boolean);
  sections.push(...languageItems.length > 0 ? [section("LANGUAGES", listBlock(languageItems))] : []);
  const projectEntries = (resume.projects ?? []).map((item) => ({
    title: sanitizeText(item.name),
    subtitle: sanitizeText(item.entity) || (item.roles ?? []).map(sanitizeText).filter(Boolean).join(", "),
    period: jsonDateRange(item.startDate, item.endDate, item.x_period),
    description: withHighlights(item.description, item.highlights)
  }));
  const projectKeywords = unique((resume.projects ?? []).flatMap((item) => (item.keywords ?? []).map(sanitizeText)));
  const projectBlocks = [...entryBlocks(projectEntries), ...listBlock(projectKeywords)];
  sections.push(...projectBlocks.length > 0 ? [section("PROJECTS", projectBlocks)] : []);
  const certificateItems = unique(
    (resume.certificates ?? []).map((item) => {
      const name2 = sanitizeText(item.name);
      const issuer = sanitizeText(item.issuer);
      return name2 ? issuer ? `${name2} \u2014 ${issuer}` : name2 : "";
    })
  ).filter(Boolean);
  sections.push(...certificateItems.length > 0 ? [section("CERTIFICATIONS", listBlock(certificateItems))] : []);
  const awardItems = unique(
    (resume.awards ?? []).map((item) => {
      const title = sanitizeText(item.title);
      const awarder = sanitizeText(item.awarder);
      return title ? awarder ? `${title} \u2014 ${awarder}` : title : "";
    })
  ).filter(Boolean);
  sections.push(...awardItems.length > 0 ? [section("AWARDS", listBlock(awardItems))] : []);
  const volunteer = (resume.volunteer ?? []).map((item) => ({
    title: sanitizeText(item.position),
    subtitle: sanitizeText(item.organization),
    period: jsonDateRange(item.startDate, item.endDate, item.x_period),
    description: withHighlights(item.summary, item.highlights)
  }));
  if (volunteer.some((entry) => entry.title || entry.subtitle)) {
    sections.push(section("EXPERIENCE", entryBlocks(volunteer), "Volunteer Experience"));
  }
  const publicationItems = unique(
    (resume.publications ?? []).map((item) => {
      const name2 = sanitizeText(item.name);
      const publisher = sanitizeText(item.publisher);
      return name2 ? publisher ? `${name2} \u2014 ${publisher}` : name2 : "";
    })
  ).filter(Boolean);
  if (publicationItems.length > 0) sections.push(section("PROJECTS", listBlock(publicationItems), "Publications"));
  const interestItems = unique(
    (resume.interests ?? []).flatMap((item) => {
      const name2 = sanitizeText(item.name);
      const keywords = (item.keywords ?? []).map(sanitizeText).filter(Boolean);
      return name2 ? [keywords.length > 0 ? `${name2}: ${keywords.join(", ")}` : name2] : keywords;
    })
  ).filter(Boolean);
  sections.push(...interestItems.length > 0 ? [section("INTERESTS", listBlock(interestItems))] : []);
  const referenceEntries = (resume.references ?? []).map((item) => ({
    title: sanitizeText(item.name),
    subtitle: "",
    period: "",
    description: sanitizeText(item.reference)
  }));
  if (referenceEntries.some((entry) => entry.title || entry.description)) {
    sections.push(section("REFERENCES", entryBlocks(referenceEntries)));
  }
  return {
    title: sanitizeText(options.title) || sanitizeText(resume.meta?.x_title) || name,
    name,
    headline: sanitizeText(basics.label),
    contact,
    sections,
    templateId: sanitizeText(options.templateId) || DEFAULT_TEMPLATE_ID
  };
}
function parseJsonResume(text) {
  const value = JSON.parse(text);
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error("JSON Resume must be an object");
  }
  return value;
}
function jsonResumeToRecord(resume, options = {}) {
  const document = normalizeJsonResume(resume, { templateId: options.templateId });
  const sections = document.sections.map((item, index) => {
    const entries = item.blocks.flatMap((block) => block.kind === "entries" ? block.entries : []);
    const items = item.blocks.flatMap((block) => block.kind === "list" ? block.items : []);
    const text = item.blocks.flatMap((block) => block.kind === "text" ? [block.text] : []).join("\n\n");
    const content = {};
    if (entries.length > 0) content.entries = entries;
    if (items.length > 0) content.items = items;
    if (text) content.text = text;
    return {
      id: `${options.id ?? "imported"}-${index}`,
      type: item.type,
      title: item.title,
      order: index,
      content
    };
  });
  return {
    title: document.title,
    templateId: document.templateId,
    data: {
      fullName: document.name,
      headline: document.headline,
      summary: sanitizeText(resume.basics?.summary)
    },
    sections
  };
}

// engine
function documentToPlainText(document) {
  const lines = [];
  lines.push(document.name);
  if (document.headline) lines.push(document.headline);
  if (document.contact.length > 0) lines.push(document.contact.join(" \xB7 "));
  for (const section2 of document.sections) {
    lines.push(`
${section2.title}`);
    for (const block of section2.blocks) {
      if (block.kind === "text") {
        lines.push(...splitLines(block.text));
      } else if (block.kind === "list") {
        lines.push(block.items.join(", "));
      } else {
        for (const entry of block.entries) {
          lines.push([entry.title, entry.subtitle, entry.period].filter(Boolean).join(" \u2014 "));
          if (entry.description) lines.push(...splitLines(entry.description));
        }
      }
    }
  }
  return lines.join("\n").trim();
}
function buildResumePlainText(data, sections) {
  return documentToPlainText(normalizeResume({ title: "", templateId: null, data, sections }));
}

// engine
var STOP_WORDS = /* @__PURE__ */ new Set([
  "the",
  "a",
  "an",
  "and",
  "or",
  "of",
  "to",
  "in",
  "on",
  "for",
  "with",
  "is",
  "are",
  "we",
  "you",
  "our",
  "your",
  "as",
  "at",
  "by",
  "be",
  "will",
  "this",
  "that",
  "it",
  "from",
  "have",
  "has",
  "who",
  "which",
  "their",
  "they"
]);
function extractKeywords(text, limit = 10) {
  const counts = /* @__PURE__ */ new Map();
  const words = text.toLowerCase().replace(/[^a-z0-9+.#\s]/g, " ").split(/\s+/).filter((w) => w.length > 2 && !STOP_WORDS.has(w));
  for (const word of words) {
    counts.set(word, (counts.get(word) ?? 0) + 1);
  }
  return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, limit).map(([word]) => word);
}
function atsOptimize(dto) {
  const jobKeywords = extractKeywords(dto.jobDescription, 15);
  const resumeLower = dto.resumeText.toLowerCase();
  const matched = jobKeywords.filter((kw) => resumeLower.includes(kw));
  const missing = jobKeywords.filter((kw) => !resumeLower.includes(kw));
  const score = Math.round(matched.length / Math.max(jobKeywords.length, 1) * 100);
  return {
    optimizedText: dto.resumeText,
    matchedKeywords: matched,
    missingKeywords: missing.slice(0, 10),
    score
  };
}
function scoreResume(dto) {
  const wordCount = dto.resumeText.trim().split(/\s+/).filter(Boolean).length;
  const hasNumbers = /\d/.test(dto.resumeText);
  const hasActionVerbs = /\b(led|built|launched|designed|managed|improved|increased|reduced|delivered|created)\b/i.test(dto.resumeText);
  const structure = Math.min(100, 60 + (wordCount > 150 ? 20 : 0) + (wordCount > 300 ? 10 : 0));
  const impact = hasNumbers ? 85 : 55;
  const formatting = wordCount > 50 ? 82 : 60;
  let keywords = 70;
  if (dto.jobDescription) {
    const jobKeywords = extractKeywords(dto.jobDescription, 15);
    const resumeLower = dto.resumeText.toLowerCase();
    const matched = jobKeywords.filter((kw) => resumeLower.includes(kw));
    keywords = Math.round(matched.length / Math.max(jobKeywords.length, 1) * 100);
  }
  const score = Math.round((structure + impact + formatting + keywords) / 4);
  return {
    score,
    feedback: { structure, keywords, impact, formatting },
    suggestions: [
      !hasActionVerbs ? "Start bullet points with strong action verbs (Led, Built, Launched)." : null,
      !hasNumbers ? "Add measurable results and numbers to quantify your impact." : null,
      wordCount < 150 ? "Your resume looks short \u2014 consider adding more detail to key roles." : null
    ].filter((s) => !!s)
  };
}

// engine
var LAM = 1604;
var TATWEEL = 1600;
var FORMS = {
  1569: [65152],
  // ء
  1570: [65153, 65154],
  // آ
  1571: [65155, 65156],
  // أ
  1572: [65157, 65158],
  // ؤ
  1573: [65159, 65160],
  // إ
  1574: [65161, 65162, 65163, 65164],
  // ئ
  1575: [65165, 65166],
  // ا
  1576: [65167, 65168, 65169, 65170],
  // ب
  1577: [65171, 65172],
  // ة
  1578: [65173, 65174, 65175, 65176],
  // ت
  1579: [65177, 65178, 65179, 65180],
  // ث
  1580: [65181, 65182, 65183, 65184],
  // ج
  1581: [65185, 65186, 65187, 65188],
  // ح
  1582: [65189, 65190, 65191, 65192],
  // خ
  1583: [65193, 65194],
  // د
  1584: [65195, 65196],
  // ذ
  1585: [65197, 65198],
  // ر
  1586: [65199, 65200],
  // ز
  1587: [65201, 65202, 65203, 65204],
  // س
  1588: [65205, 65206, 65207, 65208],
  // ش
  1589: [65209, 65210, 65211, 65212],
  // ص
  1590: [65213, 65214, 65215, 65216],
  // ض
  1591: [65217, 65218, 65219, 65220],
  // ط
  1592: [65221, 65222, 65223, 65224],
  // ظ
  1593: [65225, 65226, 65227, 65228],
  // ع
  1594: [65229, 65230, 65231, 65232],
  // غ
  1601: [65233, 65234, 65235, 65236],
  // ف
  1602: [65237, 65238, 65239, 65240],
  // ق
  1603: [65241, 65242, 65243, 65244],
  // ك
  1604: [65245, 65246, 65247, 65248],
  // ل
  1605: [65249, 65250, 65251, 65252],
  // م
  1606: [65253, 65254, 65255, 65256],
  // ن
  1607: [65257, 65258, 65259, 65260],
  // ه
  1608: [65261, 65262],
  // و
  1609: [65263, 65264],
  // ى
  1610: [65265, 65266, 65267, 65268],
  // ي
  // Persian / Urdu letters
  1657: [64358, 64359, 64360, 64361],
  // ٹ
  1662: [64342, 64343, 64344, 64345],
  // پ
  1670: [64378, 64379, 64380, 64381],
  // چ
  1672: [64392, 64393],
  // ڈ
  1681: [64396, 64397],
  // ڑ
  1688: [64394, 64395],
  // ژ
  1705: [64398, 64399, 64400, 64401],
  // ک
  1711: [64402, 64403, 64404, 64405],
  // گ
  1722: [64414, 64415],
  // ں
  1726: [64426, 64427, 64428, 64429],
  // ھ
  1729: [64422, 64423, 64424, 64425],
  // ہ
  1740: [64508, 64509, 64510, 64511],
  // ی
  1746: [64430, 64431]
  // ے
};
var LAM_ALEF = {
  1570: [65269, 65270],
  1571: [65271, 65272],
  1573: [65273, 65274],
  1575: [65275, 65276]
};
function isArabicMark(codePoint) {
  return codePoint >= 1552 && codePoint <= 1562 || codePoint >= 1611 && codePoint <= 1631 || codePoint === 1648 || codePoint >= 1750 && codePoint <= 1756 || codePoint >= 1759 && codePoint <= 1764 || codePoint >= 1767 && codePoint <= 1768 || codePoint >= 1770 && codePoint <= 1773 || codePoint >= 2259 && codePoint <= 2273 || codePoint >= 2275 && codePoint <= 2303;
}
function canJoinNext(codePoint) {
  if (codePoint === TATWEEL) return true;
  const forms = FORMS[codePoint];
  return forms !== void 0 && forms.length === 4;
}
function canJoinPrev(codePoint) {
  if (codePoint === TATWEEL) return true;
  const forms = FORMS[codePoint];
  return forms !== void 0 && forms.length >= 2;
}
function toClusters(text) {
  const clusters = [];
  for (const char of text) {
    const codePoint = char.codePointAt(0);
    if (codePoint === void 0) continue;
    if (isArabicMark(codePoint) && clusters.length > 0) {
      clusters[clusters.length - 1].marks.push(codePoint);
      continue;
    }
    clusters.push({ base: codePoint, marks: [] });
  }
  return clusters;
}
function reverseClusters(text) {
  const clusters = toClusters(text);
  let result = "";
  for (let index = clusters.length - 1; index >= 0; index -= 1) {
    const cluster = clusters[index];
    result += String.fromCodePoint(cluster.base);
    for (const mark of cluster.marks) result += String.fromCodePoint(mark);
  }
  return result;
}
function shapeArabic(text) {
  const clusters = toClusters(text);
  let result = "";
  for (let index = 0; index < clusters.length; index += 1) {
    const cluster = clusters[index];
    const nextCluster = clusters[index + 1];
    const ligature = nextCluster ? LAM_ALEF[nextCluster.base] : void 0;
    if (cluster.base === LAM && nextCluster && ligature) {
      const previousJoins2 = index > 0 && canJoinNext(clusters[index - 1].base);
      result += String.fromCodePoint(previousJoins2 ? ligature[1] : ligature[0]);
      index += 1;
      continue;
    }
    const forms = FORMS[cluster.base];
    if (!forms) {
      result += String.fromCodePoint(cluster.base);
      for (const mark of cluster.marks) result += String.fromCodePoint(mark);
      continue;
    }
    const previousJoins = index > 0 && canJoinNext(clusters[index - 1].base);
    const nextJoins = nextCluster !== void 0 && canJoinPrev(nextCluster.base);
    let form;
    if (forms.length === 1) {
      form = forms[0];
    } else if (forms.length === 2) {
      form = previousJoins ? forms[1] : forms[0];
    } else if (previousJoins && nextJoins) {
      form = forms[3];
    } else if (previousJoins) {
      form = forms[1];
    } else if (nextJoins) {
      form = forms[2];
    } else {
      form = forms[0];
    }
    result += String.fromCodePoint(form);
    for (const mark of cluster.marks) result += String.fromCodePoint(mark);
  }
  return result;
}

// engine
var ARABIC = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
var HEBREW = /[\u0590-\u05FF\uFB1D-\uFB4F]/;
var CJK = /[\u2E80-\u2FDF\u3040-\u30FF\u3100-\u31BF\u3400-\u4DBF\u4E00-\u9FFF\uF900-\uFAFF\uAC00-\uD7AF\uFF01-\uFF60]/;
var LETTER_OR_NUMBER = /[\p{L}\p{N}]/u;
function scriptOf(char) {
  if (ARABIC.test(char)) return "arabic";
  if (HEBREW.test(char)) return "hebrew";
  if (CJK.test(char)) return "cjk";
  return "latin";
}
function directionOf(char) {
  if (ARABIC.test(char) || HEBREW.test(char)) return "rtl";
  if (LETTER_OR_NUMBER.test(char)) return "ltr";
  return "neutral";
}
function isRtlScript(char) {
  return ARABIC.test(char) || HEBREW.test(char);
}
function segmentText(text) {
  const segments = [];
  for (const char of text) {
    const dir = directionOf(char);
    const last = segments[segments.length - 1];
    if (last && last.dir === dir) last.text += char;
    else segments.push({ text: char, dir });
  }
  return segments;
}
function resolveNeutrals(segments, base) {
  return segments.map((segment, index) => {
    if (segment.dir !== "neutral") return segment;
    let before = "neutral";
    for (let i = index - 1; i >= 0; i -= 1) {
      if (segments[i].dir !== "neutral") {
        before = segments[i].dir;
        break;
      }
    }
    let after = "neutral";
    for (let i = index + 1; i < segments.length; i += 1) {
      if (segments[i].dir !== "neutral") {
        after = segments[i].dir;
        break;
      }
    }
    const dir = before === after && before !== "neutral" ? before : base;
    return { ...segment, dir };
  });
}
function mergeSegments(segments) {
  const merged = [];
  for (const segment of segments) {
    if (!segment.text) continue;
    const last = merged[merged.length - 1];
    if (last && last.dir === segment.dir) last.text += segment.text;
    else merged.push({ ...segment });
  }
  return merged;
}
function splitByScript(text) {
  const parts = [];
  for (const char of text) {
    const script = scriptOf(char);
    const last = parts[parts.length - 1];
    if (last && last.script === script) last.text += char;
    else parts.push({ text: char, script });
  }
  return parts;
}
function baseDirection(text) {
  for (const char of text) {
    if (isRtlScript(char)) return "rtl";
    if (LETTER_OR_NUMBER.test(char)) return "ltr";
  }
  return "ltr";
}
function toVisualRuns(line) {
  if (!line) return [];
  const base = baseDirection(line);
  const segments = mergeSegments(resolveNeutrals(segmentText(line), base));
  const ordered = base === "rtl" ? segments.slice().reverse() : segments;
  const runs = [];
  for (const segment of ordered) {
    if (segment.dir === "ltr") {
      for (const part of splitByScript(segment.text)) {
        runs.push({ text: part.text, script: part.script, rtl: false });
      }
      continue;
    }
    let shaped = "";
    for (const part of splitByScript(segment.text)) {
      shaped += part.script === "arabic" ? shapeArabic(part.text) : part.text;
    }
    const reversed = reverseClusters(shaped);
    for (const part of splitByScript(reversed)) {
      runs.push({ text: part.text, script: part.script, rtl: true });
    }
  }
  return mergeRuns(runs);
}
function mergeRuns(runs) {
  const merged = [];
  for (const run of runs) {
    if (!run.text) continue;
    const last = merged[merged.length - 1];
    if (last && last.rtl === run.rtl && last.script === run.script) last.text += run.text;
    else merged.push({ ...run });
  }
  return merged;
}
function stripArabicMarks(text) {
  let result = "";
  for (const char of text) {
    const codePoint = char.codePointAt(0);
    if (codePoint !== void 0 && isArabicMark(codePoint)) continue;
    result += char;
  }
  return result;
}
export {
  DEFAULT_TEMPLATE_ID,
  JSON_RESUME_SCHEMA_URL,
  SIDEBAR_SECTION_TYPES,
  TEMPLATE_IDS,
  TEMPLATE_THEMES,
  appResumeToJsonResume,
  atsOptimize,
  baseDirection,
  buildResumePlainText,
  containsArabic,
  containsCjk,
  documentToPlainText,
  extractKeywords,
  formatJsonDate,
  getTemplateTheme,
  humanizeKey,
  humanizeSectionType,
  isArabicMark,
  isRtlScript,
  isRtlText,
  isTemplateId,
  jsonDateRange,
  jsonResumeToRecord,
  normalizeJsonResume,
  normalizeResume,
  parseJsonResume,
  reverseClusters,
  sanitizeText,
  scoreResume,
  scriptOf,
  shapeArabic,
  splitByScript,
  splitLines,
  splitSectionsForSidebar,
  stripArabicMarks,
  stripBullet,
  toClusters,
  toText,
  toVisualRuns
};
