interface StatCardProps {
  label: string;
  value: number | string;
  tone?: "default" | "success" | "warning";
}

const toneClasses: Record<string, string> = {
  default: "text-neutral-900 dark:text-neutral-100",
  success: "text-emerald-600 dark:text-emerald-400",
  warning: "text-amber-600 dark:text-amber-400",
};

export default function StatCard({ label, value, tone = "default" }: StatCardProps) {
  return (
    <div className="rounded-2xl border border-neutral-200 bg-white px-5 py-4 shadow-sm dark:border-neutral-800 dark:bg-neutral-900">
      <p className="text-sm font-medium text-neutral-500 dark:text-neutral-400">{label}</p>
      <p className={`mt-1 text-2xl font-bold ${toneClasses[tone]}`}>{value}</p>
    </div>
  );
}
