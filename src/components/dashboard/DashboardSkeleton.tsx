export function DashboardSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="h-28 rounded-2xl bg-muted/60" />
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="card-surface p-5 h-32">
            <div className="size-12 rounded-xl bg-muted" />
            <div className="h-3 w-24 bg-muted rounded mt-4" />
            <div className="h-7 w-16 bg-muted rounded mt-2" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="card-surface h-72" />
        <div className="card-surface h-72" />
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="card-surface h-80" />
        <div className="card-surface h-80" />
        <div className="card-surface h-80" />
      </div>
    </div>
  );
}
