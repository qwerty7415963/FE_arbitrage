'use client';

import { useState } from 'react';
import { useRouter } from '@/i18n/navigation';
import { useTranslations } from 'next-intl';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuthStore } from '@/lib/stores/auth';
import { setAccessToken } from '@/lib/token';
import * as adminService from '@/services/admin';
import { ApiError } from '@/infrastructure/admin-api-client';

export default function AdminLoginPage() {
  const router = useRouter();
  const t = useTranslations('admin');
  const setConnect = useAuthStore((s) => s.setConnectModalOpen);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setPending(true);
    try {
      const data = await adminService.login({ email, password });
      setAccessToken(data.access_token);
      useAuthStore.setState({
        user: data.user,
        isAuthenticated: true,
        authMethod: null,
        isInitialized: true,
        isLoading: false,
      });
      if (data.user.role !== 'admin') {
        setError('Forbidden');
      } else {
        router.push('/admin');
      }
    } catch (err) {
      if (err instanceof ApiError) setError(err.message || 'Login failed');
      else setError('Login failed');
    } finally {
      setPending(false);
    }
  };

  void setConnect;

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <form onSubmit={handleSubmit} className="w-full max-w-sm space-y-4 rounded-lg border p-6">
        <h1 className="text-2xl font-bold">{t('loginTitle')}</h1>
        {error ? (
          <div role="alert" className="text-destructive text-sm">
            {error}
          </div>
        ) : null}
        <div className="space-y-2">
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="password">Password</Label>
          <Input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>
        <Button type="submit" className="w-full" disabled={pending}>
          {pending ? '...' : t('login')}
        </Button>
      </form>
    </div>
  );
}
