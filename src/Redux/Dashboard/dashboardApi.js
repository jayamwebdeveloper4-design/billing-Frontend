import { baseApi } from '../baseApi';

const buildProfitAnalyticsParams = (params = {}) => {
  const cleanParams = {};

  if (params.period) cleanParams.period = params.period;
  if (params.startDate) cleanParams.startDate = params.startDate;
  if (params.endDate) cleanParams.endDate = params.endDate;
  if (params.product && params.product !== 'all') cleanParams.product = params.product;
  if (params.customerId && params.customerId !== 'all') cleanParams.customerId = params.customerId;
  if (params.expenseType && params.expenseType !== 'all') cleanParams.expenseType = params.expenseType;
  if (params.search && String(params.search).trim()) {
    cleanParams.search = String(params.search).trim();
  }

  return cleanParams;
};

export const dashboardApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    // GET /api/dashboard/stats
    getDashboardStats: builder.query({
      query: () => ({
        url: '/dashboard/stats',
        method: 'GET',
      }),
      providesTags: [{ type: 'Dashboard', id: 'STATS' }],
    }),

    // GET /api/dashboard/profit-analytics
    getProfitAnalytics: builder.query({
      query: (params = {}) => ({
        url: '/dashboard/profit-analytics',
        method: 'GET',
        params: buildProfitAnalyticsParams(params),
      }),
      providesTags: (result, error, params = {}) => [
        { type: 'Dashboard', id: 'PROFIT_ANALYTICS' },
        { type: 'Dashboard', id: JSON.stringify(buildProfitAnalyticsParams(params)) },
      ],
    }),

    // GET /api/dashboard/profit-analytics/details
    getProfitAnalyticsDetails: builder.query({
      query: (params = {}) => {
        const cleanParams = buildProfitAnalyticsParams(params);
        if (params.type) cleanParams.type = params.type;
        if (params.limit) cleanParams.limit = params.limit;
        if (params.page) cleanParams.page = params.page;
        if (params.cursor) cleanParams.cursor = params.cursor;

        return {
          url: '/dashboard/profit-analytics/details',
          method: 'GET',
          params: cleanParams,
        };
      },
      providesTags: [{ type: 'Dashboard', id: 'PROFIT_DETAILS' }],
    }),
  }),
  overrideExisting: true,
});

export const {
  useGetDashboardStatsQuery,
  useGetProfitAnalyticsQuery,
  useLazyGetProfitAnalyticsQuery,
  useGetProfitAnalyticsDetailsQuery,
  useLazyGetProfitAnalyticsDetailsQuery,
} = dashboardApi;

