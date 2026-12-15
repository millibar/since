import { mount } from 'svelte';
import './app.css';
import App from './App.svelte';
import { createAppRepository } from './data';
import { paletteCss } from './ui/palette';

const target = document.getElementById('app');
if (!target) throw new Error('#app が見つかりません');

// カラーパレットを CSS 変数として入れる（値は src/ui/palette.ts が正）
const style = document.createElement('style');
style.textContent = paletteCss();
document.head.append(style);

async function start(el: HTMLElement) {
  const repo = await createAppRepository();
  if (import.meta.env.DEV && new URLSearchParams(location.search).has('demo')) {
    const { seedDemo } = await import('./dev/demo');
    await seedDemo(repo);
  }
  // P-02/P-05: 本番ビルドだけ Service Worker を登録する（開発中はキャッシュさせない）
  const registerSW = import.meta.env.PROD
    ? (await import('virtual:pwa-register')).registerSW
    : undefined;
  mount(App, { target: el, props: { repo, registerSW } });
}

start(target).catch((e) => {
  console.error(e);
  target.textContent =
    'データを読み込めませんでした。プライベートブラウズでは利用できない場合があります。';
});
