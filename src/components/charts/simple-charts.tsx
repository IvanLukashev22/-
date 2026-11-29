"use client";

import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from "recharts";

const COLORS = ["#D9F65A", "#B8A4FF", "#7EC8FF", "#FF5A7A", "#050505", "#E8FF8A"];

const tooltipStyle = {
  borderRadius: 16,
  border: "none",
  boxShadow: "0 8px 30px rgba(0,0,0,0.08)",
  fontSize: 12,
};

export function SimpleLineChart({
  data,
  xKey = "label",
  yKey = "value",
  yLabel = "Значение",
}: {
  data: Array<Record<string, string | number>>;
  xKey?: string;
  yKey?: string;
  yLabel?: string;
}) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.06)" />
          <XAxis dataKey={xKey} tick={{ fontSize: 11 }} />
          <YAxis tick={{ fontSize: 11 }} />
          <Tooltip contentStyle={tooltipStyle} formatter={(v) => [v as number, yLabel]} />
          <Line type="monotone" dataKey={yKey} stroke="#050505" strokeWidth={2.5} dot={{ r: 3, fill: "#D9F65A" }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function SimpleBarChart({
  data,
  xKey = "label",
  yKey = "value",
  yLabel = "Значение",
}: {
  data: Array<Record<string, string | number>>;
  xKey?: string;
  yKey?: string;
  yLabel?: string;
}) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,0,0,0.06)" />
          <XAxis dataKey={xKey} tick={{ fontSize: 11 }} />
          <YAxis tick={{ fontSize: 11 }} />
          <Tooltip contentStyle={tooltipStyle} formatter={(v) => [v as number, yLabel]} />
          <Bar dataKey={yKey} fill="#D9F65A" radius={[10, 10, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function SimplePieChart({
  data,
  nameKey = "label",
  valueKey = "value",
}: {
  data: Array<Record<string, string | number>>;
  nameKey?: string;
  valueKey?: string;
}) {
  return (
    <div className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={data}
            dataKey={valueKey}
            nameKey={nameKey}
            innerRadius={55}
            outerRadius={90}
            paddingAngle={3}
          >
            {data.map((_, i) => (
              <Cell key={i} fill={COLORS[i % COLORS.length]} />
            ))}
          </Pie>
          <Tooltip contentStyle={tooltipStyle} />
          <Legend />
        </PieChart>
      </ResponsiveContainer>
    </div>
  );
}
