import packsFile from './sigils/packs.json'
import { buildNameSigil } from './name-sigil'
import type { Sigil, SigilPack } from './types'

const modules = import.meta.glob('./sigils/data/*.json', { eager: true, import: 'default' })

export const packs = packsFile as SigilPack[]

export function allSigilFiles(): Sigil[] {
  return Object.values(modules) as Sigil[]
}

export function isPackShown(sigil: Pick<Sigil, 'pack'>, packList: SigilPack[] = packs): boolean {
  const pack = packList.find((item) => item.id === sigil.pack)
  return Boolean(pack && pack.availability === 'included')
}

export function includedSigils(files = allSigilFiles(), packList: SigilPack[] = packs): Sigil[] {
  return files
    .filter((sigil) => isPackShown(sigil, packList))
    .sort((a, b) => a.order - b.order)
}

/** The five data-file sigils, plus a generated name stem. No extra screen is required. */
export function sigilsForChoose(): Sigil[] {
  return [...includedSigils(), buildNameSigil('', true)]
}
