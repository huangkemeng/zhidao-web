import { useState } from 'react'
import type { FormEvent } from 'react'
import { api, ApiError } from '../lib/api'
import { avatarTone } from '../lib/format'
import type { Goal, User } from '../lib/types'
import { useApp } from '../state/AppContext'
import { Modal } from './ui'

interface MemberModalProps {
  goal: Goal
  onClose: () => void
  onChanged: () => void | Promise<void>
}

export function MemberModal({ goal, onClose, onChanged }: MemberModalProps) {
  const { user, toast } = useApp()
  const isCreator = Boolean(user && user.id === goal.creatorId)
  const members = goal.members || []
  const [email, setEmail] = useState('')
  const [addError, setAddError] = useState('')
  const [adding, setAdding] = useState(false)
  const [removeTarget, setRemoveTarget] = useState<User | null>(null)
  const [transferTo, setTransferTo] = useState('')
  const [removeError, setRemoveError] = useState('')
  const [removing, setRemoving] = useState(false)

  const pendingOf = (memberId: string) =>
    goal.tasks.filter(
      (t) => t.assigneeId === memberId && (t.status === 'pending' || t.status === 'doing'),
    ).length

  const addMember = async (e: FormEvent) => {
    e.preventDefault()
    const value = email.trim()
    if (!value || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      setAddError('请输入正确的邮箱地址')
      return
    }
    setAdding(true)
    setAddError('')
    try {
      const res = await api.addMember(goal.id, value)
      toast(`已添加成员 ${res.user.nickname}`)
      setEmail('')
      await onChanged()
    } catch (err) {
      if (err instanceof ApiError) setAddError(err.message)
      else setAddError('添加失败，请重试')
    } finally {
      setAdding(false)
    }
  }

  const beginRemove = (member: User) => {
    setRemoveError('')
    setRemoveTarget(member)
    const others = members.filter((m) => m.id !== member.id)
    setTransferTo(others[0]?.id || '')
  }

  const confirmRemove = async () => {
    if (!removeTarget) return
    const pending = pendingOf(removeTarget.id)
    if (pending > 0 && !transferTo) {
      setRemoveError('请选择未完成事项的接收人')
      return
    }
    setRemoving(true)
    setRemoveError('')
    try {
      const res = await api.removeMember(goal.id, removeTarget.id, pending > 0 ? transferTo : undefined)
      toast(res.message || '已移除成员')
      setRemoveTarget(null)
      await onChanged()
    } catch (err) {
      if (err instanceof ApiError) setRemoveError(err.message)
      else setRemoveError('移除失败，请重试')
    } finally {
      setRemoving(false)
    }
  }

  const transferOptions = removeTarget
    ? members.filter((m) => m.id !== removeTarget.id)
    : []

  return (
    <Modal
      title="共享成员"
      subtitle={`「${goal.title}」· 成员可查看与编辑目标下的阶段和所有事项`}
      onClose={onClose}
      size="md"
    >
      <div className="member-modal">
        {!isCreator ? (
          <div className="form-note">仅目标创建者可以添加或移除成员，你可以查看当前成员。</div>
        ) : (
          <form className="member-add-form" onSubmit={addMember} noValidate>
            <label className="field">
              <span className="field-label">通过邮箱添加成员</span>
              <div className="input-with-btn">
                <input
                  type="email"
                  className={`input ${addError ? 'has-error' : ''}`}
                  value={email}
                  placeholder="输入对方注册知到的邮箱"
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={adding}
                />
                <button type="submit" className="btn btn-primary btn-sm input-side-action" disabled={adding}>
                  {adding ? '添加中…' : '添加'}
                </button>
              </div>
              {addError ? <span className="field-error">{addError}</span> : null}
            </label>
          </form>
        )}

        <ul className="member-list">
          {members.map((m) => {
            const pending = pendingOf(m.id)
            const isOwner = m.id === goal.creatorId
            const isSelf = user?.id === m.id
            return (
              <li key={m.id} className="member-row">
                <span className={`avatar tone-${avatarTone(m.nickname)}`}>{m.nickname.slice(0, 1)}</span>
                <div className="member-info">
                  <strong>
                    {m.nickname}
                    {isSelf ? <em>（我）</em> : null}
                  </strong>
                  <small>{m.email}</small>
                </div>
                <div className="member-tags">
                  {isOwner ? <span className="status-tag status-owner">创建者</span> : null}
                  {pending > 0 ? <span className="meta-chip">待完成 {pending}</span> : null}
                </div>
                {isCreator && !isOwner ? (
                  <button
                    type="button"
                    className="btn btn-ghost btn-sm btn-danger-text"
                    onClick={() => beginRemove(m)}
                  >
                    移除
                  </button>
                ) : null}
              </li>
            )
          })}
        </ul>

        {removeTarget ? (
          <div className="remove-panel">
            <h3>移除成员：{removeTarget.nickname}</h3>
            {pendingOf(removeTarget.id) > 0 ? (
              <>
                <p>
                  该成员在这个目标下有 <strong>{pendingOf(removeTarget.id)}</strong> 个未完成的事项，移除前需要先转移给其他成员：
                </p>
                <label className="field">
                  <span className="field-label">转移给</span>
                  <select
                    className="input select"
                    value={transferTo}
                    onChange={(e) => setTransferTo(e.target.value)}
                    disabled={removing}
                  >
                    {transferOptions.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.nickname}
                      </option>
                    ))}
                  </select>
                </label>
              </>
            ) : (
              <p>移除后，该成员将无法再查看这个目标，确定要移除吗？</p>
            )}
            {removeError ? <div className="form-error">{removeError}</div> : null}
            <div className="form-actions">
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => setRemoveTarget(null)}
                disabled={removing}
              >
                取消
              </button>
              <button type="button" className="btn btn-danger" onClick={() => void confirmRemove()} disabled={removing}>
                {removing ? '处理中…' : '确认移除'}
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </Modal>
  )
}
