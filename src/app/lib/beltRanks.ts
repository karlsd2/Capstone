export interface BeltRankOption {
  value: string;
  label: string;
  color: string;
  textColor: string;
}

// Competition-facing color ranks follow the color set listed in the
// Kukkiwon World Taekwondo Hanmadang rules. Schools may use their own geup
// labels, so the system stores the athlete's selected label as entered.
export const beltRankOptions: BeltRankOption[] = [
  { value: "White Belt", label: "White Belt", color: "#f8fafc", textColor: "#27272a" },
  { value: "Yellow Belt", label: "Yellow Belt", color: "#facc15", textColor: "#422006" },
  { value: "Orange Belt", label: "Orange Belt", color: "#f97316", textColor: "#431407" },
  { value: "Green Belt", label: "Green Belt", color: "#22c55e", textColor: "#052e16" },
  { value: "Purple Belt", label: "Purple Belt", color: "#a855f7", textColor: "#2e1065" },
  { value: "Blue Belt", label: "Blue Belt", color: "#3b82f6", textColor: "#172554" },
  { value: "Brown Belt", label: "Brown Belt", color: "#92400e", textColor: "#fff7ed" },
  { value: "Red Belt", label: "Red Belt", color: "#ef4444", textColor: "#450a0a" },
  { value: "Red-Black Poom Belt", label: "Red-Black Poom Belt", color: "linear-gradient(90deg, #ef4444 0 50%, #18181b 50% 100%)", textColor: "#fff" },
  { value: "1st Dan Black Belt", label: "1st Dan Black Belt", color: "#18181b", textColor: "#fff" },
  { value: "2nd Dan Black Belt", label: "2nd Dan Black Belt", color: "#18181b", textColor: "#fff" },
  { value: "3rd Dan Black Belt", label: "3rd Dan Black Belt", color: "#18181b", textColor: "#fff" },
  { value: "4th Dan+ Black Belt", label: "4th Dan+ Black Belt", color: "#18181b", textColor: "#fff" },
];

export function beltRankOption(value: string | undefined) {
  const normalized = value?.trim().toLowerCase() ?? "";
  return beltRankOptions.find(option => option.value.toLowerCase() === normalized) ??
    beltRankOptions.find(option => normalized.includes(option.value.replace(" Belt", "").toLowerCase())) ??
    beltRankOptions.find(option => /black|dan|poom/i.test(value ?? ""));
}
