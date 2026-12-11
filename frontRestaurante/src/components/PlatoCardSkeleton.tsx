const PlatoCardSkeleton = () => (
    <div
        aria-hidden="true"
        className="w-72 bg-white border border-slate-100 rounded-2xl shadow-md overflow-hidden flex flex-col animate-pulse"
    >
        <div className="w-full h-48 bg-slate-200" />
        <div className="p-5 flex flex-col flex-grow">
            <div className="flex justify-between items-start mb-3 gap-3">
                <div className="h-5 w-3/5 rounded bg-slate-200" />
                <div className="h-5 w-14 rounded bg-slate-200" />
            </div>
            <div className="space-y-2 mb-4 flex-grow">
                <div className="h-3 w-full rounded bg-slate-200" />
                <div className="h-3 w-4/5 rounded bg-slate-200" />
            </div>
            <div className="flex gap-2 mb-3">
                <div className="h-7 w-20 rounded-lg bg-slate-200" />
                <div className="h-7 w-20 rounded-lg bg-slate-200" />
            </div>
        </div>
    </div>
);

export default PlatoCardSkeleton;
