/** 期間（epoch ms の開始〜終了）。表示は formatSpan(from, to) で行う */
export interface Span {
  from: number;
  to: number;
}

export interface Stats {
  count: number;
  /** 平均間隔（最新の記録で終わる、平均と同じ長さの期間として表す） */
  average: Span;
  /** 最長間隔（現在の経過も含めて比較） */
  longest: Span;
  longestIsCurrent: boolean;
  /** 前回の間隔（最新とその 1 つ前） */
  previous: Span;
}

/** F-DETAIL-03: 各記録の、1 つ古い記録からの間隔。最古の記録は null */
export function intervals(history: readonly number[]): (number | null)[] {
  return history.map((t, i) => {
    const older = history[i + 1];
    return older === undefined ? null : t - older;
  });
}

/** F-DETAIL-02: 統計。記録が 2 件未満なら null */
export function computeStats(history: readonly number[], now: number): Stats | null {
  const [latest, prev] = history;
  const oldest = history.at(-1);
  if (latest === undefined || prev === undefined || oldest === undefined) return null;

  const averageMs = (latest - oldest) / (history.length - 1);

  let longest: Span = { from: latest, to: now };
  let longestIsCurrent = true;
  for (let i = 0; i < history.length - 1; i++) {
    const to = history[i] as number;
    const from = history[i + 1] as number;
    if (to - from > longest.to - longest.from) {
      longest = { from, to };
      longestIsCurrent = false;
    }
  }

  return {
    count: history.length,
    average: { from: latest - averageMs, to: latest },
    longest,
    longestIsCurrent,
    previous: { from: prev, to: latest },
  };
}
