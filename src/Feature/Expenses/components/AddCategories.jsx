import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X, Tag, Plus, Trash2 } from "lucide-react";
import Button from "../../../UI/Components/Button";
import InputFeild from "../../../UI/Components/InputFeild";

const AddCategories = ({
  customCategories = [],
  onAddCategory,
  onDeleteCategory,
  onClose,
  isSubmitting = false,
  deletingCategoryId = null,
}) => {
  const [categoryName, setCategoryName] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const previousBodyOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = previousBodyOverflow;
    };
  }, [onClose]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const trimmed = categoryName.trim();
    if (!trimmed) {
      setError("Enter a category name.");
      return;
    }

    const exists = customCategories.some(
      (existing) => existing.name.toLowerCase() === trimmed.toLowerCase()
    );
    if (exists) {
      setError("This category already exists.");
      return;
    }

    setError("");
    const ok = await onAddCategory(trimmed);
    if (ok) {
      setCategoryName("");
    }
  };

  return createPortal(
    <div
      className="fixed inset-0 z-100 flex items-center justify-center p-4 bg-black/60 backdrop-blur-[2px] animate-in fade-in duration-200"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="add-category-title"
        className="relative w-full max-w-[500px] bg-white rounded-2xl shadow-2xl border border-gray-200 overflow-hidden flex flex-col max-h-[90vh]"
      >
        <header className="flex items-center justify-between px-6 py-4 border-b border-gray-100 bg-gray-50/70 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shadow-xs">
              <Tag className="w-5 h-5 text-blue-600" />
            </div>
            <div>
              <h2
                id="add-category-title"
                className="text-base font-bold text-gray-900"
              >
                Manage Expense Categories
              </h2>
              <p className="text-xs text-gray-500 font-medium">
                Create custom categories for filtering and recording expenses.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1.5 text-gray-400 hover:text-gray-600 rounded-lg hover:bg-gray-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        <div className="p-6 space-y-5 overflow-y-auto">
          <form onSubmit={handleSubmit} className="space-y-3">
            <div className="flex items-end gap-2.5">
              <InputFeild
                label="New Category Name"
                required
                placeholder="e.g. Software Subscriptions, Travel"
                value={categoryName}
                onChange={(e) => {
                  setCategoryName(e.target.value);
                  if (error) setError("");
                }}
                error={error}
                maxLength={60}
                autoFocus
              />
              <Button
                type="submit"
                variant="primary"
                size="md"
                icon={Plus}
                loading={isSubmitting}
                disabled={isSubmitting}
                className="shrink-0 mb-0.5"
              >
                Add
              </Button>
            </div>
          </form>

          <div className="space-y-2">
            <h3 className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider">
              Categories
            </h3>
            {customCategories.length === 0 ? (
              <p className="text-xs text-gray-400 italic py-2">
                No categories added yet.
              </p>
            ) : (
              <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200 bg-gray-50/40">
                {customCategories.map((category) => {
                  const isDeleting = deletingCategoryId === category.id;
                  return (
                    <li
                      key={category.id}
                      className="flex items-center justify-between px-3.5 py-2.5 text-sm text-gray-800"
                    >
                      <span className="font-medium">{category.name}</span>
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        icon={Trash2}
                        loading={isDeleting}
                        disabled={Boolean(deletingCategoryId)}
                        onClick={() => onDeleteCategory(category)}
                        className="text-gray-400 hover:text-red-600"
                      />
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>

        <footer className="flex items-center justify-end px-6 py-3.5 border-t border-gray-100 bg-gray-50/70 shrink-0">
          <Button variant="outline" size="md" type="button" onClick={onClose}>
            Close
          </Button>
        </footer>
      </section>
    </div>,
    document.body
  );
};

export default AddCategories;

