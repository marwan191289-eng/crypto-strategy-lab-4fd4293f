import { useI18n } from "@/lib/i18n";

export function ResearchLimitations() {
  const { t } = useI18n();
  return (
    <aside className="mx-auto mb-8 w-full max-w-7xl px-4 sm:px-6" aria-label={t.limitationsTitle}>
      <div className="rounded-xl border border-warning/50 bg-card p-5">
        <h2 className="text-base font-semibold text-warning">{t.limitationsTitle}</h2>
        <p className="mt-3 text-sm leading-7 text-muted-foreground">{t.limitationsBody}</p>
      </div>
    </aside>
  );
}