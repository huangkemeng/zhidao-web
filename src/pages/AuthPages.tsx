import { useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import { ApiError } from '../lib/api'
import { navigate } from '../lib/router'
import { useApp } from '../state/AppContext'
import { LogoMark } from '../components/icons'

function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="auth-page">
      <aside className="auth-brand">
        <div className="auth-brand-top">
          <LogoMark size={40} />
          <div>
            <div className="brand-name">知到</div>
            <div className="brand-sub">ZHIDAO</div>
          </div>
        </div>

        <div className="auth-brand-copy">
          <p className="eyebrow">目标 · 阶段 · 事项</p>
          <p className="auth-slogan">知所向，从容到</p>
          <h1>
            把目标拆成阶段，
            <br />
            把阶段落成<span className="hl">今天的事项</span>。
          </h1>
          <p className="auth-lead">
            目标是你想达成的结果，阶段是通往它的必经之路，事项是每天能打勾的一步。事项服务于目标，层级一眼分明，循环自动推进，团队一起推进同一个目标。
          </p>
        </div>

        <div className="auth-sample" aria-hidden="true">
          <div className="sample-row sample-goal">
            <span className="level-badge level-goal">目标</span>
            <span className="sample-text">能熟练使用英语交流</span>
          </div>
          <div className="sample-row sample-stage">
            <span className="level-badge level-stage">阶段</span>
            <span className="sample-text">考四级</span>
          </div>
          <div className="sample-row sample-task">
            <span className="sample-check" />
            <span className="level-badge level-task">事项</span>
            <span className="sample-text">学习从句</span>
            <span className="sample-repeat">↻ 每天</span>
          </div>
        </div>

        <div className="auth-brand-foot">纸质计划本 · 云端同步 · 免费使用</div>
      </aside>

      <main className="auth-panel">{children}</main>
    </div>
  )
}

function emailError(email: string): string {
  const v = email.trim()
  if (!v) return '请输入邮箱'
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return '请输入正确的邮箱地址'
  return ''
}

export function LoginPage() {
  const { login, toast } = useApp()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [errors, setErrors] = useState<{ email?: string; password?: string }>({})
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const errs: { email?: string; password?: string } = {}
    const ee = emailError(email)
    if (ee) errs.email = ee
    if (!password) errs.password = '请输入密码'
    setErrors(errs)
    if (Object.keys(errs).length) return
    setBusy(true)
    setFormError('')
    try {
      await login(email.trim(), password)
      toast('登录成功，欢迎回来')
      navigate('/today', true)
    } catch (err) {
      if (err instanceof ApiError) setFormError(err.message)
      else setFormError('登录失败，请稍后重试')
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthShell>
      <form className="auth-card" onSubmit={submit} noValidate>
        <p className="eyebrow">欢迎回来</p>
        <h2 className="auth-title">登录知到</h2>
        <p className="auth-desc">继续推进你的目标与今天的事项。</p>

        {formError ? (
          <div className="form-error" role="alert">
            {formError}
          </div>
        ) : null}

        <label className="field">
          <span className="field-label">邮箱</span>
          <input
            type="email"
            className={`input ${errors.email ? 'has-error' : ''}`}
            value={email}
            autoComplete="email"
            placeholder="you@example.com"
            autoFocus
            onChange={(e) => setEmail(e.target.value)}
          />
          {errors.email ? <span className="field-error">{errors.email}</span> : null}
        </label>

        <label className="field">
          <span className="field-label">密码</span>
          <div className="input-with-btn">
            <input
              type={showPw ? 'text' : 'password'}
              className={`input ${errors.password ? 'has-error' : ''}`}
              value={password}
              autoComplete="current-password"
              placeholder="输入密码"
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              className="input-side-btn"
              onClick={() => setShowPw((v) => !v)}
              tabIndex={-1}
            >
              {showPw ? '隐藏' : '显示'}
            </button>
          </div>
          {errors.password ? <span className="field-error">{errors.password}</span> : null}
        </label>

        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
          {busy ? '登录中…' : '登录'}
        </button>

        <p className="auth-switch">
          还没有账号？
          <button type="button" className="link-btn" onClick={() => navigate('/register')}>
            注册新账号
          </button>
        </p>
      </form>
    </AuthShell>
  )
}

export function RegisterPage() {
  const { register, toast } = useApp()
  const [nickname, setNickname] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPw, setShowPw] = useState(false)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [formError, setFormError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    const errs: Record<string, string> = {}
    const nick = nickname.trim()
    if (nick.length < 2 || nick.length > 20) errs.nickname = '请输入 2-20 字的昵称'
    const ee = emailError(email)
    if (ee) errs.email = ee
    if (password.length < 8 || password.length > 32) {
      errs.password = '密码需为 8-32 位，且同时包含字母和数字'
    } else if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      errs.password = '密码需为 8-32 位，且同时包含字母和数字'
    }
    if (confirm !== password) errs.confirm = '两次输入的密码不一致'
    setErrors(errs)
    if (Object.keys(errs).length) return
    setBusy(true)
    setFormError('')
    try {
      await register(nick, email.trim(), password)
      toast('注册成功，开始规划吧')
      navigate('/today', true)
    } catch (err) {
      if (err instanceof ApiError) setFormError(err.message)
      else setFormError('注册失败，请稍后重试')
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthShell>
      <form className="auth-card" onSubmit={submit} noValidate>
        <p className="eyebrow">开始使用</p>
        <h2 className="auth-title">注册知到</h2>
        <p className="auth-desc">免费使用，数据保存在云端，多端同步。</p>

        {formError ? (
          <div className="form-error" role="alert">
            {formError}
          </div>
        ) : null}

        <label className="field">
          <span className="field-label">昵称</span>
          <input
            className={`input ${errors.nickname ? 'has-error' : ''}`}
            value={nickname}
            maxLength={30}
            autoComplete="nickname"
            placeholder="2-20 个字，团队里显示这个名字"
            autoFocus
            onChange={(e) => setNickname(e.target.value)}
          />
          {errors.nickname ? <span className="field-error">{errors.nickname}</span> : null}
        </label>

        <label className="field">
          <span className="field-label">邮箱</span>
          <input
            type="email"
            className={`input ${errors.email ? 'has-error' : ''}`}
            value={email}
            autoComplete="email"
            placeholder="you@example.com"
            onChange={(e) => setEmail(e.target.value)}
          />
          {errors.email ? <span className="field-error">{errors.email}</span> : null}
        </label>

        <label className="field">
          <span className="field-label">密码</span>
          <div className="input-with-btn">
            <input
              type={showPw ? 'text' : 'password'}
              className={`input ${errors.password ? 'has-error' : ''}`}
              value={password}
              autoComplete="new-password"
              placeholder="8-32 位，同时包含字母和数字"
              onChange={(e) => setPassword(e.target.value)}
            />
            <button
              type="button"
              className="input-side-btn"
              onClick={() => setShowPw((v) => !v)}
              tabIndex={-1}
            >
              {showPw ? '隐藏' : '显示'}
            </button>
          </div>
          {errors.password ? <span className="field-error">{errors.password}</span> : null}
        </label>

        <label className="field">
          <span className="field-label">确认密码</span>
          <input
            type={showPw ? 'text' : 'password'}
            className={`input ${errors.confirm ? 'has-error' : ''}`}
            value={confirm}
            autoComplete="new-password"
            placeholder="再输入一次密码"
            onChange={(e) => setConfirm(e.target.value)}
          />
          {errors.confirm ? <span className="field-error">{errors.confirm}</span> : null}
        </label>

        <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
          {busy ? '注册中…' : '注册并开始'}
        </button>

        <p className="auth-switch">
          已经有账号？
          <button type="button" className="link-btn" onClick={() => navigate('/login')}>
            返回登录
          </button>
        </p>
      </form>
    </AuthShell>
  )
}
