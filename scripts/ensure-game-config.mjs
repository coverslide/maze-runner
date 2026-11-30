import { copyFile, access } from 'node:fs/promises'
import { constants } from 'node:fs'
import { fileURLToPath } from 'node:url'

export const configPath = fileURLToPath(new URL('../game.config.json', import.meta.url))
export const examplePath = fileURLToPath(new URL('../game.config.example.json', import.meta.url))

export async function ensureGameConfig() {
  try {
    await access(configPath, constants.F_OK)
  } catch {
    await copyFile(examplePath, configPath)
    console.log('Created game.config.json from game.config.example.json')
  }
}

await ensureGameConfig()
