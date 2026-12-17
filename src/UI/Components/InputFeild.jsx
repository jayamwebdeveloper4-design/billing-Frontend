import React, { useState, useRef, useEffect, useLayoutEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const WEEKDAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

const parseDateValue = (val) => {
  if (!val || typeof val !== 'string') return null;
  const match = val.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  if (month < 0 || month > 11 || day < 1 || day > 31) return null;
  return { year, month, day };
};

const toIsoDate = (year, month, day) =>
  `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;

const formatDisplayDate = (val) => {
  const parsed = parseDateValue(val);
  if (!parsed) return '';
  return `${String(parsed.day).padStart(2, '0')} ${MONTH_SHORT[parsed.month]} ${parsed.year}`;
};

const getTodayIso = () => {
  const now = new Date();
  return toIsoDate(now.getFullYear(), now.getMonth(), now.getDate());
};

const DatePickerInput = ({
  name,
  value,
  onChange,
  placeholder = 'Select date',
  disabled = false,
  required = false,
  error,
  inputClassName = '',
  min,
  max,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const parsedValue = parseDateValue(value);
  const today = new Date();

  const [viewYear, setViewYear] = useState(parsedValue?.year ?? today.getFullYear());
  const [viewMonth, setViewMonth] = useState(parsedValue?.month ?? today.getMonth());
  const [coords, setCoords] = useState({ top: 0, left: 0, placement: 'bottom' });

  const triggerRef = useRef(null);
  const popupRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      const target = parseDateValue(value);
      if (target) {
        setViewYear(target.year);
        setViewMonth(target.month);
      } else {
        const now = new Date();
        setViewYear(now.getFullYear());
        setViewMonth(now.getMonth());
      }
    }
  }, [isOpen, value]);

  const updatePosition = useCallback(() => {
    if (!triggerRef.current) return;
    const rect = triggerRef.current.getBoundingClientRect();
    const popupW = popupRef.current?.offsetWidth || 288;
    const popupH = popupRef.current?.offsetHeight || 340;
    const margin = 8;
    const gap = 6;

    const spaceBelow = window.innerHeight - rect.bottom - margin;
    const spaceAbove = rect.top - margin;

    let top;
    let placement = 'bottom';
    if (spaceBelow >= popupH || spaceBelow >= spaceAbove) {
      top = Math.max(margin, Math.min(rect.bottom + gap, window.innerHeight - popupH - margin));
      placement = 'bottom';
    } else {
      top = Math.max(margin, rect.top - popupH - gap);
      placement = 'top';
    }

    const spaceRight = window.innerWidth - rect.left - margin;
    let left = spaceRight >= popupW ? rect.left : rect.right - popupW;
    left = Math.max(margin, Math.min(left, window.innerWidth - popupW - margin));

    setCoords({ top, left, placement });
  }, []);

  useLayoutEffect(() => {
    if (!isOpen) return;
    updatePosition();
  }, [isOpen, viewYear, viewMonth, updatePosition]);

  useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (e) => {
      if (
        triggerRef.current?.contains(e.target) ||
        popupRef.current?.contains(e.target)
      ) {
        return;
      }
      setIsOpen(false);
    };
    const handleKey = (e) => {
      if (e.key === 'Escape') setIsOpen(false);
    };
    window.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleKey);
    window.addEventListener('scroll', updatePosition, true);
    window.addEventListener('resize', updatePosition);
    return () => {
      window.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleKey);
      window.removeEventListener('scroll', updatePosition, true);
      window.removeEventListener('resize', updatePosition);
    };
  }, [isOpen, updatePosition]);

  const emitChange = (nextIso) => {
    if (onChange) {
      onChange({ target: { name, value: nextIso } });
    }
  };

  const handleSelectIso = (iso) => {
    if (min && iso < min) return;
    if (max && iso > max) return;
    emitChange(iso);
    setIsOpen(false);
  };

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  // Build 6x7 calendar grid
  const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
  const daysInPrevMonth = new Date(viewYear, viewMonth, 0).getDate();

  const cells = [];
  for (let i = firstDayOfWeek - 1; i >= 0; i--) {
    const day = daysInPrevMonth - i;
    const m = viewMonth === 0 ? 11 : viewMonth - 1;
    const y = viewMonth === 0 ? viewYear - 1 : viewYear;
    cells.push({ day, iso: toIsoDate(y, m, day), inMonth: false });
  }
  for (let day = 1; day <= daysInMonth; day++) {
    cells.push({ day, iso: toIsoDate(viewYear, viewMonth, day), inMonth: true });
  }
  const remaining = 42 - cells.length;
  for (let day = 1; day <= remaining; day++) {
    const m = viewMonth === 11 ? 0 : viewMonth + 1;
    const y = viewMonth === 11 ? viewYear + 1 : viewYear;
    cells.push({ day, iso: toIsoDate(y, m, day), inMonth: false });
  }

  const todayIso = getTodayIso();
  const selectedIso = parsedValue
    ? toIsoDate(parsedValue.year, parsedValue.month, parsedValue.day)
    : '';
  const displayText = formatDisplayDate(value);

  const currentYear = today.getFullYear();
  const minYear = Math.min(currentYear - 30, viewYear - 5);
  const maxYear = Math.max(currentYear + 15, viewYear + 5);
  const yearOptions = [];
  for (let y = minYear; y <= maxYear; y++) yearOptions.push(y);

  const isTodayDisabled = Boolean((min && todayIso < min) || (max && todayIso > max));

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        disabled={disabled}
        onClick={() => !disabled && setIsOpen((prev) => !prev)}
        className={`w-full bg-[#f8f9fb] border border-[#c3c6d6] rounded-lg px-3.5 py-2.5 text-sm text-[#191c1e] focus:bg-white focus:border-[#003d9b] focus:ring-2 focus:ring-[#003d9b]/15 outline-none transition-all disabled:opacity-60 disabled:cursor-not-allowed flex items-center justify-between gap-2 text-left cursor-pointer ${
          isOpen ? 'bg-white border-[#003d9b] ring-2 ring-[#003d9b]/15' : ''
        } ${error ? 'border-red-500' : ''} ${inputClassName}`}
      >
        <span className={`truncate ${displayText ? 'text-current' : 'text-gray-400 font-normal'}`}>
          {displayText || placeholder}
        </span>
        <Calendar className="w-4 h-4 text-gray-400 shrink-0" />
      </button>

      {isOpen &&
        createPortal(
          <div
            ref={popupRef}
            style={{ top: `${coords.top}px`, left: `${coords.left}px` }}
            data-placement={coords.placement}
            className="fixed z-[9999] w-[288px] bg-white border border-gray-200 rounded-xl shadow-2xl p-3 select-none"
          >
            {/* Header: Prev / Month & Year / Next */}
            <div className="flex items-center justify-between gap-1 mb-2.5">
              <button
                type="button"
                onClick={handlePrevMonth}
                className="p-1.5 rounded-lg text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition-colors cursor-pointer"
                aria-label="Previous month"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-1">
                <select
                  value={viewMonth}
                  onChange={(e) => setViewMonth(Number(e.target.value))}
                  className="text-xs font-semibold text-gray-800 bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded-md px-1.5 py-1 outline-none focus:border-[#003d9b] cursor-pointer"
                >
                  {MONTH_NAMES.map((mName, idx) => (
                    <option key={mName} value={idx}>
                      {mName}
                    </option>
                  ))}
                </select>
                <select
                  value={viewYear}
                  onChange={(e) => setViewYear(Number(e.target.value))}
                  className="text-xs font-semibold text-gray-800 bg-gray-50 hover:bg-gray-100 border border-gray-200 rounded-md px-1.5 py-1 outline-none focus:border-[#003d9b] cursor-pointer"
                >
                  {yearOptions.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={handleNextMonth}
                className="p-1.5 rounded-lg text-gray-600 hover:bg-gray-100 hover:text-gray-900 transition-colors cursor-pointer"
                aria-label="Next month"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Weekday labels */}
            <div className="grid grid-cols-7 gap-0.5 mb-1">
              {WEEKDAYS.map((wd) => (
                <div
                  key={wd}
                  className="text-center text-[10px] font-semibold uppercase tracking-wider text-gray-400 py-1"
                >
                  {wd}
                </div>
              ))}
            </div>

            {/* Day cells */}
            <div className="grid grid-cols-7 gap-0.5">
              {cells.map((cell) => {
                const isSelected = cell.iso === selectedIso;
                const isToday = cell.iso === todayIso;
                const isDisabled = Boolean((min && cell.iso < min) || (max && cell.iso > max));

                return (
                  <button
                    key={cell.iso}
                    type="button"
                    disabled={isDisabled}
                    onClick={() => handleSelectIso(cell.iso)}
                    className={`h-8 w-full rounded-lg text-xs font-medium transition-all flex items-center justify-center ${
                      isDisabled
                        ? 'text-gray-300 cursor-not-allowed'
                        : isSelected
                        ? 'bg-[#003d9b] text-white font-semibold shadow-sm cursor-pointer'
                        : isToday
                        ? 'bg-blue-50 text-[#003d9b] font-bold ring-1 ring-[#003d9b]/30 hover:bg-blue-100 cursor-pointer'
                        : cell.inMonth
                        ? 'text-gray-800 hover:bg-gray-100 cursor-pointer'
                        : 'text-gray-400 hover:bg-gray-50 cursor-pointer'
                    }`}
                  >
                    {cell.day}
                  </button>
                );
              })}
            </div>

            {/* Footer */}
            <div className="mt-2.5 pt-2 border-t border-gray-100 flex items-center justify-between gap-2">
              <button
                type="button"
                disabled={isTodayDisabled}
                onClick={() => handleSelectIso(todayIso)}
                className="text-xs font-semibold text-[#003d9b] hover:bg-blue-50 px-2.5 py-1 rounded-md transition-colors disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
              >
                Today
              </button>
              {!required && selectedIso && (
                <button
                  type="button"
                  onClick={() => {
                    emitChange('');
                    setIsOpen(false);
                  }}
                  className="text-xs font-medium text-gray-500 hover:text-red-600 hover:bg-red-50 px-2.5 py-1 rounded-md transition-colors cursor-pointer"
                >
                  Clear
                </button>
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
};

export const InputFeild = ({
  label,
  required = false,
  hint,
  error,
  name,
  value,
  onChange,
  placeholder,
  type = 'text',
  as = 'input', // 'input' | 'textarea' | 'select'
  options = [],
  disabled = false,
  className = '',
  inputClassName = '',
  rows = 3,
  children,
  leftElement,
  rightElement,
  ...props
}) => {
  return (
    <div className={`space-y-1.5 w-full ${className}`}>
      {label && (
        <label className="block text-[11px] font-normal text-gray-700 tracking-wider uppercase select-none">
          {label}
          {required && <span className="text-red-500 ml-0.5">*</span>}
          {hint && (
            <span className="text-[10px] text-blue-600 font-normal lowercase normal-case ml-1 italic font-sans">
              {hint}
            </span>
          )}
        </label>
      )}

      <div className="relative flex items-center">
        {leftElement && <div className="shrink-0 mr-2">{leftElement}</div>}

        {as === 'textarea' ? (
          <textarea
            name={name}
            value={value ?? ''}
            onChange={onChange}
            placeholder={placeholder}
            disabled={disabled}
            rows={rows}
            className={`w-full bg-[#f8f9fb] border border-[#c3c6d6] rounded-lg px-3.5 py-2.5 text-sm text-[#191c1e] placeholder:text-gray-400 focus:bg-white focus:border-[#003d9b] focus:ring-2 focus:ring-[#003d9b]/15 outline-none transition-all resize-none disabled:opacity-60 disabled:cursor-not-allowed ${
              error ? 'border-red-500' : ''
            } ${inputClassName}`}
            {...props}
          />
        ) : as === 'select' ? (
          <select
            name={name}
            value={value ?? ''}
            onChange={onChange}
            disabled={disabled}
            className={`w-full bg-[#f8f9fb] border border-[#c3c6d6] rounded-lg px-3.5 py-2.5 text-sm text-[#191c1e] focus:bg-white focus:border-[#003d9b] focus:ring-2 focus:ring-[#003d9b]/15 outline-none transition-all disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer ${
              error ? 'border-red-500' : ''
            } ${inputClassName}`}
            {...props}
          >
            {options.map((opt) => {
              const val = typeof opt === 'object' ? opt.value : opt;
              const lbl = typeof opt === 'object' ? opt.label : opt;
              return (
                <option key={val} value={val}>
                  {lbl}
                </option>
              );
            })}
            {children}
          </select>
        ) : type === 'date' ? (
          <DatePickerInput
            name={name}
            value={value}
            onChange={onChange}
            placeholder={placeholder}
            disabled={disabled}
            required={required}
            error={error}
            inputClassName={inputClassName}
            min={props.min}
            max={props.max}
          />
        ) : (
          <input
            type={type}
            name={name}
            value={value ?? ''}
            onChange={onChange}
            placeholder={placeholder}
            disabled={disabled}
            className={`w-full bg-[#f8f9fb] border border-[#c3c6d6] rounded-lg px-3.5 py-2.5 text-sm text-[#191c1e] placeholder:text-gray-400 focus:bg-white focus:border-[#003d9b] focus:ring-2 focus:ring-[#003d9b]/15 outline-none transition-all disabled:opacity-60 disabled:cursor-not-allowed ${
              error ? 'border-red-500' : ''
            } ${inputClassName}`}
            {...props}
          />
        )}

        {rightElement && <div className="shrink-0 ml-2">{rightElement}</div>}
      </div>

      {error && <p className="text-xs text-red-500 mt-1 font-medium">{error}</p>}
    </div>
  );
};

export default InputFeild;

