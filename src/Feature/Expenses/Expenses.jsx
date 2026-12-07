import React, { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import toast from "react-hot-toast";
import { Plus, RotateCcw, Filter, AlertCircle } from "lucide-react";
import {
  useLazyGetExpensesQuery,
  useGetExpenseCategoriesQuery,
  useCreateExpenseCategoryMutation,
  useDeleteExpenseCategoryMutation,
  useCreateExpenseMutation,
  useUpdateExpenseMutation,
  useDeleteExpenseMutation,
} from "../../Redux/Expense";
import AddExpenses from "./components/addExpenses";
import AddCategories from "./components/AddCategories";
import ExpensesTable from "./components/ExpensesTable";
import ProjectTimesheets from "./components/ProjectTimesheets";
import Header from "../../UI/LayoutComponents/Header";
import Button from "../../UI/Components/Button";
import SearchBar from "../../UI/Components/SearchBar";

const getTodayDate = () => {
  const today = new Date();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${today.getFullYear()}-${month}-${day}`;
};

const getCurrentMonthYear = () => {
  const today = new Date();
  return {
    month: String(today.getMonth() + 1),
    year: String(today.getFullYear()),
  };
};

const monthOptions = Array.from({ length: 12 }, (_, index) => ({
  value: String(index + 1),
  label: new Intl.DateTimeFormat("en-IN", { month: "long" }).format(
    new Date(2020, index, 1)
  ),
}));

const createEmptyExpenseForm = (defaultCategory = "") => ({
  name: "",
  amount: "",
  category: defaultCategory,
  date: getTodayDate(),
  receipt: null,
  paymentStatus: "pending",
});

export const Expenses = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [triggerGetExpenses] = useLazyGetExpensesQuery();
  const { data: categoriesData } = useGetExpenseCategoriesQuery();
  const [createExpenseCategory, { isLoading: isCreatingCategory }] =
    useCreateExpenseCategoryMutation();
  const [deleteExpenseCategory] = useDeleteExpenseCategoryMutation();
  const [createExpenseMutation] = useCreateExpenseMutation();
  const [updateExpenseMutation] = useUpdateExpenseMutation();
  const [deleteExpenseMutation] = useDeleteExpenseMutation();
  const requestedView = searchParams.get("view");
  const activeView =
    requestedView === "employees" || requestedView === "projects"
      ? requestedView
      : "expenses";
  const [expenseList, setExpenseList] = useState([]);
  const [tableCategories, setTableCategories] = useState([]);
  const [summary, setSummary] = useState(null);
  const [nextCursor, setNextCursor] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [deletingCategoryId, setDeletingCategoryId] = useState(null);
  const [editingExpense, setEditingExpense] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [filterValues, setFilterValues] = useState(() => ({
    category: "",
    month: "",
    year: getCurrentMonthYear().year,
  }));
  const [activeFilters, setActiveFilters] = useState({});
  const [formData, setFormData] = useState(createEmptyExpenseForm);

  const closeAddModal = useCallback(() => {
    setIsAddModalOpen(false);
    setEditingExpense(null);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    if (activeView !== "expenses") {
      setIsLoading(false);
      return () => controller.abort();
    }

    const loadExpenses = async () => {
      setIsLoading(true);
      setLoadError("");
      setExpenseList([]);
      setNextCursor(null);
      try {
        const result = await triggerGetExpenses({
          ...activeFilters,
        }).unwrap();
        setExpenseList(result.expenses || result.data || []);
        setNextCursor(result.nextCursor);
        setSummary(result.summary);
      } catch (error) {
        if (controller.signal.aborted) return;
        const message = error?.data?.message || error?.message || "Failed to load expenses.";
        setLoadError(message);
        toast.error(message);
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    };

    loadExpenses();
    return () => controller.abort();
  }, [activeFilters, activeView]);

  useEffect(() => {
    const presentCategories = [
      ...new Set(expenseList.map((item) => item?.category).filter(Boolean)),
    ];
    if (!activeFilters.category) {
      setTableCategories(presentCategories);
    } else if (presentCategories.length > 0) {
      setTableCategories((prev) => [
        ...new Set([...prev, ...presentCategories]),
      ]);
    }
  }, [expenseList, activeFilters.category]);

  const handleLoadMore = async () => {
    if (!nextCursor || isLoadingMore) return;
    setIsLoadingMore(true);
    try {
      const result = await triggerGetExpenses({ ...activeFilters, cursor: nextCursor }).unwrap();
      setExpenseList((currentExpenses) => {
        const existingIds = new Set(currentExpenses.map((expense) => expense.id));
        const newItems = result.expenses || result.data || [];
        return [
          ...currentExpenses,
          ...newItems.filter((expense) => !existingIds.has(expense.id)),
        ].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
      });
      setNextCursor(result.nextCursor);
    } catch (error) {
      toast.error(error?.data?.message || error?.message || "Failed to load more expenses.");
    } finally {
      setIsLoadingMore(false);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const amount = Number(formData.amount);

    if (
      !formData.name.trim() ||
      !/^\d+(?:\.\d{1,2})?$/.test(formData.amount) ||
      !Number.isFinite(amount) ||
      amount <= 0
    ) {
      toast.error("Enter a description and a valid positive amount.");
      return;
    }

    setIsSubmitting(true);
    try {
      if (editingExpense) {
        const updated = await updateExpenseMutation({
          id: editingExpense.id,
          name: formData.name.trim(),
          amount,
          category: formData.category,
          date: formData.date,
          paymentStatus: formData.paymentStatus,
        }).unwrap();

        setExpenseList((current) =>
          current.map((item) => (item.id === updated.id ? updated : item))
        );
        toast.success("Expense updated successfully.");
        closeAddModal();
      } else {
        const created = await createExpenseMutation({
          name: formData.name.trim(),
          amount,
          category: formData.category,
          date: formData.date,
          receipt: formData.receipt,
        }).unwrap();

        setExpenseList((current) => [created, ...current]);
        toast.success("Expense recorded successfully.");
        closeAddModal();
      }
    } catch (error) {
      toast.error(error?.data?.message || error?.message || "Failed to save expense.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleApplyFilters = (event) => {
    event.preventDefault();
    if (filterValues.month && !filterValues.year) {
      toast.error("Select a year for the chosen month.");
      return;
    }
    const nextFilters = {};
    if (filterValues.category) nextFilters.category = filterValues.category;
    if (filterValues.month && filterValues.year) {
      nextFilters.month = `${filterValues.year}-${filterValues.month.padStart(2, "0")}`;
    }
    setActiveFilters(nextFilters);
  };

  const handleClearFilters = () => {
    const period = getCurrentMonthYear();
    setFilterValues({
      category: "",
      month: "",
      year: period.year,
    });
    setActiveFilters({});
  };

  const handleEditExpense = (expense) => {
    setEditingExpense(expense);
    setFormData({
      name: expense.name,
      amount: String(expense.amount),
      category: expense.category,
      date: expense.date,
      receipt: null,
      paymentStatus: expense.paymentStatus || "pending",
    });
    setIsAddModalOpen(true);
  };

  const handleOpenAddModal = () => {
    setEditingExpense(null);
    setFormData(createEmptyExpenseForm(allCategories[0] || ""));
    setIsAddModalOpen(true);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget || isDeleting) return;
    setIsDeleting(true);
    try {
      await deleteExpenseMutation(deleteTarget.id).unwrap();
      setExpenseList((current) => current.filter((item) => item.id !== deleteTarget.id));
      toast.success("Expense deleted successfully.");
      setDeleteTarget(null);
    } catch (error) {
      toast.error(error?.data?.message || error?.message || "Failed to delete expense.");
    } finally {
      setIsDeleting(false);
    }
  };

  const customCategoryList = categoriesData?.customCategories || [];
  const allCategories = categoriesData?.categories || [];

  const handleAddCategory = async (name) => {
    try {
      await createExpenseCategory({ name }).unwrap();
      toast.success(`Category "${name}" added.`);
      return true;
    } catch (error) {
      toast.error(error?.data?.message || error?.message || "Failed to add category.");
      return false;
    }
  };

  const handleDeleteCategory = async (category) => {
    setDeletingCategoryId(category.id);
    try {
      await deleteExpenseCategory(category.id).unwrap();
      if (filterValues.category === category.name) {
        setFilterValues((curr) => ({ ...curr, category: "" }));
      }
      if (activeFilters.category === category.name) {
        setActiveFilters((curr) => {
          const next = { ...curr };
          delete next.category;
          return next;
        });
      }
      toast.success(`Category "${category.name}" deleted.`);
    } catch (error) {
      toast.error(error?.data?.message || error?.message || "Failed to delete category.");
    } finally {
      setDeletingCategoryId(null);
    }
  };

  const currentPeriod = getCurrentMonthYear();
  const isDefaultFilter =
    !filterValues.category &&
    !filterValues.month &&
    filterValues.year === currentPeriod.year &&
    !activeFilters.category &&
    !activeFilters.month;

  return (
    <div className="max-w-[1440px] mx-auto space-y-6">
      {/* View Navigation Tabs */}
      <nav
        aria-label="Expense and timesheet views"
        className="flex items-center gap-1.5 bg-[#edeef0]/60 p-1 rounded-xl border border-[#c3c6d6]/60 w-fit"
      >
        {[
          { id: "expenses", label: "Expenses" },
          { id: "employees", label: "Employee Timesheets" },
          { id: "projects", label: "Project Timesheets" },
        ].map((tab) => {
          const isActive = activeView === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() =>
                setSearchParams(tab.id === "expenses" ? {} : { view: tab.id })
              }
              className={`px-4 py-2 rounded-lg font-bold text-xs md:text-sm flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap select-none ${isActive
                  ? "bg-[#003d9b] text-white shadow-xs"
                  : "text-gray-600 hover:text-gray-900 hover:bg-white/60"
                }`}
            >
              {tab.label}
            </button>
          );
        })}
      </nav>

      {activeView === "expenses" ? (
        <div className="space-y-5 animate-in fade-in duration-200">
          {/* Header */}
          <Header
            title="Business Expenses"
            subtitle="Track, filter, and review operating expenses and vendor payments."
            action={
              <div className="flex flex-wrap items-center gap-2.5">
                <Button
                  variant="outline"
                  size="md"
                  icon={Plus}
                  onClick={() => setIsCategoryModalOpen(true)}
                >
                  Add Category
                </Button>
                <Button
                  variant="primary"
                  size="md"
                  icon={Plus}
                  onClick={handleOpenAddModal}
                >
                  Add Expense
                </Button>
              </div>
            }
          />

          {/* Filter Bar & Search */}
          <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
            <SearchBar
              value={searchTerm}
              onChange={setSearchTerm}
              placeholder="Search expenses by name, category, amount..."
              className="max-w-md w-full"
            />

            <form
              onSubmit={handleApplyFilters}
              className="flex flex-wrap items-center gap-2.5"
            >
              <div className="w-40 sm:w-44">
                <select
                  value={filterValues.category}
                  onChange={(e) =>
                    setFilterValues((curr) => ({ ...curr, category: e.target.value }))
                  }
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-semibold text-gray-700 outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600"
                >
                  <option value="">All Categories</option>
                  {tableCategories.map((category) => (
                    <option key={category} value={category}>
                      {category}
                    </option>
                  ))}
                </select>
              </div>

              <div className="w-36">
                <select
                  value={filterValues.month}
                  onChange={(e) =>
                    setFilterValues((curr) => ({ ...curr, month: e.target.value }))
                  }
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-semibold text-gray-700 outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600"
                >
                  <option value="">All Months</option>
                  {monthOptions.map((month) => (
                    <option key={month.value} value={month.value}>
                      {month.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="w-24">
                <input
                  type="number"
                  min="2020"
                  max="2035"
                  value={filterValues.year}
                  onChange={(e) =>
                    setFilterValues((curr) => ({ ...curr, year: e.target.value }))
                  }
                  placeholder="Year"
                  className="w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-xs font-semibold text-gray-700 outline-none focus:border-blue-600 focus:ring-1 focus:ring-blue-600"
                />
              </div>

              <Button
                variant="primary"
                size="sm"
                type="submit"
                icon={Filter}
                disabled={isLoading}
              >
                Filter
              </Button>

              <Button
                variant="outline"
                size="sm"
                type="button"
                icon={RotateCcw}
                onClick={handleClearFilters}
                disabled={isLoading || isDefaultFilter}
              >
                Clear
              </Button>
            </form>
          </div>

          {/* Add / Edit Expense Modal */}
          {isAddModalOpen && (
            <AddExpenses
              formData={formData}
              setFormData={setFormData}
              categories={allCategories}
              onSubmit={handleSubmit}
              onClose={closeAddModal}
              isSubmitting={isSubmitting}
              isEditing={Boolean(editingExpense)}
            />
          )}

          {/* Manage Expense Categories Modal */}
          {isCategoryModalOpen && (
            <AddCategories
              customCategories={customCategoryList}
              onAddCategory={handleAddCategory}
              onDeleteCategory={handleDeleteCategory}
              onClose={() => setIsCategoryModalOpen(false)}
              isSubmitting={isCreatingCategory}
              deletingCategoryId={deletingCategoryId}
            />
          )}

          {/* Expenses Table */}
          <ExpensesTable
            expenses={expenseList}
            isLoading={isLoading}
            loadError={loadError}
            nextCursor={nextCursor}
            isLoadingMore={isLoadingMore}
            onLoadMore={handleLoadMore}
            onEdit={handleEditExpense}
            onDelete={setDeleteTarget}
            searchTerm={searchTerm}
          />

          {/* Delete Confirmation Modal */}
          {deleteTarget && (
            <div className="fixed inset-0 z-100 flex items-center justify-center p-4 bg-black/60 backdrop-blur-[2px]">
              <div className="relative w-full max-w-[400px] bg-white rounded-2xl shadow-2xl border border-gray-200 p-6 space-y-4 text-center">
                <div className="w-12 h-12 rounded-full bg-red-50 text-red-600 flex items-center justify-center mx-auto">
                  <AlertCircle className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-gray-900">Delete Expense?</h3>
                  <p className="text-xs text-gray-500 mt-1">
                    Are you sure you want to delete{" "}
                    <strong className="text-gray-800">{deleteTarget.name}</strong>?
                  </p>
                </div>
                <div className="flex items-center justify-center gap-3 pt-2">
                  <Button
                    variant="outline"
                    size="md"
                    onClick={() => setDeleteTarget(null)}
                    disabled={isDeleting}
                  >
                    Cancel
                  </Button>
                  <Button
                    variant="danger"
                    size="md"
                    onClick={handleConfirmDelete}
                    loading={isDeleting}
                  >
                    Confirm Delete
                  </Button>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        <ProjectTimesheets
          view={activeView}
          searchTerm={searchTerm}
          onSearchTermChange={setSearchTerm}
        />
      )}
    </div>
  );
};

export default Expenses;
