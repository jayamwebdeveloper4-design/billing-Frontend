import { baseApi } from '../baseApi';

export const aiDataApi = baseApi.injectEndpoints({
  endpoints: (builder) => ({
    // POST /api/ai-data/analyze (multipart/form-data with "file")
    analyzeAiFile: builder.mutation({
      query: (file) => {
        const formData = new FormData();
        formData.append('file', file);
        return {
          url: '/ai-data/analyze',
          method: 'POST',
          body: formData,
        };
      },
      invalidatesTags: [{ type: 'AiDataDraft', id: 'LIST' }],
    }),

    // GET /api/ai-data/drafts (metadata + counts only)
    getAiDrafts: builder.query({
      query: () => ({
        url: '/ai-data/drafts',
        method: 'GET',
      }),
      providesTags: (result) =>
        result?.drafts
          ? [
              ...result.drafts.map(({ _id }) => ({ type: 'AiDataDraft', id: _id })),
              { type: 'AiDataDraft', id: 'LIST' },
            ]
          : [{ type: 'AiDataDraft', id: 'LIST' }],
    }),

    // GET /api/ai-data/draft/:id (full temp data & status; supports pollingInterval)
    getAiDraftById: builder.query({
      query: (id) => ({
        url: `/ai-data/draft/${id}`,
        method: 'GET',
      }),
      providesTags: (_result, _error, id) => [{ type: 'AiDataDraft', id }],
    }),

    // PUT /api/ai-data/draft/:id (modify temp data before confirmation)
    updateAiDraft: builder.mutation({
      query: ({ id, ...payload }) => ({
        url: `/ai-data/draft/${id}`,
        method: 'PUT',
        body: payload,
      }),
      invalidatesTags: (_result, _error, { id }) => [
        { type: 'AiDataDraft', id },
        { type: 'AiDataDraft', id: 'LIST' },
      ],
    }),

    // POST /api/ai-data/draft/:id/confirm (transform & commit temp data to DB)
    confirmAiDraft: builder.mutation({
      query: (id) => ({
        url: `/ai-data/draft/${id}/confirm`,
        method: 'POST',
      }),
      invalidatesTags: (_result, _error, id) => [
        { type: 'AiDataDraft', id },
        { type: 'AiDataDraft', id: 'LIST' },
        'Customer',
        'Order',
        'CustomerProduct',
        'Expense',
        'Product',
        'Revenue',
        'Report',
      ],
    }),

    // DELETE /api/ai-data/draft/:id (discard temp draft)
    deleteAiDraft: builder.mutation({
      query: (id) => ({
        url: `/ai-data/draft/${id}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_result, _error, id) => [
        { type: 'AiDataDraft', id },
        { type: 'AiDataDraft', id: 'LIST' },
      ],
    }),
  }),
  overrideExisting: true,
});

export const {
  useAnalyzeAiFileMutation,
  useGetAiDraftsQuery,
  useLazyGetAiDraftsQuery,
  useGetAiDraftByIdQuery,
  useLazyGetAiDraftByIdQuery,
  useUpdateAiDraftMutation,
  useConfirmAiDraftMutation,
  useDeleteAiDraftMutation,
} = aiDataApi;

