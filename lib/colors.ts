// 파스텔 톤: 분류·자산 색을 흰색과 섞어 부드럽게 (투명도 느낌)
//   soft:   그래프·막대·점 (색 60% + 흰색)
//   tintBg: 아이콘 바탕 (색 18% + 흰색)
export const soft = (color: string | undefined, pct = 60) => `color-mix(in srgb, ${color ?? "#8E8E93"} ${pct}%, white)`;
export const tintBg = (color: string | undefined) => `color-mix(in srgb, ${color ?? "#8E8E93"} 18%, white)`;
