import type { OfflineCommand } from './types'
import { distractionLogRepo } from '../repositories'

interface Payload {
  note?: string
}

export class LogDistractionCommand implements OfflineCommand {
  static readonly commandType = 'logDistraction'
  readonly type = LogDistractionCommand.commandType

  private payload: Payload

  constructor(payload: Record<string, unknown>) {
    this.payload = payload as unknown as Payload
  }

  async execute(): Promise<void> {
    await distractionLogRepo.create({ note: this.payload.note })
  }

  serialize(): Record<string, unknown> {
    return { ...this.payload }
  }
}
