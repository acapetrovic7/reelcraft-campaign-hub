import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { CartesianGrid, Line, LineChart, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import { monthlyRevenue } from "@/lib/agency";
import { eur, type Row } from "@/lib/crm";

export function RevenueChart({ invoices }: { invoices: Row<"invoices">[] }) {
  const [months, setMonths] = useState(6);
  const data = monthlyRevenue(invoices, new Date(), months);
  return <section className="dashboard-section mt-8" aria-label="Grafik prihoda">
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div><h2 className="text-sm font-medium">Naplaćeni prihod</h2><p className="mt-1 text-2xl font-semibold tabular-nums">{eur(data.reduce((sum, m) => sum + m.amount, 0))}</p><p className="mt-1 text-xs text-muted-foreground">Plaćene fakture · po datumu naplate{invoices.some((i) => i.status === "paid" && !i.paid_date) ? " · stare fakture po datumu kreiranja" : ""}</p></div>
      <select aria-label="Period prihoda" className="h-9 rounded-md border border-input bg-background px-3 text-sm" value={months} onChange={(e) => setMonths(Number(e.target.value))}><option value={6}>6 meseci</option><option value={12}>12 meseci</option></select>
    </div>
    {!data.some((m) => m.amount > 0) ? <p className="py-6 text-sm text-muted-foreground">Nema naplate u izabranom periodu. <Link to="/fakture" className="text-primary">Otvori fakture</Link></p> : <ChartContainer config={{ amount: { label: "Naplaćeno", color: "var(--primary)" } }} className="h-40 w-full aspect-auto">
      <LineChart data={data} accessibilityLayer margin={{ left: 0, right: 15, top: 10, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke="var(--border)" />
        <XAxis dataKey="month" tickLine={false} axisLine={false} tickMargin={12} minTickGap={18} />
        <YAxis tickLine={false} axisLine={false} width={65} tickFormatter={(value: number) => `${value} €`} />
        <ChartTooltip content={<ChartTooltipContent formatter={(value) => <span>{eur(Number(value))}</span>} />} />
        <Line type="monotone" dataKey="amount" stroke="var(--primary)" strokeWidth={3} dot={{ r: 3, fill: "var(--primary)" }} isAnimationActive={false} />
      </LineChart>
    </ChartContainer>}
  </section>;
}