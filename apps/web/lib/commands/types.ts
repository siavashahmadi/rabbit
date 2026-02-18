// Command pattern for the offline queue.
// Every offline-capable mutation becomes a Command — self-contained, serializable, executable.
// Adding a new offline mutation = one new file implementing OfflineCommand. Zero changes to queue infrastructure.

export interface OfflineCommand {
  readonly type: string
  execute(): Promise<void>
  serialize(): Record<string, unknown>
}

export interface CommandConstructor {
  readonly commandType: string
  new(payload: Record<string, unknown>): OfflineCommand
}

// The shape stored in IndexedDB — no runtime logic, just data
export interface QueuedItem {
  id: string
  type: string
  payload: Record<string, unknown>
  queuedAt: number
}
