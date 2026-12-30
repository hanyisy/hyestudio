// Static preview only. Allocate sample totals without rounding drift.
function split(total, weights) {
  let used = 0,
    sum = 0;
  const scale = weights.reduce((a, b) => a + b);
  return weights.map((weight) => {
    sum += weight;
    const next = Math.round((total * sum) / scale);
    const value = next - used;
    used = next;
    return value;
  });
}
function metrics(visitors, views, out, demos, subs, total, inquiries) {
  return [
    visitors,
    views,
    out,
    demos,
    subs,
    total,
    (100 * subs) / visitors,
    (100 * inquiries) / visitors,
  ];
}
export function periods() {
  return [
    [
      1,
      1,
      126,
      [120, 338, 19, 28, 4, 807, 3],
      ["00–06시", "06–12시", "12–18시", "18–24시"],
      [1, 4, 7, 6],
    ],
    [
      7,
      6,
      709,
      [662, 2040, 102, 199, 27, 782, 17],
      ["6일 전", "5일 전", "4일 전", "3일 전", "2일 전", "어제", "오늘"],
      [6, 9, 8, 10, 7, 9, 11],
    ],
    [
      30,
      24,
      2430,
      [2180, 7900, 460, 678, 113, 692, 68],
      ["1–5일", "6–10일", "11–15일", "16–20일", "21–25일", "26–30일"],
      [8, 11, 10, 14, 12, 16],
    ],
  ].map(([days, n, v, prior, labels, w]) => {
    const current = metrics(v, 360 * n, 18 * n, 31 * n, 5 * n, 812, 3 * n);
    const previous = metrics(...prior);
    const cards = [
      "방문자",
      "페이지 조회",
      "서비스 이동",
      "데모 체험",
      "신규 구독",
      "누적 구독",
      "구독 전환율",
      "문의 전환율",
    ].map((label, i) => {
      const delta = (current[i] / previous[i] - 1) * 100;
      return {
        label,
        value:
          i < 6
            ? current[i].toLocaleString("ko-KR")
            : current[i].toFixed(1) + "%",
        change: (delta > 0 ? "+" : "") + delta.toFixed(1) + "%",
      };
    });
    const charts = [
      { name: "방문자", values: split(v, w) },
      {
        name: "페이지 조회",
        values: split(
          360 * n,
          w.map((x, i) => x + (i % 2 ? 3 : -1)),
        ),
      },
      {
        name: "신규 구독",
        values: split(
          5 * n,
          w.map((x, i) => x + (i % 3) * 4),
        ),
      },
      {
        name: "문의 접수",
        values: split(
          3 * n,
          w.map((x, i) => x + (i % 2 ? 0 : 4)),
        ),
      },
    ];
    return { days, n, cards, labels, charts };
  });
}
