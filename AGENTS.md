# zhidao-web 项目规范（AI 协作约定）

本文件约束在本仓库内编写代码的方式。目标：新增功能看起来像「本来就是这么写的」，不引入新范式。

新增/修改功能时按此顺序落地：**路由 → types → api → 页面/组件 → 样式 → 文案**。

## 1. 技术边界

- React 19 + TypeScript + Vite，样式为手写 CSS（`src/index.css` + `src/App.css`），状态用 Context，路由手写。
- 依赖只有 `react` / `react-dom`。**不要新增依赖**：不要装 react-router、redux/zustand、tailwind、css-modules、dayjs/date-fns、axios、lodash、UI 组件库。
- 图标自己写 SVG（[icons.tsx](src/components/icons.tsx)），不要引图标包。
- 类型检查开启 `verbatimModuleSyntax`、`erasableSyntaxOnly`、`noUnusedLocals/Parameters`：类型导入必须 `import type`，不要用 `enum`、参数装饰器这类非擦除语法，不要留未使用变量。
- 完成前必须通过：`npm run lint`（oxlint）与 `npm run build`（`tsc -b && vite build`）。

## 2. 目录职责（放在哪，写什么）

| 位置 | 职责 |
| --- | --- |
| `src/lib/types.ts` | 所有后端 DTO 与请求体类型，字段与后端 JSON 一一对应（camelCase） |
| `src/lib/api.ts` | 唯一的 HTTP 出口：`request<T>()` + `api` 对象 |
| `src/lib/date.ts` | 日期字符串解析、加减、格式化（`formatMD` / `formatYMDTime` / `relativeDue` …） |
| `src/lib/format.ts` | 业务展示与排序：象限、循环描述、`sortTasks`、`avatarTone`、`goalAccent` |
| `src/lib/router.ts` | 路由解析与跳转（`parseRoute` / `navigate` / `useLocation`） |
| `src/state/AppContext.tsx` | 全局会话与共享数据：`user`、`goals`、`dataVersion`、toast |
| `src/components/` | 跨页复用组件；弹层表单（`GoalForms`、`TaskDrawer`、`MemberModal`）也放这里 |
| `src/pages/` | 一个路由一个页面文件，导出 `XxxPage` |
| `src/App.tsx` | 路由表 + 登录守卫 + 全局壳与 Toast |
| `src/App.css` | 页面级样式，按 `/* ========== 页面名 ========== */` 分段 |
| `src/index.css` | 设计变量与通用基础件（按钮、表单、徽标、弹层、事项行、外壳） |
| `worker/index.js` | Workers 部署入口：托管静态资源并把环境变量 `VITE_API_BASE_URL` 注入页面运行时配置 |

判断标准：**只有一处用**就写在页面内（同文件私有子组件）；**两处以上**才提到 `components/`；**纯数据/格式化逻辑**一律进 `lib/`，不要写在 JSX 里。

## 3. 命名与文件约定

- 文件与导出：组件 PascalCase（`TaskRow.tsx` → `export function TaskRow`）；页面 `XxxPage`；`lib` 用具名导出小驼峰函数。
- 只有 `App.tsx` 用默认导出，其余全部具名导出（`react/only-export-components` 会告警）。
- Props：`interface XxxProps`；布尔入参用 `isXxx` / `showXxx` / `defaultXxx`；回调 `onXxx`；页面组件在需要路由时用 `{ route }: { route: RouteInfo }`。
- 事件处理函数：提交/动作 `submit`、`doXxx`（真正的异步动作）、`handleXxx`（先判断再决定是否弹确认）。
- 错误状态统一两个变量：字段错误 `errors: Record<string, string>`，整体错误 `formError`/`error: string`；提交中统一 `busy` / `saving` / `loading`。
- 导入顺序（照现有文件）：`react` hooks → `import type`（react 类型）→ `lib/api` → `lib/date` → `lib/format` → `lib/router` → `lib/types` → `state` → `components/*` → `components/icons` 最后。

## 4. 页面骨架（照抄这个形状）

```tsx
export function XxxPage({ route }: { route: RouteInfo }) {
  const { goals, dataVersion, refreshAll, toast, notifyError } = useApp()
  const [data, setData] = useState<XxxResp | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError('')
    api
      .xxx()
      .then((res) => {
        if (!cancelled) setData(res)
      })
      .catch((err) => {
        if (cancelled) return
        if (err instanceof ApiError && err.status === 401) return
        setError(err instanceof Error ? err.message : '加载失败')
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [dataVersion])

  return (
    <div className="page xxx-page">
      <header className="page-head">
        <div>
          <p className="eyebrow">四字标签</p>
          <h1 className="page-title">页面名</h1>
          <p className="page-sub">一句话说明这个页面帮用户做成什么。</p>
        </div>
        <div className="page-head-actions">{/* 视图切换 / 主按钮 */}</div>
      </header>
      {/* error && !data → .error-block；loading && !data → <Spinner/>；否则渲染内容 */}
    </div>
  )
}
```

渲染三分支固定顺序：`error && !data` → `loading && !data` → 内容；内容为空时用 `<EmptyState>` 并给一个主按钮。401 一律静默返回，由全局处理。

## 5. 数据与刷新规则

- **所有请求**通过 `api.ts` 的 `request<T>()`；新接口先加 `types.ts` 类型，再加 `api` 方法，最后在页面调用。组件里不允许直接 `fetch`。
- 正确返回直接是后端 JSON（无 `data` 包装）；错误抛 `ApiError(status, code, message)`；401 由 `request` 清 token 并派发 `zhidao:unauthorized`，页面不要再提示。
- 全局共享数据（`goals`）从 `useApp()` 读；页面自有的列表数据（today/calendar/team/单个 goal）由页面自己 `useState` 持有。
- **任何写操作成功后**：`await refreshAll()`（内部刷新 goals 并 `dataVersion + 1`），再 `toast('已完成' / '已保存' / '已删除')`；写操作失败 `notifyError(err)`。
- 完成事项的提示语气固定：

```ts
const res = await api.completeTask(task.id)
if (task.isRecurring) {
  if (res.task.status === 'ended') toast('已完成，该循环已结束')
  else toast(`已完成本期，下一期 ${formatMD(res.task.dueDate)}`)
} else {
  toast('已完成')
}
```

## 6. 路由与 URL 状态

- 不用路由库：`navigate(to, replace?)`、`parseRoute(location)`、`useLocation()`；新增页面要同时改 [router.ts](src/lib/router.ts) 的 `RouteInfo.name` 联合类型、`parseRoute`，以及 [App.tsx](src/App.tsx) 的 `renderAuthed` 分支（都包在 `<Shell route={route}>` 里）。
- **需要刷新/分享后仍保留的视图状态放 query**：`?view=board|quadrant`、`?scope=mine|all`、`?new=goal`；切换用 `navigate(path, true)`（replace）。弹层开合、折叠状态用 `useState`。
- 页面内读取：`route.query.get('view')`，并封装 `viewOf(route)` / `pathOf(view)` 这种纯函数做映射。

## 7. 弹层与表单

- 只用 [ui.tsx](src/components/ui.tsx) 的 `Modal` / `Drawer` / `ConfirmDialog` / `EmptyState` / `Spinner`，不要自己写遮罩层。
- 弹层组件 props 固定：`{ mode: 'create' | 'edit', 实体?: X, onClose, onSaved }` 或 `onChanged`。创建/编辑共用一个组件，靠 `mode` 区分标题、接口与按钮文案。
- 表单结构（含所有 className）：

```tsx
<Drawer title={<span className="overlay-title-row"><span className="level-badge level-stage">阶段</span>新建阶段</span>} subtitle={`属于：${goal.title}`} onClose={onClose} size="md">
  <form className="form" onSubmit={submit} noValidate>
    {formError ? <div className="form-error">{formError}</div> : null}
    <label className="field">
      <span className="field-label">标题 <em>*</em></span>
      <input className={`input ${errors.title ? 'has-error' : ''}`} value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
      {errors.title ? <span className="field-error">{errors.title}</span> : null}
      <span className="field-hint">为什么这么填。</span>
    </label>
    <div className="form-actions">
      <button type="button" className="btn btn-ghost" onClick={onClose} disabled={busy}>取消</button>
      <button type="submit" className="btn btn-primary" disabled={busy}>{busy ? '保存中…' : '创建阶段'}</button>
    </div>
  </form>
</Drawer>
```

- 校验流程：`submit` 里先收集 `const errs: Record<string, string> = {}`，`setErrors(errs)`，非空直接 `return`；再 `setBusy(true)`、`setFormError('')`、请求；`catch` 里 `err instanceof ApiError ? setFormError(err.message) : setFormError('保存失败，请重试')`；`finally` 复位 `busy`。
- 现有长度约束保持一致：目标标题 1–50 / 描述 500；阶段标题 1–40 / 描述 300；事项标题 1–80 / 描述 300；昵称 2–20。日期比较用字符串比较，不要造 `Date` 比大小。
- 破坏性操作（删除、退出、带着未完成事项完成目标）必须走 `ConfirmDialog`，`danger` 置真。

## 8. 样式规范

- 只用 `var(--ink)` / `var(--purple)` / `var(--card)` / `var(--shadow)` / `var(--radius)` 等 `:root` 变量，**不写新的十六进制颜色**；新颜色先加变量。
- className 风格：块名 `task-row`、元素 `task-meta`、状态 `is-done` / `has-error` / `is-active`、修饰 `btn-primary` / `level-goal` / `avatar-sm` / `tone-3`。禁止内联 `style`（进度条宽度这类计算值除外）。
- 通用件（按钮、表单、徽标、弹层、空态、事项行、外壳）写 `index.css` 对应 `/* ---------- xxx ---------- */` 段；页面专属样式写 `App.css` 对应 `/* ========== xxx ========== */` 段，并顺带在「响应式页面」段补断点。
- 断点：外壳 960 / 767 / 520，页面 1100 / 860 / 640（`max-width`）。新页面至少在 860 与 640 下检查。
- 视觉语言固定：1.5px 黑色描边、硬阴影（`--shadow-sm`）、纸色背景、serif 字体用于标题/数字、圆角 10–13px。

## 9. 文案与可访问性

- 全部界面文案使用简体中文，第二人称、说明「为什么」而非只写「填标题」；空状态必须给出下一步动作。
- 后端返回的 `message` 直接透出，不要再造一套错误文案。
- 可交互图标按钮必须有 `aria-label`（可再加 `title`）；仅图标的导航/切换用 `aria-current` / `aria-pressed`；列表项内嵌套按钮要 `e.stopPropagation()`。
- 新增图标：在 [icons.tsx](src/components/icons.tsx) 用 `Base` 包裹 24×24 stroke 路径，导出 `XxxIcon`，页面按 `size` 使用。

## 10. 领域模型约定

- 三层结构：**目标 Goal → 阶段 Stage → 事项 TaskItem**；事项可只挂目标（`stageId` 为空）或独立（`goalId` 为空，文案为「独立事项」）。
- 状态：`active | completed`（目标/阶段）、`pending | done | ended`（事项）；`completed`、`overdue` 是后端派生字段，不要在前端重算覆盖。
- 象限由 `important` / `urgent` 推导，统一用 `quadrantOf` / `quadrantOfTask`，不要手写 `q1..q4` 判断。
- 日期一律用字符串 `YYYY-MM-DD` 或 `YYYY-MM-DDTHH:MM`；展示用 `date.ts` 的格式化函数；循环事项展示用 `occurDate`，描述用 `describeRecurrence`。
- 时间格式差异要分清：业务时间（可空的 `startDate`/`dueDate`）用 `datePart`/`joinDateTime`；后端时间戳（`createdAt`/`completedAt`，RFC3339）用 `localDateOfISO`/`formatDateTimeShort`。

## 11. 已知取舍（不要顺手重构）

- `toggleTask` 在今日/目标/目标详情/团队四处重复：这是既有现状，新增页面沿用同一段逻辑即可，不要为此大改；确实需要第五份时再提到 `AppContext`。
- 页面数据各自加载、靠 `dataVersion` 失效刷新，不是缓存方案；不要引入 SWR/React Query 改造。
- `App.css` 与 `index.css` 有少量重复样式，保持现状，新代码按第 8 节分段添加，不要做全局 CSS 大扫除。

## 12. 提交前自检

1. 新接口先有 `types.ts` 类型，再有 `api.ts` 方法，组件里没有裸 `fetch`。
2. 写操作后 `await refreshAll()` + `toast`；失败走 `notifyError` 或 `formError`。
3. 弹层用 `ui.tsx` 组件，表单 class 与第 7 节一致，按钮有 `busy` 态。
4. 没有新增依赖、没有内联颜色、没有 `any`、没有未使用变量。
5. 新增页面已接入 `router.ts` + `App.tsx` + `App.css` 分段 + 响应式。
6. `npm run lint` 与 `npm run build` 均通过。
