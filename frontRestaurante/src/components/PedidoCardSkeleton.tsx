const PedidoCardSkeleton = () => (
    <div
        aria-hidden="true"
        className="flex flex-col bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden animate-pulse"
    >
        <div className="px-5 py-3 bg-slate-200 flex justify-between items-center">
            <div className="h-6 w-36 rounded bg-slate-300" />
            <div className="h-5 w-20 rounded-full bg-slate-300" />
        </div>
        <div className="flex flex-col flex-grow p-4 gap-3">
            <div className="h-4 w-24 rounded bg-slate-200" />
            {[0, 1].map((item) => (
                <div
                    key={item}
                    className="flex items-center gap-4 border-b border-slate-100 pb-3 last:border-0 last:pb-0"
                >
                    <div className="w-14 h-14 shrink-0 rounded-xl bg-slate-200" />
                    <div className="flex-1 flex items-center gap-3">
                        <div className="h-9 w-12 rounded-lg bg-slate-200" />
                        <div className="h-5 w-2/3 rounded bg-slate-200" />
                    </div>
                </div>
            ))}
        </div>
        <div className="bg-slate-50 p-4 border-t border-slate-100 mt-auto">
            <div className="h-11 w-full rounded-xl bg-slate-200" />
            <div className="h-11 w-full rounded-xl bg-slate-200 mt-2" />
        </div>
    </div>
);

export default PedidoCardSkeleton;
