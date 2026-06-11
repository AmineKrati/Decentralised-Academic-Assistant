#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
// use global fetch available in Node.js 18+
import { marked } from 'marked';
import puppeteer from 'puppeteer';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..', '..');
const outDir = path.join(root, 'reports');
if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });
const outPdf = path.join(outDir, 'project-report.pdf');

async function fetchLab() {
  try {
    const res = await globalThis.fetch('https://mehditmimi.com/courses/blockchain/modules/project');
    if (!res.ok) return '';
    const text = await res.text();
    return text.replace(/\s+/g, ' ');
  } catch (e) {
    return '';
  }
}

function readLocal(file) {
  try {
    return fs.readFileSync(path.join(root, file), 'utf8');
  } catch {
    return '';
  }
}

function buildMarkdown(labHtml, readme, arch) {
  return [
    '# Decentralised Academic Assistant — Project Report',
    `Generated: ${new Date().toISOString()}`,
    '---',
    '## Course Lab Summary (source: mehditmimi.com)',
    labHtml ? labHtml : 'Could not fetch lab page.',
    '---',
    '## Project README',
    readme || 'No README available.',
    '---',
    '## Architecture',
    arch || 'No architecture doc available.',
    '---',
    '## Local status',
    'This report was generated from the local repository snapshot. Key files included: README.md, docs/architecture.md, backend/.env (not printed).',
  ].join('\n\n');
}

function markdownToHtml(md) {
  const css = `
    body{font-family: -apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial;line-height:1.6;padding:24px}
    h1,h2,h3{color:#111}
    pre{background:#f6f8fa;padding:12px;border-radius:6px;overflow:auto}
    code{background:#f6f8fa;padding:2px 6px;border-radius:4px}
    .meta{color:#666;font-size:0.9em}
  `;
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style></head><body>${marked.parse(md)}</body></html>`;
}

async function run() {
  const labHtml = await fetchLab();
  const readme = readLocal('README.md');
  const arch = readLocal('docs/architecture.md');

  const md = buildMarkdown(labHtml, readme, arch);
  const html = markdownToHtml(md);

  const htmlPath = path.join(outDir, 'project-report.html');
  fs.writeFileSync(htmlPath, html, 'utf8');

  console.log('Rendering PDF (this may take a moment)...');
  // Try launching Chromium. If Puppeteer's bundled Chromium is missing, try local Chrome.
  let browser;
  try {
    browser = await puppeteer.launch({ headless: 'new', args: ['--no-sandbox', '--disable-setuid-sandbox'] });
  } catch (e) {
    const chromePath = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
    console.warn('Default Chromium launch failed, trying local Chrome at', chromePath);
    browser = await puppeteer.launch({ headless: 'new', executablePath: chromePath, args: ['--no-sandbox', '--disable-setuid-sandbox'] });
  }
  const page = await browser.newPage();
  await page.setContent(html, { waitUntil: 'load' });
  await page.pdf({ path: outPdf, format: 'A4', printBackground: true, margin: { top: '20mm', bottom: '20mm' } });
  await browser.close();
  console.log('PDF generated at', outPdf);
}

run().catch((e) => { console.error(e); process.exit(1); });
