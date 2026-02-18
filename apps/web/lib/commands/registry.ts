// Command registry — maps string type discriminants to their constructor.
// To add a new offline-capable mutation: register it here and create the Command file.

import type { OfflineCommand, CommandConstructor } from './types'
import { CompleteHabitCommand } from './CompleteHabitCommand'
import { LogDistractionCommand } from './LogDistractionCommand'

const registry = new Map<string, CommandConstructor>([
  [CompleteHabitCommand.commandType, CompleteHabitCommand as unknown as CommandConstructor],
  [LogDistractionCommand.commandType, LogDistractionCommand as unknown as CommandConstructor],
])

export function deserializeCommand(type: string, payload: Record<string, unknown>): OfflineCommand {
  const Ctor = registry.get(type)
  if (!Ctor) throw new Error(`Unknown offline command type: "${type}"`)
  return new Ctor(payload)
}
