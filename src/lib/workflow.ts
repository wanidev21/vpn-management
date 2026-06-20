import { Status } from '@prisma/client'

export const TRANSITIONS: Record<Status, Status[]> = {
  PENDING:   ['IN_USE', 'REJECTED'],
  IN_USE:    ['COMPLETED', 'PENDING'],
  COMPLETED: ['IN_USE'],
  REJECTED:  [],
}

export function canTransition(from: Status, to: Status): boolean {
  return TRANSITIONS[from].includes(to)
}

export const STATUS_LABELS: Record<Status, string> = {
  PENDING:   '대기',
  IN_USE:    '사용중',
  COMPLETED: '완료',
  REJECTED:  '반려',
}

export const STATUS_COLORS: Record<Status, string> = {
  PENDING:   'bg-gray-800 text-white',
  IN_USE:    'bg-blue-600 text-white',
  COMPLETED: 'bg-green-600 text-white',
  REJECTED:  'bg-red-600 text-white',
}
