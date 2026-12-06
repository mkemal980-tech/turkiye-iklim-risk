export interface WorkcaseUser {
  id: number;
  email: string;
  role: string;
  fullName?: string | null;
}

export const WORKCASE_HOME_URL = 'https://workcaselab.com.tr';
export const WORKCASE_SIGNUP_URL = 'https://workcaselab.com.tr/tr/signup';
export const WORKCASE_FORGOT_URL = 'https://workcaselab.com.tr/tr/forgot';

const LOGIN_ERRORS: Record<string, string> = {
  invalid_credentials: 'E-posta veya parola hatalı.',
  invalid_credentials_format: 'Geçerli bir e-posta ve parola girin.',
  too_many_attempts: 'Çok fazla başarısız deneme yapıldı. Lütfen 15 dakika sonra tekrar deneyin.',
  account_suspended: 'Hesabınız askıya alınmış. Lütfen workcaselab.com.tr destek ile iletişime geçin.',
  cross_origin_request: 'Güvenlik doğrulaması başarısız oldu. Sayfayı yenileyip tekrar deneyin.',
};

const SIGNUP_ERRORS: Record<string, string> = {
  invalid_request: 'Geçerli bir e-posta adresi girin.',
  too_many_attempts: 'Çok fazla kayıt talebi gönderildi. Lütfen daha sonra tekrar deneyin.',
  invalid_company_code: 'Şirket kayıt kodu geçersiz.',
};

export async function fetchCurrentUser(): Promise<WorkcaseUser | null> {
  try {
    const res = await fetch('/api/me', {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { user?: WorkcaseUser };
    return data.user ?? null;
  } catch {
    return null;
  }
}

export async function loginWithWorkcase(
  email: string,
  password: string
): Promise<{ user?: WorkcaseUser; error?: string }> {
  try {
    const res = await fetch('/api/session', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email.trim(), password }),
    });

    const data = (await res.json().catch(() => ({}))) as {
      user?: WorkcaseUser;
      error?: string;
    };

    if (!res.ok) {
      const message =
        (data.error && LOGIN_ERRORS[data.error]) ||
        'Giriş yapılamadı. Lütfen bilgilerinizi kontrol edin.';
      return { error: message };
    }

    const user = (await fetchCurrentUser()) ?? data.user;
    if (!user) {
      return { error: 'Oturum doğrulanamadı. Lütfen çerezlerin açık olduğundan emin olun.' };
    }
    return { user };
  } catch {
    return { error: 'Sunucuya ulaşılamadı. İnternet bağlantınızı kontrol edin.' };
  }
}

export async function requestWorkcaseSignup(
  email: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch('/api/signup', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email.trim(), locale: 'tr' }),
    });

    if (res.ok || res.status === 202) {
      return { ok: true };
    }

    const data = (await res.json().catch(() => ({}))) as { error?: string };
    const message =
      (data.error && SIGNUP_ERRORS[data.error]) ||
      'Kayıt bağlantısı gönderilemedi. Lütfen daha sonra tekrar deneyin.';
    return { ok: false, error: message };
  } catch {
    return { ok: false, error: 'Sunucuya ulaşılamadı. İnternet bağlantınızı kontrol edin.' };
  }
}

export async function logoutWorkcase(): Promise<void> {
  try {
    await fetch('/api/session', {
      method: 'DELETE',
      credentials: 'include',
    });
  } catch {
    // Ignore network failures on best-effort sign-out
  }
}
