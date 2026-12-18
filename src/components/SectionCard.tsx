import type { ReactNode } from 'react';

interface SectionCardProps {
  title: string;
  description?: string;
  badge?: {
    label: string;
    tone?: 'neutral' | 'success' | 'warning' | 'danger';
  };
  children?: ReactNode;
}

const BADGE_STYLES: Record<'neutral' | 'success' | 'warning' | 'danger', string> = {
  neutral: 'border-slate-200 bg-slate-100 text-slate-700',
  success: 'border-emerald-200 bg-emerald-50 text-emerald-700',
  warning: 'border-amber-200 bg-amber-50 text-amber-700',
  danger: 'border-rose-200 bg-rose-50 text-rose-700',
};

export function SectionCard({ title, description, badge, children }: SectionCardProps) {
  const tone = badge?.tone ?? 'neutral';

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900">{title}</h2>
          {description && (
            <p className="mt-1 text-sm text-slate-600">{description}</p>
          )}
        </div>
        {badge && (
          <span
            className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${BADGE_STYLES[tone]}`}
          >
            {badge.label}
          </span>
        )}
      </div>
      {children && <div className="mt-4">{children}</div>}
    </section>
  );
}
