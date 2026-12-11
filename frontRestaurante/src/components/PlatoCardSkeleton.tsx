const PlatoCardSkeleton = () => (
    <div
        aria-hidden="true"
        className="flex w-full flex-row overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-md animate-pulse sm:flex-col"
    >
        <div className="h-24 w-24 shrink-0 bg-slate-200 sm:h-48 sm:w-full" />
        <div className="flex flex-1 flex-col p-3 sm:p-5">
            <div className="mb-3 flex items-start justify-between gap-3">
                <div className="h-5 w-3/5 rounded bg-slate-200" />
                <div className="h-5 w-14 rounded bg-slate-200" />
            </div>
            <div className="space-y-2 mb-4 flex-grow">
                <div className="h-3 w-full rounded bg-slate-200" />
                <div className="h-3 w-4/5 rounded bg-slate-200" />
            </div>
            <div className="mt-auto flex justify-end gap-2 sm:justify-start">
                <div className="h-10 w-10 rounded-full bg-slate-200" />
                <div className="h-10 w-10 rounded-full bg-slate-200" />
            </div>
        </div>
    </div>
);

export default PlatoCardSkeleton;
