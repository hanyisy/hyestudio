export const topics = [
  "신규 프로젝트",
  "실험적인 아이디어 및 프로토타입",
  "신규 서비스 출시",
  "사전 체험 모집",
  "판매 가능한 프로젝트 및 상품 소식",
  "협업 및 참여자 모집",
];
export const fields = {
  problem: "기획 배경과 문제",
  audience: "대상 사용자",
  features: "주요 기능",
  owner: "담당 범위",
  period: "제작 기간",
  stack: "기술 스택",
  process: "설계와 구현",
  solution: "문제 해결",
  history: "개선 이력",
  results: "운영·테스트 결과",
  ai: "AI 활용과 기여도",
};
export const cases = {
  toolaybox: {
    screen: "/toolaybox-demo.png",
    problem:
      "게시 채널마다 글자 수 기준이 달라 원고를 수정할 때 편집기와 게시 화면을 여러 번 오가야 했습니다. 외부 서버로 초안을 보내지 않고도 두 기준을 비교할 수 있도록 설계했습니다.",
    audience: "채널별로 문구를 다듬는 에디터와 마케터",
    features: "실시간 글자 수 계산 · 공백 제외 결과 비교",
    owner: "입력 흐름 기획, 인터페이스 설계와 프론트엔드 검수",
    period: "2025.03 – 2025.04",
    stack: "JavaScript · CSS · Web API",
    process:
      "별도 실행 버튼을 두는 안과 입력 즉시 갱신하는 안을 비교했습니다. 수정할 때마다 손이 키보드를 떠나지 않도록 입력 이벤트에 계산을 연결했습니다.",
    solution:
      "줄바꿈도 공백으로 처리하고 유니코드 코드 포인트 단위로 계산했습니다. 결합 이모지는 화면에 보이는 한 글자와 계산 결과가 다를 수 있습니다.",
    history:
      "초기 총 글자 수 표시 → 공백 제외 결과 추가 → 스크린 리더용 변경 알림 적용",
    results:
      "예시 검수 기준 · “가 나”를 입력하면 총 3자, 공백 제외 2자로 표시됩니다.",
    ai: "예시 역할 분담 · AI로 입력 패턴을 제안받고 제작자가 계산 기준과 검수 항목을 결정했습니다.",
    designResult: "예시 · 총 글자 수와 공백 제외 결과를 한 줄로 비교",
    developmentResult: "예시 · 입력 중 네트워크 전송 없이 결과 갱신",
    productResult: "예시 · 실행 버튼을 누르는 단계 제거",
    marketingResult: "가상 실험 · 검색 설명 수정 후 CTR 2.1% → 2.6%",
    designFeatured: true,
    developmentFeatured: true,
  },
  frame: {
    problem:
      "창작자마다 작품 수와 강조하고 싶은 사진의 비율이 달라 한 가지 목록만으로는 선택하기 어려웠습니다.",
    audience: "독립 사진가와 소규모 디자인 스튜디오",
    features: "한 열과 두 열 사이의 전환",
    period: "2025.01 – 2025.02",
    stack: "CSS Grid · JavaScript",
    solution:
      "이미지를 다시 내려받지 않도록 같은 요소의 그리드 속성만 전환했습니다.",
    results: "두 가지 밀도를 같은 작품으로 비교할 수 있습니다.",
  },
  "front-ad": {
    owner: "게시판 정보 구조와 탐색 정책 설계",
    features: "매체·제작 주제 전환, 게시물 펼치기",
    results:
      "가상 실험 · 관심 분야 선택 후 첫 글 열람률이 42%에서 49%로 상승했습니다.",
    marketing:
      "관심 주제별 첫 글 열람률을 비교했습니다. 가상 실험 결과는 7%p 상승입니다.",
    marketingFeatured: true,
    productFeatured: true,
  },
  moss: { period: "주말 프로토타입 · 2일", stack: "JavaScript Timer API" },
  tone: {
    summary:
      "색상 조합을 탐색하고 원하는 HEX 코드를 복사해 디자인 시안에 바로 적용하는 브라우저 기반 팔레트 생성기",
    features: "4색 조합 생성과 HEX 코드 복사",
  },
};
export const careers = [
  [
    "2024.03 – 2025.12",
    "제품 개발 · 온라인 작업 도구",
    "ToolayBox의 입력 화면과 공통 컴포넌트를 설계했습니다. 모바일에서 결과가 키보드 뒤에 가려지는 문제를 줄이기 위해 결과 배치를 조정하고 기기별 검수표를 만들었습니다.",
    "JavaScript · CSS Grid · Playwright",
    "모바일 과제 완료율 76% → 89%",
  ],
  [
    "2022.07 – 2024.02",
    "서비스 기획 · 광고 커뮤니티",
    "Front_ad 베타에서 글 분류와 신고 처리 기준을 정리했습니다. 분류가 모호한 글은 운영자가 주제를 바꿀 수 있도록 검수 절차를 설계했습니다.",
    "Figma · SQL · Notion",
    "주간 재분류 업무 5시간 → 3시간",
  ],
  [
    "2021.01 – 2022.06",
    "웹 디자인 · 크리에이터 템플릿",
    "Frame의 반응형 목록을 설계하고 이미지 규격과 여백을 문서화했습니다. 화면마다 다른 스타일을 공통 토큰으로 통합했습니다.",
    "Figma · HTML · Sass",
    "템플릿 6종의 공통 규격 정비",
  ],
  [
    "2019.04 – 2020.12",
    "마케팅 운영 · 프로젝트 뉴스레터",
    "검색 유입 경로를 분류하고 구독 양식의 필수 항목을 줄이는 실험을 진행했습니다.",
    "Search Console · 스프레드시트",
    "월간 신규 구독 38명 → 54명",
  ],
].map(([period, name, body, stack, result], i) => ({
  id: "career" + i,
  period,
  name,
  body,
  stack,
  result,
  sample: true,
  enabled: true,
  order: i,
}));
export const promo = {
  id: "launch",
  name: "Frame",
  body: "포트폴리오 템플릿의 두 가지 레이아웃을 비교해 보세요.",
  url: "/projects/frame",
  enabled: true,
  sample: true,
  order: 0,
};
export const skills = {
  design: "화면 위계와 반응형 UI, 디자인 시스템 설계",
  development: "컴포넌트 구조, 접근성, API 연동과 반응형 구현",
  product: "사용자 흐름과 운영 정책, 수익 모델 검토 및 개선",
  marketing: "검색 유입 분석과 구독 전환 실험 설계",
};
export function active(items, now = new Date().toISOString().slice(0, 10)) {
  return items
    .filter(
      (x) =>
        x.enabled && (!x.start || x.start <= now) && (!x.end || now <= x.end),
    )
    .sort((a, b) => a.order - b.order);
}
