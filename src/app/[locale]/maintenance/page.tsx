import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { getTranslations, setRequestLocale } from 'next-intl/server';
import { Logo } from '@/components/shared/brand/logo';
import { decodeMaintenanceMessage } from '@/lib/maintenance';
import { MaintenanceRefresh } from './_components/maintenance-refresh';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: 'maintenance' });
  return {
    title: t('title'),
    robots: { index: false, follow: false },
  };
}

export default async function MaintenancePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: 'maintenance' });
  const requestHeaders = await headers();
  const customMessage = decodeMaintenanceMessage(requestHeaders.get('x-maintenance-message'));
  const message = customMessage || t('description');

  return (
    <main className="bg-background flex min-h-screen flex-col items-center justify-center px-6 py-16">
      <div className="mx-auto flex w-full max-w-lg flex-col items-center gap-6 text-center">
        <Logo size="lg" />
        <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{t('title')}</h1>
        <p className="text-muted-foreground text-base whitespace-pre-line">{message}</p>
        <MaintenanceRefresh />
      </div>
    </main>
  );
}
