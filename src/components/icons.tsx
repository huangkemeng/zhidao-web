import type { ReactNode, SVGProps } from 'react'

type IconProps = SVGProps<SVGSVGElement> & { size?: number }

function Base({ size = 20, children, ...rest }: IconProps & { children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...rest}
    >
      {children}
    </svg>
  )
}

export const FlagIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M5 21V4" />
    <path d="M5 4h11l-2 4 2 4H5" />
  </Base>
)

export const DiamondIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M12 3l9 9-9 9-9-9 9-9z" />
  </Base>
)

export const CheckSquareIcon = (p: IconProps) => (
  <Base {...p}>
    <rect x="3.5" y="3.5" width="17" height="17" rx="3.5" />
    <path d="M8 12.2l2.7 2.7L16.2 9" />
  </Base>
)

export const TodayIcon = (p: IconProps) => (
  <Base {...p}>
    <rect x="3.5" y="5" width="17" height="15.5" rx="3" />
    <path d="M3.5 10h17M8 3v4M16 3v4" />
    <path d="M8 14.5h3" />
  </Base>
)

export const GoalsIcon = (p: IconProps) => (
  <Base {...p}>
    <rect x="3.5" y="3.5" width="7" height="7" rx="1.6" />
    <rect x="13.5" y="3.5" width="7" height="7" rx="1.6" />
    <rect x="3.5" y="13.5" width="7" height="7" rx="1.6" />
    <rect x="13.5" y="13.5" width="7" height="7" rx="1.6" />
  </Base>
)

export const CalendarIcon = (p: IconProps) => (
  <Base {...p}>
    <rect x="3.5" y="5" width="17" height="15.5" rx="3" />
    <path d="M3.5 10h17M8 3v4M16 3v4" />
    <path d="M8 14h.01M12 14h.01M16 14h.01M8 17.5h.01M12 17.5h.01" />
  </Base>
)

export const TeamIcon = (p: IconProps) => (
  <Base {...p}>
    <circle cx="9" cy="8" r="3.2" />
    <path d="M3.5 20c.4-3.4 2.6-5.4 5.5-5.4s5.1 2 5.5 5.4" />
    <circle cx="17" cy="9" r="2.4" />
    <path d="M16.2 14.8c2.4.2 3.9 1.9 4.3 4.7" />
  </Base>
)

export const MeIcon = (p: IconProps) => (
  <Base {...p}>
    <circle cx="12" cy="8" r="4" />
    <path d="M4.5 20.5c.6-3.8 3.6-6 7.5-6s6.9 2.2 7.5 6" />
  </Base>
)

export const PlusIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M12 5v14M5 12h14" />
  </Base>
)

export const RepeatIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M4 11.5A7.5 7.5 0 0 1 17.8 7L20 9.2" />
    <path d="M20 4.5v4.7h-4.7" />
    <path d="M20 12.5A7.5 7.5 0 0 1 6.2 17L4 14.8" />
    <path d="M4 19.5v-4.7h4.7" />
  </Base>
)

/* 回顾：合上的本子 + 一道回看的折角 */
export const ReviewIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M4.5 5.5A2 2 0 0 1 6.5 3.5H19.5V17.5H6.5A2 2 0 0 0 4.5 19.5z" />
    <path d="M4.5 19.5A2 2 0 0 0 6.5 21.5H19.5v-4" />
    <path d="M9 8.5h7M9 12h4.5" />
  </Base>
)

export const ChevronLeftIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M14.5 5.5L8 12l6.5 6.5" />
  </Base>
)

export const ChevronRightIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M9.5 5.5L16 12l-6.5 6.5" />
  </Base>
)

export const ChevronDownIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M5.5 9L12 15.5 18.5 9" />
  </Base>
)

export const ChevronUpIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M5.5 15L12 8.5 18.5 15" />
  </Base>
)

export const CloseIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M6 6l12 12M18 6L6 18" />
  </Base>
)

export const TrashIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M4 7h16M9 7V4.5h6V7M6.5 7l1 13h9l1-13" />
    <path d="M10 11v5.5M14 11v5.5" />
  </Base>
)

export const EditIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M4 20h4.2L19.5 8.7a2.1 2.1 0 0 0-3-3L5.2 17" />
    <path d="M13.8 6.2l3 3" />
  </Base>
)

export const CheckIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M5 12.5l4.2 4.2L19 7" />
  </Base>
)

export const UserPlusIcon = (p: IconProps) => (
  <Base {...p}>
    <circle cx="9" cy="8" r="3.5" />
    <path d="M2.8 20c.5-3.4 2.8-5.3 6.2-5.3 1.3 0 2.5.3 3.5.9" />
    <path d="M18 13.5v6M15 16.5h6" />
  </Base>
)

export const LogoutIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M10 4H5.5A1.5 1.5 0 0 0 4 5.5v13A1.5 1.5 0 0 0 5.5 20H10" />
    <path d="M15 8l4 4-4 4M19 12H9" />
  </Base>
)

export const ClockIcon = (p: IconProps) => (
  <Base {...p}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5V12l3 2" />
  </Base>
)

export const BoardIcon = (p: IconProps) => (
  <Base {...p}>
    <rect x="3.5" y="4" width="17" height="16" rx="2.5" />
    <path d="M9 4v16M15 4v16" />
  </Base>
)

export const ListIcon = (p: IconProps) => (
  <Base {...p}>
    <path d="M8.5 6h11.5M8.5 12h11.5M8.5 18h11.5" />
    <path d="M4.2 6h.01M4.2 12h.01M4.2 18h.01" />
  </Base>
)

/* 墨色方印 + 松绿原点 + 上扬路径：知所向，从容到 */
export const LogoMark = ({ size = 34 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 40 40" fill="none" aria-hidden="true">
    <rect x="1.5" y="1.5" width="37" height="37" rx="10.5" fill="#211E1A" />
    <circle cx="13" cy="12.5" r="3.2" fill="#8FB3A0" />
    <path
      d="M10.5 28.5c8 0 13.5-4 17-11.5"
      stroke="#F5F2EA"
      strokeWidth="2.4"
      strokeLinecap="round"
      fill="none"
    />
    <circle cx="28" cy="15" r="2.6" fill="#F5F2EA" />
  </svg>
)
