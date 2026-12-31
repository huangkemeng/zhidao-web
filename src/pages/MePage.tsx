import { useState } from 'react'
import type { FormEvent } from 'react'
import { api, ApiError } from '../lib/api'
import { formatYMD, localDateOfISO } from '../lib/date'
import { avatarTone } from '../lib/format'
import { navigate } from '../lib/router'
import { useApp } from '../state/AppContext'
import { ConfirmDialog } from '../components/ui'
import { LogoutIcon, MeIcon, TeamIcon, TodayIcon } from '../components/icons'

export function MePage() {
  const { user, goals, setUser, refreshAll, logout, toast } = useApp()
  const [nickname, setNickname] = useState(user?.nickname || '')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [logoutOpen, setLogoutOpen] = useState(false)

  if (!user) return null

  const allTasks = goals.flatMap((g) => g.tasks || [])
  const myPending = allTasks.filter((t) => t.assigneeId === user.id && t.status === 'pending').length
  const myShared = goals.filter((g) => g.creatorId === user.id && g.shared).length
  const trimmed = nickname.trim()
  const changed = trimmed !== user.nickname
  const joined = user.createdAt ? localDateOfISO(user.createdAt) : ''

  const saveNickname = async (e: FormEvent) => {
    e.preventDefault()
    if (trimmed.length < 2 || trimmed.length > 20) {
      setError('请输入 2-20 字的昵称')
      return
    }
    if (!changed) return
    setSaving(true)
    setError('')
    try {
      const res = await api.updateMe({ nickname: trimmed })
      setUser(res.user)
      setNickname(res.user.nickname)
      toast('昵称已更新')
      await refreshAll()
    } catch (err) {
      if (err instanceof ApiError) setError(err.message)
      else setError('保存失败，请重试')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="page me-page">
      <header className="page-head">
        <div>
          <p className="eyebrow">个人中心</p>
          <h1 className="page-title">我的</h1>
          <p className="page-sub">管理昵称与账号，查看自己的参与情况。</p>
        </div>
      </header>

      <div className="me-layout">
        <section className="profile-card">
          <div className="profile-top">
            <span className={`avatar avatar-xl tone-${avatarTone(user.nickname)}`}>
              {user.nickname.slice(0, 1)}
            </span>
            <div className="profile-text">
              <h2>{user.nickname}</h2>
              <p>{user.email}</p>
              {joined ? <small>注册于 {formatYMD(joined)}</small> : null}
            </div>
          </div>

          <form className="me-form" onSubmit={saveNickname} noValidate>
            <label className="field">
              <span className="field-label">昵称</span>
              <div className="input-with-btn">
                <input
                  className={`input ${error ? 'has-error' : ''}`}
                  value={nickname}
                  maxLength={30}
                  placeholder="2-20 个字"
                  onChange={(e) => setNickname(e.target.value)}
                  disabled={saving}
                />
                <button
                  type="submit"
                  className="btn btn-primary btn-sm input-side-action"
                  disabled={saving || !changed}
                >
                  {saving ? '保存中…' : '保存'}
                </button>
              </div>
              {error ? (
                <span className="field-error">{error}</span>
              ) : (
                <span className="field-hint">昵称会显示在团队成员、负责人和完成记录中。</span>
              )}
            </label>
          </form>

          <p className="profile-sync-note">
            账号与数据保存在云端，使用同一账号在任意设备登录即可同步。当前版本免费使用。
          </p>
        </section>

        <aside className="me-side">
          <section className="side-card">
            <h3>
              <MeIcon size={16} />
              我的参与
            </h3>
            <div className="side-stats me-stats">
              <div>
                <span>参与目标</span>
                <strong>{goals.length}</strong>
              </div>
              <div>
                <span>我负责的待完成</span>
                <strong>{myPending}</strong>
              </div>
              <div>
                <span>我创建的共享</span>
                <strong>{myShared}</strong>
              </div>
            </div>
            <div className="me-links">
              <button type="button" className="me-link" onClick={() => navigate('/today')}>
                <TodayIcon size={16} />
                今日
              </button>
              <button type="button" className="me-link" onClick={() => navigate('/team')}>
                <TeamIcon size={16} />
                团队
              </button>
            </div>
          </section>

          <section className="side-card account-card">
            <h3>账号操作</h3>
            <p className="side-hint">退出后会清除本机登录状态，需要重新登录才能继续同步数据。</p>
            <button
              type="button"
              className="btn btn-ghost btn-danger-text btn-block"
              onClick={() => setLogoutOpen(true)}
            >
              <LogoutIcon size={16} />
              退出登录
            </button>
          </section>
        </aside>
      </div>

      {logoutOpen ? (
        <ConfirmDialog
          title="退出登录？"
          message="退出后会清除本机登录状态，需要重新登录才能继续同步数据。云端数据不受影响。"
          confirmLabel="退出登录"
          danger
          onCancel={() => setLogoutOpen(false)}
          onConfirm={() => {
            setLogoutOpen(false)
            logout()
          }}
        />
      ) : null}
    </div>
  )
}
