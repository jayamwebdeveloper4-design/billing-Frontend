export const MONTHS = ['Dec', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov'];

export const PRODUCTS = [
  'Hosting plans',
  'Domains',
  'Web design',
  'Maintenance',
  'SSL and email',
];

export const CUSTOMERS = [
  'Customer A',
  'Customer B',
  'Customer C',
  'Customer D',
  'Customer E',
  'Customer F',
  'Customer G',
  'Customer H',
];

export const EXPENSE_CATEGORIES = [
  'Salaries',
  'Hosting and tools',
  'Marketing',
  'Rent and utilities',
  'Other',
];

export const EXPENSE_COLORS = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100', '#e87ba4'];

const BASE_REVENUE = [300000, 220000, 160000, 110000, 60000];
const AVG_ORDER_VALUE = [4500, 900, 35000, 6000, 1500];
const CUSTOMER_WEIGHTS = [1.3, 1.1, 1, 0.9, 0.8, 0.7, 0.6, 0.5];
const EXPENSE_BASE = [330000, 90000, 80000, 60000, 50000];

function generateDataset() {
  let seed = 7;
  const rnd = () => {
    seed = (seed * 9301 + 49297) % 233280;
    return seed / 233280;
  };

  const REV = [];
  const ORD = [];
  const EXP = [];
  const TOT = [];

  for (let m = 0; m < 12; m += 1) {
    const growth = 1 + m * 0.045;
    REV.push([]);
    ORD.push([]);
    let monthTotal = 0;

    for (let p = 0; p < PRODUCTS.length; p += 1) {
      REV[m].push([]);
      ORD[m].push([]);
      for (let c = 0; c < CUSTOMERS.length; c += 1) {
        const rev = Math.round((BASE_REVENUE[p] * growth * CUSTOMER_WEIGHTS[c]) / 6.9 * (0.8 + rnd() * 0.4));
        REV[m][p].push(rev);
        ORD[m][p].push(Math.max(1, Math.round(rev / AVG_ORDER_VALUE[p])));
        monthTotal += rev;
      }
    }

    TOT.push(monthTotal);
    EXP.push(
      EXPENSE_BASE.map((val, i) =>
        Math.round(val * (1 + m * (0.02 + i * 0.004)) * (0.95 + rnd() * 0.1))
      )
    );
  }

  return { REV, ORD, EXP, TOT };
}

const DATASET = generateDataset();

const sum = (arr) => arr.reduce((acc, val) => acc + val, 0);

/**
 * Formats a numeric rupee amount into compact Indian numbering (Cr / L / ₹).
 */
export function formatINR(value) {
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 1e7) return `${sign}₹${(abs / 1e7).toFixed(2)} Cr`;
  if (abs >= 1e5) return `${sign}₹${(abs / 1e5).toFixed(1)}L`;
  return `${sign}₹${Math.round(abs).toLocaleString('en-IN')}`;
}

export function buildMonthlySeries({ product, customer, category }) {
  const { REV, ORD, EXP, TOT } = DATASET;
  const series = [];

  for (let m = 0; m < 12; m += 1) {
    let rev = 0;
    let ord = 0;

    for (let p = 0; p < PRODUCTS.length; p += 1) {
      for (let c = 0; c < CUSTOMERS.length; c += 1) {
        if ((product === 'all' || Number(product) === p) && (customer === 'all' || Number(customer) === c)) {
          rev += REV[m][p][c];
          ord += ORD[m][p][c];
        }
      }
    }

    const share = TOT[m] ? rev / TOT[m] : 0;
    const ex = EXPENSE_CATEGORIES.map((_, i) =>
      category === 'all' || Number(category) === i ? EXP[m][i] * share : 0
    );
    const e = sum(ex);

    series.push({
      month: MONTHS[m],
      rev,
      ord,
      ex,
      e,
      p: rev - e,
    });
  }

  return series;
}

export function aggregateMetrics(series) {
  const rev = sum(series.map((d) => d.rev));
  const e = sum(series.map((d) => d.e));
  const ord = sum(series.map((d) => d.ord));
  const p = rev - e;

  return {
    rev,
    e,
    ord,
    p,
    mg: rev ? (p / rev) * 100 : 0,
    aov: ord ? rev / ord : 0,
  };
}

export function aggregateDimension(kind, periodMonths, { product, customer, category }) {
  const { REV, EXP, TOT } = DATASET;
  const len = kind === 'p' ? PRODUCTS.length : CUSTOMERS.length;
  const res = Array.from({ length: len }, () => ({ rev: 0, e: 0 }));

  for (let m = 12 - periodMonths; m < 12; m += 1) {
    const expSum = sum(EXP[m].filter((_, i) => category === 'all' || Number(category) === i));
    for (let p = 0; p < PRODUCTS.length; p += 1) {
      for (let c = 0; c < CUSTOMERS.length; c += 1) {
        const ok =
          kind === 'p'
            ? customer === 'all' || Number(customer) === c
            : product === 'all' || Number(product) === p;
        if (!ok) continue;

        const r = REV[m][p][c];
        const idx = kind === 'p' ? p : c;
        res[idx].rev += r;
        res[idx].e += TOT[m] ? (expSum * r) / TOT[m] : 0;
      }
    }
  }

  return res.map((item, idx) => ({
    index: idx,
    name: kind === 'p' ? PRODUCTS[idx] : CUSTOMERS[idx],
    ...item,
    p: item.rev - item.e,
  }));
}

export function buildAnalyticsInsights({
  currentAgg,
  priorAgg,
  currentSeries,
  productStats,
  customerStats,
  expenseTotals,
  periodMonths,
  filters,
}) {
  const insights = [];
  const best = currentSeries.reduce((a, b) => (b.p > a.p ? b : a), currentSeries[0]);
  const worst = currentSeries.reduce((a, b) => (b.p < a.p ? b : a), currentSeries[0]);
  const topProduct = [...productStats].sort((a, b) => b.p - a.p)[0];
  const topCustomer = [...customerStats].sort((a, b) => b.p - a.p)[0];
  const topExpense = expenseTotals
    .map((v, i) => ({ index: i, value: v }))
    .sort((a, b) => b.value - a.value)[0];

  insights.push({
    id: 'net-profit',
    icon: 'coins',
    tone: 'accent',
    text: `Net profit is ${formatINR(currentAgg.p)} on revenue of ${formatINR(currentAgg.rev)}, a margin of ${currentAgg.mg.toFixed(1)}%.`,
  });

  if (priorAgg) {
    const revGrowth = priorAgg.rev ? ((currentAgg.rev - priorAgg.rev) / priorAgg.rev) * 100 : 0;
    const expGrowth = priorAgg.e ? ((currentAgg.e - priorAgg.e) / priorAgg.e) * 100 : 0;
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
    const showShare = currentAgg.p > 0 && filters.product === 'all' && filters.customer === 'all';
    const shareText = showShare ? ` (${Math.round((topProduct.p / currentAgg.p) * 100)}% of the total).` : '.';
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

  if (topExpense) {
    const revPct = currentAgg.rev ? ((topExpense.value / currentAgg.rev) * 100).toFixed(1) : '0.0';
    insights.push({
      id: 'top-expense',
      icon: 'receipt',
      tone: 'warning',
      text: `${EXPENSE_CATEGORIES[topExpense.index]} is the largest cost at ${formatINR(topExpense.value)}, about ${revPct}% of revenue.`,
    });
  }

  if (currentSeries.some((d) => d.p < 0)) {
    insights.push({
      id: 'loss-warning',
      icon: 'alert',
      tone: 'danger',
      text: 'One or more months ran at a loss in this view.',
    });
  }

  return insights;
}

