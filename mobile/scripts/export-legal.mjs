// Writes the Terms and Conditions and Privacy Policy from src/data/legal.js to
// Markdown in docs/legal/, for the website (the app stores need a privacy
// policy link). Run from mobile/: node scripts/export-legal.mjs
import { readFile, mkdir, writeFile } from 'node:fs/promises';

const toUrl = (code) => `data:text/javascript;base64,${Buffer.from(code).toString('base64')}`;
const client = toUrl(await readFile(new URL('../src/config/client.js', import.meta.url), 'utf8'));
const source = (await readFile(new URL('../src/data/legal.js', import.meta.url), 'utf8')).replace(
  "'../config/client'",
  JSON.stringify(client),
);
const { LEGAL_DOCS, LEGAL_UPDATED } = await import(toUrl(source));

// "Location: while you walk…" → "**Location:** while you walk…"
const boldLabel = (text) => text.replace(/^([^:.]{2,40}):\s/, '**$1:** ');

function toMarkdown(doc) {
  const lines = [
    `# ${doc.title}`,
    '',
    `_Last updated ${LEGAL_UPDATED}_`,
    '',
    '**Summary**',
    '',
    ...doc.summary.map((text) => `- ${text}`),
    '',
    doc.intro,
    '',
  ];
  doc.sections.forEach((section, index) => {
    lines.push(`## ${index + 1}. ${section.heading}`, '');
    for (const text of section.paragraphs || []) lines.push(text, '');
    if (section.bullets?.length) lines.push(...section.bullets.map((text) => `- ${boldLabel(text)}`), '');
    for (const text of section.paragraphs2 || []) lines.push(text, '');
  });
  return `${lines.join('\n').trim()}\n`;
}

const out = new URL('../../docs/legal/', import.meta.url);
await mkdir(out, { recursive: true });
await writeFile(new URL('TERMS.md', out), toMarkdown(LEGAL_DOCS.terms));
await writeFile(new URL('PRIVACY_POLICY.md', out), toMarkdown(LEGAL_DOCS.privacy));
console.log('Wrote docs/legal/TERMS.md and docs/legal/PRIVACY_POLICY.md');
