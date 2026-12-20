import { FormEvent, useEffect, useRef, useState } from 'react'
import {
  ArrowLeft, Check, ChevronDown, Clipboard, Download, Eye, EyeOff, KeyRound, Laptop, LoaderCircle, LockKeyhole,
  LogOut, Menu, Moon, MoreVertical, RefreshCw, ShieldCheck, Smartphone, Sun, UserCircle, X,
} from 'lucide-react'
import { Button, ConfirmDialog, FormField, StatusBadge, TextInput } from './components'
import { type AuthLocale, type AuthTranslation, authTranslations } from './authI18n'
import {
  AuthApiError, changePassword, clearChallenge, demoCredentials, disableTwoFactor, enableTwoFactor,
  getSecurityState, isDemoMode, isDemoPasswordChanged, login, logout, logoutAll, regenerateRecoveryCodes, setupTwoFactor,
  verifyChallenge, type LoginResult, type SecurityState,
} from './authApi'
import Dashboard from './Dashboard'
import PortalApp from './PortalApp'
import PlatformApp from './PlatformApp'

type Screen = 'login' | 'challenge' | 'security' | 'dashboard'
type TwoFactorPanel = 'idle' | 'enable' | 'setup' | 'recovery' | 'disable' | 'regenerate'
type AuthContext = 'login' | 'challenge' | 'password' | 'security'

function subdomainSlug() {
  const hostname = window.location.hostname
  if (hostname === 'localhost' || /^\d+\.\d+\.\d+\.\d+$/.test(hostname)) return ''
  const parts = hostname.split('.')
  return parts.length > 2 && !['www', 'app'].includes(parts[0]) ? parts[0] : ''
}

function usePathname() {
  const [path, setPath] = useState(() => window.location.pathname)
  useEffect(() => {
    const onPop = () => setPath(window.location.pathname)
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])
  return path.replace(/\/+$/, '') || '/'
}

function authMessage(t: AuthTranslation, error: unknown, context: AuthContext) {
  const code = error instanceof AuthApiError ? error.code : 'generic'
  if (code === 'required') return t.required
  if (code === 'invalid-credentials') return context === 'login' ? t.loginError : context === 'challenge' ? t.invalidCode : t.invalidPassword
  if (code === 'invalid-password') return context === 'login' ? t.loginError : t.invalidPassword
  if (code === 'invalid-code') return context === 'login' ? t.loginError : t.invalidCode
  if (code === 'password-weak') return t.passwordWeak
  if (code === 'password-mismatch') return t.passwordMismatch
  if (code === 'password-same') return t.passwordSame
  if (code === 'already-enabled') return t.alreadyEnabled
  if (code === 'not-enabled') return t.notEnabled
  if (code === 'expired-challenge') return t.challengeExpired
  return t.genericError
}

function workingLabel(t: AuthTranslation, busy: string | null, key: string, label: string, busyLabel = t.working) {
  return busy === key ? <><LoaderCircle className="spin" size={15} />{busyLabel}</> : label
}

export default function App() {
  const pathname = usePathname()
  const [locale, setLocale] = useState<AuthLocale>('ar')
  const [dark, setDark] = useState(false)
  const [screen, setScreen] = useState<Screen>('dashboard')
  const [challenge, setChallenge] = useState('')
  const [email, setEmail] = useState('')
  const t = authTranslations[locale]

  useEffect(() => {
    if (pathname.startsWith('/portal') || pathname.startsWith('/platform')) return
    if (screen === 'dashboard') return
    document.documentElement.lang = locale
    document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr'
    document.documentElement.classList.toggle('dark', dark)
  }, [locale, dark, screen, pathname])

  if (pathname.startsWith('/portal')) return <PortalApp />
  if (pathname.startsWith('/platform')) return <PlatformApp />

  function signOut() {
    void logout().catch(() => {})
    clearChallenge()
    setChallenge('')
    setScreen('login')
  }

  if (screen === 'dashboard') return <Dashboard onSecurity={() => setScreen('security')} onLogout={signOut} />

  function handleLogin(result: LoginResult, loginEmail: string) {
    setEmail(loginEmail)
    if (result.twoFactorRequired) {
      setChallenge(result.challenge || '')
      setScreen('challenge')
      return
    }
    clearChallenge()
    setChallenge('')
    setScreen('dashboard')
  }

  return <div className="auth-root">
    <header className="auth-global-header">
      <Brand subtitle={t.brandSubtitle} />
      <div className="auth-header-actions">
        <select aria-label={t.language} value={locale} onChange={(event) => setLocale(event.target.value as AuthLocale)}>
          <option value="ar">العربية</option><option value="fr">Français</option><option value="en">English</option>
        </select>
        <button aria-label={t.theme} onClick={() => setDark(!dark)}>{dark ? <Sun size={18} /> : <Moon size={18} />}</button>
      </div>
    </header>
    {screen === 'login' && <LoginScreen t={t} onSuccess={handleLogin} />}
    {screen === 'challenge' && <ChallengeScreen
      t={t}
      challenge={challenge}
      email={email}
      onBack={() => { clearChallenge(); setChallenge(''); setScreen('login') }}
      onSuccess={() => { clearChallenge(); setChallenge(''); setScreen('dashboard') }}
    />}
    {screen === 'security' && <SecurityScreen t={t} onLogout={signOut} />}
  </div>
}

function Brand({ subtitle }: { subtitle: string }) {
  return <div className="auth-brand"><img src="/edusmart-logo.png" alt="EduSmart" /><div><strong>EduSmart</strong><span>{subtitle}</span></div></div>
}

function LoginScreen({ t, onSuccess }: { t: AuthTranslation; onSuccess: (result: LoginResult, email: string) => void }) {
  const [slug, setSlug] = useState(() => subdomainSlug() || localStorage.getItem('edusmart_tenant') || (isDemoMode() ? demoCredentials.tenant : ''))
  const [email, setEmail] = useState(() => isDemoMode() ? demoCredentials.email : '')
  const [password, setPassword] = useState(() => isDemoMode() && !isDemoPasswordChanged() ? demoCredentials.password : '')
  const [showPassword, setShowPassword] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    setError('')
    setErrors({})
  }, [t])

  async function submit(event: FormEvent) {
    event.preventDefault()
    const nextErrors: Record<string, string> = {}
    if (!slug.trim()) nextErrors.slug = t.required
    if (!email.trim()) nextErrors.email = t.required
    if (!password) nextErrors.password = t.required
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) return

    setBusy(true)
    setError('')
    try {
      const result = await login({ tenant: slug.trim(), email: email.trim(), password })
      onSuccess(result, email.trim())
    } catch (cause) {
      setError(authMessage(t, cause, 'login'))
    } finally {
      setBusy(false)
    }
  }

  return <main className="auth-layout">
    <section className="auth-visual">
      <div className="visual-grid" />
      <div className="visual-content">
        <span className="visual-shield"><ShieldCheck size={30} /></span>
        <h1>{t.tagline}</h1>
        <p>{t.securityTip}</p>
        <div className="security-note"><LockKeyhole size={17} /><span>{t.secure}</span></div>
      </div>
      <div className="visual-orb orb-one" /><div className="visual-orb orb-two" />
    </section>
    <section className="auth-form-side">
      <form className="auth-card login-card" onSubmit={submit}>
        <div className="auth-card-heading"><span className="heading-icon"><KeyRound size={22} /></span><h2>{t.loginTitle}</h2><p>{t.loginSubtitle}</p></div>
        {isDemoMode() && <div className="auth-alert warning" role="note"><ShieldCheck size={18} /><span>{isDemoPasswordChanged() ? t.demoCredentialsChanged : t.demoCredentials}</span></div>}
        {error && <div className="auth-alert danger" role="alert"><X size={18} /><span>{error}</span></div>}
        <div className="auth-fields">
          <TextInput label={t.institution} value={slug} placeholder={t.institutionHint} autoComplete="organization" error={errors.slug} onChange={(event) => setSlug(event.target.value)} />
          <TextInput label={t.email} value={email} type="email" placeholder={t.emailHint} autoComplete="username" error={errors.email} onChange={(event) => setEmail(event.target.value)} />
          <PasswordField label={t.password} value={password} placeholder={t.passwordHint} shown={showPassword} onToggle={() => setShowPassword(!showPassword)} onChange={setPassword} error={errors.password} showLabel={t.show} hideLabel={t.hide} />
        </div>
        <div className="login-meta"><span>{t.rememberSlug}</span><button type="button">{t.forgotPassword}</button></div>
        <Button type="submit" className="auth-submit" disabled={busy}>{workingLabel(t, busy ? 'login' : '', 'login', t.login, t.signingIn)}</Button>
      </form>
      <footer className="auth-footer"><button>{t.privacy}</button><i /> <button>{t.terms}</button><i /> <button>{t.help}</button></footer>
    </section>
  </main>
}

function ChallengeScreen({ t, challenge, email, onBack, onSuccess }: { t: AuthTranslation; challenge: string; email: string; onBack: () => void; onSuccess: () => void }) {
  const [digits, setDigits] = useState(['', '', '', '', '', ''])
  const [recovery, setRecovery] = useState(false)
  const [recoveryCode, setRecoveryCode] = useState('')
  const [attempts, setAttempts] = useState(5)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const inputs = useRef<Array<HTMLInputElement | null>>([])

  useEffect(() => {
    if (!recovery) inputs.current[0]?.focus()
  }, [recovery])

  useEffect(() => {
    setError('')
  }, [t])

  function updateDigit(index: number, value: string) {
    const digit = value.replace(/\D/g, '').slice(-1)
    const next = [...digits]; next[index] = digit; setDigits(next)
    if (digit && index < 5) inputs.current[index + 1]?.focus()
  }

  function pasteDigits(value: string) {
    const clean = value.replace(/\D/g, '').slice(0, 6).split('')
    const next = Array.from({ length: 6 }, (_, index) => clean[index] ?? '')
    setDigits(next)
    inputs.current[Math.min(clean.length, 5)]?.focus()
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    const code = recovery ? recoveryCode.trim() : digits.join('')
    if (!code) {
      setError(recovery ? t.required : t.sixDigits)
      return
    }
    if (!recovery && digits.join('').length !== 6) {
      setError(t.sixDigits)
      return
    }
    if (!challenge) {
      setError(t.challengeExpired)
      return
    }
    if (attempts === 0) return

    setBusy(true)
    setError('')
    try {
      await verifyChallenge({ challenge, code })
      onSuccess()
    } catch (cause) {
      const remaining = Math.max(0, attempts - 1)
      setAttempts(remaining)
      setError(remaining === 0 ? t.maxAttempts : authMessage(t, cause, 'challenge'))
    } finally {
      setBusy(false)
    }
  }

  return <main className="challenge-page">
    <div className="challenge-backdrop" />
    <form className="auth-card challenge-card" onSubmit={submit}>
      <div className="challenge-mark"><ShieldCheck size={30} /></div>
      <div className="auth-card-heading"><h2>{t.challengeTitle}</h2><p>{recovery ? t.useRecovery : t.challengeSubtitle}</p></div>
      {email && <p className="security-hint" dir="ltr">{email}</p>}
      {isDemoMode() && !recovery && <p className="security-hint">{t.demoCode}</p>}
      {error && <div className="auth-alert danger" role="alert"><X size={18} /><span>{error}</span></div>}
      {!recovery ? <FormField label={t.code}>
        <div className="otp-row" dir="ltr">{digits.map((digit, index) => <input key={index} ref={(element) => { inputs.current[index] = element }} value={digit} inputMode="numeric" maxLength={1} aria-label={`${t.code} ${index + 1}`} onChange={(event) => updateDigit(index, event.target.value)} onPaste={(event) => pasteDigits(event.clipboardData.getData('text'))} onKeyDown={(event) => { if (event.key === 'Backspace' && !digits[index] && index > 0) inputs.current[index - 1]?.focus() }} />)}</div>
      </FormField> : <TextInput label={t.recoveryCode} value={recoveryCode} onChange={(event) => setRecoveryCode(event.target.value)} autoComplete="one-time-code" />}
      <div className="attempts-row"><span>{t.attempts}</span><div>{Array.from({ length: 5 }).map((_, index) => <i className={index < attempts ? 'available' : ''} key={index} />)}</div><b>{attempts}/5</b></div>
      <Button type="submit" className="auth-submit" disabled={busy || attempts === 0}>{workingLabel(t, busy ? 'verify' : '', 'verify', t.verify, t.verifying)}</Button>
      <button type="button" className="text-action" onClick={() => { setRecovery(!recovery); setError('') }}>{recovery ? t.useAuthenticator : t.useRecovery}</button>
      <button type="button" className="back-action" onClick={onBack}><ArrowLeft size={16} />{t.backToLogin}</button>
    </form>
  </main>
}

function SecurityScreen({ t, onLogout }: { t: AuthTranslation; onLogout: () => void }) {
  const [state, setState] = useState<SecurityState>({ enabled: false, sessions: [] })
  const [loading, setLoading] = useState(true)
  const [panel, setPanel] = useState<TwoFactorPanel>('idle')
  const [busy, setBusy] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [copied, setCopied] = useState(false)
  const [mobileNav, setMobileNav] = useState(false)
  const [userOpen, setUserOpen] = useState(false)
  const [setupPassword, setSetupPassword] = useState('')
  const [setupCode, setSetupCode] = useState('')
  const [secret, setSecret] = useState('')
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([])
  const [disablePassword, setDisablePassword] = useState('')
  const [disableCode, setDisableCode] = useState('')
  const [regeneratePassword, setRegeneratePassword] = useState('')
  const [regenerateCode, setRegenerateCode] = useState('')
  const [passwordForm, setPasswordForm] = useState({ current: '', next: '', confirm: '' })
  const [logoutAllOpen, setLogoutAllOpen] = useState(false)

  useEffect(() => {
    let live = true
    getSecurityState()
      .then((next) => { if (live) { setState(next); setLoading(false) } })
      .catch(() => { if (live) setLoading(false) })
    return () => { live = false }
  }, [])

  useEffect(() => {
    setError('')
    setNotice('')
  }, [t])

  async function refreshState() {
    try {
      setState(await getSecurityState())
    } catch {
      /* keep the last known state when the API is unavailable */
    }
  }

  async function run(key: string, task: () => Promise<void>, success?: string, context: AuthContext = 'security') {
    setBusy(key)
    setError('')
    setNotice('')
    try {
      await task()
      if (success) setNotice(success)
    } catch (cause) {
      setError(authMessage(t, cause, context))
    } finally {
      setBusy(null)
    }
  }

  async function copyText(value: string) {
    if (!value) return
    try {
      if (!navigator.clipboard?.writeText) throw new Error('clipboard unavailable')
      await navigator.clipboard.writeText(value)
      setCopied(true)
      setError('')
    } catch {
      setError(t.copyFailed)
    }
  }

  function downloadCodes() {
    if (!recoveryCodes.length) return
    const blob = new Blob([recoveryCodes.join('\n')], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'edusmart-recovery-codes.txt'; anchor.click()
    URL.revokeObjectURL(url)
  }

  function closePanel() {
    setPanel('idle')
    setCopied(false)
    setSetupPassword('')
    setSetupCode('')
    setDisablePassword('')
    setDisableCode('')
    setRegeneratePassword('')
    setRegenerateCode('')
  }

  async function startSetup(event: FormEvent) {
    event.preventDefault()
    await run('setup', async () => {
      const result = await setupTwoFactor(setupPassword)
      setSecret(result.secret)
      setSetupPassword('')
      setPanel('setup')
      setCopied(false)
    }, t.setupReady, 'password')
  }

  async function confirmSetup() {
    await run('enable', async () => {
      const result = await enableTwoFactor(setupCode)
      setRecoveryCodes(result.codes)
      setSetupCode('')
      setPanel('recovery')
      await refreshState()
    }, t.twoFactorEnabledMsg, 'challenge')
  }

  async function submitDisable(event: FormEvent) {
    event.preventDefault()
    await run('disable', async () => {
      await disableTwoFactor(disablePassword, disableCode)
      setDisablePassword('')
      setDisableCode('')
      setSecret('')
      setRecoveryCodes([])
      closePanel()
      await refreshState()
    }, t.twoFactorDisabledMsg, 'password')
  }

  async function submitRegenerate(event: FormEvent) {
    event.preventDefault()
    await run('regenerate', async () => {
      const result = await regenerateRecoveryCodes(regeneratePassword, regenerateCode)
      setRecoveryCodes(result.codes)
      setRegeneratePassword('')
      setRegenerateCode('')
      setCopied(false)
      setPanel('recovery')
      await refreshState()
    }, t.recoveryRegenerated, 'password')
  }

  async function submitPassword(event: FormEvent) {
    event.preventDefault()
    if (!passwordForm.current || !passwordForm.next || !passwordForm.confirm) {
      setNotice('')
      setError(t.required)
      return
    }
    if (passwordForm.next.length < 8) {
      setNotice('')
      setError(t.passwordWeak)
      return
    }
    if (passwordForm.next !== passwordForm.confirm) {
      setNotice('')
      setError(t.passwordMismatch)
      return
    }
    if (passwordForm.next === passwordForm.current) {
      setNotice('')
      setError(t.passwordSame)
      return
    }
    await run('password', async () => {
      await changePassword({ currentPassword: passwordForm.current, newPassword: passwordForm.next })
      setPasswordForm({ current: '', next: '', confirm: '' })
      setState((current) => ({ ...current, sessions: current.sessions.filter((session) => session.current) }))
      await refreshState()
    }, t.passwordUpdated, 'password')
  }

  async function submitLogoutAll() {
    await run('sessions', async () => {
      await logoutAll()
      setLogoutAllOpen(false)
      setState((current) => ({ ...current, sessions: current.sessions.filter((session) => session.current) }))
    }, t.signedOutEverywhere)
  }

  return <div className="security-shell">
    {mobileNav && <button className="security-overlay" aria-label={t.cancel} onClick={() => setMobileNav(false)} />}
    <aside className={`security-sidebar ${mobileNav ? 'open' : ''}`}>
      <Brand subtitle={t.brandSubtitle} />
      <nav><button><UserCircle size={19} /><span>{t.profile}</span></button><button className="active"><ShieldCheck size={19} /><span>{t.securityNav}</span></button></nav>
      <button className="sidebar-logout" onClick={onLogout}><LogOut size={18} /><span>{t.logout}</span></button>
    </aside>
    <main className="security-main">
      <header className="security-topbar">
        <button className="security-menu" aria-label={t.securityNav} onClick={() => setMobileNav(true)}><Menu size={20} /></button>
        <span>{t.dashboard} / <b>{t.securityNav}</b></span>
        <div className="security-user">
          <button onClick={() => setUserOpen(!userOpen)}><span>أب</span><div><strong>{t.userName}</strong><small>{t.role}</small></div><ChevronDown size={15} /></button>
          {userOpen && <div className="security-user-menu"><button><UserCircle size={16} />{t.profile}</button><button onClick={onLogout}><LogOut size={16} />{t.logout}</button></div>}
        </div>
      </header>
      <div className="security-content">
        <div className="security-heading"><span className="page-icon"><ShieldCheck size={23} /></span><div><h1>{t.securityTitle}</h1><p>{t.securitySubtitle}</p></div></div>

        {error && <div className="auth-alert danger" role="alert"><X size={18} /><span>{error}</span></div>}
        {notice && <div className="auth-alert success" role="status"><Check size={18} /><span>{notice}</span></div>}

        <SecurityCard icon={<Smartphone />} title={t.twoFactor} description={t.twoFactorDetail} action={<StatusBadge tone={state.enabled ? 'success' : 'warning'}>{state.enabled ? t.enabled : t.notEnabled}</StatusBadge>}>
          {panel === 'idle' && !state.enabled && <div className="security-action-row"><Button icon={<ShieldCheck size={17} />} onClick={() => setPanel('enable')}>{t.enable}</Button></div>}
          {panel === 'enable' && <form className="security-inline-form" onSubmit={startSetup}>
            <PasswordFormField label={t.enablePasswordTitle} hint={t.enablePasswordDetail} value={setupPassword} autoComplete="current-password" placeholder={t.passwordHint} onChange={setSetupPassword} />
            <div className="security-form-actions"><Button type="button" variant="ghost" onClick={closePanel}>{t.cancel}</Button><Button type="submit" disabled={busy === 'setup'}>{workingLabel(t, busy, 'setup', t.continue)}</Button></div>
          </form>}

          {panel === 'idle' && state.enabled && <div className="security-action-row">
            <Button variant="secondary" icon={<RefreshCw size={16} />} onClick={() => setPanel('regenerate')}>{t.regenerate}</Button>
            <Button variant="danger" onClick={() => setPanel('disable')}>{t.disable}</Button>
          </div>}

          {panel === 'setup' && <div className="twofa-setup">
            <div className="qr-placeholder" aria-label="QR code">{Array.from({ length: 64 }).map((_, index) => <i className={(index * 7 + index % 3) % 5 < 2 ? 'filled' : ''} key={index} />)}</div>
            <div className="setup-instructions">
              <h3>{t.setupTitle}</h3><p>{t.setupStep}</p>
              <label><span>{t.secretKey}</span><div className="secret-value" dir="ltr"><code>{secret || '•••• •••• •••• ••••'}</code><button type="button" disabled={!secret} onClick={() => void copyText(secret)}>{copied ? <Check size={15} /> : <Clipboard size={15} />}{copied ? t.copied : t.copy}</button></div></label>
              {isDemoMode() && <p className="security-hint">{t.demoCode}</p>}
              <div className="setup-confirm"><TextInput label={t.code} inputMode="numeric" maxLength={6} placeholder="000 000" value={setupCode} onChange={(event) => setSetupCode(event.target.value.replace(/\D/g, '').slice(0, 6))} /><Button type="button" disabled={busy === 'enable'} onClick={() => void confirmSetup()}>{workingLabel(t, busy, 'enable', t.confirmCode)}</Button></div>
              <button type="button" className="text-action" onClick={closePanel}>{t.cancel}</button>
            </div>
          </div>}

          {panel === 'recovery' && <div className="recovery-panel">
            <div className="recovery-heading"><span><KeyRound size={20} /></span><div><h3>{t.recoveryTitle}</h3><p>{t.recoveryOnce}</p></div></div>
            {recoveryCodes.length ? <div className="recovery-codes" dir="ltr">{recoveryCodes.map((code) => <code key={code}>{code}</code>)}</div> : <p className="security-hint">{t.noCodesReturned}</p>}
            <div className="security-action-row">
              <Button variant="secondary" icon={<Clipboard size={16} />} disabled={!recoveryCodes.length} onClick={() => void copyText(recoveryCodes.join('\n'))}>{copied ? t.copied : t.copy}</Button>
              <Button variant="secondary" icon={<Download size={16} />} disabled={!recoveryCodes.length} onClick={downloadCodes}>{t.download}</Button>
              <Button onClick={closePanel}>{t.done}</Button>
            </div>
          </div>}

          {panel === 'disable' && <form className="security-inline-form" onSubmit={submitDisable}>
            <PasswordFormField label={t.currentPassword} hint={t.disableDetail} value={disablePassword} autoComplete="current-password" placeholder={t.passwordHint} onChange={setDisablePassword} />
            <TextInput label={t.code} inputMode="numeric" maxLength={32} value={disableCode} onChange={(event) => setDisableCode(event.target.value)} />
            <div className="security-form-actions"><Button type="button" variant="ghost" onClick={closePanel}>{t.cancel}</Button><Button type="submit" variant="danger" disabled={busy === 'disable'}>{workingLabel(t, busy, 'disable', t.disable)}</Button></div>
          </form>}

          {panel === 'regenerate' && <form className="security-inline-form" onSubmit={submitRegenerate}>
            <PasswordFormField label={t.currentPassword} hint={t.regenerateDetail} value={regeneratePassword} autoComplete="current-password" placeholder={t.passwordHint} onChange={setRegeneratePassword} />
            <TextInput label={t.code} inputMode="numeric" maxLength={32} value={regenerateCode} onChange={(event) => setRegenerateCode(event.target.value)} />
            <div className="security-form-actions"><Button type="button" variant="ghost" onClick={closePanel}>{t.cancel}</Button><Button type="submit" disabled={busy === 'regenerate'}>{workingLabel(t, busy, 'regenerate', t.regenerate)}</Button></div>
          </form>}
        </SecurityCard>

        <SecurityCard icon={<KeyRound />} title={t.changePassword} description={t.changePasswordDetail}>
          <form className="password-form" onSubmit={submitPassword}>
            <TextInput label={t.currentPassword} type="password" autoComplete="current-password" value={passwordForm.current} onChange={(event) => setPasswordForm({ ...passwordForm, current: event.target.value })} />
            <TextInput label={t.newPassword} type="password" autoComplete="new-password" placeholder={t.newPasswordHint} value={passwordForm.next} onChange={(event) => setPasswordForm({ ...passwordForm, next: event.target.value })} />
            <TextInput label={t.confirmPassword} type="password" autoComplete="new-password" value={passwordForm.confirm} onChange={(event) => setPasswordForm({ ...passwordForm, confirm: event.target.value })} />
            <Button type="submit" disabled={busy === 'password'}>{workingLabel(t, busy, 'password', t.savePassword)}</Button>
          </form>
        </SecurityCard>

        <SecurityCard icon={<Laptop />} title={t.sessions} description={t.sessionsDetail}>
          {loading ? <div className="loading" role="status" aria-live="polite"><LoaderCircle className="spin" size={22} /></div> : state.sessions.length ? <div className="sessions-list">
            {state.sessions.map((session) => <Session
              key={session.id}
              icon={session.kind === 'laptop' ? <Laptop /> : <Smartphone />}
              title={session.kind === 'laptop' ? t.chrome : t.safari}
              location={t[session.location]}
              meta={t[session.meta]}
              currentLabel={t.currentSession}
              current={session.current}
              revokeLabel={t.logout}
            />)}
          </div> : <p className="security-hint">{t.noSessions}</p>}
          <div className="signout-row"><Button variant="danger" icon={<LogOut size={16} />} onClick={() => setLogoutAllOpen(true)}>{t.signOutEverywhere}</Button></div>
        </SecurityCard>
      </div>
    </main>

    <ConfirmDialog
      open={logoutAllOpen}
      title={t.signOutEverywhereConfirm}
      confirmLabel={t.signOutEverywhere}
      cancelLabel={t.cancel}
      onCancel={() => setLogoutAllOpen(false)}
      onConfirm={() => void submitLogoutAll()}
    />
  </div>
}

function PasswordFormField({ label, hint, value, placeholder, autoComplete, onChange }: { label: string; hint?: string; value: string; placeholder: string; autoComplete: string; onChange: (value: string) => void }) {
  return <div className="academic-field"><span>{label}</span>{hint && <p className="security-hint">{hint}</p>}<input type="password" className="ds-input" value={value} placeholder={placeholder} autoComplete={autoComplete} onChange={(event) => onChange(event.target.value)} /></div>
}

function PasswordField({ label, value, placeholder, shown, onToggle, onChange, error, showLabel, hideLabel, autoComplete = 'current-password' }: { label: string; value: string; placeholder: string; shown: boolean; onToggle: () => void; onChange: (value: string) => void; error?: string; showLabel: string; hideLabel: string; autoComplete?: string }) {
  return <FormField label={label} error={error}><div className="password-input"><input type={shown ? 'text' : 'password'} value={value} placeholder={placeholder} autoComplete={autoComplete} onChange={(event) => onChange(event.target.value)} /><button type="button" aria-label={shown ? hideLabel : showLabel} onClick={onToggle}>{shown ? <EyeOff size={17} /> : <Eye size={17} />}</button></div></FormField>
}

function SecurityCard({ icon, title, description, action, children }: { icon: React.ReactNode; title: string; description: string; action?: React.ReactNode; children: React.ReactNode }) {
  return <section className="security-card"><header><span>{icon}</span><div><h2>{title}</h2><p>{description}</p></div>{action && <div className="card-status">{action}</div>}</header><div className="security-card-body">{children}</div></section>
}

function Session({ icon, title, location, meta, currentLabel, current = false, revokeLabel }: { icon: React.ReactNode; title: string; location: string; meta: string; currentLabel: string; current?: boolean; revokeLabel: string }) {
  return <div className="session-row"><span className="device-icon">{icon}</span><div><strong>{title}</strong><p>{location} · {meta}</p></div>{current ? <StatusBadge tone="success">{currentLabel}</StatusBadge> : <button aria-label={revokeLabel}><MoreVertical size={18} /></button>}</div>
}
