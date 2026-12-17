import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Sparkles,
  Upload,
  X,
  CheckCircle2,
  AlertCircle,
  Trash2,
  Save,
  Database,
  FileSpreadsheet,
  Code2,
  Table2,
  ChevronDown,
  ChevronRight,
  Calendar,
  CreditCard,
  RefreshCw,
  Plus,
} from 'lucide-react';
import toast from 'react-hot-toast';
import Button from '../../../UI/Components/Button';
import InputFeild from '../../../UI/Components/InputFeild';
import GalaxyAiLoader from './GalaxyAiLoader';
import {
  useAnalyzeAiFileMutation,
  useGetAiDraftsQuery,
  useGetAiDraftByIdQuery,
  useUpdateAiDraftMutation,
  useConfirmAiDraftMutation,
  useDeleteAiDraftMutation,
} from '../../../Redux/AiData/aiDataApi';

const SECTION_TABS = [
  { key: 'customers', label: 'Customers' },
  { key: 'orders', label: 'Orders' },
  { key: 'customerProducts', label: 'Customer Products' },
  { key: 'expenses', label: 'Expenses' },
  { key: 'products', label: 'Products' },
];

const SECTION_FIELDS = {
  customers: ['name', 'email', 'phone', 'country', 'state', 'gstin', 'address'],
  orders: ['customerName', 'domainUrl', 'orderDate', 'startDate', 'endDate', 'totalPrice', 'paymentStatus'],
  customerProducts: ['customerName', 'product', 'variant', 'domainUrl', 'price', 'startDate', 'endDate', 'billingCycle'],
  expenses: ['title', 'amount', 'date', 'category', 'description'],
  products: ['name'],
};

const NUMERIC_FIELDS = new Set(['price', 'totalPrice', 'amount', 'paidAmount', 'totalAmount', 'gstvalue', 'tdsAmount', 'cycleNumber', 'stageNumber']);

const DbStatusBadge = ({ info }) => {
  if (!info) return null;
  const badges = [];

  if (info.status === 'existing') {
    badges.push(
      <span
        key="db"
        className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 text-amber-700 border border-amber-200 whitespace-nowrap"
      >
        Already in DB
      </span>
    );
  } else if (info.status === 'will_update') {
    badges.push(
      <span
        key="db"
        className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-blue-50 text-blue-700 border border-blue-200 whitespace-nowrap"
      >
        In DB (Will Update)
      </span>
    );
  } else {
    badges.push(
      <span
        key="db"
        className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200 whitespace-nowrap"
      >
        New
      </span>
    );
  }

  if (info.unmatchedProduct) {
    badges.push(
      <span
        key="unmatched"
        className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-red-50 text-red-700 border border-red-200 whitespace-nowrap"
      >
        Unmatched Product
      </span>
    );
  }

  return <div className="flex flex-wrap items-center gap-1">{badges}</div>;
};

export const AiDataImportModal = ({ isOpen, onClose }) => {
  const fileInputRef = useRef(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [draftId, setDraftId] = useState(null);
  const [activeTab, setActiveTab] = useState('customers');
  const [editableData, setEditableData] = useState({});
  const [expandedRows, setExpandedRows] = useState({});
  const [isDirty, setIsDirty] = useState(false);
  const [jsonMode, setJsonMode] = useState(false);
  const [jsonText, setJsonText] = useState('');
  const [commitSummary, setCommitSummary] = useState(null);
  const [pollInterval, setPollInterval] = useState(2000);

  const [analyzeAiFile, { isLoading: isUploading }] = useAnalyzeAiFileMutation();
  const [updateAiDraft, { isLoading: isSaving }] = useUpdateAiDraftMutation();
  const [confirmAiDraft, { isLoading: isConfirming }] = useConfirmAiDraftMutation();
  const [deleteAiDraft, { isLoading: isDeleting }] = useDeleteAiDraftMutation();

  const { data: draftsRes } = useGetAiDraftsQuery(undefined, {
    skip: !isOpen || Boolean(draftId),
  });

  const { data: draftRes, isFetching: isFetchingDraft } = useGetAiDraftByIdQuery(draftId, {
    skip: !isOpen || !draftId,
    pollingInterval: pollInterval,
  });

  const draft = draftRes?.draft || null;
  const dbStatus = draftRes?.dbStatus || null;

  useEffect(() => {
    if (!draftId) {
      setPollInterval(2000);
      return;
    }
    if (draft && draft.status !== 'processing') {
      setPollInterval(0);
    }
  }, [draftId, draft?.status]);

  useEffect(() => {
    if (draft?.status === 'ready' && draft?.data) {
      setEditableData(draft.data);
      setJsonText(JSON.stringify(draft.data, null, 2));
      setExpandedRows({});
      setIsDirty(false);

      const firstNonEmpty = SECTION_TABS.find(
        (t) => Array.isArray(draft.data[t.key]) && draft.data[t.key].length > 0
      );
      if (firstNonEmpty) setActiveTab(firstNonEmpty.key);
    }
  }, [draft?._id, draft?.status]);

  const pendingDrafts = useMemo(
    () => (draftsRes?.drafts || []).filter((d) => d.status === 'ready' || d.status === 'processing'),
    [draftsRes]
  );

  const activeDbStatusList = dbStatus?.[activeTab] || [];
  const dbCounts = useMemo(() => {
    const counts = { new: 0, existing: 0, will_update: 0 };
    for (const item of activeDbStatusList) {
      if (item?.status && counts[item.status] !== undefined) counts[item.status]++;
    }
    return counts;
  }, [activeDbStatusList]);

  if (!isOpen) return null;

  const resetModal = () => {
    setSelectedFile(null);
    setDraftId(null);
    setEditableData({});
    setExpandedRows({});
    setIsDirty(false);
    setJsonMode(false);
    setJsonText('');
    setCommitSummary(null);
  };

  const isProcessing = Boolean(draftId && (!draft || draft.status === 'processing') && !commitSummary);

  const handleClose = async () => {
    if (isProcessing) {
      setPollInterval(0);
      try {
        await deleteAiDraft(draftId).unwrap();
        toast('AI analysis stopped.');
      } catch {
        // Ignore errors so modal always closes cleanly
      }
    }
    resetModal();
    onClose();
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (file) setSelectedFile(file);
  };

  const handleAnalyze = async () => {
    if (!selectedFile) {
      toast.error('Please select a file first.');
      return;
    }
    try {
      const res = await analyzeAiFile(selectedFile).unwrap();
      setDraftId(res.draftId);
      setCommitSummary(null);
      toast.success('File uploaded. AI analysis started...');
    } catch (err) {
      toast.error(err?.data?.message || 'Failed to upload file for analysis.');
    }
  };

  const handleCellChange = (section, rowIdx, field, value) => {
    setEditableData((prev) => {
      const list = [...(prev[section] || [])];
      const row = { ...(list[rowIdx] || {}) };
      if (field === 'email' || field === 'phone') {
        row[field] = value.split(',').map((s) => s.trim()).filter(Boolean);
      } else if (NUMERIC_FIELDS.has(field)) {
        row[field] = value === '' ? 0 : Number(value);
      } else {
        row[field] = value;
      }
      list[rowIdx] = row;
      return { ...prev, [section]: list };
    });
    setIsDirty(true);
  };

  const handleNestedChange = (rowIdx, listKey, itemIdx, field, value) => {
    setEditableData((prev) => {
      const cpList = [...(prev.customerProducts || [])];
      const cp = { ...(cpList[rowIdx] || {}) };
      const nested = [...(cp[listKey] || [])];
      const item = { ...(nested[itemIdx] || {}) };
      if (field === 'withGst') {
        item[field] = Boolean(value);
      } else if (NUMERIC_FIELDS.has(field)) {
        item[field] = value === '' ? 0 : Number(value);
      } else {
        item[field] = value;
      }
      nested[itemIdx] = item;
      cp[listKey] = nested;
      cpList[rowIdx] = cp;
      return { ...prev, customerProducts: cpList };
    });
    setIsDirty(true);
  };

  const handleAddNestedItem = (rowIdx, listKey) => {
    setEditableData((prev) => {
      const cpList = [...(prev.customerProducts || [])];
      const cp = { ...(cpList[rowIdx] || {}) };
      const nested = [...(cp[listKey] || [])];
      if (listKey === 'paymentHistory') {
        nested.push({
          date: new Date().toISOString().slice(0, 10),
          amount: 0,
          withGst: false,
          gstvalue: 0,
          paymentStage: 'full',
          stageNumber: nested.length + 1,
          invoiceNo: '',
          description: '',
        });
      } else {
        nested.push({
          cycleNumber: nested.length + 1,
          startDate: '',
          endDate: '',
          totalAmount: cp.price || 0,
          paidAmount: 0,
          paymentStatus: 'Unpaid',
          renewalStatus: 'active',
          invoiceNo: '',
          paymentStages: [],
        });
      }
      cp[listKey] = nested;
      cpList[rowIdx] = cp;
      return { ...prev, customerProducts: cpList };
    });
    setIsDirty(true);
  };

  const handleDeleteNestedItem = (rowIdx, listKey, itemIdx) => {
    setEditableData((prev) => {
      const cpList = [...(prev.customerProducts || [])];
      const cp = { ...(cpList[rowIdx] || {}) };
      const nested = [...(cp[listKey] || [])];
      nested.splice(itemIdx, 1);
      cp[listKey] = nested;
      cpList[rowIdx] = cp;
      return { ...prev, customerProducts: cpList };
    });
    setIsDirty(true);
  };

  const handleDeleteRow = (section, rowIdx) => {
    setEditableData((prev) => {
      const list = [...(prev[section] || [])];
      list.splice(rowIdx, 1);
      return { ...prev, [section]: list };
    });
    setIsDirty(true);
  };

  const toggleExpandRow = (rowIdx) => {
    setExpandedRows((prev) => ({ ...prev, [rowIdx]: !prev[rowIdx] }));
  };

  const getPayloadToSave = () => {
    if (!jsonMode) return editableData;
    try {
      const parsed = JSON.parse(jsonText);
      setEditableData(parsed);
      return parsed;
    } catch {
      toast.error('Invalid JSON format. Please fix syntax errors.');
      return null;
    }
  };

  const handleSaveDraft = async () => {
    const payload = getPayloadToSave();
    if (!payload) return false;
    try {
      await updateAiDraft({ id: draftId, data: payload }).unwrap();
      setIsDirty(false);
      toast.success('Temp data updated.');
      return true;
    } catch (err) {
      toast.error(err?.data?.message || 'Failed to update temp data.');
      return false;
    }
  };

  const handleConfirmImport = async () => {
    if (isDirty || jsonMode) {
      const saved = await handleSaveDraft();
      if (!saved) return;
    }
    try {
      const res = await confirmAiDraft(draftId).unwrap();
      setCommitSummary(res.summary);
      toast.success('Data imported to database successfully!');
    } catch (err) {
      toast.error(err?.data?.message || 'Failed to confirm and import data.');
    }
  };

  const handleDiscardDraft = async () => {
    if (!draftId) return;
    try {
      await deleteAiDraft(draftId).unwrap();
      toast.success('Temp draft discarded.');
      resetModal();
    } catch (err) {
      toast.error(err?.data?.message || 'Failed to discard draft.');
    }
  };

  const activeRows = Array.isArray(editableData[activeTab]) ? editableData[activeTab] : [];
  const activeFields = SECTION_FIELDS[activeTab] || [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/45 backdrop-blur-xs">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-6xl max-h-[92vh] flex flex-col border border-gray-100 overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100 bg-gray-50/60">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-gray-900">AI Data Import</h2>
              <p className="text-xs text-gray-500">
                Upload Excel, CSV, PDF, or JSON — inspect DB matches, dates, payment history &amp; renewal cycles before saving.
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            icon={X}
            onClick={handleClose}
            className="!p-2 text-gray-400 hover:text-gray-700"
          />
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          {/* Step 1: Upload File */}
          {!draftId && !commitSummary && (
            <div className="space-y-6">
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-gray-300 hover:border-blue-500 rounded-2xl p-10 text-center cursor-pointer transition-colors bg-gray-50/40 hover:bg-blue-50/20"
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx,.xls,.csv,.pdf,.json"
                  onChange={handleFileChange}
                  className="hidden"
                />
                <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-3">
                  <Upload className="w-6 h-6" />
                </div>
                <p className="text-sm font-semibold text-gray-800">
                  {selectedFile ? selectedFile.name : 'Click to choose a file to analyze'}
                </p>
                <p className="text-xs text-gray-500 mt-1">
                  Supports .xlsx, .xls, .csv, .pdf, .json (max 25 MB)
                </p>
                {selectedFile && (
                  <span className="inline-block mt-3 text-xs font-medium text-blue-700 bg-blue-50 px-3 py-1 rounded-full">
                    {(selectedFile.size / 1024).toFixed(1)} KB selected
                  </span>
                )}
              </div>

              {pendingDrafts.length > 0 && (
                <div>
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-500 mb-2">
                    Recent Temp Drafts
                  </h3>
                  <div className="divide-y divide-gray-100 border border-gray-200 rounded-xl overflow-hidden">
                    {pendingDrafts.map((d) => (
                      <div
                        key={d._id}
                        className="flex items-center justify-between px-4 py-3 bg-white hover:bg-gray-50"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <FileSpreadsheet className="w-4 h-4 text-blue-600 shrink-0" />
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-gray-800 truncate">{d.fileName}</p>
                            <p className="text-xs text-gray-500">
                              Status: <span className="font-medium capitalize">{d.status}</span> •{' '}
                              {d.counts?.customers || 0} customers, {d.counts?.orders || 0} orders,{' '}
                              {d.counts?.customerProducts || 0} products
                            </p>
                          </div>
                        </div>
                        <Button size="sm" variant="outline" onClick={() => setDraftId(d._id)}>
                          Open
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Step 2: Processing */}
          {draftId && (!draft || draft.status === 'processing') && !commitSummary && (
            <GalaxyAiLoader fileName={draft?.fileName || selectedFile?.name} />
          )}

          {/* Failed State */}
          {draft?.status === 'failed' && (
            <div className="p-6 rounded-xl bg-red-50 border border-red-200 flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
              <div className="space-y-2">
                <p className="text-sm font-semibold text-red-800">AI Analysis Failed</p>
                <p className="text-xs text-red-700">{draft.error || 'Unknown error'}</p>
                <Button size="sm" variant="outline" onClick={resetModal}>
                  Try Another File
                </Button>
              </div>
            </div>
          )}

          {/* Step 3: Review & Modify Temp Data */}
          {draft?.status === 'ready' && !commitSummary && (
            <div className="space-y-4">
              {/* Tabs + DB Status Summary + JSON Toggle */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 pb-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {SECTION_TABS.map((tab) => {
                    const count = Array.isArray(editableData[tab.key])
                      ? editableData[tab.key].length
                      : 0;
                    const isActive = activeTab === tab.key && !jsonMode;
                    return (
                      <Button
                        key={tab.key}
                        type="button"
                        variant={isActive ? 'primary' : 'secondary'}
                        size="sm"
                        onClick={() => {
                          setJsonMode(false);
                          setActiveTab(tab.key);
                        }}
                        className={`!px-3 !py-1.5 text-xs font-semibold ${
                          isActive
                            ? '!bg-blue-600 text-white'
                            : '!bg-gray-100 text-gray-600 hover:!bg-gray-200'
                        }`}
                      >
                        {tab.label} ({count})
                      </Button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-3">
                  {!jsonMode && activeTab !== 'products' && activeRows.length > 0 && (
                    <div className="flex items-center gap-2 text-xs">
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-medium">
                        {dbCounts.new} New
                      </span>
                      {dbCounts.will_update > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 font-medium">
                          {dbCounts.will_update} Will Update
                        </span>
                      )}
                      {dbCounts.existing > 0 && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 font-medium">
                          {dbCounts.existing} Already in DB
                        </span>
                      )}
                    </div>
                  )}

                  <Button
                    size="sm"
                    variant="outline"
                    icon={jsonMode ? Table2 : Code2}
                    onClick={() => {
                      if (!jsonMode) {
                        setJsonText(JSON.stringify(editableData, null, 2));
                        setJsonMode(true);
                      } else {
                        const parsed = getPayloadToSave();
                        if (parsed) setJsonMode(false);
                      }
                    }}
                  >
                    {jsonMode ? 'Table View' : 'JSON Editor'}
                  </Button>
                </div>
              </div>

              {jsonMode ? (
                <InputFeild
                  as="textarea"
                  value={jsonText}
                  onChange={(e) => {
                    setJsonText(e.target.value);
                    setIsDirty(true);
                  }}
                  rows={16}
                  inputClassName="font-mono !text-xs !p-4 !rounded-xl !border-gray-300 !bg-gray-50"
                />
              ) : activeRows.length === 0 ? (
                <div className="py-12 text-center text-sm text-gray-500 border border-gray-200 rounded-xl">
                  No records in <span className="font-semibold">{activeTab}</span>.
                </div>
              ) : (
                <div className="overflow-x-auto border border-gray-200 rounded-xl">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-gray-50 border-b border-gray-200 text-gray-600 uppercase">
                        <th className="py-2.5 px-3 font-semibold">#</th>
                        {activeTab !== 'products' && (
                          <th className="py-2.5 px-3 font-semibold whitespace-nowrap">DB Status</th>
                        )}
                        {activeFields.map((f) => (
                          <th key={f} className="py-2.5 px-3 font-semibold whitespace-nowrap">
                            {f}
                          </th>
                        ))}
                        {activeTab === 'customerProducts' && (
                          <th className="py-2.5 px-3 font-semibold whitespace-nowrap">
                            Payments &amp; Renewal Cycles
                          </th>
                        )}
                        <th className="py-2.5 px-3 text-right font-semibold">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {activeRows.map((row, rIdx) => {
                        const rowDbInfo = activeDbStatusList[rIdx];
                        const payments = Array.isArray(row.paymentHistory) ? row.paymentHistory : [];
                        const renewals = Array.isArray(row.renewalHistory) ? row.renewalHistory : [];
                        const isExpanded = Boolean(expandedRows[rIdx]);
                        const totalPaid = payments.reduce((s, p) => s + (Number(p.amount) || 0), 0);
                        const activeCycle =
                          renewals.find((r) => r.renewalStatus === 'active') ||
                          renewals[renewals.length - 1];

                        return (
                          <React.Fragment key={rIdx}>
                            <tr
                              className={`hover:bg-blue-50/20 ${
                                rowDbInfo?.status === 'existing' ? 'bg-amber-50/20' : ''
                              }`}
                            >
                              <td className="py-2 px-3 text-gray-400 font-mono whitespace-nowrap">
                                {activeTab === 'customerProducts' ? (
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => toggleExpandRow(rIdx)}
                                    className="!p-0 text-gray-600 hover:text-blue-600 hover:!bg-transparent"
                                    title="View Dates, Payment History & Renewal Cycles"
                                  >
                                    <span className="inline-flex items-center gap-1">
                                      {isExpanded ? (
                                        <ChevronDown className="w-4 h-4 text-blue-600" />
                                      ) : (
                                        <ChevronRight className="w-4 h-4" />
                                      )}
                                      <span>{rIdx + 1}</span>
                                    </span>
                                  </Button>
                                ) : (
                                  rIdx + 1
                                )}
                              </td>

                              {activeTab !== 'products' && (
                                <td className="py-2 px-3">
                                  <DbStatusBadge info={rowDbInfo} />
                                </td>
                              )}

                              {activeFields.map((field) => {
                                const val = Array.isArray(row[field])
                                  ? row[field].join(', ')
                                  : row[field] ?? '';
                                return (
                                  <td key={field} className="py-1.5 px-2 min-w-[115px]">
                                    <InputFeild
                                      type={
                                        field.toLowerCase().includes('date') ? 'date' : 'text'
                                      }
                                      value={val}
                                      onChange={(e) =>
                                        handleCellChange(activeTab, rIdx, field, e.target.value)
                                      }
                                      inputClassName="px-2 py-1 text-xs text-gray-800 border-gray-200 rounded-md bg-white"
                                    />
                                  </td>
                                );
                              })}

                              {activeTab === 'customerProducts' && (
                                <td className="py-2 px-3 whitespace-nowrap">
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => toggleExpandRow(rIdx)}
                                    className="!p-0 text-left hover:!bg-transparent group"
                                  >
                                    <span className="flex flex-col items-start gap-1">
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-blue-50 text-blue-700 font-medium group-hover:bg-blue-100">
                                        <CreditCard className="w-3 h-3" />
                                        {payments.length} Payment{payments.length !== 1 ? 's' : ''} (₹{totalPaid})
                                      </span>
                                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-purple-50 text-purple-700 font-medium group-hover:bg-purple-100">
                                        <RefreshCw className="w-3 h-3" />
                                        {renewals.length} Cycle{renewals.length !== 1 ? 's' : ''}
                                        {activeCycle
                                          ? ` • C${activeCycle.cycleNumber} (${activeCycle.renewalStatus})`
                                          : ''}
                                      </span>
                                    </span>
                                  </Button>
                                </td>
                              )}

                              <td className="py-2 px-3 text-right">
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  icon={Trash2}
                                  onClick={() => handleDeleteRow(activeTab, rIdx)}
                                  className="!p-1 text-gray-400 hover:text-red-600 hover:!bg-red-50"
                                  title="Remove row from temp data"
                                />
                              </td>
                            </tr>

                            {/* Expanded DB-style Detail View for CustomerProduct */}
                            {activeTab === 'customerProducts' && isExpanded && (
                              <tr className="bg-slate-50/80">
                                <td colSpan={activeFields.length + 4} className="p-4 space-y-4">
                                  {/* Row Meta / Dates */}
                                  <div className="flex flex-wrap items-center gap-4 bg-white p-3 rounded-xl border border-gray-200">
                                    <div className="flex items-center gap-1.5 text-gray-700 font-semibold">
                                      <Calendar className="w-4 h-4 text-blue-600" />
                                      <span>Subscription Dates &amp; Type:</span>
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                      <span className="text-gray-500">Start:</span>
                                      <InputFeild
                                        type="date"
                                        value={row.startDate || ''}
                                        onChange={(e) =>
                                          handleCellChange(activeTab, rIdx, 'startDate', e.target.value)
                                        }
                                        className="!w-auto"
                                        inputClassName="px-2 py-1 border-gray-200 rounded text-xs bg-white"
                                      />
                                    </div>
                                    <div className="flex items-center gap-1.5">
                                      <span className="text-gray-500">End:</span>
                                      <InputFeild
                                        type="date"
                                        value={row.endDate || ''}
                                        onChange={(e) =>
                                          handleCellChange(activeTab, rIdx, 'endDate', e.target.value)
                                        }
                                        className="!w-auto"
                                        inputClassName="px-2 py-1 border-gray-200 rounded text-xs bg-white"
                                      />
                                    </div>
                                    <label className="flex items-center gap-1.5 cursor-pointer">
                                      <input
                                        type="checkbox"
                                        checked={Boolean(row.oneTimePayment)}
                                        onChange={(e) =>
                                          handleCellChange(
                                            activeTab,
                                            rIdx,
                                            'oneTimePayment',
                                            e.target.checked
                                          )
                                        }
                                      />
                                      <span className="text-gray-700">One-Time Payment</span>
                                    </label>
                                  </div>

                                  {/* Payment History */}
                                  <div className="bg-white p-3 rounded-xl border border-gray-200 space-y-2">
                                    <div className="flex items-center justify-between">
                                      <h4 className="font-bold text-gray-800 flex items-center gap-1.5">
                                        <CreditCard className="w-4 h-4 text-blue-600" />
                                        Payment History ({payments.length})
                                      </h4>
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        icon={Plus}
                                        onClick={() => handleAddNestedItem(rIdx, 'paymentHistory')}
                                      >
                                        Add Payment
                                      </Button>
                                    </div>
                                    {payments.length === 0 ? (
                                      <p className="text-gray-400 italic">No payment history records.</p>
                                    ) : (
                                      <div className="overflow-x-auto">
                                        <table className="w-full text-left text-xs border-collapse">
                                          <thead>
                                            <tr className="border-b border-gray-200 text-gray-500">
                                              <th className="py-1.5 px-2">Date</th>
                                              <th className="py-1.5 px-2">Stage</th>
                                              <th className="py-1.5 px-2">Amount</th>
                                              <th className="py-1.5 px-2">GST</th>
                                              <th className="py-1.5 px-2">TDS</th>
                                              <th className="py-1.5 px-2">Invoice No</th>
                                              <th className="py-1.5 px-2">Description</th>
                                              <th className="py-1.5 px-2"></th>
                                            </tr>
                                          </thead>
                                          <tbody className="divide-y divide-gray-100">
                                            {payments.map((p, pIdx) => (
                                              <tr key={pIdx}>
                                                <td className="py-1 px-1">
                                                  <InputFeild
                                                    type="date"
                                                    value={p.date || ''}
                                                    onChange={(e) =>
                                                      handleNestedChange(
                                                        rIdx,
                                                        'paymentHistory',
                                                        pIdx,
                                                        'date',
                                                        e.target.value
                                                      )
                                                    }
                                                    inputClassName="px-1.5 py-1 border-gray-200 rounded text-xs bg-white"
                                                  />
                                                </td>
                                                <td className="py-1 px-1">
                                                  <InputFeild
                                                    as="select"
                                                    value={p.paymentStage || 'full'}
                                                    onChange={(e) =>
                                                      handleNestedChange(
                                                        rIdx,
                                                        'paymentHistory',
                                                        pIdx,
                                                        'paymentStage',
                                                        e.target.value
                                                      )
                                                    }
                                                    inputClassName="!px-1.5 !py-1 !border-gray-200 !rounded !bg-white !text-xs"
                                                  >
                                                    <option value="advance">advance</option>
                                                    <option value="mid">mid</option>
                                                    <option value="final">final</option>
                                                    <option value="full">full</option>
                                                  </InputFeild>
                                                </td>
                                                <td className="py-1 px-1 w-24">
                                                  <InputFeild
                                                    type="number"
                                                    value={p.amount ?? 0}
                                                    onChange={(e) =>
                                                      handleNestedChange(
                                                        rIdx,
                                                        'paymentHistory',
                                                        pIdx,
                                                        'amount',
                                                        e.target.value
                                                      )
                                                    }
                                                    inputClassName="!px-1.5 !py-1 !border-gray-200 !rounded !text-xs !bg-white"
                                                  />
                                                </td>
                                                <td className="py-1 px-1 w-20">
                                                  <InputFeild
                                                    type="number"
                                                    value={p.gstvalue ?? 0}
                                                    onChange={(e) =>
                                                      handleNestedChange(
                                                        rIdx,
                                                        'paymentHistory',
                                                        pIdx,
                                                        'gstvalue',
                                                        e.target.value
                                                      )
                                                    }
                                                    inputClassName="!px-1.5 !py-1 !border-gray-200 !rounded !text-xs !bg-white"
                                                  />
                                                </td>
                                                <td className="py-1 px-1 w-20">
                                                  <InputFeild
                                                    type="number"
                                                    value={p.tdsAmount ?? 0}
                                                    onChange={(e) =>
                                                      handleNestedChange(
                                                        rIdx,
                                                        'paymentHistory',
                                                        pIdx,
                                                        'tdsAmount',
                                                        e.target.value
                                                      )
                                                    }
                                                    inputClassName="!px-1.5 !py-1 !border-gray-200 !rounded !text-xs !bg-white"
                                                  />
                                                </td>
                                                <td className="py-1 px-1">
                                                  <InputFeild
                                                    type="text"
                                                    value={p.invoiceNo || ''}
                                                    onChange={(e) =>
                                                      handleNestedChange(
                                                        rIdx,
                                                        'paymentHistory',
                                                        pIdx,
                                                        'invoiceNo',
                                                        e.target.value
                                                      )
                                                    }
                                                    className="!w-28"
                                                    inputClassName="!px-1.5 !py-1 !border-gray-200 !rounded !text-xs !bg-white"
                                                  />
                                                </td>
                                                <td className="py-1 px-1">
                                                  <InputFeild
                                                    type="text"
                                                    value={p.description || ''}
                                                    onChange={(e) =>
                                                      handleNestedChange(
                                                        rIdx,
                                                        'paymentHistory',
                                                        pIdx,
                                                        'description',
                                                        e.target.value
                                                      )
                                                    }
                                                    className="!w-36"
                                                    inputClassName="!px-1.5 !py-1 !border-gray-200 !rounded !text-xs !bg-white"
                                                  />
                                                </td>
                                                <td className="py-1 px-1 text-right">
                                                  <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="sm"
                                                    icon={Trash2}
                                                    onClick={() =>
                                                      handleDeleteNestedItem(
                                                        rIdx,
                                                        'paymentHistory',
                                                        pIdx
                                                      )
                                                    }
                                                    className="!p-1 text-gray-400 hover:text-red-600"
                                                  />
                                                </td>
                                              </tr>
                                            ))}
                                          </tbody>
                                        </table>
                                      </div>
                                    )}
                                  </div>

                                  {/* Renewal Cycles */}
                                  <div className="bg-white p-3 rounded-xl border border-gray-200 space-y-2">
                                    <div className="flex items-center justify-between">
                                      <h4 className="font-bold text-gray-800 flex items-center gap-1.5">
                                        <RefreshCw className="w-4 h-4 text-purple-600" />
                                        Renewal Cycles ({renewals.length})
                                      </h4>
                                      <Button
                                        size="sm"
                                        variant="outline"
                                        icon={Plus}
                                        onClick={() => handleAddNestedItem(rIdx, 'renewalHistory')}
                                      >
                                        Add Cycle
                                      </Button>
                                    </div>
                                    {renewals.length === 0 ? (
                                      <p className="text-gray-400 italic">No renewal cycles.</p>
                                    ) : (
                                      <div className="space-y-2">
                                        {renewals.map((cyc, cIdx) => (
                                          <div
                                            key={cIdx}
                                            className="p-3 rounded-lg border border-purple-100 bg-purple-50/30 space-y-2"
                                          >
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                              <div className="flex flex-wrap items-center gap-2">
                                                <span className="px-2 py-0.5 rounded bg-purple-600 text-white font-bold">
                                                  Cycle #{cyc.cycleNumber || cIdx + 1}
                                                </span>
                                                <InputFeild
                                                  type="date"
                                                  value={cyc.startDate || ''}
                                                  onChange={(e) =>
                                                    handleNestedChange(
                                                      rIdx,
                                                      'renewalHistory',
                                                      cIdx,
                                                      'startDate',
                                                      e.target.value
                                                    )
                                                  }
                                                  className="!w-auto"
                                                  inputClassName="px-1.5 py-0.5 border-gray-200 rounded text-xs bg-white"
                                                />
                                                <span>→</span>
                                                <InputFeild
                                                  type="date"
                                                  value={cyc.endDate || ''}
                                                  onChange={(e) =>
                                                    handleNestedChange(
                                                      rIdx,
                                                      'renewalHistory',
                                                      cIdx,
                                                      'endDate',
                                                      e.target.value
                                                    )
                                                  }
                                                  className="!w-auto"
                                                  inputClassName="px-1.5 py-0.5 border-gray-200 rounded text-xs bg-white"
                                                />
                                                <InputFeild
                                                  as="select"
                                                  value={cyc.renewalStatus || 'active'}
                                                  onChange={(e) =>
                                                    handleNestedChange(
                                                      rIdx,
                                                      'renewalHistory',
                                                      cIdx,
                                                      'renewalStatus',
                                                      e.target.value
                                                    )
                                                  }
                                                  className="!w-auto"
                                                  inputClassName="!px-1.5 !py-0.5 !border-gray-200 !rounded !bg-white font-medium !text-xs"
                                                >
                                                  <option value="upcoming">upcoming</option>
                                                  <option value="active">active</option>
                                                  <option value="complete">complete</option>
                                                </InputFeild>
                                                <InputFeild
                                                  as="select"
                                                  value={cyc.paymentStatus || 'Unpaid'}
                                                  onChange={(e) =>
                                                    handleNestedChange(
                                                      rIdx,
                                                      'renewalHistory',
                                                      cIdx,
                                                      'paymentStatus',
                                                      e.target.value
                                                    )
                                                  }
                                                  className="!w-auto"
                                                  inputClassName="!px-1.5 !py-0.5 !border-gray-200 !rounded !bg-white font-medium !text-xs"
                                                >
                                                  <option value="Unpaid">Unpaid</option>
                                                  <option value="Partially Paid">Partially Paid</option>
                                                  <option value="Paid">Paid</option>
                                                </InputFeild>
                                              </div>
                                              <div className="flex items-center gap-2">
                                                <span className="text-gray-600 inline-flex items-center gap-1">
                                                  Paid:{' '}
                                                  <InputFeild
                                                    type="number"
                                                    value={cyc.paidAmount ?? 0}
                                                    onChange={(e) =>
                                                      handleNestedChange(
                                                        rIdx,
                                                        'renewalHistory',
                                                        cIdx,
                                                        'paidAmount',
                                                        e.target.value
                                                      )
                                                    }
                                                    className="!w-20"
                                                    inputClassName="!px-1.5 !py-0.5 !border-gray-200 !rounded !bg-white !text-xs"
                                                  />{' '}
                                                  /{' '}
                                                  <InputFeild
                                                    type="number"
                                                    value={cyc.totalAmount ?? 0}
                                                    onChange={(e) =>
                                                      handleNestedChange(
                                                        rIdx,
                                                        'renewalHistory',
                                                        cIdx,
                                                        'totalAmount',
                                                        e.target.value
                                                      )
                                                    }
                                                    className="!w-20"
                                                    inputClassName="!px-1.5 !py-0.5 !border-gray-200 !rounded !bg-white !text-xs"
                                                  />
                                                </span>
                                                <Button
                                                  type="button"
                                                  variant="ghost"
                                                  size="sm"
                                                  icon={Trash2}
                                                  onClick={() =>
                                                    handleDeleteNestedItem(
                                                      rIdx,
                                                      'renewalHistory',
                                                      cIdx
                                                    )
                                                  }
                                                  className="!p-1 text-gray-400 hover:text-red-600"
                                                />
                                              </div>
                                            </div>

                                            {Array.isArray(cyc.paymentStages) &&
                                              cyc.paymentStages.length > 0 && (
                                                <div className="pl-3 border-l-2 border-purple-200 space-y-1 text-[11px] text-gray-600">
                                                  {cyc.paymentStages.map((st, sIdx) => (
                                                    <div key={sIdx} className="flex flex-wrap gap-3">
                                                      <span className="font-semibold text-purple-700">
                                                        Stage {st.stageNumber || sIdx + 1} ({st.stage}):
                                                      </span>
                                                      <span>Date: {st.payDate || '-'}</span>
                                                      <span>Amount: ₹{st.amount ?? 0}</span>
                                                      {st.description && <span>• {st.description}</span>}
                                                    </div>
                                                  ))}
                                                </div>
                                              )}
                                          </div>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* Step 4: Commit Summary */}
          {commitSummary && (
            <div className="space-y-4 py-4">
              <div className="flex items-center gap-3 text-green-700 bg-green-50 border border-green-200 rounded-xl p-4">
                <CheckCircle2 className="w-6 h-6 shrink-0" />
                <div>
                  <h3 className="text-sm font-bold">Database Import Complete</h3>
                  <p className="text-xs text-green-700/80">
                    Temp data has been transformed and saved into MongoDB.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {['customers', 'orders', 'customerProducts', 'expenses'].map((key) => (
                  <div key={key} className="p-3.5 rounded-xl border border-gray-200 bg-gray-50/50">
                    <p className="text-xs font-semibold uppercase text-gray-500">{key}</p>
                    <p className="text-sm mt-1 text-gray-800">
                      Added:{' '}
                      <span className="font-bold text-green-600">
                        {commitSummary.added?.[key] || 0}
                      </span>
                    </p>
                    {commitSummary.updated?.[key] !== undefined && (
                      <p className="text-xs text-gray-600">
                        Updated: <span className="font-semibold">{commitSummary.updated[key]}</span>
                      </p>
                    )}
                    <p className="text-xs text-gray-500">
                      Skipped: {commitSummary.skipped?.[key] || 0}
                    </p>
                  </div>
                ))}
              </div>

              {Array.isArray(commitSummary.unmatchedProducts) &&
                commitSummary.unmatchedProducts.length > 0 && (
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800">
                    <span className="font-semibold">Unmatched Products:</span>{' '}
                    {commitSummary.unmatchedProducts.join(', ')}
                  </div>
                )}
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-gray-100 bg-gray-50/60">
          <div>
            {draftId && !commitSummary && (
              <Button
                variant="danger"
                size="sm"
                icon={Trash2}
                loading={isDeleting}
                onClick={handleDiscardDraft}
              >
                {isProcessing ? 'Stop & Cancel' : 'Discard'}
              </Button>
            )}
          </div>

          <div className="flex items-center gap-3">
            {!draftId && !commitSummary && (
              <>
                <Button variant="outline" onClick={handleClose}>
                  Cancel
                </Button>
                <Button
                  icon={Sparkles}
                  loading={isUploading}
                  disabled={!selectedFile}
                  onClick={handleAnalyze}
                >
                  Analyze with AI
                </Button>
              </>
            )}

            {draft?.status === 'ready' && !commitSummary && (
              <>
                <Button
                  variant="outline"
                  icon={Save}
                  loading={isSaving}
                  disabled={!isDirty || isFetchingDraft}
                  onClick={handleSaveDraft}
                >
                  Save Temp Changes
                </Button>
                <Button
                  icon={Database}
                  loading={isConfirming || isSaving}
                  onClick={handleConfirmImport}
                >
                  Confirm &amp; Save to DB
                </Button>
              </>
            )}

            {commitSummary && <Button onClick={handleClose}>Done</Button>}
          </div>
        </div>
      </div>
    </div>
  );
};

export default AiDataImportModal;
