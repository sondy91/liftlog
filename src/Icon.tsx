import { ArrowCounterClockwiseIcon } from '@phosphor-icons/react/dist/csr/ArrowCounterClockwise'
import { ArrowRightIcon } from '@phosphor-icons/react/dist/csr/ArrowRight'
import { BarbellIcon } from '@phosphor-icons/react/dist/csr/Barbell'
import { BookOpenIcon } from '@phosphor-icons/react/dist/csr/BookOpen'
import { CalendarBlankIcon } from '@phosphor-icons/react/dist/csr/CalendarBlank'
import { CalendarDotsIcon } from '@phosphor-icons/react/dist/csr/CalendarDots'
import { CaretLeftIcon } from '@phosphor-icons/react/dist/csr/CaretLeft'
import { CaretRightIcon } from '@phosphor-icons/react/dist/csr/CaretRight'
import { CheckIcon } from '@phosphor-icons/react/dist/csr/Check'
import { ClockIcon } from '@phosphor-icons/react/dist/csr/Clock'
import { ClockCounterClockwiseIcon } from '@phosphor-icons/react/dist/csr/ClockCounterClockwise'
import { DownloadSimpleIcon } from '@phosphor-icons/react/dist/csr/DownloadSimple'
import { MagnifyingGlassIcon } from '@phosphor-icons/react/dist/csr/MagnifyingGlass'
import { NotePencilIcon } from '@phosphor-icons/react/dist/csr/NotePencil'
import { PauseIcon } from '@phosphor-icons/react/dist/csr/Pause'
import { PersonArmsSpreadIcon } from '@phosphor-icons/react/dist/csr/PersonArmsSpread'
import { PlayIcon } from '@phosphor-icons/react/dist/csr/Play'
import { PlusIcon } from '@phosphor-icons/react/dist/csr/Plus'
import { ShieldCheckIcon } from '@phosphor-icons/react/dist/csr/ShieldCheck'
import { SlidersHorizontalIcon } from '@phosphor-icons/react/dist/csr/SlidersHorizontal'
import { StopIcon } from '@phosphor-icons/react/dist/csr/Stop'
import { UserCircleIcon } from '@phosphor-icons/react/dist/csr/UserCircle'
import { XIcon } from '@phosphor-icons/react/dist/csr/X'
import type { Icon as PhosphorIcon, IconWeight } from '@phosphor-icons/react'

const icons = {
  workouts: CalendarDotsIcon,
  history: ClockCounterClockwiseIcon,
  exercises: BarbellIcon,
  bodyweight: PersonArmsSpreadIcon,
  profile: UserCircleIcon,
  search: MagnifyingGlassIcon,
  chevron: CaretRightIcon,
  back: CaretLeftIcon,
  clock: ClockIcon,
  plus: PlusIcon,
  check: CheckIcon,
  play: PlayIcon,
  pause: PauseIcon,
  stop: StopIcon,
  reset: ArrowCounterClockwiseIcon,
  shield: ShieldCheckIcon,
  book: BookOpenIcon,
  settings: SlidersHorizontalIcon,
  note: NotePencilIcon,
  close: XIcon,
  calendar: CalendarBlankIcon,
  arrow: ArrowRightIcon,
  download: DownloadSimpleIcon,
} satisfies Record<string, PhosphorIcon>

export type IconName = keyof typeof icons

export function Icon({ name, className = '', weight = 'regular' }: {
  name: IconName
  className?: string
  weight?: IconWeight
}) {
  const Glyph = icons[name]
  return <Glyph className={`icon ${className}`} weight={weight} aria-hidden="true" focusable="false" />
}

export function BrandMark() {
  return <span className="brand-mark" aria-hidden="true"><BarbellIcon weight="bold" focusable="false" /></span>
}
