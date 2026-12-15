import type { Repository } from '../data/repository';
import type { Item } from '../domain/types';

const DAY = 24 * 60 * 60 * 1000;

/** 開発用: `?demo` で開くと、データが空のときにサンプルを入れる（本番ビルドには含めない） */
export async function seedDemo(repo: Repository): Promise<void> {
  if ((await repo.listItems()).length > 0) return;
  const now = Date.now();
  const items: [string, string, string, number[]][] = [
    ['床屋', 'scissors', 'teal', [23, 61, 95]],
    ['観葉植物の水やり', 'watering-can', 'green', [0.2, 4, 8]],
    ['歯医者', 'tooth', 'blue', [130, 320]],
    ['電池交換', 'battery', 'yellow', [400]],
    ['シーツ交換', 'bed', 'indigo', [6]],
    ['禁煙', 'no-smoking', 'red', []],
  ];
  await repo.putItems(
    items.map(
      ([name, icon, color, days], order): Item => ({
        id: crypto.randomUUID(),
        name,
        icon,
        color,
        memo: '',
        history: days.map((d) => now - d * DAY),
        order,
        createdAt: now - 500 * DAY,
      }),
    ),
  );
}
