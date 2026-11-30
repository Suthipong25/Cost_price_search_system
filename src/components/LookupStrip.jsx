import React from 'react';
import {
  canonical,
  containsValue,
  matchesProvinceValue,
  provinceThaiName,
} from '../utils/formatters.js';

/**
 * คอมโพเนนต์ช่องค้นหาพร้อมรายการตัวเลือกอัตโนมัติ (Reusable Autocomplete Input)
 */
function AutocompleteField({
  id,
  name,
  className,
  label,
  required,
  disabled,
  placeholder,
  value,
  maxLength = 100,
  isOpen,
  options = [],
  filterFn = containsValue,
  renderSecondary,
  onOpen,
  onChange,
  onSelect,
}) {
  const filteredOptions = options.filter((v) => filterFn(v, value)).slice(0, 40);

  return (
    <label className={`field ${className}`}>
      <span className="field-label">
        {label} {required && <span className="field-required">*</span>}
      </span>
      <span className="select-shell">
        <input
          id={id}
          name={name}
          type="text"
          placeholder={placeholder}
          autoComplete="off"
          disabled={disabled}
          value={value}
          maxLength={maxLength}
          required={required}
          onChange={(e) => onChange(e.target.value)}
          onFocus={() => !disabled && onOpen()}
        />
        <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" className="field-icon">
          <path d="m7 9.5 5 5 5-5" />
        </svg>

        {isOpen && !disabled && (
          <ul className="autocomplete-list" role="listbox">
            {filteredOptions.length > 0 ? (
              filteredOptions.map((val) => {
                const secondary = renderSecondary ? renderSecondary(val) : null;
                return (
                  <li
                    key={val}
                    className="autocomplete-option"
                    onPointerDown={() => onSelect(val)}
                  >
                    <span className="autocomplete-primary">{val}</span>
                    {secondary && <span className="autocomplete-secondary">{secondary}</span>}
                  </li>
                );
              })
            ) : (
              <li className="autocomplete-empty">ไม่พบข้อมูลที่ตรงกับคำค้น</li>
            )}
          </ul>
        )}
      </span>
    </label>
  );
}

/**
 * LookupStrip Component - แถบค้นหาและตัวกรองเส้นทางหลัก
 */
export default function LookupStrip({
  fromQuery,
  setFromQuery,
  selectedFrom,
  onSelectFrom,
  toQuery,
  setToQuery,
  provinceQuery,
  setProvinceQuery,
  selectedVehicle,
  setSelectedVehicle,
  activeDropdown,
  setActiveDropdown,
  fromOptions,
  toOptions,
  provinceOptions,
  availableVehicles,
  onSearch,
}) {
  const hasActiveFilters = Boolean(toQuery || provinceQuery || selectedVehicle);

  const handleResetFilters = () => {
    setToQuery('');
    setProvinceQuery('');
    setSelectedVehicle('');
    setActiveDropdown(null);
  };

  const handleFromChange = (val) => {
    setFromQuery(val);
    const exact = fromOptions.find((opt) => canonical(opt) === canonical(val));
    onSelectFrom(exact || '');
    setActiveDropdown('from');
  };

  return (
    <section className="search-console" aria-label="แถบค้นหาและตัวกรองเส้นทาง">
      <div className="search-console-header">
        <span className="search-console-title">ตัวกรองเส้นทางขนส่ง (Search Filters)</span>
        <div className="search-console-actions">
          {hasActiveFilters && (
            <button
              type="button"
              className="reset-filters-btn"
              onClick={handleResetFilters}
              title="ล้างตัวกรองทั้งหมด"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true" width="12" height="12">
                <path fill="none" stroke="currentColor" strokeWidth="2" d="M18 6L6 18M6 6l12 12" />
              </svg>
              ล้างตัวกรอง
            </button>
          )}
          <span className="search-console-hint">
            สลับช่องด้วย <kbd>Tab</kbd>
          </span>
        </div>
      </div>

      <form
        id="lookup-form"
        className="lookup-strip"
        onSubmit={(e) => {
          e.preventDefault();
          onSearch();
        }}
        noValidate
      >
        {/* ต้นทาง (FROM) */}
        <AutocompleteField
          id="from-input"
          name="from"
          className="field-from"
          label="ต้นทาง (FROM)"
          required
          placeholder="พิมพ์หรือเลือกต้นทาง..."
          value={fromQuery}
          isOpen={activeDropdown === 'from'}
          options={fromOptions}
          onOpen={() => setActiveDropdown('from')}
          onChange={handleFromChange}
          onSelect={(val) => onSelectFrom(val)}
        />

        {/* ลูกศรเชื่อมเส้นทาง */}
        <div className="route-mark" aria-hidden="true">
          <svg viewBox="0 0 24 24" focusable="false">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M14 5l7 7m0 0l-7 7m7-7H3" />
          </svg>
        </div>

        {/* ปลายทาง (TO) */}
        <AutocompleteField
          id="to-input"
          name="to"
          className="field-to"
          label="ปลายทาง / นิคมฯ (TO LOCATION)"
          disabled={!selectedFrom}
          placeholder="อำเภอ นิคมฯ หรือสถานที่..."
          value={toQuery}
          maxLength={150}
          isOpen={activeDropdown === 'to'}
          options={toOptions}
          onOpen={() => setActiveDropdown('to')}
          onChange={(val) => {
            setToQuery(val);
            setActiveDropdown('to');
          }}
          onSelect={(val) => {
            setToQuery(val);
            setActiveDropdown(null);
          }}
        />

        {/* จังหวัดปลายทาง (PROVINCE) */}
        <AutocompleteField
          id="province-input"
          name="province"
          className="field-province"
          label="จังหวัดปลายทาง (PROVINCE)"
          disabled={!selectedFrom}
          placeholder="ค้นหาตามจังหวัด..."
          value={provinceQuery}
          isOpen={activeDropdown === 'province'}
          options={provinceOptions}
          filterFn={matchesProvinceValue}
          renderSecondary={provinceThaiName}
          onOpen={() => setActiveDropdown('province')}
          onChange={(val) => {
            setProvinceQuery(val);
            setActiveDropdown('province');
          }}
          onSelect={(val) => {
            setProvinceQuery(val);
            setActiveDropdown(null);
          }}
        />

        {/* ประเภทรถ (VEHICLE) */}
        <label className="field field-vehicle">
          <span className="field-label">ประเภทรถ (VEHICLE)</span>
          <span className="select-shell">
            <select
              id="vehicle-input"
              name="vehicle"
              disabled={!selectedFrom || !availableVehicles.length}
              value={selectedVehicle}
              onChange={(e) => setSelectedVehicle(e.target.value)}
            >
              <option value="">ทุกประเภทรถ</option>
              {availableVehicles.map((v) => (
                <option key={v} value={v}>
                  {v}
                </option>
              ))}
            </select>
            <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false" className="field-icon">
              <path d="m7 9.5 5 5 5-5" />
            </svg>
          </span>
        </label>

        {/* ปุ่มค้นหา */}
        <button
          id="search-button"
          className="search-button"
          type="button"
          disabled={!selectedFrom}
          onClick={onSearch}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="11" cy="11" r="6" />
            <path d="m15.5 15.5 4.5 4.5" strokeWidth="2.5" />
          </svg>
          <span>ค้นหา</span>
        </button>
      </form>
    </section>
  );
}
