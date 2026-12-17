import React, { useState, useEffect, useMemo, useCallback } from "react";
import toast from "react-hot-toast";
import InputFeild from "../../../UI/Components/InputFeild";
import Button from "../../../UI/Components/Button";
import {
  useExecuteRenewalMutation,
  useUpdateRenewalCycleMutation,
} from "../../../Redux/Renewal";

// Helper to get ordinal name for sequential payments matching PaymentMenagement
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
  const stage = (p.paymentStage || p.stage || "").toLowerCase();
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
  const stageNum = p.stageNumber || idx + 1;
  const name =
    stageNum === 1 ? "ADVANCE" : getOrdinalName(stageNum).toUpperCase();
  return {
    label: name,
    color: "bg-blue-500/10 text-blue-600 border-blue-500/30",
  };
};

// ----------------------------------------------------
// Strict Date Helpers
// ----------------------------------------------------
const parseAnyDate = (val) => {
  if (!val) return null;
  if (val instanceof Date) return isNaN(val.getTime()) ? null : val;
  if (typeof val !== "string") return null;

  const clean = val.trim();

  // YYYY-MM-DD
  const isoMatch = clean.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (isoMatch) {
    const [, y, m, d] = isoMatch;
    const date = new Date(Number(y), Number(m) - 1, Number(d));
    return isNaN(date.getTime()) ? null : date;
  }

  // DD.MM.YYYY or DD-MM-YYYY
  const dotMatch = clean.match(/^(\d{2})[.-](\d{2})[.-](\d{4})/);
  if (dotMatch) {
    const [, d, m, y] = dotMatch;
    const date = new Date(Number(y), Number(m) - 1, Number(d));
    return isNaN(date.getTime()) ? null : date;
  }

  const fallback = new Date(clean);
  return isNaN(fallback.getTime()) ? null : fallback;
};

const toInputDate = (date) => {
  if (!date || isNaN(date.getTime())) return "";
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const toDotDate = (date) => {
  if (!date || isNaN(date.getTime())) return "";
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${d}.${m}.${y}`;
};

const addCycleToDate = (baseDate, cycleType = "yearly", count = 1) => {
  if (!baseDate || isNaN(baseDate.getTime())) return new Date();
  const result = new Date(baseDate);

  if (cycleType === "monthly") {
    const origDay = result.getDate();
    result.setDate(1);
    result.setMonth(result.getMonth() + Math.round(count));
    const lastDay = new Date(
      result.getFullYear(),
      result.getMonth() + 1,
      0
    ).getDate();
    result.setDate(Math.min(origDay, lastDay));
    return result;
  }

  // Yearly
  const origDay = result.getDate();
  const origMonth = result.getMonth();
  result.setFullYear(result.getFullYear() + Math.round(count));
  if (result.getMonth() !== origMonth) {
    result.setDate(0);
  }
  return result;
};

export const RenewalPopUp = ({
  isOpen,
  renewal,
  onClose,
  onSuccess,
  formatDateDot,
  executeRenewalMutation: externalExecuteRenewal,
  isMutationLoading: externalIsMutationLoading,
}) => {
  if (!isOpen || !renewal) return null;

  const currentDate = new Date().toISOString().split("T")[0];

  const [internalExecuteRenewal, { isLoading: internalIsMutationLoading }] =
    useExecuteRenewalMutation();
  const [updateRenewalCycleMutation, { isLoading: isUpdatingCycle }] =
    useUpdateRenewalCycleMutation();
  const executeRenewalMutation = externalExecuteRenewal || internalExecuteRenewal;
  const isMutationLoading =
    externalIsMutationLoading !== undefined
      ? externalIsMutationLoading
      : internalIsMutationLoading;
  const [isApiLoading, setIsApiLoading] = useState(false);
  const isSubmitting = isMutationLoading || isApiLoading;

  // Target cycle selection & inline edit state
  const [selectedCycleNumber, setSelectedCycleNumber] = useState(null);
  const [localCycleOverride, setLocalCycleOverride] = useState(null);
  const [isEditingCycle, setIsEditingCycle] = useState(false);
  const [cycleForm, setCycleForm] = useState({
    startDate: "",
    endDate: "",
    billingCycle: "yearly",
    cycleCount: "1",
    totalAmount: "",
  });

  // Basic customer & product snapshots
  const customer = renewal.customerId || renewal.customerDetails || {};
  const customerName =
    customer.name || renewal.customerName || "Customer";
  const domainUrl = renewal.domainUrl || renewal.orderId?.domainUrl || "";
  const productName =
    renewal.product ||
    renewal.productName ||
    (renewal.products && renewal.products[0]?.product) ||
    "Services";

  // Check if this renewal cycle is already renewed or completed
  const isRenewed =
    renewal.renewalStatus === "renewed" ||
    renewal.renewalStatus === "yearly renewed" ||
    renewal.renewalStatus === "renewald";

  const historyCycles = useMemo(() => {
    return Array.isArray(renewal.renewalHistory) ? renewal.renewalHistory : [];
  }, [renewal.renewalHistory]);

  const activeTargetCycle = useMemo(() => {
    if (localCycleOverride) return localCycleOverride;
    if (historyCycles.length > 0) {
      if (selectedCycleNumber !== null) {
        const matched = historyCycles.find(
          (c) => Number(c.cycleNumber) === Number(selectedCycleNumber)
        );
        if (matched) return matched;
      }
      return (
        historyCycles.find((c) => c.renewalStatus === "upcoming") ||
        historyCycles.find((c) => c.renewalStatus === "active") ||
        historyCycles[historyCycles.length - 1]
      );
    }
    if (renewal.currentCycle) {
      return renewal.currentCycle;
    }
    const fallbackPrice =
      renewal.sellerPriceRenewal !== null &&
      renewal.sellerPriceRenewal !== undefined &&
      Number(renewal.sellerPriceRenewal) > 0
        ? Number(renewal.sellerPriceRenewal)
        : Number(renewal.price || 0);
    return {
      cycleNumber: 1,
      startDate: renewal.startDate || "",
      endDate: renewal.endDate || "",
      totalAmount: fallbackPrice,
      renewalStatus: renewal.renewalStatus || "active",
      isFallback: true,
    };
  }, [
    historyCycles,
    selectedCycleNumber,
    localCycleOverride,
    renewal.currentCycle,
    renewal.startDate,
    renewal.endDate,
    renewal.sellerPriceRenewal,
    renewal.price,
    renewal.renewalStatus,
  ]);

  // Financial Metrics: Only count payments belonging to the current/active renewal cycle
  const orderPayments = useMemo(() => {
    if (activeTargetCycle && Array.isArray(activeTargetCycle.paymentStages)) {
      return activeTargetCycle.paymentStages;
    }

    // If not renewed yet, past payments from initial order or prior cycles do NOT count towards a future upcoming renewal
    if (!isRenewed) {
      const lastCycle = historyCycles.length > 0 ? historyCycles[historyCycles.length - 1] : null;
      if (
        lastCycle &&
        lastCycle.paymentStatus === "Partially Paid" &&
        Array.isArray(lastCycle.paymentStages) &&
        lastCycle.paymentStages.length > 0
      ) {
        return lastCycle.paymentStages;
      }

      // If this is the initial/active cycle (not a future upcoming cycle) and root paymentHistory has payments
      const isFutureUpcoming =
        renewal.currentCycle?.renewalStatus === "upcoming" ||
        lastCycle?.renewalStatus === "upcoming";
      if (!isFutureUpcoming && Array.isArray(renewal.paymentHistory) && renewal.paymentHistory.length > 0) {
        return renewal.paymentHistory;
      }

      return [];
    }

    // If renewed, return payments recorded for the renewed cycle or fallback to paymentHistory
    if (historyCycles.length > 0) {
      const lastCycle = historyCycles[historyCycles.length - 1];
      if (Array.isArray(lastCycle.paymentStages) && lastCycle.paymentStages.length > 0) {
        return lastCycle.paymentStages;
      }
    }

    return renewal.paymentHistory || [];
  }, [activeTargetCycle, historyCycles, renewal.paymentHistory, renewal.currentCycle, isRenewed]);

  const totalOrderPrice = useMemo(() => {
    if (
      activeTargetCycle &&
      activeTargetCycle.totalAmount !== undefined &&
      activeTargetCycle.totalAmount !== null
    ) {
      return Number(activeTargetCycle.totalAmount);
    }
    if (
      renewal.sellerPriceRenewal !== null &&
      renewal.sellerPriceRenewal !== undefined &&
      Number(renewal.sellerPriceRenewal) > 0
    ) {
      return Number(renewal.sellerPriceRenewal);
    }
    return Number(renewal.price || 0);
  }, [activeTargetCycle, renewal.sellerPriceRenewal, renewal.price]);

  const totalPaid = useMemo(() => {
    return orderPayments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
  }, [orderPayments]);

  const balanceDue = useMemo(
    () => Math.max(0, totalOrderPrice - totalPaid),
    [totalOrderPrice, totalPaid]
  );

  const isPaidZero = totalPaid === 0;
  const isFullyPaid = balanceDue === 0 && totalPaid > 0;

  // Payment Options matching PaymentMenagement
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

  // Form states matching PaymentMenagement
  const [paymentOption, setPaymentOption] = useState("");
  const [amount, setAmount] = useState("");
  const [paymentDate, setPaymentDate] = useState(currentDate);
  const [description, setDescription] = useState("");
  const [withGst, setWithGst] = useState(false);
  const [gstin, setGstin] = useState(customer.gstin || "");
  const [gstinInput, setGstinInput] = useState(customer.gstin || "");
  const [isGstConfirmed, setIsGstConfirmed] = useState(
    Boolean(customer.gstin?.trim())
  );

  // Expiration & Renewal Date Calculation Logic
  const currentExpiryRaw = useMemo(() => {
    return (
      renewal.endDateDot ||
      renewal.endDate ||
      renewal.dueDate ||
      renewal.startDate ||
      ""
    );
  }, [renewal]);

  const currentExpiryDate = useMemo(() => {
    return parseAnyDate(currentExpiryRaw);
  }, [currentExpiryRaw]);

  const isExpired = useMemo(() => {
    if (!currentExpiryDate) return false;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const exp = new Date(currentExpiryDate);
    exp.setHours(0, 0, 0, 0);
    return exp < today;
  }, [currentExpiryDate]);

  // Core Renewal Date Calculation:
  // If renewing BEFORE expired date: starts exactly on current expiry date (continuous extension)
  // If renewing AFTER expired date: starts on current expiry date (maintaining anniversary) or today
  const renewalBillingCycle =
    renewal.billingCycle === "monthly" ? "monthly" : "yearly";

  const calculatedNewDates = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    if (activeTargetCycle?.startDate && activeTargetCycle?.endDate) {
      return {
        startFormatted: activeTargetCycle.startDate,
        endFormatted: activeTargetCycle.endDate,
        startObj: parseAnyDate(activeTargetCycle.startDate) || today,
        endObj: parseAnyDate(activeTargetCycle.endDate) || today,
      };
    }

    // If this renewal is already in progress/partially renewed for the upcoming cycle,
    // preserve the current cycle dates instead of prematurely jumping to the following year!
    if (isRenewed && renewal.startDate && renewal.endDate && balanceDue > 0) {
      return {
        startFormatted: renewal.startDate,
        endFormatted: renewal.endDate,
        startObj: parseAnyDate(renewal.startDate) || today,
        endObj: parseAnyDate(renewal.endDate) || today,
      };
    }

    let startObj;
    if (!currentExpiryDate) {
      startObj = today;
    } else if (!isExpired) {
      // Before expiry: preserve active days, start from current expiry
      startObj = new Date(currentExpiryDate);
    } else {
      // After expiry: continuous from expiry
      startObj = new Date(currentExpiryDate);
    }

    const endObj = addCycleToDate(startObj, renewalBillingCycle, 1);
    return {
      startFormatted: toDotDate(startObj),
      endFormatted: toDotDate(endObj),
      startObj,
      endObj,
    };
  }, [currentExpiryDate, isExpired, renewalBillingCycle, isRenewed, renewal.startDate, renewal.endDate, balanceDue]);

  // GST rates & tax calculation
  const totalGstRate = 18; // standard GST 18%
  const orderTaxValue = totalOrderPrice * (totalGstRate / 100);
  const balanceTaxValue = balanceDue * (totalGstRate / 100);

  // Initialize form defaults on open
  useEffect(() => {
    setPaymentOption("");
    setAmount("");
    setDescription("");
    setPaymentDate(currentDate);
    setWithGst(false);
    const initialCustGstin = (customer.gstin || "").trim();
    setGstin(initialCustGstin);
    setGstinInput(initialCustGstin);
    setIsGstConfirmed(Boolean(initialCustGstin));
    setSelectedCycleNumber(null);
    setLocalCycleOverride(null);
    setIsEditingCycle(false);
  }, [isOpen, renewal._id, currentDate, customer.gstin]);

  const handleOpenCycleEditor = () => {
    if (!activeTargetCycle || activeTargetCycle.renewalStatus === "complete") return;
    const startObj = parseAnyDate(activeTargetCycle.startDate);
    const endObj = parseAnyDate(activeTargetCycle.endDate);
    setCycleForm({
      startDate: startObj ? toInputDate(startObj) : "",
      endDate: endObj ? toInputDate(endObj) : "",
      billingCycle: renewalBillingCycle,
      cycleCount: String(renewal.cycleCount || 1),
      totalAmount: String(
        activeTargetCycle.totalAmount ?? totalOrderPrice ?? 0
      ),
    });
    setIsEditingCycle(true);
  };

  const handleCycleStartOrBillingChange = (field, val) => {
    setCycleForm((prev) => {
      const updated = { ...prev, [field]: val };
      const parsedStart = parseAnyDate(updated.startDate);
      const count = Math.max(1, Number(updated.cycleCount) || 1);
      if (parsedStart) {
        const nextEnd = addCycleToDate(parsedStart, updated.billingCycle, count);
        updated.endDate = toInputDate(nextEnd);
      }
      return updated;
    });
  };

  const handleSaveCycle = async () => {
    const targetId = renewal._id || renewal.id;
    if (!targetId || !activeTargetCycle) return;

    const parsedTotal = Number(cycleForm.totalAmount);
    if (!cycleForm.startDate || !cycleForm.endDate) {
      toast.error("Start date and end date are required");
      return;
    }
    if (new Date(cycleForm.endDate) < new Date(cycleForm.startDate)) {
      toast.error("End date cannot be earlier than start date");
      return;
    }
    if (isNaN(parsedTotal) || parsedTotal < 0) {
      toast.error("Please enter a valid cycle total amount");
      return;
    }
    if (parsedTotal < totalPaid) {
      toast.error(
        `Total amount cannot be less than already paid (₹${totalPaid.toLocaleString()})`
      );
      return;
    }

    try {
      const res = await updateRenewalCycleMutation({
        id: targetId,
        cycleNumber: activeTargetCycle?.isFallback
          ? undefined
          : activeTargetCycle.cycleNumber,
        startDate: cycleForm.startDate,
        endDate: cycleForm.endDate,
        billingCycle: cycleForm.billingCycle,
        cycleCount: Math.max(1, Number(cycleForm.cycleCount) || 1),
        totalAmount: parsedTotal,
      }).unwrap();

      if (res?.cycle) {
        setLocalCycleOverride(res.cycle);
      }
      setIsEditingCycle(false);
      toast.success("Target cycle updated successfully");
      if (onSuccess) onSuccess();
    } catch (err) {
      console.error("Failed to update target cycle:", err);
      toast.error(err?.data?.message || "Failed to update target cycle");
    }
  };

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

  // Payment Option selection handler
  const handleOptionChange = (newOpt) => {
    setPaymentOption(newOpt);
    const domain = domainUrl || productName || "service";

    if (newOpt === "full") {
      const fullVal = withGst
        ? totalOrderPrice + orderTaxValue
        : totalOrderPrice;
      setAmount(fullVal > 0 ? String(Math.round(fullVal)) : "");
      setDescription(`Renewal Full payment for ${domain}`);
    } else if (newOpt === "final") {
      const finalVal = withGst
        ? balanceDue + balanceTaxValue
        : balanceDue;
      setAmount(finalVal > 0 ? String(Math.round(finalVal)) : "");
      setDescription(`Renewal Final settlement for ${domain}`);
    } else if (newOpt === "advance") {
      setAmount("");
      setDescription(`Renewal Advance payment for ${domain}`);
    } else if (newOpt === "mid") {
      setAmount("");
      setDescription(`Renewal ${nextPaymentLabel} for ${domain}`);
    } else {
      setAmount("");
      setDescription("");
    }
  };

  // Base & GST computations
  const parsedAmount = Math.max(0, Number(amount) || 0);
  const baseAmount = withGst
    ? totalGstRate > 0
      ? parsedAmount / (1 + totalGstRate / 100)
      : parsedAmount
    : parsedAmount;
  const taxValue = withGst ? parsedAmount - baseAmount : 0;

  const displayPayAmount = parsedAmount;
  const formattedPayAmount = displayPayAmount.toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });

  const actionButtonText = isPaidZero
    ? `Pay${displayPayAmount > 0 ? ` (₹${formattedPayAmount})` : ""}`
    : `Update${displayPayAmount > 0 ? ` (₹${formattedPayAmount})` : ""}`;

  // Payment status badge
  const statusBadge =
    balanceDue === 0 && totalPaid > 0
      ? {
          text: "FULLY PAID",
          color: "bg-emerald-500/10 text-emerald-600 border-emerald-500/30",
        }
      : totalPaid > 0
      ? {
          text: "PARTIALLY PAID",
          color: "bg-amber-500/10 text-amber-600 border-amber-500/30",
        }
      : {
          text: "UNPAID",
          color: "bg-rose-500/10 text-rose-600 border-rose-500/30",
        };

  // Form Submit Handler
  const handleSubmit = async (e) => {
    if (e) e.preventDefault();
    if (isFullyPaid) return;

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

    const targetId = renewal._id || renewal.id;
    if (!targetId) {
      toast.error("Renewal ID not found");
      return;
    }

    setIsApiLoading(true);
    try {
      const payload = {
        id: targetId,
        amount: Number(baseAmount.toFixed(2)),
        paidAmount: Number(baseAmount.toFixed(2)),
        withGst: Boolean(withGst),
        gstvalue: withGst ? Number(taxValue.toFixed(2)) : 0,
        gstin: withGst ? activeGstin : "",
        paymentStage: paymentOption,
        stageNumber:
          paymentOption === "mid"
            ? nextPaymentNum
            : paymentOption === "advance"
            ? 1
            : undefined,
        paymentDate: paymentDate,
        date: paymentDate,
        description: description.trim() || "Renewal payment received",
        // Calculated renewal term dates
        cycleNumber: activeTargetCycle?.isFallback
          ? undefined
          : activeTargetCycle?.cycleNumber,
        startDate: calculatedNewDates.startFormatted,
        endDate: calculatedNewDates.endFormatted,
        billingCycle: renewalBillingCycle,
      };

      await executeRenewalMutation(payload).unwrap();

      toast.success(
        `Renewal payment recorded! Renewed until ${calculatedNewDates.endFormatted}`
      );
      if (onSuccess) onSuccess();
      onClose();
    } catch (err) {
      console.error("Renewal payment failed:", err);
      toast.error(
        err?.data?.message || err?.message || "Failed to record renewal payment"
      );
    } finally {
      setIsApiLoading(false);
    }
  };

  const displayExpiry = formatDateDot
    ? formatDateDot(currentExpiryRaw)
    : currentExpiryRaw || "—";

  return (
    <div className="fixed inset-0 z-110 flex items-center justify-center p-md bg-on-background/40 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-surface-container-lowest border border-outline-variant rounded-2xl w-full max-w-[650px] overflow-hidden shadow-2xl animate-in zoom-in-95 duration-200 flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="p-md md:p-lg border-b border-outline-variant/30 bg-surface-container-low flex justify-between items-center shrink-0">
          <div className="flex items-center gap-sm text-primary">
            <span className="material-symbols-outlined text-[26px]">
              account_balance_wallet
            </span>
            <div>
              <h3 className="text-lg font-black text-on-surface">
                Payment Management
              </h3>
              <p className="text-xs text-primary font-bold">
                {customerName} • {domainUrl || productName}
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
          {/* Financial Metrics Cards matching the screenshot */}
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

          {/* Service Banner & Status matching the screenshot */}
          <div className="p-3 bg-surface-container-low rounded-xl border border-outline-variant/30 flex items-center justify-between">
            <div>
              <span className="text-xs font-bold text-on-surface block">
                {productName}
              </span>
              {domainUrl && (
                <span className="text-[11px] text-primary font-bold">
                  {domainUrl}
                </span>
              )}
            </div>
            <span
              className={`px-2.5 py-1 rounded-full text-[10px] font-black uppercase border ${statusBadge.color}`}
            >
              {statusBadge.text}
            </span>
          </div>

          {/* Target Cycle Viewer & Modify Option */}
          {activeTargetCycle && (
            <div className="p-3 bg-surface-container-low rounded-xl border border-outline-variant/40 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <span className="text-[10px] font-black text-on-surface-variant uppercase tracking-widest block">
                    TARGET CYCLE
                  </span>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-on-surface">
                    <span>Cycle #{activeTargetCycle.cycleNumber}</span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] uppercase bg-primary/10 text-primary border border-primary/20">
                      {activeTargetCycle.renewalStatus}
                    </span>
                    <span className="text-on-surface-variant font-semibold">
                      {activeTargetCycle.startDate} – {activeTargetCycle.endDate}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {historyCycles.length > 1 && (
                    <div className="w-36">
                      <InputFeild
                        as="select"
                        value={String(activeTargetCycle.cycleNumber)}
                        onChange={(e) => {
                          setLocalCycleOverride(null);
                          setSelectedCycleNumber(Number(e.target.value));
                          setIsEditingCycle(false);
                        }}
                        inputClassName="!py-1.5 !px-2.5 !text-xs font-bold !bg-surface-container-lowest !border-outline-variant !rounded-lg"
                      >
                        {historyCycles.map((c) => (
                          <option key={c.cycleNumber} value={String(c.cycleNumber)}>
                            Cycle #{c.cycleNumber} ({c.renewalStatus})
                          </option>
                        ))}
                      </InputFeild>
                    </div>
                  )}

                  {activeTargetCycle.renewalStatus !== "complete" && !isEditingCycle && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleOpenCycleEditor}
                      className="!px-2.5 !py-1.5 !text-xs font-bold !rounded-lg"
                    >
                      Edit Cycle
                    </Button>
                  )}
                </div>
              </div>

              {isEditingCycle && (
                <div className="pt-2.5 border-t border-outline-variant/30 space-y-2.5 animate-in fade-in duration-150">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <InputFeild
                      label="Cycle Start Date"
                      type="date"
                      value={cycleForm.startDate}
                      onChange={(e) =>
                        handleCycleStartOrBillingChange("startDate", e.target.value)
                      }
                      inputClassName="!py-2 !px-3 !text-xs font-semibold !bg-surface-container-lowest !border-outline-variant !rounded-lg"
                    />
                    <InputFeild
                      label="Cycle End Date"
                      type="date"
                      value={cycleForm.endDate}
                      onChange={(e) =>
                        setCycleForm((prev) => ({ ...prev, endDate: e.target.value }))
                      }
                      inputClassName="!py-2 !px-3 !text-xs font-semibold !bg-surface-container-lowest !border-outline-variant !rounded-lg"
                    />
                    <InputFeild
                      label="Billing Cycle"
                      as="select"
                      value={cycleForm.billingCycle}
                      onChange={(e) =>
                        handleCycleStartOrBillingChange("billingCycle", e.target.value)
                      }
                      inputClassName="!py-2 !px-3 !text-xs font-semibold !bg-surface-container-lowest !border-outline-variant !rounded-lg"
                    >
                      <option value="yearly">Yearly</option>
                      <option value="monthly">Monthly</option>
                    </InputFeild>
                    <InputFeild
                      label={
                        cycleForm.billingCycle === "monthly"
                          ? "Number of Months"
                          : "Number of Years"
                      }
                      type="number"
                      min="1"
                      step="1"
                      value={cycleForm.cycleCount}
                      onChange={(e) =>
                        handleCycleStartOrBillingChange("cycleCount", e.target.value)
                      }
                      inputClassName="!py-2 !px-3 !text-xs font-semibold !bg-surface-container-lowest !border-outline-variant !rounded-lg"
                    />
                    <InputFeild
                      label="Cycle Price (₹)"
                      type="number"
                      min="0"
                      step="0.01"
                      value={cycleForm.totalAmount}
                      onChange={(e) =>
                        setCycleForm((prev) => ({
                          ...prev,
                          totalAmount: e.target.value,
                        }))
                      }
                      className="sm:col-span-2"
                      inputClassName="!py-2 !px-3 !text-xs font-bold !bg-surface-container-lowest !border-outline-variant !rounded-lg"
                    />
                  </div>
                  <div className="flex items-center justify-end gap-2">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setIsEditingCycle(false)}
                      disabled={isUpdatingCycle}
                      className="!text-xs font-bold"
                    >
                      Cancel
                    </Button>
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      loading={isUpdatingCycle}
                      onClick={handleSaveCycle}
                      className="!text-xs font-bold !rounded-lg"
                    >
                      Save Cycle
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* When Fully Paid */}
          {isFullyPaid ? (
            <div className="p-3.5 bg-emerald-500/10 border border-emerald-500/30 rounded-xl flex items-center gap-3 animate-in fade-in duration-200">
              <span className="material-symbols-outlined text-emerald-600 text-[26px] shrink-0">
                check_circle
              </span>
              <div>
                <p className="text-xs font-black text-emerald-800">
                  All payments have been settled for this service!
                </p>
                <p className="text-[11px] text-emerald-700 font-medium">
                  Service is renewed until {calculatedNewDates.endFormatted}.
                </p>
              </div>
            </div>
          ) : (
            /* Payment Form Fields matching screenshot exactly */
            <div className="space-y-md">
              {/* PAYMENT OPTION & AMOUNT (₹) */}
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
                    <option value="" disabled>
                      -- Select Payment Option --
                    </option>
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

              {/* DATE / MONTH / YEAR */}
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

              {/* DESCRIPTION / REMARKS */}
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

              {/* GST OPTION */}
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
                        setAmount(
                          totalOrderPrice > 0 ? String(totalOrderPrice) : ""
                        );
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
                        setAmount(
                          withGstFull > 0 ? String(Math.round(withGstFull)) : ""
                        );
                      } else if (paymentOption === "final") {
                        setAmount(
                          withGstFinal > 0
                            ? String(Math.round(withGstFinal))
                            : ""
                        );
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

              {/* Input GST Number (if With GST and not confirmed) */}
              {withGst && !isGstConfirmed && (
                <div className="p-3 bg-surface-container-low rounded-xl border border-amber-500/40 space-y-2 animate-in fade-in duration-150">
                  <div className="flex items-center justify-between">
                    <label className="text-[10px] font-black text-amber-700 uppercase tracking-widest block">
                      INPUT GST NUMBER
                    </label>
                    <span className="text-[10px] text-amber-600 font-bold">
                      GST Number Required
                    </span>
                  </div>
                  <div className="space-y-2">
                    <InputFeild
                      type="text"
                      value={gstinInput}
                      onChange={(e) =>
                        setGstinInput(e.target.value.toUpperCase())
                      }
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
                          <span className="material-symbols-outlined text-[15px]">
                            add
                          </span>
                          Add
                        </span>
                      </Button>
                    </div>
                  </div>
                </div>
              )}

              {/* Amount Summary Breakdown */}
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
                    <span className="font-bold text-on-surface">
                      ₹{baseAmount.toFixed(2)}
                    </span>
                  </div>
                  {withGst && (
                    <div className="flex justify-between items-center text-xs font-semibold text-on-surface-variant">
                      <span>GST (18%):</span>
                      <span className="font-bold text-on-surface">
                        ₹{taxValue.toFixed(2)}
                      </span>
                    </div>
                  )}
                  <div className="flex justify-between items-center text-sm font-black border-t border-outline-variant/30 pt-1.5">
                    <span className="text-primary">Total Amount:</span>
                    <span className="text-primary font-black">
                      ₹{parsedAmount.toFixed(2)}
                    </span>
                  </div>
                </div>
              )}

              {/* Renewal Period & Calculated Dates Info Card */}
              <div className="p-3 bg-surface-container-low rounded-xl border border-primary/20 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black text-on-surface-variant uppercase tracking-widest">
                    NEW RENEWAL TERM
                  </span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded border ${
                      isExpired
                        ? "text-red-700 bg-red-50 border-red-200"
                        : "text-emerald-700 bg-emerald-50 border-emerald-200"
                    }`}
                  >
                    {isExpired
                      ? `From Expired (${displayExpiry})`
                      : `Continuous from Expiry (${displayExpiry})`}
                  </span>
                </div>
                <div className="text-xs font-bold text-on-surface flex items-center justify-between pt-0.5">
                  <span>Start: {calculatedNewDates.startFormatted}</span>
                  <span className="text-primary font-black">
                    Next Expiry: {calculatedNewDates.endFormatted}
                  </span>
                </div>
                <p className="text-[10px] text-on-surface-variant">
                  {isExpired
                    ? "Service expired. Continuous renewal keeps the anniversary date intact."
                    : "Renewing before expiry. Term extends seamlessly from the current expiry date."}
                </p>
              </div>
            </div>
          )}

          {/* Hierarchical Renewal Cycles & Payment Stages */}
          {renewal.renewalHistory && renewal.renewalHistory.length > 0 ? (
            <div className="space-y-2 pt-1">
              <span className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant block">
                RENEWAL CYCLES & PAYMENT STAGES ({renewal.renewalHistory.length})
              </span>
              <div className="space-y-2 max-h-[180px] overflow-y-auto custom-scrollbar">
                {renewal.renewalHistory.map((cycle, cIdx) => (
                  <div
                    key={cycle._id || cIdx}
                    className="p-3 rounded-xl border bg-surface-container-low border-outline-variant/30 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <span className="text-xs font-black text-on-surface">
                          Cycle #{cycle.cycleNumber || cIdx + 1}: {cycle.startDate} to {cycle.endDate}
                        </span>
                        <div className="text-[11px] text-on-surface-variant font-medium">
                          Total: ₹{Number(cycle.totalAmount || 0).toLocaleString()} • Paid: ₹{Number(cycle.paidAmount || 0).toLocaleString()}
                        </div>
                      </div>
                      <span
                        className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md border ${
                          cycle.paymentStatus === "Paid"
                            ? "bg-emerald-500/10 text-emerald-600 border-emerald-500/30"
                            : "bg-amber-500/10 text-amber-600 border-amber-500/30"
                        }`}
                      >
                        {cycle.paymentStatus || "Paid"}
                      </span>
                    </div>

                    {/* Nested Payment Stages */}
                    {cycle.paymentStages && cycle.paymentStages.length > 0 && (
                      <div className="pl-2 border-l-2 border-outline-variant/50 space-y-1">
                        {cycle.paymentStages.map((stg, sIdx) => {
                          const badgeInfo = getPaymentBadgeInfo(
                            { paymentStage: stg.stage, stageNumber: stg.stageNumber },
                            sIdx
                          );
                          return (
                            <div
                              key={stg._id || sIdx}
                              className="flex items-center justify-between text-[11px] py-0.5"
                            >
                              <div className="flex items-center gap-1.5">
                                <span
                                  className={`text-[9px] font-black uppercase px-1.5 py-0.2 rounded border ${badgeInfo.color}`}
                                >
                                  {badgeInfo.label}
                                </span>
                                <span className="text-on-surface-variant">
                                  {stg.payDate}
                                </span>
                                {stg.description && (
                                  <span className="text-[10px] text-on-surface-variant italic truncate max-w-[140px]">
                                    "{stg.description}"
                                  </span>
                                )}
                              </div>
                              <span className="font-bold text-emerald-600">
                                ₹{Number(stg.amount || 0).toLocaleString()}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          ) : orderPayments.length > 0 ? (
            /* Fallback to flat Recorded Payments List if no renewalHistory yet */
            <div className="space-y-2 pt-1">
              <span className="text-[10px] font-black uppercase tracking-widest text-on-surface-variant block">
                RECORDED PAYMENTS ({orderPayments.length})
              </span>
              <div className="space-y-1.5 max-h-[140px] overflow-y-auto custom-scrollbar">
                {orderPayments.map((p, idx) => {
                  const badgeInfo = getPaymentBadgeInfo(p, idx);
                  return (
                    <div
                      key={p._id || idx}
                      className="flex items-center justify-between p-2.5 rounded-xl border bg-surface-container-low border-outline-variant/30"
                    >
                      <div className="flex items-center gap-2">
                        <span
                          className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-md border shrink-0 ${badgeInfo.color}`}
                        >
                          {badgeInfo.label}
                        </span>
                        <span className="text-xs font-semibold text-on-surface shrink-0">
                          {p.date}
                        </span>
                        {p.description && (
                          <span className="text-[11px] text-on-surface-variant italic truncate max-w-[150px]">
                            "{p.description}"
                          </span>
                        )}
                      </div>
                      <span className="text-xs font-black text-emerald-600 shrink-0">
                        ₹{(Number(p.amount) || 0).toLocaleString()}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}
        </div>

        {/* Modal Footer matching PaymentMenagement */}
        <div className="p-md md:p-lg border-t border-outline-variant/30 bg-surface-container-low flex items-center justify-between gap-sm shrink-0">
          <div className="text-xs text-on-surface-variant font-bold">
            Payable:{" "}
            <span className="text-primary font-black text-sm">
              ₹{formattedPayAmount || "0"}
            </span>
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

export default RenewalPopUp;
