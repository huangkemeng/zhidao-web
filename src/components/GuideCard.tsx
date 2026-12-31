import { useState } from 'react'
import { navigate } from '../lib/router'
import { useApp } from '../state/AppContext'
import { CheckSquareIcon, CloseIcon, DiamondIcon, FlagIcon } from './icons'

export function GuideCard() {
  const { user, goals } = useApp()
  const storageKey = `zhidao_guide_dismissed_${user?.id || 'guest'}`
  const [dismissed, setDismissed] = useState(() => {
    try {
      return localStorage.getItem(storageKey) === '1'
    } catch {
      return false
    }
  })

  if (dismissed) return null

  const dismiss = () => {
    try {
      localStorage.setItem(storageKey, '1')
    } catch {
      // 忽略本地存储不可用的情况
    }
    setDismissed(true)
  }

  return (
    <section className="guide-card" aria-label="使用引导">
      <div className="guide-head">
        <div>
          <p className="guide-kicker">使用方法</p>
          <h2 className="guide-title">事项服务于目标，三步把想法落到今天</h2>
        </div>
        <button
          type="button"
          className="icon-btn"
          onClick={dismiss}
          aria-label="收起使用引导"
          title="收起使用引导"
        >
          <CloseIcon size={16} />
        </button>
      </div>
      <ol className="guide-steps">
        <li>
          <span className="level-badge level-goal">
            <FlagIcon size={13} />
            目标
          </span>
          <strong>想长期达成的结果</strong>
          <p>写清楚最终想成为什么样，例如「能熟练使用英语交流」。</p>
        </li>
        <li>
          <span className="level-badge level-stage">
            <DiamondIcon size={13} />
            阶段
          </span>
          <strong>通往目标的关键一步</strong>
          <p>例如「考四级」「考六级」，让目标有清晰的路线。</p>
        </li>
        <li>
          <span className="level-badge level-task">
            <CheckSquareIcon size={13} />
            事项
          </span>
          <strong>某一天能完成的具体事</strong>
          <p>
            例如「学习从句」。与目标相关的事项请关联到目标或阶段，完成它才能推动目标前进；临时杂事可建为独立事项。
          </p>
        </li>
      </ol>
      <div className="guide-actions">
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => navigate(goals.length ? '/goals' : '/goals?new=goal')}
        >
          {goals.length ? '查看我的目标' : '创建第一个目标'}
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={dismiss}>
          知道了
        </button>
      </div>
    </section>
  )
}
