export interface FilterBarOption<Value extends string | number> {
    id: Value;
    label: string;
    count?: number;
}

interface FilterBarProps<Value extends string | number> {
    options: readonly FilterBarOption<Value>[];
    selected: Value;
    onSelect: (value: Value) => void;
    ariaLabel: string;
    className?: string;
}

const FilterBar = <Value extends string | number>({
    options,
    selected,
    onSelect,
    ariaLabel,
    className = '',
}: FilterBarProps<Value>) => (
    <nav
        aria-label={ariaLabel}
        className={`sticky top-0 z-20 flex items-center gap-2 overflow-x-auto border-b border-slate-200 bg-slate-50 py-2.5 md:top-0 no-scrollbar ${className}`}
    >
        {options.map((option) => (
            <button
                key={option.id}
                type="button"
                aria-pressed={selected === option.id}
                onClick={() => onSelect(option.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-4 py-3 text-sm font-semibold transition-colors ${
                    selected === option.id
                        ? 'bg-slate-900 text-white shadow-sm'
                        : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-100'
                }`}
            >
                {option.label}
                {option.count !== undefined && (
                    <span
                        className={`rounded-full px-1 py-0.5 text-[10px] leading-none font-bold ${
                            selected === option.id
                                ? 'bg-white/20 text-white'
                                : 'bg-slate-100 text-slate-600'
                        }`}
                    >
                        {option.count}
                    </span>
                )}
            </button>
        ))}
    </nav>
);

export default FilterBar;
