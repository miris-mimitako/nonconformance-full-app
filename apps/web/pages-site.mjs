import { mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { marked } from 'marked';

const here = path.dirname(fileURLToPath(import.meta.url));
const docs = path.resolve(here, '../../docs');
const dist = path.join(here, 'dist');
const base = '/nonconformance-full-app/';
const labels = ['統合レポート', 'ミリー：全体構成', 'ChatGPT：探索・機能比較', 'Antigravity：UI構成分析', 'やり取りログ'];
const esc = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
const style = `body{font-family:system-ui,sans-serif;line-height:1.8;color:#20343c;background:#f3f6f7;margin:0}main{max-width:1000px;margin:auto;padding:2rem 1.2rem}a{color:#126963}h1,h2,h3{line-height:1.4}section,article{background:white;border:1px solid #d9e4e6;border-radius:10px;padding:1.2rem;margin:1rem 0;overflow-wrap:anywhere}.table-scroll{overflow-x:auto}table{border-collapse:collapse;min-width:100%}td,th{border:1px solid #cad8da;padding:.5rem;text-align:left;min-width:8rem}pre{white-space:pre-wrap;overflow-wrap:anywhere}nav a{display:inline-block;margin:0 1rem .5rem 0}`;
const page = (title, content) => `<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)}</title><style>${style}</style></head><body><main>${content}</main></body></html>`;

export function pagesSite() {
  return { name: 'pages-site', async closeBundle() {
    const filenames = await readdir(docs);
    const files = Array.from({length: 5}, (_, i) => {
      const matches = filenames.filter(name => name.startsWith(`${59 + i}_`) && name.endsWith('.md'));
      if (matches.length !== 1) throw new Error(`資料${59 + i}が一意に見つかりません`);
      return matches[0];
    });
    await mkdir(path.join(dist, 'demo'), {recursive: true});
    const demo = await readFile(path.join(dist, 'index.html'), 'utf8');
    await writeFile(path.join(dist, 'demo/index.html'), demo.replace('<div id="root">', `<div style="padding:8px 16px;background:#fff"><a href="${base}">← トップに戻る</a></div><div id="root">`));
    await writeFile(path.join(dist, 'index.html'), page('不具合調査・資料案内', `<h1>不具合調査・資料案内</h1><section><h2><a href="${base}demo/">不具合調査アプリのサンプル</a></h2><p>架空データ・閲覧専用サンプルです。調査の流れや仮説・検証、プロセス表示をご覧いただけます。</p></section><section><h2><a href="${base}reports/kt/">KT法アプリ調査レポート</a></h2><p>公開情報をもとにした調査の統合レポートと各担当資料を掲載しています。</p></section>`));
    const reportDir = path.join(dist, 'reports/kt');
    await mkdir(reportDir, {recursive: true});
    const links = labels.map((label, i) => `<a href="${base}reports/kt/${i ? `${59+i}/` : ''}">${59+i} ${label}</a>`).join('');
    for (let i = 0; i < files.length; i++) {
      const target = i ? path.join(reportDir, String(59+i)) : reportDir;
      await mkdir(target, {recursive: true});
      const markdown = await readFile(path.join(docs, files[i]), 'utf8');
      const html = marked.parse(markdown).replaceAll('<table>', '<div class="table-scroll"><table>').replaceAll('</table>', '</table></div>');
      await writeFile(path.join(target, 'index.html'), page(`資料${59+i} ${labels[i]}`, `<nav><a href="${base}">← トップ</a>${links}</nav><article>${html}</article>`));
    }
  }};
}
