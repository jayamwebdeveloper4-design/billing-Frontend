import React from 'react';
import Table from '../../../UI/Components/Table';
import { formatINR } from './profitAnalyticsData';

export default function MonthlyDetailTable({ series = [], totals }) {
  const rows = [
    ...series.map((d) => ({
      _id: d.month,
      month: d.month,
      ord: d.ord,
      rev: d.rev,
      e: d.e,
      p: d.p,
      margin: d.rev ? (d.p / d.rev) * 100 : 0,
      isTotal: false,
    })),
    {
      _id: '__total__',
      month: 'Total',
      ord: totals.ord,
      rev: totals.rev,
      e: totals.e,
      p: totals.p,
      margin: totals.mg,
      isTotal: true,
    },
  ];

  const columns = [
    {
      key: 'month',
      label: 'Month',
      align: 'left',
      render: (row) => (
        <span className={row.isTotal ? 'font-semibold text-gray-900' : 'font-medium text-gray-700'}>
          {row.month}
        </span>
      ),
    },
    {
      key: 'ord',
      label: 'Orders',
      align: 'right',
      render: (row) => (
        <span className={`tabular-nums ${row.isTotal ? 'font-semibold text-gray-900' : 'text-gray-700'}`}>
          {row.ord.toLocaleString('en-IN')}
        </span>
      ),
    },
    {
      key: 'rev',
      label: 'Revenue',
      align: 'right',
      render: (row) => (
        <span className={`tabular-nums ${row.isTotal ? 'font-semibold text-gray-900' : 'text-gray-700'}`}>
          {formatINR(row.rev)}
        </span>
      ),
    },
    {
      key: 'e',
      label: 'Expenses',
      align: 'right',
      render: (row) => (
        <span className={`tabular-nums ${row.isTotal ? 'font-semibold text-gray-900' : 'text-gray-700'}`}>
          {formatINR(row.e)}
        </span>
      ),
    },
    {
      key: 'p',
      label: 'Profit',
      align: 'right',
      render: (row) => {
        const tone = row.isTotal
          ? 'text-gray-900'
          : row.p >= 0
            ? 'text-emerald-700'
            : 'text-rose-700';
        return (
          <span className={`font-semibold tabular-nums ${tone}`}>
            {formatINR(row.p)}
          </span>
        );
      },
    },
    {
      key: 'margin',
      label: 'Margin',
      align: 'right',
      render: (row) => (
        <span className={`tabular-nums ${row.isTotal ? 'font-semibold text-gray-900' : 'text-gray-700'}`}>
          {row.margin.toFixed(1)}%
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-2.5">
      <p className="text-sm font-semibold text-gray-900 px-1">Monthly detail</p>
      <Table columns={columns} data={rows} keyField="_id" />
    </div>
  );
}

