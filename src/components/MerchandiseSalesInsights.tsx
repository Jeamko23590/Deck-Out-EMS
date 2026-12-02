import type { MerchandiseReport } from '../lib/api'
import { formatCurrency } from '../lib/format'

export function MerchandiseSalesInsights({ report }: { report: MerchandiseReport }) {
  const bestSeller = [...report.items].sort((a, b) => b.quantity_sold - a.quantity_sold)[0]
  const topRevenue = [...report.items].sort((a, b) => b.total_sales - a.total_sales)[0]
  const category = [...report.categories].sort((a, b) => b.total_sales - a.total_sales)[0]
  const payment = [...(report.paymentMethods ?? [])].sort((a, b) => b.order_count - a.order_count)[0]
  const categoryTotal = report.categories.reduce((sum, item) => sum + item.total_sales, 0)
  const insights = [
    { label: 'Best seller by units', value: bestSeller?.item_name, detail: bestSeller ? `${bestSeller.quantity_sold.toLocaleString()} units sold` : 'No items sold' },
    { label: 'Highest earning item', value: topRevenue?.item_name, detail: topRevenue ? `${formatCurrency(topRevenue.total_sales)} in item sales` : 'No item revenue' },
    { label: 'Leading category', value: category?.category, detail: category ? `${categoryTotal ? (category.total_sales / categoryTotal * 100).toFixed(1) : '0'}% of category sales` : 'No category sales' },
    { label: 'Preferred payment method', value: payment?.payment_method, detail: payment ? `${payment.order_count.toLocaleString()} orders paid this way` : 'No payment breakdown available' },
    { label: 'Product variety sold', value: report.items.length.toLocaleString(), detail: 'Distinct item names purchased during this period' },
  ]
  return <section className="admin-panel report-sales-insights">
    <div className="admin-panel__head"><div><p className="eyebrow">Selected period</p><h2>Sales insights</h2></div></div>
    <dl className="report-sales-insights__list">{insights.map((insight) => <div key={insight.label}>
      <dt>{insight.label}</dt><dd><strong>{insight.value ?? 'No sales yet'}</strong><small>{insight.detail}</small></dd>
    </div>)}</dl>
  </section>
}
