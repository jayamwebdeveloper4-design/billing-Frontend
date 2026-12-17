import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { ShoppingCart, X } from 'lucide-react';
import toast from 'react-hot-toast';
import Button from '../../../UI/Components/Button';
import InputFeild from '../../../UI/Components/InputFeild';

// Helper: check www prefix
const hasWwwPrefix = (url) => {
  if (!url) return false;
  const clean = url.trim().replace(/^https?:\/\//i, '').toLowerCase();
  return clean.startsWith('www.');
};

// Helper: add years
const addYearsToDate = (startDate, years) => {
  const d = new Date(startDate);
  if (isNaN(d.getTime())) return d;
  const intYears = Math.floor(years);
  d.setFullYear(d.getFullYear() + intYears);
  const fracYears = years - intYears;
  if (fracYears > 0) {
    const days = Math.round(fracYears * 365.25);
    d.setDate(d.getDate() + days);
  }
  return d;
};

// Helper: calculate end date
const calculateEndDate = (startDateStr, cycle, count = 1) => {
  const d = new Date(startDateStr || new Date());
  if (isNaN(d.getTime())) return startDateStr;
  const num = Math.max(1, parseFloat(count) || 1);
  if (cycle === 'monthly') {
    d.setMonth(d.getMonth() + Math.round(num));
  } else {
    return addYearsToDate(startDateStr || new Date().toISOString().split('T')[0], num)
      .toISOString()
      .split('T')[0];
  }
  return d.toISOString().split('T')[0];
};

export const AddServicePopup = ({
  isOpen,
  onClose,
  customerName = '',
  allProducts = [],
  domainUrl = '',
  onDomainUrlChange,
  orderStartDate = '',
  onAddService,
  editingService = null,
  isEditOrderMode = false,
}) => {
  const todayStr = useMemo(() => new Date().toISOString().split('T')[0], []);
  const baseStartDate = orderStartDate || todayStr;

  // Selected Service states
  const [selectedProductName, setSelectedProductName] = useState('');
  const [selectedSubCategoryName, setSelectedSubCategoryName] = useState('');
  const [selectedPlanName, setSelectedPlanName] = useState('');
  const [customPrice, setCustomPrice] = useState('');
  const [customCostPrice, setCustomCostPrice] = useState('');
  const [quantity, setQuantity] = useState(1);

  // Renewal / Validity states
  const [validationEnabled, setValidationEnabled] = useState(true);
  const [billingCycle, setBillingCycle] = useState('yearly');
  const [cycleCount, setCycleCount] = useState(1);
  const [startDate, setStartDate] = useState(baseStartDate);
  const [endDate, setEndDate] = useState(() => calculateEndDate(baseStartDate, 'yearly', 1));

  // Deactive states
  const [isDeactive, setIsDeactive] = useState(false);
  const [deactiveDate, setDeactiveDate] = useState(todayStr);

  // Modification reason state (used when editing an existing saved order product)
  const [modificationReason, setModificationReason] = useState('');

  // Find active product object
  const activeProduct = useMemo(() => {
    return allProducts.find((p) => p.name === selectedProductName) || null;
  }, [allProducts, selectedProductName]);

  // Find active subcategory
  const activeSubCategory = useMemo(() => {
    if (!activeProduct?.subCategories?.length) return null;
    return (
      activeProduct.subCategories.find((sc) => sc.name === selectedSubCategoryName) ||
      activeProduct.subCategories[0]
    );
  }, [activeProduct, selectedSubCategoryName]);

  // Find active plan
  const activePlan = useMemo(() => {
    if (!activeSubCategory?.hasPlan || !activeSubCategory?.plans?.length) return null;
    return (
      activeSubCategory.plans.find((pl) => pl.name === selectedPlanName) ||
      activeSubCategory.plans[0]
    );
  }, [activeSubCategory, selectedPlanName]);

  // Reset or initialize on open / editingService change
  useEffect(() => {
    if (!isOpen) return;

    if (editingService) {
      setSelectedProductName(editingService.product || '');
      setSelectedSubCategoryName(editingService.subCategory || '');
      setSelectedPlanName(editingService.plan || '');
      setCustomPrice(editingService.price ?? '');
      setCustomCostPrice(editingService.costPrice ?? '');
      setQuantity(editingService.quantity || 1);
      setValidationEnabled(editingService.validationEnabled !== false);
      setBillingCycle(editingService.billingCycle || 'yearly');
      setCycleCount(editingService.cycleCount || 1);
      setStartDate(editingService.startDate || baseStartDate);
      setEndDate(editingService.endDate || calculateEndDate(baseStartDate, 'yearly', 1));
      setIsDeactive(!!editingService.deactive);
      setDeactiveDate(editingService.deactiveDate || todayStr);
      setModificationReason(editingService.modificationReason || '');
    } else {
      setSelectedProductName('');
      setSelectedSubCategoryName('');
      setSelectedPlanName('');
      setCustomPrice('');
      setCustomCostPrice('');
      setQuantity(1);
      setValidationEnabled(true);
      setBillingCycle('yearly');
      setCycleCount(1);
      setStartDate(baseStartDate);
      setEndDate(calculateEndDate(baseStartDate, 'yearly', 1));
      setIsDeactive(false);
      setDeactiveDate(todayStr);
      setModificationReason('');
    }
  }, [isOpen, editingService, baseStartDate, todayStr]);

  // When selected product changes, select its first subcategory
  const handleProductChange = (prodName) => {
    setSelectedProductName(prodName);
    const prod = allProducts.find((p) => p.name === prodName);
    if (prod?.subCategories?.length) {
      const firstSub = prod.subCategories[0];
      setSelectedSubCategoryName(firstSub.name);
      if (firstSub.hasPlan && firstSub.plans?.length) {
        setSelectedPlanName(firstSub.plans[0].name);
        setCustomPrice(firstSub.plans[0].sellerPrice ?? '');
        setCustomCostPrice(firstSub.plans[0].costPrice ?? '');
      } else {
        setSelectedPlanName('');
        setCustomPrice(firstSub.sellerPrice ?? '');
        setCustomCostPrice(firstSub.costPrice ?? '');
      }
      setValidationEnabled(firstSub.hasRenewal !== false);
    } else {
      setSelectedSubCategoryName('');
      setSelectedPlanName('');
      setCustomPrice('');
      setCustomCostPrice('');
    }
  };

  // When subcategory changes
  const handleSubCategoryChange = (subCatName) => {
    setSelectedSubCategoryName(subCatName);
    const subCat = activeProduct?.subCategories?.find((sc) => sc.name === subCatName);
    if (subCat?.hasPlan && subCat?.plans?.length) {
      setSelectedPlanName(subCat.plans[0].name);
      setCustomPrice(subCat.plans[0].sellerPrice ?? '');
      setCustomCostPrice(subCat.plans[0].costPrice ?? '');
    } else {
      setSelectedPlanName('');
      setCustomPrice(subCat?.sellerPrice ?? '');
      setCustomCostPrice(subCat?.costPrice ?? '');
    }
    setValidationEnabled(subCat?.hasRenewal !== false);
  };

  // When plan changes
  const handlePlanChange = (planName) => {
    setSelectedPlanName(planName);
    const pl = activeSubCategory?.plans?.find((p) => p.name === planName);
    if (pl) {
      setCustomPrice(pl.sellerPrice ?? '');
      setCustomCostPrice(pl.costPrice ?? '');
    }
  };

  // Unit selling price (custom or fallback)
  const unitPrice = useMemo(() => {
    if (customPrice !== '' && customPrice !== null && !isNaN(Number(customPrice))) {
      return Number(customPrice);
    }
    if (activePlan) return activePlan.sellerPrice || 0;
    if (activeSubCategory) return activeSubCategory.sellerPrice || 0;
    return 0;
  }, [customPrice, activePlan, activeSubCategory]);

  // Unit cost price (custom or fallback)
  const unitCostPrice = useMemo(() => {
    if (customCostPrice !== '' && customCostPrice !== null && !isNaN(Number(customCostPrice))) {
      return Number(customCostPrice);
    }
    if (activePlan) return activePlan.costPrice || 0;
    if (activeSubCategory) return activeSubCategory.costPrice || 0;
    return 0;
  }, [customCostPrice, activePlan, activeSubCategory]);

  // Total Selling Price = unitPrice * quantity
  const totalSellingPrice = useMemo(() => {
    const qty = Math.max(1, parseInt(quantity, 10) || 1);
    return unitPrice * qty;
  }, [unitPrice, quantity]);

  // Upgrade / Downgrade preview when editing an existing saved product
  const modificationPreview = useMemo(() => {
    if (!isEditOrderMode || !editingService?._id) return null;
    const oldPrice = Number(editingService.originalPrice ?? editingService.price) || 0;
    const oldQty = Math.max(1, Number(editingService.originalQuantity ?? editingService.quantity) || 1);
    const oldAmount = Math.round((oldPrice * oldQty + Number.EPSILON) * 100) / 100;
    const newAmount = Math.round((totalSellingPrice + Number.EPSILON) * 100) / 100;

    const paidAmount = Math.round(
      ((editingService.paymentHistory || []).reduce((s, p) => s + (Number(p.amount) || 0), 0) + Number.EPSILON) * 100
    ) / 100;

    const isUpgrade = newAmount > oldAmount;
    const credit = isUpgrade
      ? (paidAmount >= oldAmount && oldAmount > 0 ? oldAmount : paidAmount > 0 ? paidAmount : 0)
      : 0;
    const netPayable = isUpgrade ? Math.max(0, Math.round((newAmount - credit + Number.EPSILON) * 100) / 100) : 0;

    return {
      isUpgrade,
      oldAmount,
      newAmount,
      paidAmount,
      credit,
      netPayable,
      hasChanged:
        newAmount !== oldAmount ||
        selectedProductName !== (editingService.originalProduct ?? editingService.product) ||
        isDeactive !== !!editingService.deactive,
    };
  }, [isEditOrderMode, editingService, totalSellingPrice, selectedProductName, isDeactive]);

  // Handle cycle count or billing cycle change
  const handleCycleChange = (newCycle) => {
    setBillingCycle(newCycle);
    setEndDate(calculateEndDate(startDate, newCycle, cycleCount));
  };

  const handleCycleCountChange = (val) => {
    const count = Math.max(1, parseFloat(val) || 1);
    setCycleCount(val);
    setEndDate(calculateEndDate(startDate, billingCycle, count));
  };

  const handleStartDateChange = (newStart) => {
    setStartDate(newStart);
    setEndDate(calculateEndDate(newStart, billingCycle, cycleCount));
  };

  // Form submit
  const handleSubmit = (e) => {
    e.preventDefault();

    if (!selectedProductName) {
      toast.error('Please choose a service');
      return;
    }

    if (!domainUrl?.trim()) {
      toast.error('Domain URL / Name is required');
      return;
    }

    if (hasWwwPrefix(domainUrl)) {
      toast.error('Please remove www. from Domain URL / Name');
      return;
    }

    const qty = Math.max(1, parseInt(quantity, 10) || 1);

    // Build variant description
    let variantParts = [];
    if (selectedSubCategoryName) variantParts.push(selectedSubCategoryName);
    if (selectedPlanName) variantParts.push(selectedPlanName);
    const variantStr = variantParts.join(' - ') || 'Standard';

    const costPrice = unitCostPrice;

    if (isEditOrderMode && editingService?._id && modificationPreview?.hasChanged && !modificationReason.trim()) {
      toast.error('Modification reason is required');
      return;
    }

    const serviceItem = {
      ...(editingService?._id ? { _id: editingService._id } : {}),
      ...(editingService?.paymentHistory ? { paymentHistory: editingService.paymentHistory } : {}),
      ...(editingService?.modificationHistory ? { modificationHistory: editingService.modificationHistory } : {}),
      ...(editingService?.originalPrice !== undefined ? { originalPrice: editingService.originalPrice } : {}),
      ...(editingService?.originalQuantity !== undefined ? { originalQuantity: editingService.originalQuantity } : {}),
      ...(editingService?.originalProduct !== undefined ? { originalProduct: editingService.originalProduct } : {}),
      ...(editingService?.originalVariant !== undefined ? { originalVariant: editingService.originalVariant } : {}),
      product: selectedProductName,
      variant: variantStr,
      subCategory: selectedSubCategoryName,
      plan: selectedPlanName,
      price: unitPrice,
      totalPrice: totalSellingPrice,
      costPrice,
      quantity: qty,
      productType: validationEnabled ? 'Renewal' : 'OneTime',
      billingCycle,
      cycleCount: Number(cycleCount) || 1,
      startDate: validationEnabled ? startDate : baseStartDate,
      endDate: validationEnabled ? endDate : baseStartDate,
      validationEnabled,
      oneTimePayment: !!activeSubCategory?.oneTimePayment,
      sellerPriceRenewal: activePlan?.sellerPriceRenewal || unitPrice,
      costPriceRenewal: activePlan?.costPriceRenewal || costPrice,
      deactive: isDeactive,
      deactiveDate: isDeactive ? deactiveDate : '',
      deactiveYear: isDeactive ? (deactiveDate ? deactiveDate.split('-')[0] : '') : '',
      modificationReason: modificationReason.trim(),
    };

    onAddService(serviceItem);
    onClose();
  };

  if (!isOpen) return null;

  return createPortal(
    <div className="fixed inset-0 z-100 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
      <div
        className="bg-white rounded-2xl border border-gray-200/90 shadow-2xl w-full max-w-[620px] overflow-hidden flex flex-col max-h-[90vh] animate-modal-enter"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header (Image 2 style) */}
        <div className="p-5 border-b border-gray-100 flex items-center justify-between bg-white shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-blue-50 text-[#0052cc] flex items-center justify-center shrink-0">
              <ShoppingCart className="w-5 h-5 text-[#0052cc]" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-gray-900 leading-tight">
                {editingService ? 'Edit Service' : 'Add Service'}
              </h3>
              <p className="text-xs font-semibold text-[#0052cc] mt-0.5">{customerName || 'Customer'}</p>
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onClose}
            className="w-8 h-8 p-0 rounded-full text-gray-400 hover:text-gray-700"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </Button>
        </div>

        {/* Modal Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5 overflow-y-auto flex-1">
          {/* Row 1: SELECT SERVICE & DOMAIN URL / NAME */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <InputFeild
              as="select"
              label="SELECT SERVICE"
              value={selectedProductName}
              onChange={(e) => handleProductChange(e.target.value)}
              inputClassName="h-[40px] py-0 font-medium"
            >
              <option value="">Choose a Service</option>
              {allProducts.map((p) => (
                <option key={p._id || p.name} value={p.name}>
                  {p.name}
                </option>
              ))}
            </InputFeild>

            <InputFeild
              label="DOMAIN URL / NAME"
              required
              type="text"
              placeholder="e.g. jayam.com"
              value={domainUrl}
              onChange={(e) => onDomainUrlChange && onDomainUrlChange(e.target.value)}
              error={hasWwwPrefix(domainUrl) ? 'Please remove www. from Domain URL / Name' : ''}
              inputClassName="h-[40px] py-0 font-medium"
            />
          </div>

          {/* Middle Container (Image 2 style) */}
          {!selectedProductName ? (
            <div className="border border-dashed border-gray-300 rounded-xl py-9 px-4 text-center text-xs italic text-gray-400 select-none bg-gray-50/50">
              Please select a product from the list above.
            </div>
          ) : (
            <div className="bg-[#f8f9fb] border border-gray-200/90 rounded-xl p-4 space-y-4">
              {/* SubCategory & Plan row */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {activeProduct?.subCategories?.length > 0 && (
                  <InputFeild
                    as="select"
                    label="Select Sub-Category"
                    value={selectedSubCategoryName}
                    onChange={(e) => handleSubCategoryChange(e.target.value)}
                    inputClassName="h-[38px] py-0 bg-white font-semibold text-gray-800"
                  >
                    {activeProduct.subCategories.map((sc) => (
                      <option key={sc.name} value={sc.name}>
                        {sc.name}
                      </option>
                    ))}
                  </InputFeild>
                )}

                {activeSubCategory?.hasPlan && activeSubCategory.plans?.length > 0 && (
                  <InputFeild
                    as="select"
                    label="Select Plan"
                    value={selectedPlanName}
                    onChange={(e) => handlePlanChange(e.target.value)}
                    inputClassName="h-[38px] py-0 bg-white font-semibold text-gray-800"
                  >
                    {activeSubCategory.plans.map((pl) => (
                      <option key={pl.name} value={pl.name}>
                        {pl.name} — ₹{(pl.sellerPrice || 0).toLocaleString()}
                      </option>
                    ))}
                  </InputFeild>
                )}
              </div>

              {/* Cost price & Selling price fields */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-gray-200/60">
                <InputFeild
                  label="Cost Price (₹)"
                  type="number"
                  min="0"
                  step="any"
                  value={customCostPrice}
                  onChange={(e) => setCustomCostPrice(e.target.value)}
                  placeholder="0"
                  leftElement={<span className="text-gray-500 font-semibold text-sm">₹</span>}
                  inputClassName="h-[38px] py-0 bg-white font-bold text-gray-800"
                />

                <InputFeild
                  label="Selling Price (₹)"
                  required
                  hint={activeSubCategory?.oneTimePayment ? 'One-Time Payment' : undefined}
                  type="number"
                  min="0"
                  step="any"
                  value={customPrice}
                  onChange={(e) => setCustomPrice(e.target.value)}
                  placeholder="0"
                  leftElement={<span className="text-gray-500 font-semibold text-sm">₹</span>}
                  inputClassName="h-[38px] py-0 bg-white font-bold text-emerald-700"
                />
              </div>

              {/* Renewal validity settings if applicable */}
              {activeSubCategory?.hasRenewal !== false && (
                <div className="pt-3 border-t border-gray-200/60 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-bold text-gray-700 uppercase tracking-wider">
                      Billing Cycle:
                    </span>
                    <div className="flex gap-1.5 bg-gray-200/60 p-0.5 rounded-lg">
                      <Button
                        type="button"
                        size="sm"
                        variant={billingCycle === 'yearly' ? 'primary' : 'ghost'}
                        onClick={() => handleCycleChange('yearly')}
                        className="px-3 py-1 text-xs font-bold"
                      >
                        Yearly
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant={billingCycle === 'monthly' ? 'primary' : 'ghost'}
                        onClick={() => handleCycleChange('monthly')}
                        className="px-3 py-1 text-xs font-bold"
                      >
                        Monthly
                      </Button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <InputFeild
                      label={billingCycle === 'monthly' ? 'No. of Months' : 'No. of Years'}
                      type="number"
                      min="1"
                      value={cycleCount}
                      onChange={(e) => handleCycleCountChange(e.target.value)}
                      inputClassName="h-[36px] py-0 bg-white px-2.5 text-xs font-bold text-gray-800"
                    />
                    <InputFeild
                      label="From Date"
                      type="date"
                      value={startDate}
                      onChange={(e) => handleStartDateChange(e.target.value)}
                      inputClassName="h-[36px] py-0 bg-white px-2 text-xs font-medium text-gray-800"
                    />
                    <InputFeild
                      label="End Date"
                      type="date"
                      value={endDate}
                      onChange={(e) => setEndDate(e.target.value)}
                      inputClassName="h-[36px] py-0 bg-white px-2 text-xs font-medium text-gray-800"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Checkbox: Deactive (Inactive) Service (Image 2 style) */}
          <div className="space-y-2 pt-2 border-t border-gray-100">
            <div className="flex items-center gap-2">
              <input
                type="checkbox"
                id="toggleDeactiveService"
                checked={isDeactive}
                onChange={(e) => setIsDeactive(e.target.checked)}
                className="w-4 h-4 text-[#0052cc] rounded border-gray-300 focus:ring-[#0052cc] cursor-pointer"
              />
              <label
                htmlFor="toggleDeactiveService"
                className="text-xs font-bold text-gray-700 hover:text-gray-900 cursor-pointer select-none"
              >
                Deactive (Inactive) Service
              </label>
            </div>

            {isDeactive && (
              <InputFeild
                label="Deactive Date"
                type="date"
                value={deactiveDate}
                onChange={(e) => setDeactiveDate(e.target.value)}
                className="sm:w-1/2 pl-6"
                inputClassName="h-[38px] py-0 text-xs font-semibold"
              />
            )}
          </div>

          {/* Row 2: QUANTITY & TOTAL SELLING PRICE (Image 2 style) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-gray-100">
            <InputFeild
              label="QUANTITY"
              type="number"
              min="1"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              inputClassName="h-[40px] py-0 font-bold"
            />

            <div className="space-y-1.5">
              <label className="block text-[11px] font-bold text-gray-700 uppercase tracking-wider select-none">
                TOTAL SELLING PRICE
              </label>
              <div className="w-full h-[40px] bg-[#f1f3f8] border border-transparent rounded-lg px-3.5 flex items-center font-bold text-sm text-[#0052cc]">
                ₹{totalSellingPrice.toLocaleString()}
              </div>
            </div>
          </div>

          {/* Modification Preview & Reason (Edit Order mode for saved product) */}
          {modificationPreview && (
            <div className="p-3.5 rounded-xl border border-blue-200 bg-blue-50/50 space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold uppercase tracking-wider text-gray-700">
                  Modification Type
                </span>
                <span
                  className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                    modificationPreview.isUpgrade
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {modificationPreview.isUpgrade ? 'Upgrade' : 'Downgrade (Next Cycle)'}
                </span>
              </div>

              {modificationPreview.isUpgrade ? (
                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div className="bg-white rounded-lg p-2 border border-blue-100">
                    <span className="block text-[10px] text-gray-500 font-semibold">Old Amount</span>
                    <span className="font-bold text-gray-800">₹{modificationPreview.oldAmount.toLocaleString()}</span>
                  </div>
                  <div className="bg-white rounded-lg p-2 border border-blue-100">
                    <span className="block text-[10px] text-gray-500 font-semibold">Credit Applied</span>
                    <span className="font-bold text-emerald-700">₹{modificationPreview.credit.toLocaleString()}</span>
                  </div>
                  <div className="bg-white rounded-lg p-2 border border-blue-100">
                    <span className="block text-[10px] text-gray-500 font-semibold">Net Payable</span>
                    <span className="font-bold text-[#0052cc]">₹{modificationPreview.netPayable.toLocaleString()}</span>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-amber-900 font-medium">
                  Credit Applied: ₹0 (no immediate refund). Next renewal cycle amount will be set to{' '}
                  <span className="font-bold">₹{modificationPreview.newAmount.toLocaleString()}</span>.
                </p>
              )}

              <InputFeild
                label="MODIFICATION REASON"
                required={modificationPreview.hasChanged}
                type="text"
                placeholder="Enter reason for upgrade/downgrade..."
                value={modificationReason}
                onChange={(e) => setModificationReason(e.target.value)}
                inputClassName="h-[38px] py-0 bg-white text-xs font-semibold"
              />
            </div>
          )}

          {/* Footer buttons (Image 2 style) */}
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-100 shrink-0">
            <Button variant="secondary" onClick={onClose} type="button">
              Cancel
            </Button>
            <Button variant="primary" type="submit">
              Submit
            </Button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
};

export default AddServicePopup;

