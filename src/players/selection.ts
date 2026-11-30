import { getPlayerCharacter, type PlayerCharacter, type PlayerSex } from './characters'
import { UNARMED_WEAPON } from '../items/weapons'

let selectedSex: PlayerSex = 'male'

export function getSelectedSex(): PlayerSex {
  return selectedSex
}

export function getSelectedCharacter(): PlayerCharacter {
  return getPlayerCharacter(selectedSex)
}

export function getSelectedWeapon() {
  return UNARMED_WEAPON
}

export function cycleSex(): PlayerSex {
  selectedSex = selectedSex === 'male' ? 'female' : 'male'
  return selectedSex
}

export function getSelectedSexLabel(): string {
  return selectedSex === 'male' ? 'Male' : 'Female'
}
