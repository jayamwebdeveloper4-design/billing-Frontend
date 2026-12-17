import React, { useState, useEffect, useMemo } from "react";
import toast from "react-hot-toast";
import InputFeild from "../UI/Components/InputFeild";
import Button from "../UI/Components/Button";
import {
  useAddPaymentMutation,
  useDeletePaymentMutation,
  useGetOrderProductsQuery,
} from "../Redux/CustomerProcuct";
import {
  useRecordOrderPaymentMutation,
  useDeleteOrderPaymentMutation,
} from "../Redux/Oreder";

// Helper to get ordinal name for sequential payments
const getOrdinalName = (num) => {
  const ordinals = {
    1: "Advance",
    2: "Second Payment",
    3: "Third Payment",
    4: "Fourth Payment",
    5: "Fifth Payment",
    6: "Sixth Payment",
    7: "Seventh Payment",
    8: "Eighth Payment",
    9: "Ninth Payment",
    10: "Tenth Payment",
  };
  return ordinals[num] || `Payment #${num}`;
};

const getPaymentBadgeInfo = (p, idx) => {
  const stage = (p.paymentStage || "").toLowerCase();
  if (stage === "advance" || (idx === 0 && stage !== "full")) {
    return {
      label: "ADVANCE",
      color: "bg-amber-500/10 text-amber-600 border-amber-500/30",
    };
  }
  if (stage === "final") {
    return {
      label: "FINAL AMOUNT",
      color: "bg-emerald-500/10 text-emerald-600 border-emerald-500/30",
    };
  }
  if (stage === "full") {
    return {
      label: "FULL AMOUNT",
      color: "bg-primary/10 text-primary border-primary/20",
    };
  }
  // Sequential installment: Second Payment, Third Payment, etc.
  const stageNum = p.stageNumber || (idx + 1);
  const name = stageNum === 1 ? "ADVANCE" : getOrdinalName(stageNum).toUpperCase();
  return {
    label: name,
    color: "bg-blue-500/10 text-blue-600 border-blue-500/30",
  };
};

export const PaymentManagement = ({
  isOpen,
  onClose,
  customer = {},
  order = {},
  orderIdx = 0,
  gstRates = { cgst: 9, sgst: 9, igst: 18 },
  onSavePayment,
  onGenerateInvoice,
}) => {
  if (!isOpen || !order) return null;

  const currentDate = new Date().toISOString().split("T")[0];

  const orderId = order?._id || order?.orderId;
  const isMongoId = typeof orderId === "string" && /^[0-9a-fA-F]{24}$/.test(orderId);

  // Live order products & payment details from RTK Query
  const isOrderProductsQuerySkipped = !isOpen || !isMongoId;
  const {
    data: orderProductsResponse,
    isUninitialized: isOrderProductsUninitialized,
    refetch: refetchOrderProducts,
  } = useGetOrderProductsQuery(orderId, {
    skip: isOrderProductsQuerySkipped,
  });

  const [addPaymentMutation, { isLoading: isAddingPayment }] = useAddPaymentMutation();
  const [deletePaymentMutation] = useDeletePaymentMutation();
  const [recordOrderPaymentMutation, { isLoading: isRecordingOrderPayment }] =
    useRecordOrderPaymentMutation();
  const [deleteOrderPaymentMutation] = useDeleteOrderPaymentMutation();

  const liveOrderData = orderProductsResponse?.data;
  const targetProducts = useMemo(() => {
    return liveOrderData?.products || order.products || [];
  }, [liveOrderData, order.products]);

  const targetProductId = useMemo(() => {
    return targetProducts[0]?._id;
  }, [targetProducts]);

  // Enriched products with calculated paid & balance
  const enrichedProducts = useMemo(() => {
    return targetProducts.map((p) => {
      const price = Number(p.price) || 0;
      const quantity = Number(p.quantity) || 1;
      const productTotal =
        p.totalAmount !== undefined && !isNaN(Number(p.totalAmount))
          ? Number(p.totalAmount)
          : price * quantity;
      const paid = (p.paymentHistory || []).reduce(
        (sum, x) => sum + (Number(x.amount) || 0),
        0
      );
      const balance = Math.max(0, productTotal - paid);
      return {
        ...p,
        totalAmount: productTotal,
        paidAmount: paid,
        balance,
      };
    });
  }, [targetProducts]);

  // Only products with remaining balance due (> 0) are payable (fully paid products are not shown)
  const payableProducts = useMemo(() => {
    return enrichedProducts.filter((p) => p.balance > 0);
  }, [enrichedProducts]);

  // Product selection and split states
  const [selectedProductIds, setSelectedProductIds] = useState([]);
  const [splitMode, setSplitMode] = useState("proportional"); // 'proportional' | 'custom'
  const [customSplits, setCustomSplits] = useState({});

  // Synchronize selected products when modal opens or products load
  useEffect(() => {
    if (payableProducts.length > 0) {
      setSelectedProductIds(payableProducts.map((p) => p._id));
    } else {
      setSelectedProductIds([]);
    }
  }, [isOpen, payableProducts.length]);

  const selectedProducts = useMemo(() => {
    return payableProducts.filter((p) => selectedProductIds.includes(p._id));
  }, [payableProducts, selectedProductIds]);

  const selectedBalanceSum = useMemo(() => {
    return selectedProducts.reduce((sum, p) => sum + p.balance, 0);
  }, [selectedProducts]);

  const selectedPriceSum = useMemo(() => {
    return selectedProducts.reduce((sum, p) => sum + p.totalAmount, 0);
  }, [selectedProducts]);

  // Helper date formatter: DD-MM-YYYY
  const formatDateDisplay = (dateString) => {
    if (!dateString) return "N/A";
    try {
      const d = new Date(dateString);
      if (isNaN(d.getTime())) return dateString;
      const day = String(d.getDate()).padStart(2, "0");
      const month = String(d.getMonth() + 1).padStart(2, "0");
      const year = d.getFullYear();
      return `${day}-${month}-${year}`;
    } catch {
      return dateString;
    }
  };

  // Financial calculations
  const orderPayments = useMemo(() => {
    if (liveOrderData?.products?.length) {
      const liveList = liveOrderData.products.flatMap((p) => p.paymentHistory || []);
      if (liveList.length > 0) return liveList;
    }
    return order.payments || [];
  }, [liveOrderData, order.payments]);

  const totalPaid = useMemo(() => {
    if (liveOrderData?.summary?.grandPaid !== undefined && liveOrderData?.summary?.grandPaid > 0) {
      return Number(liveOrderData.summary.grandPaid);
    }
    return orderPayments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
  }, [liveOrderData, orderPayments]);

  const totalOrderPrice = useMemo(() => {
    if (liveOrderData?.summary?.grandTotal !== undefined && liveOrderData?.summary?.grandTotal > 0) {
      return Number(liveOrderData.summary.grandTotal);
    }
    return Number(order.totalPrice || totalPaid || 0);
  }, [liveOrderData, order.totalPrice, totalPaid]);

  const balanceDue = useMemo(
    () => Math.max(0, totalOrderPrice - totalPaid),
    [totalOrderPrice, totalPaid]
  );

  const isPaidZero = totalPaid === 0;
  const isFullyPaid = balanceDue === 0 && totalPaid > 0;

  // Next payment ordinal calculation:
  // e.g. If 1 payment exists (Advance), next is 2 -> "Second Payment"
  // If 2 payments exist, next is 3 -> "Third Payment"
  const nextPaymentNum = orderPayments.length + 1;
  const nextPaymentLabel = getOrdinalName(nextPaymentNum);

  const availableOptions = useMemo(() => {
    if (isPaidZero) {
      return [
        { id: "full", label: "Full Amount" },
        { id: "advance", label: "Advance" },
      ];
    } else {
      return [
        { id: "mid", label: nextPaymentLabel },
        { id: "final", label: "Final Amount" },
      ];
    }
  }, [isPaidZero, nextPaymentLabel]);

  const defaultOption = isPaidZero ? "full" : balanceDue > 0 ? "final" : "mid";

  // Form states
  const [paymentOption, setPaymentOption] = useState("");
  const [amount, setAmount] = useState("");
  const [paymentDate, setPaymentDate] = useState(currentDate);
  const [description, setDescription] = useState("");
  const [withGst, setWithGst] = useState(false);
  const [gstin, setGstin] = useState(customer.gstin || "");
  const [gstinInput, setGstinInput] = useState(customer.gstin || "");
  const [isGstConfirmed, setIsGstConfirmed] = useState(Boolean(customer.gstin?.trim()));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedPaymentIndex, setSelectedPaymentIndex] = useState(null);

  // Synchronize defaults whenever order or modal changes
  useEffect(() => {
    // Default to unselected so user explicitly chooses payment stage
    setPaymentOption("");
    setAmount("");
    setDescription("");
    setPaymentDate(currentDate);
    setWithGst(false);
    const initialCustGstin = (customer.gstin || "").trim();
    setGstin(initialCustGstin);
    setGstinInput(initialCustGstin);
    setIsGstConfirmed(Boolean(initialCustGstin));
    setIsSubmitting(false);
    setSelectedPaymentIndex(null);
    setCustomSplits({});
  }, [isOpen, order._id, isPaidZero, totalOrderPrice, balanceDue, nextPaymentLabel, customer.gstin]);

  const handleAddGstin = () => {
    const trimmed = (gstinInput || "").trim();
    if (!trimmed) {
      alert("Please enter a valid GST number.");
      return;
    }
    setGstin(trimmed);
    setIsGstConfirmed(true);
  };

  const handleEditGstin = () => {
    setGstinInput(gstin);
    setIsGstConfirmed(false);
  };

  const isInterState =
    (customer.state || "Tamil Nadu").toLowerCase().trim() !== "tamil nadu";
  const igstRateVal = Number(gstRates.igst || 18);
  const cgstRateVal = Number(gstRates.cgst || 9);
  const sgstRateVal = Number(gstRates.sgst || 9);
  const totalGstRate = isInterState ? igstRateVal : (cgstRateVal + sgstRateVal);

  // Total order price & balance due with GST
  const orderTaxValue = totalOrderPrice * (totalGstRate / 100);
  const displayOrderTotalPrice = withGst
    ? totalOrderPrice + orderTaxValue
    : totalOrderPrice;

  const balanceTaxValue = balanceDue * (totalGstRate / 100);
  const displayBalanceDueWithGst = withGst
    ? balanceDue + balanceTaxValue
    : balanceDue;

  // Handle option switch
  const handleOptionChange = (newOpt) => {
    setPaymentOption(newOpt);
    const domain = order.domainUrl || "services";

    // Target balance/price of selected products if any are selected
    const targetBalance = selectedProducts.length > 0 ? selectedBalanceSum : balanceDue;
    const targetPrice = selectedProducts.length > 0 ? selectedPriceSum : totalOrderPrice;

    if (newOpt === "full") {
      const fullVal = withGst ? targetPrice * (1 + totalGstRate / 100) : targetPrice;
      setAmount(fullVal > 0 ? String(Math.round(fullVal)) : "");
      setDescription(`Full payment for ${domain}`);
    } else if (newOpt === "final") {
      const finalVal = withGst ? targetBalance * (1 + totalGstRate / 100) : targetBalance;
      setAmount(finalVal > 0 ? String(Math.round(finalVal)) : "");
      setDescription(`Final settlement for ${domain}`);
    } else if (newOpt === "advance") {
      setAmount("");
      setDescription(`Advance payment for ${domain}`);
    } else if (newOpt === "mid") {
      setAmount("");
      setDescription(`${nextPaymentLabel} for ${domain}`);
    } else {
      setAmount("");
      setDescription("");
    }
  };

  // Base and GST calculations
  const parsedAmount = Math.max(0, Number(amount) || 0);
  // When With GST is active, the entered amount in the input includes GST
  const baseAmount = withGst
    ? (totalGstRate > 0 ? parsedAmount / (1 + totalGstRate / 100) : parsedAmount)
    : parsedAmount;
  const taxValue = withGst ? parsedAmount - baseAmount : 0;
  const totalWithGst = parsedAmount;

  // Active display payable amount (reflects GST if selected)
  const displayPayAmount = parsedAmount;
  const formattedPayAmount = displayPayAmount.toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });

  // Calculate proportional or custom split allocations across selected products
  const computedSplits = useMemo(() => {
    if (selectedProducts.length === 0) return {};
    const effectiveTotal = withGst ? Number(baseAmount.toFixed(2)) : parsedAmount;

    if (selectedProducts.length === 1) {
      return { [selectedProducts[0]._id]: effectiveTotal };
    }

    if (splitMode === "custom") {
      const result = {};
      const customSum = selectedProducts.reduce((s, p) => s + (Number(customSplits[p._id]) || 0), 0);
      selectedProducts.forEach((p) => {
        const customVal = Number(customSplits[p._id]) || 0;
        if (withGst && customSum > 0) {
          result[p._id] = Number(((customVal / customSum) * effectiveTotal).toFixed(2));
        } else {
          result[p._id] = customVal;
        }
      });
      return result;
    }

    // Proportional mode: proportional to balance due (or price if balance is 0)
    const totalToDistribute = effectiveTotal;
    if (totalToDistribute <= 0) {
      const result = {};
      selectedProducts.forEach((p) => { result[p._id] = 0; });
      return result;
    }

    const basis = selectedBalanceSum > 0 ? "balance" : "totalAmount";
    const totalBasis = basis === "balance" ? selectedBalanceSum : (selectedPriceSum || 1);

    const result = {};
    let allocatedSum = 0;
    selectedProducts.forEach((p, idx) => {
      if (idx === selectedProducts.length - 1) {
        // Last product absorbs any cent difference to guarantee total equals entered amount
        const rem = Math.max(0, Number((totalToDistribute - allocatedSum).toFixed(2)));
        result[p._id] = rem;
      } else {
        const ratio = totalBasis > 0 ? (p[basis] || 0) / totalBasis : 1 / selectedProducts.length;
        const val = Number((ratio * totalToDistribute).toFixed(2));
        result[p._id] = val;
        allocatedSum += val;
      }
    });

    return result;
  }, [selectedProducts, splitMode, customSplits, parsedAmount, baseAmount, withGst, selectedBalanceSum, selectedPriceSum]);

  // Handler for custom split inputs
  const handleCustomSplitChange = (productId, val) => {
    const updated = { ...customSplits, [productId]: val };
    setCustomSplits(updated);
    const sum = selectedProducts.reduce((acc, p) => {
      const v = p._id === productId ? val : (updated[p._id] || 0);
      return acc + (Number(v) || 0);
    }, 0);
    setAmount(sum > 0 ? String(sum) : "");
  };

  const actionButtonText = isPaidZero
    ? `Pay${displayPayAmount > 0 ? ` (₹${formattedPayAmount})` : ""}`
    : `Update${displayPayAmount > 0 ? ` (₹${formattedPayAmount})` : ""}`;

  // Payment status badge
  const statusBadge =
    balanceDue === 0 && totalPaid > 0
      ? { text: "FULLY PAID", color: "bg-emerald-500/10 text-emerald-600 border-emerald-500/30" }
      : totalPaid > 0
      ? { text: "PARTIALLY PAID", color: "bg-amber-500/10 text-amber-600 border-amber-500/30" }
      : { text: "UNPAID", color: "bg-rose-500/10 text-rose-600 border-rose-500/30" };

  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    if (isFullyPaid) return;
    if (selectedProducts.length === 0) {
      alert("Please select at least one product to apply payment to.");
      return;
    }
    if (!paymentOption) {
      alert("Please select a payment option.");
      return;
    }
    if (!amount || parsedAmount <= 0) {
      alert("Please enter a valid payment amount.");
      return;
    }

    let activeGstin = gstin.trim();
    if (withGst) {
      if (!isGstConfirmed && gstinInput.trim()) {
        activeGstin = gstinInput.trim();
        setGstin(activeGstin);
        setIsGstConfirmed(true);
      } else if (!isGstConfirmed || !activeGstin) {
        alert("Please enter and add a valid GST number to proceed with GST.");
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const finalSplits = selectedProducts.map((p) => ({
        productId: p._id,
        amount: computedSplits[p._id] || 0,
        paymentStage: paymentOption,
      })).filter((s) => s.amount > 0);

      const paymentData = {
        date: paymentDate || currentDate,
        amount: parsedAmount,
        baseAmount: Number(baseAmount.toFixed(2)),
        gstvalue: withGst ? Number(taxValue.toFixed(2)) : 0,
        gstRate: totalGstRate,
        paymentType: "base",
        paymentStage: paymentOption,
        stageNumber: paymentOption === "mid" ? nextPaymentNum : (paymentOption === "advance" ? 1 : undefined),
        withGst: withGst,
        gstin: withGst ? activeGstin : "",
        description: description.trim(),
        selectedOrderIds: [String(orderId || order._id)],
        productIds: selectedProducts.map((p) => p._id),
        splits: splitMode === "custom" && selectedProducts.length > 1 ? finalSplits : undefined,
        productId: selectedProducts.length === 1 ? selectedProducts[0]._id : undefined,
      };

      // Call onSavePayment callback if passed from parent, otherwise use RTK Query mutation
      if (onSavePayment) {
        await onSavePayment(paymentData, order, orderIdx);
      } else {
        if (isMongoId) {
          await recordOrderPaymentMutation({
            orderId,
            ...paymentData,
          }).unwrap();
        } else if (targetProductId) {
          await addPaymentMutation({
            id: targetProductId,
            ...paymentData,
          }).unwrap();
        }

        toast.success("Payment recorded successfully!");
        if (!isOrderProductsQuerySkipped && !isOrderProductsUninitialized && refetchOrderProducts) {
          refetchOrderProducts();
        }
      }
    } catch (err) {
      console.error("Payment update failed:", err);
      toast.error(err?.data?.message || err?.message || "Payment update failed");
    } finally {
      setIsSubmitting(false);
    }
  };

  // Generate a dedicated separate invoice for an individual payment
  const handleGenerateSingleInvoice = (payment, idx) => {
    if (onGenerateInvoice) {
      const activeGstVal = payment.withGst ?? withGst;
      const activeGstin = payment.gstin || (withGst ? (isGstConfirmed ? gstin.trim() : gstinInput.trim()) : "");
      onGenerateInvoice({
        order,
        orderIdx,
        customer,
        balanceDue,
        totalPaid,
        totalOrderPrice,
        paymentsList: orderPayments,
        latestPayment: payment,
        specificPayment: {
          ...payment,
          idx,
          stageNumber: payment.stageNumber || (idx + 1),
        },
        isSeparateInvoice: true,
        isFullInvoice: false,
        withGst: activeGstVal,
        gstin: activeGstin,
      });
    }
  };

  // Generate complete full invoice for total order price without history breakdown
  const handleGenerateFullInvoice = () => {
    if (onGenerateInvoice) {
      const activeGstin = withGst ? (isGstConfirmed ? gstin.trim() : gstinInput.trim()) : "";
      onGenerateInvoice({
        order,
        orderIdx,
        customer,
        balanceDue,
        totalPaid,
        totalOrderPrice,
        paymentsList: orderPayments,
        latestPayment: orderPayments[orderPayments.length - 1] || null,
        specificPayment: null,
        isSeparateInvoice: false,
        isFullInvoice: true,
        withGst: withGst,
        gstin: activeGstin,
      });
    }
  };

  const handleInvoiceClick = () => {
    if (selectedPaymentIndex !== null && orderPayments[selectedPaymentIndex]) {
      handleGenerateSingleInvoice(orderPayments[selectedPaymentIndex], selectedPaymentIndex);
    } else {
      handleGenerateFullInvoice();
    }
  };

  const selectedPayment = selectedPaymentIndex !== null ? orderPayments[selectedPaymentIndex] : null;
  const selectedBadgeInfo = selectedPayment ? getPaymentBadgeInfo(selectedPayment, selectedPaymentIndex) : null;

  return (
    <div className="fixed inset-0 z-110 flex items-center justify-center p-md bg-on-background/40 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl w-full max-w-[650px] overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200 flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="p-md md:p-lg border-b border-outline-variant/30 bg-surface-container-low flex justify-between items-center shrink-0">
          <div className="flex items-center gap-sm text-primary">
            <span className="material-symbols-outlined text-[26px]">account_balance_wallet</span>
            <div>
              <h3 className="text-lg font-black text-on-surface">Payment Management</h3>
              <p className="text-xs text-primary font-bold">
                {customer.name || "Customer"} • {order.domainUrl || "Order Services"}
              </p>
            </div>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            onClick={onClose}
            className="!w-8 !h-8 !p-0 !rounded-full text-on-surface-variant"
          >
            <span className="material-symbols-outlined">close</span>
          </Button>
        </div>

        {/* Modal Body */}
        <div className="p-md md:p-lg space-y-md overflow-y-auto custom-scrollbar flex-1">
          {/* Financial Metrics Cards */}
          <div className="grid grid-cols-3 gap-sm">
            <div className="bg-surface-container-low p-3 rounded-xl border border-outline-variant/40 text-center">
              <span className="text-[10px] uppercase font-black text-on-surface-variant tracking-wider block">
                ORDER PRICE
              </span>
              <span className="text-base md:text-lg font-black text-on-surface">
                ₹{totalOrderPrice.toLocaleString()}
              </span>
            </div>
            <div className="bg-emerald-500/10 p-3 rounded-xl border border-emerald-500/20 text-center">
              <span className="text-[10px] uppercase font-black text-emerald-700 tracking-wider block">
                TOTAL PAID
              </span>
              <span className="text-base md:text-lg font-black text-emerald-600">
                ₹{totalPaid.toLocaleString()}
              </span>
            </div>
            <div
              className={`p-3 rounded-xl border text-center ${
                balanceDue > 0
                  ? "bg-amber-500/10 border-amber-500/30 text-amber-700"
                  : "bg-primary/10 border-primary/20 text-primary"
              }`}
            >
              <span className="text-[10px] uppercase font-black tracking-wider block">
                {balanceDue > 0 ? "BALANCE DUE" : "SETTLED"}
              </span>
              <span className="text-base md:text-lg font-black">
                ₹{balanceDue.toLocaleString()}
              </span>
            </div>
          </div>

          {/* Service Banner & Order Products Checklist (Image 2 workflow) */}
          <div className="p-3 bg-surface-container-low rounded-xl border border-outline-variant/40 space-y-2.5">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-xs font-black text-on-surface flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[16px] text-primary">inventory_2</span>
                  PRODUCTS IN THIS ORDER
                </span>
                {order.domainUrl && (
                  <span className="text-[11px] text-primary font-bold block">{order.domainUrl}</span>
                )}
              </div>
              <span
                className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase border ${statusBadge.color}`}
              >
                {statusBadge.text}
              </span>
            </div>

            {/* Product selection checkboxes (Only shows products with balance due) */}
            {payableProducts.length > 0 && (
              <div className="space-y-1.5 pt-1 border-t border-outline-variant/20">
                <div className="flex items-center justify-between text-[10px] text-on-surface-variant font-bold pb-0.5">
                  <span>SELECT TO PAY ({selectedProductIds.length}/{payableProducts.length} selected):</span>
                  {payableProducts.length > 1 && (
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setSelectedProductIds(payableProducts.map((p) => p._id))}
                        className="!p-0 text-[10px] text-primary hover:underline hover:!bg-transparent"
                      >
                        Select All
                      </Button>
                      <span className="text-outline-variant">•</span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => setSelectedProductIds([])}
                        className="!p-0 text-[10px] hover:underline hover:!bg-transparent"
                      >
                        Clear
                      </Button>
                    </div>
                  )}
                </div>

                <div className="space-y-1.5 max-h-[160px] overflow-y-auto custom-scrollbar">
                  {payableProducts.map((p) => {
                    const isChecked = selectedProductIds.includes(p._id);
                    const splitVal = computedSplits[p._id] || 0;

                    return (
                      <div
                        key={p._id}
                        onClick={() => {
                          setSelectedProductIds((prev) =>
                            prev.includes(p._id)
                              ? prev.filter((id) => id !== p._id)
                              : [...prev, p._id]
                          );
                        }}
                        className={`p-2.5 rounded-xl border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                          isChecked
                            ? "bg-primary/5 border-primary/40 shadow-xs"
                            : "bg-surface-container-lowest border-outline-variant/30 opacity-60 hover:opacity-100"
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(e) => {
                              e.stopPropagation();
                              setSelectedProductIds((prev) =>
                                prev.includes(p._id)
                                  ? prev.filter((id) => id !== p._id)
                                  : [...prev, p._id]
                              );
                            }}
                            className="w-4 h-4 rounded text-primary focus:ring-primary cursor-pointer shrink-0"
                          />
                          <div className="min-w-0">
                            <span className="text-xs font-bold text-on-surface block truncate">
                              {p.product} {p.variant ? `(${p.variant})` : ""}
                            </span>
                            <span className="text-[10px] text-on-surface-variant block">
                              Price: ₹{p.totalAmount.toLocaleString()} • Paid: ₹{p.paidAmount.toLocaleString()}
                            </span>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <div className="text-right">
                            {withGst ? (
                              <div>
                                <span className="text-[10px] text-amber-600 font-bold block">
                                  ₹{p.balance.toLocaleString()} + GST ₹{Math.round(p.balance * (totalGstRate / 100)).toLocaleString()}
                                </span>
                                <span className="text-[11px] font-black text-on-surface block">
                                  = ₹{Math.round(p.balance * (1 + totalGstRate / 100)).toLocaleString()}
                                </span>
                              </div>
                            ) : (
                              <span className="text-[10px] text-amber-600 font-bold block">
                                Due: ₹{p.balance.toLocaleString()}
                              </span>
                            )}
                            {isChecked && selectedProducts.length > 1 && splitMode === "proportional" && splitVal > 0 && (
                              <span className="text-[10px] font-black text-primary block mt-0.5">
                                &rarr; Pay: ₹{splitVal.toLocaleString()}
                              </span>
                            )}
                          </div>

                          {isChecked && selectedProducts.length > 1 && splitMode === "custom" && (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="w-24"
                            >
                              <InputFeild
                                type="number"
                                min="0"
                                step="0.01"
                                value={customSplits[p._id] ?? ""}
                                onChange={(e) => handleCustomSplitChange(p._id, e.target.value)}
                                placeholder="Amount"
                                inputClassName="!bg-surface-container-low !border-outline-variant !rounded-lg !px-2 !py-1 !text-xs font-bold text-on-surface"
                              />
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Split Mode Selector (when 2+ products are selected) */}
                {selectedProducts.length > 1 && (
                  <div className="pt-2 flex items-center justify-between border-t border-outline-variant/20 text-xs">
                    <span className="text-[10px] font-bold text-on-surface-variant uppercase tracking-wider">
                      Split Method:
                    </span>
                    <div className="flex items-center gap-1 bg-surface-container-lowest p-0.5 rounded-lg border border-outline-variant/40">
                      <Button
                        type="button"
                        variant={splitMode === "proportional" ? "primary" : "ghost"}
                        size="sm"
                        onClick={() => setSplitMode("proportional")}
                        className={`!px-2 !py-1 !rounded-md text-[10px] font-bold ${
                          splitMode === "proportional"
                            ? "!bg-primary text-on-primary shadow-xs"
                            : "text-on-surface-variant hover:text-on-surface"
                        }`}
                      >
                        Proportional to Balance
                      </Button>
                      <Button
                        type="button"
                        variant={splitMode === "custom" ? "primary" : "ghost"}
                        size="sm"
                        onClick={() => setSplitMode("custom")}
                        className={`!px-2 !py-1 !rounded-md text-[10px] font-bold ${
                          splitMode === "custom"
                            ? "!bg-primary text-on-primary shadow-xs"
                            : "text-on-surface-variant hover:text-on-surface"
                        }`}
                      >
                        Custom Split
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* When Fully Paid: Show a friendly settled message instead of payment inputs */}
          {isFullyPaid ? (
            <div className="p-3.5 bg-emerald-500/10 border border-emerald-500/30 rounded-xl flex items-center gap-3 animate-in fade-in duration-200">
              <span className="material-symbols-outlined text-emerald-600 text-[26px] shrink-0">
                check_circle
              </span>
              <div>
                <p className="text-xs font-black text-emerald-800">
                  All payments have been settled for this order!
                </p>
                <p className="text-[11px] text-emerald-700 font-medium">
                  Order price is fully paid. You can review payment stages or generate individual/complete invoices below.
                </p>
              </div>
            </div>
          ) : (
            /* Payment Form Fields */
            <div className="space-y-md">
              {/* Payment Option & Amount Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-md">
                <div className="space-y-1">
                  <label className="text-[10px] font-black text-on-surface-variant uppercase tracking-widest block">
                    PAYMENT OPTION
                  </label>
                  <InputFeild
                    as="select"
                    value={paymentOption}
                    onChange={(e) => handleOptionChange(e.target.value)}
                    inputClassName="!bg-surface-container-low !border-outline-variant !rounded-xl !px-md !py-2.5 font-bold text-on-surface !text-sm"
                  >
                    <option value="" disabled>-- Select Payment Option --</option>
                    {availableOptions.map((opt) => (
                      <option key={opt.id} value={opt.id}>
                        {opt.label}
                      </option>
                    ))}
                  </InputFeild>
                </div>

                <div className="space-y-1">
                  <label className="text-[10px] font-black text-on-surface-variant uppercase tracking-widest block">
                    AMOUNT (₹)
                  </label>
                  <InputFeild
                    type="number"
                    step="0.01"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="Enter amount..."
                    inputClassName="!bg-surface-container-low !border-outline-variant !rounded-xl !px-md !py-2.5 font-bold text-on-surface !text-sm"
                  />
                </div>
              </div>

              {/* Date Picker */}
              <div className="space-y-1">
                <label className="text-[10px] font-black text-on-surface-variant uppercase tracking-widest block">
                  DATE / MONTH / YEAR
                </label>
                <InputFeild
                  type="date"
                  value={paymentDate}
                  onChange={(e) => setPaymentDate(e.target.value)}
                  inputClassName="bg-surface-container-low border-outline-variant rounded-xl px-md py-2.5 font-bold text-on-surface"
                />
              </div>

              {/* Description / Remarks */}
              <div className="space-y-1">
                <label className="text-[10px] font-black text-on-surface-variant uppercase tracking-widest block">
                  DESCRIPTION / REMARKS
                </label>
                <InputFeild
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Enter remarks..."
                  inputClassName="!bg-surface-container-low !border-outline-variant !rounded-xl !px-md !py-2.5 font-bold text-on-surface !text-sm"
                />
              </div>

              {/* GST Option Toggle */}
              <div className="space-y-1">
                <label className="text-[10px] font-black text-on-surface-variant uppercase tracking-widest block">
                  GST OPTION
                </label>
                <div className="grid grid-cols-2 gap-sm p-1 bg-surface-container-low border border-outline-variant rounded-xl">
                  <Button
                    type="button"
                    variant={!withGst ? "primary" : "ghost"}
                    size="sm"
                    onClick={() => {
                      setWithGst(false);
                      if (paymentOption === "full") {
                        setAmount(totalOrderPrice > 0 ? String(totalOrderPrice) : "");
                      } else if (paymentOption === "final") {
                        setAmount(balanceDue > 0 ? String(balanceDue) : "");
                      }
                    }}
                    className={`!py-2 !rounded-lg font-bold text-xs ${
                      !withGst
                        ? "!bg-primary text-on-primary shadow-sm"
                        : "text-on-surface hover:!bg-surface-variant/50"
                    }`}
                  >
                    Without GST
                  </Button>
                  <Button
                    type="button"
                    variant={withGst ? "primary" : "ghost"}
                    size="sm"
                    onClick={() => {
                      setWithGst(true);
                      const withGstFull = totalOrderPrice + orderTaxValue;
                      const withGstFinal = balanceDue + balanceTaxValue;
                      if (paymentOption === "full") {
                        setAmount(withGstFull > 0 ? String(Math.round(withGstFull)) : "");
                      } else if (paymentOption === "final") {
                        setAmount(withGstFinal > 0 ? String(Math.round(withGstFinal)) : "");
                      }
                    }}
                    className={`!py-2 !rounded-lg font-bold text-xs ${
                      withGst
                        ? "!bg-primary text-on-primary shadow-sm"
                        : "text-on-surface hover:!bg-surface-variant/50"
                    }`}
                  >
                    With GST
                  </Button>
                </div>
              </div>

              {/* If With GST is selected and GST number is NOT confirmed/added -> show Input GST Number + Add button */}
              {withGst && !isGstConfirmed && (
                <div className="p-3 bg-surface-container-low rounded-xl border border-amber-500/40 space-y-2 animate-in fade-in duration-150">
                  <div className="flex items-center justify-between">
                    <label className="text-[10px] font-black text-amber-700 uppercase tracking-widest block">
                      INPUT GST NUMBER
                    </label>
                    <span className="text-[10px] text-amber-600 font-bold">GST Number Required</span>
                  </div>
                  <div className="space-y-2">
                    <InputFeild
                      type="text"
                      value={gstinInput}
                      onChange={(e) => setGstinInput(e.target.value.toUpperCase())}
                      placeholder="Enter customer GSTIN (e.g. 33AAAAA0000A1Z5)..."
                      inputClassName="!bg-surface-container-lowest !border-outline-variant !rounded-xl !px-md !py-2.5 font-bold font-mono text-on-surface !text-xs"
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          handleAddGstin();
                        }
                      }}
                    />
                    <div className="flex justify-end">
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        onClick={handleAddGstin}
                        disabled={!gstinInput.trim()}
                        className="!px-4 !py-1.5 !bg-primary text-on-primary text-xs font-bold !rounded-lg shadow-sm"
                      >
                        <span className="inline-flex items-center gap-1">
                          <span className="material-symbols-outlined text-[15px]">add</span>
                          Add
                        </span>
                      </Button>
                    </div>
                  </div>
                </div>
              )}

              {/* Amount Summary:
                  If without GST: show Base and Total.
                  If with GST: only show this breakdown IF GST number is available and confirmed! */}
              {(!withGst || isGstConfirmed) && (
                <div className="p-3 bg-surface-container-low rounded-xl border border-outline-variant/30 space-y-1.5 animate-in fade-in duration-150">
                  {withGst && (
                    <div className="flex justify-between items-center text-[11px] font-bold text-primary pb-1 border-b border-outline-variant/20">
                      <span>GSTIN:</span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono">{gstin.trim()}</span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={handleEditGstin}
                          className="!p-0 text-[10px] text-on-surface-variant hover:text-primary underline hover:!bg-transparent"
                          title="Change GSTIN"
                        >
                          Edit
                        </Button>
                      </div>
                    </div>
                  )}
                  <div className="flex justify-between items-center text-xs font-semibold text-on-surface-variant">
                    <span>Base Amount:</span>
                    <span className="font-bold text-on-surface">₹{baseAmount.toFixed(2)}</span>
                  </div>
                  {withGst && (
                    <div className="flex justify-between items-center text-xs font-semibold text-on-surface-variant">
                      <span>GST ({isInterState ? `IGST ${igstRateVal}%` : `CGST+SGST ${totalGstRate}%`}):</span>
                      <span className="font-bold text-on-surface">₹{taxValue.toFixed(2)}</span>
                    </div>
                  )}
                  <div className="flex justify-between items-center text-sm font-black border-t border-outline-variant/30 pt-1.5">
                    <span className="text-primary">Total Amount:</span>
                    <span className="text-primary font-black">₹{parsedAmount.toFixed(2)}</span>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Recorded Payments List */}
          <div className="space-y-2 pt-1">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant">
                RECORDED PAYMENTS ({orderPayments.length})
              </span>
              {orderPayments.length > 0 && (
                <span className="text-[10px] text-on-surface-variant">
                  Select checkbox to generate individual invoice
                </span>
              )}
            </div>

            {orderPayments.length === 0 ? (
              <div className="p-3 rounded-xl border border-dashed border-outline-variant/50 text-center text-xs text-on-surface-variant">
                No payments recorded yet for this order.
              </div>
            ) : (
              <div className={`space-y-1.5 overflow-y-auto custom-scrollbar ${isFullyPaid ? "max-h-[300px]" : "max-h-[170px]"}`}>
                {orderPayments.map((p, idx) => {
                  const badgeInfo = getPaymentBadgeInfo(p, idx);
                  const isChecked = selectedPaymentIndex === idx;

                  return (
                    <div
                      key={p._id || idx}
                      onClick={() => setSelectedPaymentIndex(isChecked ? null : idx)}
                      className={`flex items-center justify-between p-2.5 rounded-xl border transition-all cursor-pointer ${
                        isChecked
                          ? "bg-primary/5 border-primary shadow-xs"
                          : "bg-surface-container-low border-outline-variant/30 hover:border-outline-variant"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {/* Checkbox for separate invoice selection */}
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={(e) => {
                            e.stopPropagation();
                            setSelectedPaymentIndex(isChecked ? null : idx);
                          }}
                          className="w-4 h-4 rounded text-primary focus:ring-primary cursor-pointer shrink-0"
                          title="Select to generate separate invoice for this payment"
                        />
                        <span
                          className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md border shrink-0 ${badgeInfo.color}`}
                        >
                          {badgeInfo.label}
                        </span>
                        <span className="text-xs font-semibold text-on-surface shrink-0">
                          {formatDateDisplay(p.date)}
                        </span>
                        {p.description && (
                          <span className="text-[11px] text-on-surface-variant italic truncate max-w-[150px]">
                            "{p.description}"
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs font-black text-emerald-600">
                          ₹{(Number(p.amount) || 0).toLocaleString()}
                        </span>
                        {/* Direct Invoice button for this individual payment */}
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleGenerateSingleInvoice(p, idx);
                          }}
                          className="!px-2 !py-1 !rounded-lg !bg-primary/10 hover:!bg-primary/20 text-primary text-[11px] font-bold !border !border-primary/20"
                          title={`Generate separate invoice for ${badgeInfo.label}`}
                        >
                          <span className="inline-flex items-center gap-1">
                            <span className="material-symbols-outlined text-[14px]">receipt_long</span>
                            <span>Invoice</span>
                          </span>
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-md md:p-lg border-t border-outline-variant/30 bg-surface-container-low flex items-center justify-between gap-sm shrink-0">
          <div className="flex items-center gap-2">
            {selectedPayment ? (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleInvoiceClick}
                className="!px-md !py-2 !bg-primary/10 hover:!bg-primary/20 text-primary font-bold text-xs !rounded-xl !border !border-primary/20 shadow-xs"
              >
                <span className="inline-flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[16px]">receipt_long</span>
                  Generate Invoice: {selectedBadgeInfo?.label} (₹{((Number(selectedPayment.amount) || 0) + (selectedPayment.withGst ? (Number(selectedPayment.gstvalue) || 0) : 0)).toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })})
                </span>
              </Button>
            ) : (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleGenerateFullInvoice}
                className="!px-md !py-2 !bg-primary/10 hover:!bg-primary/20 text-primary font-bold text-xs !rounded-xl !border !border-primary/20"
                title="Generate complete full invoice for total order amount without history breakdown"
              >
                <span className="inline-flex items-center gap-1.5">
                  <span className="material-symbols-outlined text-[16px]">receipt_long</span>
                  Complete Invoice (₹{displayOrderTotalPrice.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 2 })})
                </span>
              </Button>
            )}

            {selectedPayment && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleGenerateFullInvoice}
                className="!px-2.5 !py-2 text-on-surface-variant hover:text-primary font-bold text-xs !rounded-xl hover:!bg-surface-variant"
                title="Generate complete full invoice without history"
              >
                Full Invoice
              </Button>
            )}
          </div>

          <div className="flex items-center gap-sm">
            {!isFullyPaid && (
              <Button
                type="button"
                variant="primary"
                size="sm"
                loading={isSubmitting}
                disabled={!paymentOption || parsedAmount <= 0}
                onClick={handleSubmit}
                className="!px-lg !py-2 !bg-primary text-on-primary font-bold text-xs !rounded-xl hover:brightness-110 shadow-sm"
              >
                <span className="inline-flex items-center gap-1.5">
                  {!isSubmitting && (
                    <span className="material-symbols-outlined text-[16px]">
                      {isPaidZero ? "payments" : "upgrade"}
                    </span>
                  )}
                  {actionButtonText}
                </span>
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={onClose}
              className="!px-md !py-2 !rounded-xl font-bold text-xs text-on-surface-variant hover:!bg-surface-variant"
            >
              Close
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PaymentManagement;

