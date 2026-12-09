import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, Search, X } from 'lucide-react';
import {
  AIRCRAFT_CATEGORIES,
  isPredefinedAircraftType,
} from '../data/airports';

interface AircraftTypeSelectProps {
  id: string;
  value: string;
  onChange: (nextValue: string) => void;
  label?: string;
  compact?: boolean;
}

const CUSTOM_OPTION_LABEL = 'Other / Custom Aircraft';

export const AircraftTypeSelect: React.FC<AircraftTypeSelectProps> = ({
  id,
  value,
  onChange,
  label = 'Aircraft Type',
  compact = false,
}) => {
  const isCustomValue = Boolean(value.trim()) && !isPredefinedAircraftType(value);
  const [customMode, setCustomMode] = useState<boolean>(isCustomValue);
  const [open, setOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const containerRef = useRef<HTMLDivElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const customInputRef = useRef<HTMLInputElement | null>(null);

  // Sync customMode when value changes externally (e.g., loading a saved flight plan)
  useEffect(() => {
    if (value.trim() && !isPredefinedAircraftType(value)) {
      setCustomMode(true);
    } else if (isPredefinedAircraftType(value)) {
      setCustomMode(false);
    }
  }, [value]);

  // Close on outside click or Escape
  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setSearchQuery('');
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        setSearchQuery('');
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  // Focus search input when opening dropdown
  useEffect(() => {
    if (open) {
      window.setTimeout(() => searchInputRef.current?.focus(), 0);
    }
  }, [open]);

  const filteredCategories = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return AIRCRAFT_CATEGORIES;
    return AIRCRAFT_CATEGORIES.map((group) => {
      const categoryMatches = group.category.toLowerCase().includes(q);
      const aircraft = categoryMatches
        ? group.aircraft
        : group.aircraft.filter((ac) => ac.toLowerCase().includes(q));
      return {
        category: group.category,
        aircraft,
      };
    }).filter((group) => group.aircraft.length > 0);
  }, [searchQuery]);

  const handleSelectPredefined = (aircraftName: string) => {
    setCustomMode(false);
    onChange(aircraftName);
    setOpen(false);
    setSearchQuery('');
  };

  const handleSelectCustom = () => {
    setCustomMode(true);
    if (isPredefinedAircraftType(value)) {
      onChange('');
    }
    setOpen(false);
    setSearchQuery('');
    window.setTimeout(() => customInputRef.current?.focus(), 0);
  };

  const displayLabel = customMode
    ? value.trim()
      ? `${CUSTOM_OPTION_LABEL}: ${value}`
      : CUSTOM_OPTION_LABEL
    : value || 'Select aircraft type';

  return (
    <div ref={containerRef} className="relative w-full">
      {label && (
        <label
          htmlFor={id}
          className="block text-xs font-medium text-slate-700 mb-1.5"
        >
          {label}
        </label>
      )}

      {/* Trigger Button */}
      <button
        id={id}
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className={`w-full flex items-center justify-between gap-2 px-3 rounded-lg border border-slate-300 bg-white text-left text-slate-900 hover:border-slate-400 focus:outline-none focus:ring-2 focus:ring-[#1B4275]/25 focus:border-[#1B4275] transition-colors cursor-pointer ${
          compact ? 'h-9 text-xs' : 'h-10 text-sm'
        }`}
      >
        <span className={`truncate ${!value && !customMode ? 'text-slate-400' : ''}`}>
          {displayLabel}
        </span>
        <ChevronDown
          className={`h-4 w-4 text-slate-500 shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {/* Searchable Categorized Dropdown Panel */}
      {open && (
        <div
          className="absolute left-0 right-0 top-full mt-1.5 z-40 bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden min-w-[260px]"
          role="dialog"
          aria-label="Select aircraft type"
        >
          {/* Search Bar */}
          <div className="p-2.5 border-b border-slate-200 bg-[#F8FAFC]">
            <div className="relative">
              <Search className="h-3.5 w-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search aircraft or category..."
                aria-label="Search aircraft type"
                className="w-full h-8 pl-8 pr-7 rounded-md border border-slate-300 bg-white text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#1B4275]/25 focus:border-[#1B4275]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear aircraft search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Categorized Options List */}
          <div
            role="listbox"
            className="max-h-64 overflow-y-auto py-1 divide-y divide-slate-100"
          >
            {filteredCategories.length === 0 ? (
              <div className="px-3.5 py-4 text-xs text-slate-500 text-center">
                No listed aircraft match &ldquo;{searchQuery}&rdquo;. Select{' '}
                <span className="font-medium text-slate-700">{CUSTOM_OPTION_LABEL}</span> below to enter it manually.
              </div>
            ) : (
              filteredCategories.map((group) => (
                <div key={group.category} className="py-1.5">
                  <div className="px-3 py-1 text-[11px] font-semibold text-[#1B4275] tracking-wide">
                    {group.category}
                  </div>
                  {group.aircraft.map((aircraftName) => {
                    const selected = !customMode && value === aircraftName;
                    return (
                      <button
                        key={aircraftName}
                        type="button"
                        role="option"
                        aria-selected={selected}
                        onClick={() => handleSelectPredefined(aircraftName)}
                        className={`w-full px-3 py-1.5 text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                          selected
                            ? 'bg-[#0B1F3A] text-white font-medium'
                            : 'text-slate-800 hover:bg-slate-100'
                        }`}
                      >
                        <span className="truncate">{aircraftName}</span>
                        {selected && <Check className="h-3.5 w-3.5 shrink-0" />}
                      </button>
                    );
                  })}
                </div>
              ))
            )}

            {/* Always-available Custom Aircraft Option */}
            <div className="py-1.5 bg-[#F8FAFC]">
              <button
                type="button"
                role="option"
                aria-selected={customMode}
                onClick={handleSelectCustom}
                className={`w-full px-3 py-2 text-left text-xs flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                  customMode
                    ? 'bg-[#0B1F3A] text-white font-medium'
                    : 'text-[#0B1F3A] font-medium hover:bg-slate-200/70'
                }`}
              >
                <span>{CUSTOM_OPTION_LABEL}</span>
                {customMode && <Check className="h-3.5 w-3.5 shrink-0" />}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Custom Aircraft Text Input */}
      {customMode && (
        <div className="mt-2">
          <input
            ref={customInputRef}
            id={`${id}-custom`}
            type="text"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder="Enter custom aircraft type (e.g. Boeing 737-300F)"
            aria-label="Custom aircraft type"
            className={`w-full px-3 rounded-lg border border-[#1B4275]/50 bg-[#F8FAFC] text-slate-900 focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#1B4275]/25 focus:border-[#1B4275] ${
              compact ? 'h-9 text-xs' : 'h-10 text-sm'
            }`}
          />
        </div>
      )}
    </div>
  );
};
