import type { OfflineCommand } from './types'
import { habitLogRepo } from '../repositories'

interface Payload {
  habitId: string
  completedAt: string // ISO string
}

export class CompleteHabitCommand implements OfflineCommand {
  static readonly commandType = 'completeHabit'
  readonly type = CompleteHabitCommand.commandType

  private payload: Payload

  constructor(payload: Record<string, unknown>) {
    this.payload = payload as unknown as Payload
  }

  async execute(): Promise<void> {
    await habitLogRepo.create({
      habitId: this.payload.habitId,
      completedAt: new Date(this.payload.completedAt),
    })
  }

  serialize(): Record<string, unknown> {
    return { ...this.payload }
  }
}
