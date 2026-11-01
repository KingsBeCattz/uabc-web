"use client";

import { type CSSProperties, type KeyboardEvent, useCallback, useEffect, useRef, useState } from "react";

type Option = { value: string; label: string };

export function Dropdown({ id, label, value, options, onChange, className = "" }: {
  id: string;
  label: string;
  value: string;
  options: Option[];
  onChange: (value: string) => void;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [menuStyle, setMenuStyle] = useState<CSSProperties>({});
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const optionRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const selectedIndex = Math.max(0, options.findIndex((option) => option.value === value));

  const positionMenu = useCallback(() => {
    const rect = trigger.current?.getBoundingClientRect();
    if (!rect) return;
    const desired = Math.min(260, options.length * 40 + 10);
    const below = window.innerHeight - rect.bottom - 12;
    const above = rect.top - 12;
    const placeBelow = below >= Math.min(desired, 160) || below >= above;
    const height = Math.max(0, Math.min(desired, placeBelow ? below : above));
    setMenuStyle({ left: rect.left, top: placeBelow ? rect.bottom + 5 : rect.top - height - 5,
      width: rect.width, maxHeight: height });
  }, [options.length]);

  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    const updateOnScroll = (event: Event) => {
      if (event.target !== list.current) positionMenu();
    };
    document.addEventListener("pointerdown", closeOutside);
    window.addEventListener("scroll", updateOnScroll, true);
    window.addEventListener("resize", positionMenu);
    return () => {
      document.removeEventListener("pointerdown", closeOutside);
      window.removeEventListener("scroll", updateOnScroll, true);
      window.removeEventListener("resize", positionMenu);
    };
  }, [open, positionMenu]);

  useEffect(() => {
    if (open) optionRefs.current[activeIndex]?.focus();
  }, [open, activeIndex]);

  function show(index = selectedIndex) {
    positionMenu();
    setActiveIndex(index);
    setOpen(true);
  }

  function choose(option: Option) {
    onChange(option.value);
    setOpen(false);
    trigger.current?.focus();
  }

  function handleKeyDown(event: KeyboardEvent) {
    if (event.key === "Escape" && open) {
      event.preventDefault();
      setOpen(false);
      trigger.current?.focus();
    } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const step = event.key === "ArrowDown" ? 1 : -1;
      if (open) setActiveIndex((current) => (current + step + options.length) % options.length);
      else show((selectedIndex + step + options.length) % options.length);
    } else if (open && (event.key === "Home" || event.key === "End")) {
      event.preventDefault();
      setActiveIndex(event.key === "Home" ? 0 : options.length - 1);
    }
  }

  return <div ref={root} className={`dropdown ${className}`} onKeyDown={handleKeyDown}
    onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false); }}>
    <span id={`${id}-label`} className="dropdown-label">{label}</span>
    <button id={id} ref={trigger} type="button" className="dropdown-trigger"
      role="combobox" aria-haspopup="listbox" aria-expanded={open} aria-controls={`${id}-list`}
      aria-labelledby={`${id}-label ${id}-value`}
      onClick={() => open ? setOpen(false) : show()}>
      <span id={`${id}-value`}>{options[selectedIndex]?.label}</span>
      <span className={`dropdown-chevron ${open ? "is-open" : ""}`} aria-hidden="true" />
    </button>
    {open && <div id={`${id}-list`} ref={list} className="dropdown-list" style={menuStyle} role="listbox" aria-labelledby={`${id}-label`}>
      {options.map((option, index) => <button key={option.value} ref={(element) => { optionRefs.current[index] = element; }}
        type="button" role="option" aria-selected={option.value === value} tabIndex={-1}
        className={`dropdown-option ${option.value === value ? "is-selected" : ""}`}
        onMouseEnter={() => setActiveIndex(index)} onClick={() => choose(option)}>{option.label}</button>)}
    </div>}
  </div>;
}
