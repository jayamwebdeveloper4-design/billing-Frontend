import React, { useMemo, useState } from 'react';
import Header from '../../UI/LayoutComponents/Header';
import Button from '../../UI/Components/Button';
import ProfitFilterBar from './components/ProfitFilterBar';
import ProfitKpiGrid from './components/ProfitKpiGrid';
import RevenueExpenseProfitChart from './components/RevenueExpenseProfitChart';
import ProfitMarginTrendChart from './components/ProfitMarginTrendChart';
import ExpenseBreakdownChart from './components/ExpenseBreakdownChart';
import ProductProfitChart from './components/ProductProfitChart';
import CustomerProfitList from './components/CustomerProfitList';
import MonthlyDetailTable from './components/MonthlyDetailTable';
import AnalyticsReportCard from './components/AnalyticsReportCard';
import { useGetProfitAnalyticsQuery } from '../../Redux/Dashboard/dashboardApi';
import { formatINR } from './components/profitAnalyticsData';

const INITIAL_FILTERS = {
  period: '6',
  product: 'all',
  customerId: 'all',
  expenseType: 'all',
  search: '',
};

const EMPTY_KPI = { rev: 0, e: 0, p: 0, ord: 0, mg: 0, aov: 0 };

function buildInsightsFromResponse(data, filters) {
  if (!data?.series?.length) return [];

  const { current, prior } = data.kpis || { current: EMPTY_KPI, prior: null };
  const series = data.series || [];
  const periodMonths = data.range?.periodMonths || Number(filters.period);

  const best = series.reduce((a, b) => (b.p > a.p ? b : a), series[0]);
  const worst = series.reduce((a, b) => (b.p < a.p ? b : a), series[0]);
  const topProduct = [...(data.byProduct || [])].sort((a, b) => b.p - a.p)[0];
  const topCustomer = [...(data.byCustomer || [])].sort((a, b) => b.p - a.p)[0];
  const topExpense = [...(data.expenseBreakdown || [])].sort((a, b) => b.amount - a.amount)[0];

  const insights = [
    {
      id: 'net-profit',
      icon: 'coins',
      tone: 'accent',
      text: `Net profit is ${formatINR(current.p)} on revenue of ${formatINR(current.rev)}, a margin of ${current.mg.toFixed(1)}%.`,
    },
  ];

  if (prior) {
    const revGrowth = prior.rev ? ((current.rev - prior.rev) / prior.rev) * 100 : 0;
    const expGrowth = prior.e ? ((current.e - prior.e) / prior.e) * 100 : 0;
    const warning = expGrowth > revGrowth;
    insights.push({
      id: 'period-trend',
      icon: warning ? 'alert' : 'trendingUp',
      tone: warning ? 'warning' : 'success',
      text: `Revenue moved ${revGrowth >= 0 ? 'up' : 'down'} ${Math.abs(revGrowth).toFixed(1)}% while expenses moved ${expGrowth >= 0 ? 'up' : 'down'} ${Math.abs(expGrowth).toFixed(1)}% against the previous ${periodMonths} months.${warning ? ' Costs are growing faster than revenue.' : ''}`,
    });
  }

  if (best && worst) {
    insights.push({
      id: 'best-worst',
      icon: 'trophy',
      tone: 'success',
      text: `Best month was ${best.month} with ${formatINR(best.p)} profit. Weakest was ${worst.month} with ${formatINR(worst.p)}.`,
    });
  }

  if (topProduct) {
    const showShare = current.p > 0 && filters.product === 'all' && filters.customerId === 'all';
    const shareText = showShare ? ` (${Math.round((topProduct.p / current.p) * 100)}% of the total).` : '.';
    insights.push({
      id: 'top-product',
      icon: 'package',
      tone: 'accent',
      text: `${topProduct.name} leads products with ${formatINR(topProduct.p)} profit${shareText}`,
    });
  }

  if (topCustomer) {
    insights.push({
      id: 'top-customer',
      icon: 'users',
      tone: 'accent',
      text: `${topCustomer.name} is the top customer with ${formatINR(topCustomer.p)} profit.`,
    });
  }

  if (topExpense && topExpense.amount > 0) {
    const revPct = current.rev ? ((topExpense.amount / current.rev) * 100).toFixed(1) : '0.0';
    insights.push({
      id: 'top-expense',
      icon: 'receipt',
      tone: 'warning',
      text: `${topExpense.label} is the largest cost at ${formatINR(topExpense.amount)}, about ${revPct}% of revenue.`,
    });
  }

  if (series.some((d) => d.p < 0)) {
    insights.push({
      id: 'loss-warning',
      icon: 'alert',
      tone: 'danger',
      text: 'One or more months ran at a loss in this view.',
    });
  }

  return insights;
}

export default function Dashboard() {
  const [filters, setFilters] = useState(INITIAL_FILTERS);

  const { data, isLoading, isFetching, isError, error, refetch } =
    useGetProfitAnalyticsQuery(filters);

  const handleFilterChange = (key, value) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
  };

  const handleToggleFilter = (key, value) => {
    setFilters((prev) => ({
      ...prev,
      [key]: prev[key] === value ? 'all' : value,
    }));
  };

  const handleReset = () => {
    setFilters(INITIAL_FILTERS);
  };

  const insights = useMemo(() => buildInsightsFromResponse(data, filters), [data, filters]);

  const currentKpis = data?.kpis?.current || EMPTY_KPI;
  const priorKpis = data?.kpis?.prior || null;
  const series = data?.series || [];

  return (
    <div className="space-y-4 animate-page-enter">
      <Header
        title="Profit analytics dashboard"
        subtitle="Profit = revenue − expenses. Use the filters to change every chart and the report."
        action={
          isFetching && !isLoading ? (
            <span className="text-xs font-medium text-blue-600">Updating...</span>
          ) : null
        }
      />

      <ProfitFilterBar
        filters={filters}
        filterOptions={data?.filterOptions}
        onChange={handleFilterChange}
        onReset={handleReset}
      />

      {isError && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <span>
            {error?.data?.message || 'Failed to load profit analytics data.'}
          </span>
          <Button variant="outline" size="sm" onClick={refetch}>
            Retry
          </Button>
        </div>
      )}

      {isLoading ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 animate-pulse">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div key={idx} className="h-24 rounded-xl bg-gray-100 border border-gray-200/70" />
          ))}
        </div>
      ) : (
        <>
          <ProfitKpiGrid current={currentKpis} prior={priorKpis} />

          <RevenueExpenseProfitChart data={series} />

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <ProfitMarginTrendChart data={series} />
            <ExpenseBreakdownChart expenseBreakdown={data?.expenseBreakdown || []} />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <ProductProfitChart
              products={data?.byProduct || []}
              activeProduct={filters.product}
              onToggleProduct={(val) => handleToggleFilter('product', val)}
            />
            <CustomerProfitList
              customers={data?.byCustomer || []}
              activeCustomerId={filters.customerId}
              onToggleCustomer={(val) => handleToggleFilter('customerId', val)}
            />
          </div>

          <MonthlyDetailTable series={series} totals={currentKpis} />

          <AnalyticsReportCard insights={insights} />
        </>
      )}
    </div>
  );
}
