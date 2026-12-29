import { cp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const dist = path.join(here, 'dist');
const base = '/nonconformance-full-app/';

export function pagesSite() {
  return { name: 'pages-site', async closeBundle() {
    await mkdir(path.join(dist, 'demo'), {recursive: true});
    const demo = await readFile(path.join(dist, 'index.html'), 'utf8');
    await writeFile(path.join(dist, 'demo/index.html'), demo.replace('<div id="root">', `<div style="padding:8px 16px;background:#fff"><a href="${base}">← トップに戻る</a></div><div id="root">`));
    await cp(path.join(here, 'pages-kt'), path.join(dist, 'kt'), {recursive: true});
    await Promise.all(['change-kt-a', 'change-kt-b'].map(dir => cp(path.join(here, 'pages-change-kt'), path.join(dist, dir), {recursive: true})));
    await cp(path.join(here, 'pages-change-kt-c'), path.join(dist, 'change-kt-c'), {recursive: true});
    await cp(path.join(here, 'pages-change-kt-d'), path.join(dist, 'change-kt-d'), {recursive: true});
    await writeFile(path.join(dist, 'index.html'), `<!doctype html><html lang="ja"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>不具合調査・デモ案内</title><style>body{font-family:system-ui,sans-serif;line-height:1.8;color:#20343c;background:#f3f6f7;margin:0}main{max-width:1000px;margin:auto;padding:2rem 1.2rem}a{color:#126963}section{background:white;border:1px solid #d9e4e6;border-radius:10px;padding:1.2rem;margin:1rem 0}</style></head><body><main><h1>不具合調査・デモ案内</h1><section><h2><a href="${base}demo/">不具合調査アプリのサンプル</a></h2><p>架空データ・閲覧専用サンプルです。調査の流れや仮説・検証、プロセス表示をご覧いただけます。</p></section><section><h2><a href="${base}kt/">KT法アプリのサンプル</a></h2><p>架空の問題を IS / IS NOT で比較し、候補の判定を試せます。</p></section><section><h2>Change Analysis × KT法 UI比較</h2><p>同じ架空事例を異なる起点から検討できます。</p><p><a href="${base}change-kt-a/">A案：タイムライン主軸</a> — 変更イベントから対照と候補を確認します。</p><p><a href="${base}change-kt-b/">B案：IS / IS NOT表主軸</a> — 対照と候補の判定を一覧します。</p><p><a href="${base}change-kt-c/">C案：統合タイムラインチャート</a> — 変更・対照・候補の全体像をまとめて確認します。</p></section></main></body></html>`);
    const top = await readFile(path.join(dist, 'index.html'), 'utf8');
    await writeFile(path.join(dist, 'index.html'), top.replace('</section></main>', `<p><a href="${base}change-kt-d/">D案：折り畳み俯瞰タイムライン</a> — 変更をまとめ、必要な部分を展開します。</p></section></main>`));
  }};
}
