import type { Workspace } from './workspace'

export type SaveStatus = 'saved' | 'saving' | 'failed' | 'conflict'

export class WorkspaceAutosave {
  private pending: Workspace | null = null
  private running = false
  private conflict = false
  private revision: number
  private write: (revision: number, workspace: Workspace) => Promise<number>
  private report: (status: SaveStatus) => void

  constructor(
    revision: number,
    write: (revision: number, workspace: Workspace) => Promise<number>,
    report: (status: SaveStatus) => void,
  ) {
    this.revision = revision
    this.write = write
    this.report = report
  }

  submit(workspace: Workspace) {
    this.pending = workspace
    return this.flush()
  }

  async flush() {
    if (this.running || this.conflict || !this.pending) return
    this.running = true
    this.report('saving')
    try {
      while (this.pending) {
        const workspace = this.pending
        this.pending = null
        try {
          this.revision = await this.write(this.revision, workspace)
        } catch (error) {
          this.pending ??= workspace
          this.conflict = error === 'conflict'
          this.report(this.conflict ? 'conflict' : 'failed')
          return
        }
      }
      this.report('saved')
    } finally {
      this.running = false
    }
  }
}
