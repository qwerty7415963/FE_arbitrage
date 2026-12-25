import { redirect } from 'next/navigation';

export default async function LegacyWorkspacePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  redirect(`/${locale}/strategy-bot`);
}
