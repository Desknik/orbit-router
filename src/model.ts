import { createHash } from 'node:crypto'
import fs from 'node:fs'
import fsp from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import manifest from './model.json'

export const MODEL = manifest

export function defaultModelDir(): string {
  return path.join(os.homedir(), '.orbit-router', 'models', manifest.id)
}

/** True when every pinned file is on disk with the exact size. */
export function modelReady(dir: string): boolean {
  return manifest.files.every((file) => {
    try {
      return fs.statSync(path.join(dir, file.path)).size === file.bytes
    } catch {
      return false
    }
  })
}

/** Where the model is: the explicit folder, ORBIT_ROUTER_MODEL_DIR, or the default download folder. */
export function resolveModelDir(explicit?: string, env: NodeJS.ProcessEnv = process.env): string | null {
  for (const dir of [explicit, env.ORBIT_ROUTER_MODEL_DIR, defaultModelDir()]) {
    if (dir && modelReady(dir)) return dir
  }
  return null
}

async function sha256Of(file: string): Promise<string> {
  const hash = createHash('sha256')
  for await (const chunk of fs.createReadStream(file)) hash.update(chunk as Buffer)
  return hash.digest('hex')
}

export function releaseUrl(file: string): string {
  const name = path.basename(file)
  return `https://github.com/${manifest.release.repo}/releases/download/${manifest.release.tag}/${name}`
}

/** Downloads the pinned files from the GitHub release. A file that does not match size and sha256 is deleted. */
export async function downloadModel(dir = defaultModelDir(), onProgress?: (message: string) => void): Promise<string> {
  for (const file of manifest.files) {
    const target = path.join(dir, file.path)
    if (fs.existsSync(target) && fs.statSync(target).size === file.bytes && (await sha256Of(target)) === file.sha256) continue
    await fsp.mkdir(path.dirname(target), { recursive: true })
    onProgress?.(`downloading ${path.basename(file.path)} (${Math.round(file.bytes / 1e6)} MB)`)
    const res = await fetch(releaseUrl(file.path), { redirect: 'follow' })
    if (!res.ok || !res.body) throw new Error(`download of ${file.path} failed (${res.status})`)
    const part = `${target}.part`
    const handle = await fsp.open(part, 'w')
    try {
      for await (const chunk of res.body as unknown as AsyncIterable<Uint8Array>) await handle.write(chunk)
    } finally {
      await handle.close()
    }
    if (fs.statSync(part).size !== file.bytes || (await sha256Of(part)) !== file.sha256) {
      await fsp.rm(part, { force: true })
      throw new Error(`${file.path} does not match the pinned size or sha256`)
    }
    await fsp.rename(part, target)
  }
  return dir
}
