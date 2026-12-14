import type { ComponentPropsWithRef, ReactNode } from 'react'
import { Icon, type IconName } from './icons'
import type { Tone } from './feature-registry'

export function Button({ primary, className = '', ...props }:
  ComponentPropsWithRef<'button'> & { primary?: boolean }) {
  return <button type="button" className={['btn', primary && 'primary', className].filter(Boolean).join(' ')} {...props} />
}

export function FilterButton({ active, children, onClick }: {
  active: boolean; children: ReactNode; onClick: () => void
}) {
  return <button type="button" className={active ? 'pill active' : 'pill'} aria-pressed={active} onClick={onClick}>{children}</button>
}

export function IconTile({ icon, tone, size = 'card' }: {
  icon: IconName; tone: Tone; size?: 'group' | 'file' | 'card' | 'workflow'
}) {
  const iconSizes = { group: 21, file: 21, card: 27, workflow: 25 }
  return <span className={`tileicon tone-${tone} tile-${size}`}><Icon name={icon} size={iconSizes[size]} /></span>
}

export function EmptyState({ title, description, icon, tone, children }: {
  title: string; description: string; icon: IconName; tone: Tone; children?: ReactNode
}) {
  return <>
    <IconTile icon={icon} tone={tone} size="workflow" />
    <h2>{title}</h2>
    <p>{description}</p>
    {children}
  </>
}
