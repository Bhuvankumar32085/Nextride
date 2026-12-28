"use client";

import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from "recharts";

interface ChartSlice {
  name: string;
  value: number;
  color: string;
}

export default function FleetDistributionChart({
  chartData,
}: {
  chartData: ChartSlice[];
}) {
  return (
    <div className="flex-1 w-full relative">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={chartData}
            cx="50%"
            cy="50%"
            innerRadius={65}
            outerRadius={85}
            paddingAngle={5}
            dataKey="value"
            stroke="none"
          >
            {chartData.map((entry, index) => (
              <Cell key={`cell-${index}`} fill={entry.color} />
            ))}
          </Pie>
          <Tooltip
            contentStyle={{
              backgroundColor: "#0f172a",
              borderColor: "#1e293b",
              borderRadius: "12px",
              color: "#fff",
            }}
            itemStyle={{
              color: "#fff",
              fontSize: "12px",
              fontWeight: "600",
            }}
            cursor={false}
          />
        </PieChart>
      </ResponsiveContainer>
      <div className="flex flex-wrap items-center justify-center gap-4">
        {chartData.map((item, i) => (
          <div key={i} className="flex items-center gap-1.5">
            <span
              className="w-2.5 h-2.5 rounded-full"
              style={{ backgroundColor: item.color }}
            />
            <span className="text-[11px] text-slate-400">{item.name}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
