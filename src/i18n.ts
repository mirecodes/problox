// Korean is the source language. tr() turns any rendered Korean string into English.
import PH_RAW from "./data/ph.json";

export type Lang = "ko" | "en";

const PH = (PH_RAW as [string, string][]).slice().sort((a, b) => b[0].length - a[0].length);
const RX: [RegExp, string][] = [[/^끼니마다 블록 하나\.(?: (\S+) 목표 단백질 ([\d–]+)g, ([\d,–]+)kcal\.)?$/,"$T"],[/(\d{4})년 (\d{1,2})월/,"$M"],[/^“(.*)”$/,"$Q"],[/^추천 전략: (.+)$/,"Recommended: $1"],[/^BMI ([\d.]+) 기준이에요\. 목표 몸무게와 골격근량을 넣으면 더 정확해져요\.$/,"Based on BMI $1. Add a target weight and muscle mass for a sharper pick."],[/^몸무게를 (\S+)kg 바꾸는 게 목표라 칼로리를 줄여야 해요\.$/,"Your target changes weight by $1kg, so calories need to come down."],[/^BMI가 ([\d.]+)로 높은 편이라 먼저 체지방을 줄이면서 고단백으로 근육을 지키는 게 효율적이에요\.$/,"With a BMI of $1, losing fat first while keeping protein high to protect muscle is most efficient."],[/^몸무게를 (\S+)kg 늘려야 하는데 근육 증가분\((\S+)kg\)보다 훨씬 커서, 빠르게 늘리는 벌크업이 맞아요\.$/,"You need $1kg more weight, far above the muscle gain ($2kg), so a faster bulk fits."],[/^골격근 (\S+)kg을 늘리는 데 몸무게는 (\S+)kg만 늘리면 돼서, 체지방을 적게 붙이는 린매스업이 효율적이에요\.$/,"Gaining $1kg of muscle needs only $2kg of weight, so a lean bulk with little fat gain is most efficient."],[/^지금 골격근 비율은 (\d+)%예요\.$/,"Your muscle ratio is $1% now."],[/^한 달에 (\S+)kg → 목표\((\S+)kg\)까지 약 (\d+)개월$/,"$1kg per month → about $3 months to target ($2kg)"],[/^한 달에 (\S+)kg → 이 전략으로는 목표\((\S+)kg\) 방향과 달라요$/,"$1kg per month → opposite to your target ($2kg)"],[/^한 달에 (\S+)kg$/,"$1kg per month"],[/^단백질은 체중 1kg당 (\S+)g, 칼로리는 Mifflin-St Jeor 기초대사량 × 운동 빈도에 연구에서 권하는 범위\(린매스업 \+5–15%, 벌크업 \+10–20%, 다이어트 주당 체중 0\.5–1% 감량\)를 적용한 7일 평균 목표예요\.( 성별을 고르면 더 정확해져요\.)?( 나이를 넣지 않아 25세로 계산했어요\.)?$/,"$N"],[/^기록된 (\d+)일 \((\S+) ~ (\S+)\)/,"$1 days logged ($2 – $3)"],[/^(\S+) 저장을 요청했어요\.$/,"$1 save requested."],[/^(간식 \d) 추가$/,"Add $1"],[/^(린매스업|벌크업|다이어트) 추천$/,"$1 pick"],[/^오늘 (.+)은 건너뛰었어요\. 다른 끼니 양을 늘려 두었어요\. 버튼을 다시 누르면 원래 선택으로 돌아와요\.$/,"$1 skipped today. Other meals were increased. Tap again to restore your pick."],[/^(\S+) 기준$/,"($1)"]];
const UNIT: [RegExp, string][] = [[/치즈 (\d+)장/g,"$1 slice cheese"],[/닭가슴살 (\d+)g/g,"chicken breast $1g"],[/(\d+)–(\d+)개씩 소분 냉동/g,"$1–$2 per bag, frozen"],[/삶은 달걀 (\d+)개/g,"$1 boiled eggs"],[/달걀 (\d+)개/g,"$1 eggs"],[/빵 (\d+)쪽/g,"$1 slice(s) bread"],[/샌드위치용 햄 (\d+)장/g,"$1 slices sandwich ham"],[/햄 (\d+)장/g,"$1 slices ham"],[/닭다리 (\d+)개/g,"$1 drumsticks"],[/땅콩버터 (\d+)스푼/g,"$1 tbsp peanut butter"],[/(\d+)–(\d+)개씩/g,"$1–$2"]];
const UNIT2: [RegExp, string][] = [[/(\d+)개/g,"$1"],[/(\d+)쪽/g,"$1 slices"],[/(\d+)장/g,"$1 slices"]];
const MONTHS = ["January","February","March","April","May","June","July","August","September","October","November","December"];

function trPH(input: string): string {
  let s = input;
  for (const [re, v] of UNIT) s = s.replace(re, v);
  for (const [k, v] of PH) if (s.includes(k)) s = s.split(k).join(v);
  for (const [re, v] of UNIT2) s = s.replace(re, v);
  return s;
}

export function tr(src: string, lang: Lang): string {
  if (lang !== "en" || !/[가-힣]/.test(src)) return src;
  const lead = src.match(/^\s*/)?.[0] ?? "";
  const tail = src.match(/\s*$/)?.[0] ?? "";
  let s = src.trim();
  for (const [re, rep] of RX) {
    const m = s.match(re);
    if (!m) continue;
    if (rep === "$T") return lead + (m[1] ? `One block per meal. ${trPH(m[1])}: ${m[2]}g protein, ${m[3]} kcal a day.` : "One block per meal.") + tail;
    if (rep === "$M") s = s.replace(re, (_x, y: string, mo: string) => `${MONTHS[Number(mo) - 1]} ${y}`);
    else if (rep === "$Q") return lead + "“" + trPH(m[1] ?? "") + "”" + tail;
    else if (rep === "$N") return lead + `Protein is ${m[1]}g per kg bodyweight; calories are 7-day-average targets: Mifflin-St Jeor BMR × training frequency, then the research ranges (lean bulk +5–15%, bulk +10–20%, cut 0.5–1% of body weight per week).${m[2] ? " Choose a sex for more accuracy." : ""}${m[3] ? " Age not set, so 25 was used." : ""}` + tail;
    else s = s.replace(re, rep);
    break;
  }
  return lead + trPH(s) + tail;
}
