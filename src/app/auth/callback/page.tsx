'use client';

import { useEffect, useState } from 'react';
import {
  emitAuthChanged,
  formatSupabaseError,
  getSupabaseClient,
} from '../../lib/supabaseClient';
import { syncCloudOnLogin } from '../../lib/cloudSync';

export default function AuthCallbackPage() {
  const [status, setStatus] = useState('Menyelesaikan login & menyinkronkan progress cerita...');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    const finishLogin = async () => {
      const params = new URLSearchParams(window.location.search);
      const errDesc = params.get('error_description') || params.get('error');
      const code = params.get('code');
      const rawNext = params.get('next') || '/profile/';
      const safeNext = rawNext.startsWith('/') && !rawNext.startsWith('//') ? rawNext : '/profile/';

      if (errDesc) {
        if (active) setError(errDesc);
        return;
      }

      const client = getSupabaseClient();
      if (!client) {
        if (active) setError('Konfigurasi Supabase belum tersedia di build ini.');
        return;
      }

      try {
        // detectSessionInUrl: true bisa menukar PKCE code secara otomatis saat init;
        // cek getSession() dulu sebelum exchangeCodeForSession agar tidak gagal ganda.
        let { data: sessionRes } = await client.auth.getSession();

        if (!sessionRes.session && code) {
          const { error: exErr } = await client.auth.exchangeCodeForSession(code);
          if (exErr) {
            const recheck = await client.auth.getSession();
            if (!recheck.data.session) {
              throw exErr;
            }
          }
          const refreshed = await client.auth.getSession();
          sessionRes = refreshed.data;
        }

        if (!sessionRes.session) {
          // Beri sedikit waktu jika hash fragment masih diproses oleh SDK
          await new Promise((r) => window.setTimeout(r, 400));
          const retry = await client.auth.getSession();
          sessionRes = retry.data;
        }

        if (!sessionRes.session) {
          throw new Error('Sesi login tidak ditemukan. Silakan coba login ulang.');
        }

        emitAuthChanged();
        if (active) setStatus('Menarik & mencadangkan sesi cerita ke Supabase...');
        await syncCloudOnLogin();
        if (active) {
          window.location.replace(safeNext);
        }
      } catch (err) {
        if (active) setError(formatSupabaseError(err));
      }
    };

    void finishLogin();
    return () => {
      active = false;
    };
  }, []);

  return (
    <div
      style={{
        display: 'grid',
        minHeight: 'calc(100vh - 60px)',
        placeItems: 'center',
        padding: 20,
      }}
    >
      <div
        style={{
          width: 'min(100%, 420px)',
          border: '1px solid #ffffff1a',
          borderRadius: 18,
          background: '#17171b',
          padding: 26,
          textAlign: 'center',
        }}
      >
        <img
          src="https://bagelchat.ai/icons/logo-app.png"
          alt="zennAI"
          width="40"
          height="40"
          style={{ borderRadius: 12, marginBottom: 12 }}
        />
        <h1 style={{ margin: '0 0 8px', fontSize: 18 }}>
          {error ? 'Login Gagal' : 'Menghubungkan Akun...'}
        </h1>
        <p style={{ margin: '0 0 16px', fontSize: 13, color: error ? '#fca5a5' : '#ffffff9e', lineHeight: 1.5 }}>
          {error || status}
        </p>
        {error && (
          <a
            href="/login/"
            className="primary"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '10px 18px',
              borderRadius: 10,
              textDecoration: 'none',
            }}
          >
            Kembali ke Halaman Login
          </a>
        )}
      </div>
    </div>
  );
}
