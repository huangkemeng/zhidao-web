import { useEffect } from 'react'
import type { ReactNode } from 'react'
import { DISPLAY_STATUS_LABEL, OVERDUE_STATE_LABEL } from '../lib/format'
import type { DisplayStatus, OverdueState } from '../lib/format'
import { useApp } from '../state/AppContext'
import { CheckSquareIcon, CloseIcon, DiamondIcon, FlagIcon } from './icons'

export function LevelBadge({ kind }: { kind: 'goal' | 'stage' | 'task' }) {
  if (kind === 'goal') {
    return (
      <span className="level-badge level-goal">
        <FlagIcon size={13} />
        目标
      </span>
    )
  }
  if (kind === 'stage') {
    return (
      <span className="level-badge level-stage">
        <DiamondIcon size={12} />
        阶段
      </span>
    )
  }
  return (
    <span className="level-badge level-task">
      <CheckSquareIcon size={12} />
      事项
    </span>
  )
}

/**
 * 目标 / 阶段 / 事项通用的状态标识：一个不抢眼的小圆点 + 状态文字，
 * 靠状态色区分待跟进、进行中、已完成。
 */
export function StatusDot({ status }: { status: DisplayStatus }) {
  return (
    <span className={`status-dot status-dot-${status}`} title={DISPLAY_STATUS_LABEL[status]}>
      <i className="status-dot-mark" aria-hidden="true" />
      <span>{DISPLAY_STATUS_LABEL[status]}</span>
    </span>
  )
}

/**
 * 时间维度标识，与完成状态分开显示：逾期（黄）、严重逾期（红）。
 * state 为 null 表示没有设置时间；正常状态不打标，保持界面安静。
 */
export function OverdueTag({ state }: { state: OverdueState | null }) {
  if (!state || state === 'normal') return null
  return (
    <span className={`overdue-tag overdue-tag-${state}`} title={`时间状态：${OVERDUE_STATE_LABEL[state]}`}>
      <i className="overdue-tag-mark" aria-hidden="true" />
      <span>{OVERDUE_STATE_LABEL[state]}</span>
    </span>
  )
}

interface OverlayProps {
  title: ReactNode
  subtitle?: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  size?: 'sm' | 'md' | 'lg'
  variant?: 'modal' | 'drawer'
}

function Overlay({ title, subtitle, onClose, children, footer, size = 'md', variant = 'modal' }: OverlayProps) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [onClose])

  const panelClass = variant === 'drawer' ? `drawer-panel drawer-${size}` : `modal-panel modal-${size}`
  return (
    <div className={`overlay overlay-${variant}`} role="dialog" aria-modal="true">
      <div className="overlay-backdrop" onClick={onClose} />
      <div className={panelClass}>
        <header className="overlay-head">
          <div>
            <h2 className="overlay-title">{title}</h2>
            {subtitle ? <p className="overlay-subtitle">{subtitle}</p> : null}
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="关闭">
            <CloseIcon size={18} />
          </button>
        </header>
        <div className="overlay-body">{children}</div>
        {footer ? <footer className="overlay-foot">{footer}</footer> : null}
      </div>
    </div>
  )
}

export function Modal(props: Omit<OverlayProps, 'variant'>) {
  return <Overlay {...props} variant="modal" />
}

export function Drawer(props: Omit<OverlayProps, 'variant'>) {
  return <Overlay {...props} variant="drawer" />
}

interface ConfirmDialogProps {
  title: string
  message: ReactNode
  confirmLabel?: string
  cancelLabel?: string
  danger?: boolean
  busy?: boolean
  onConfirm: () => void
  onCancel: () => void
  children?: ReactNode
}

export function ConfirmDialog({
  title,
  message,
  confirmLabel = '确认',
  cancelLabel = '取消',
  danger = false,
  busy = false,
  onConfirm,
  onCancel,
  children,
}: ConfirmDialogProps) {
  return (
    <Modal
      title={title}
      onClose={onCancel}
      size="sm"
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onCancel} disabled={busy}>
            {cancelLabel}
          </button>
          <button
            type="button"
            className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`}
            onClick={onConfirm}
            disabled={busy}
          >
            {busy ? '处理中…' : confirmLabel}
          </button>
        </>
      }
    >
      <div className="confirm-message">{message}</div>
      {children}
    </Modal>
  )
}

export function EmptyState({
  title,
  description,
  children,
}: {
  title: string
  description?: string
  children?: ReactNode
}) {
  return (
    <div className="empty-state">
      <div className="empty-mark" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
      <h3>{title}</h3>
      {description ? <p>{description}</p> : null}
      {children ? <div className="empty-actions">{children}</div> : null}
    </div>
  )
}

export function Spinner({ label = '加载中…' }: { label?: string }) {
  return (
    <div className="loading-block">
      <span className="spinner" aria-hidden="true" />
      <span>{label}</span>
    </div>
  )
}

export function ToastStack() {
  const { toasts, dismissToast } = useApp()
  if (!toasts.length) return null
  return (
    <div className="toast-stack" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast toast-${t.kind}`}>
          <span>{t.message}</span>
          <button type="button" className="toast-close" onClick={() => dismissToast(t.id)} aria-label="关闭提示">
            <CloseIcon size={14} />
          </button>
        </div>
      ))}
    </div>
  )
}
