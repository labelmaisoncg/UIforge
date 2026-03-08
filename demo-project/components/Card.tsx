// demo-project/components/Card.tsx

interface CardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  trend?: "up" | "down" | "flat";
}

export default function Card({ title, value, subtitle, trend }: CardProps) {
  return (
    <div className="bg-white p-4 rounded border border-gray-200">
      <p className="text-sm text-gray-500 mb-1">{title}</p>
      <p className="text-2xl font-bold text-gray-900">{value}</p>
      {subtitle && <p className="text-xs text-gray-400 mt-1">{subtitle}</p>}
      {trend && (
        <span className={`text-xs font-medium mt-2 inline-block ${
          trend === "up" ? "text-green-600" : trend === "down" ? "text-red-600" : "text-gray-500"
        }`}>
          {trend === "up" ? "↑" : trend === "down" ? "↓" : "→"} vs last month
        </span>
      )}
    </div>
  );
}
