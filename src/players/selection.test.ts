import { beforeEach, describe, expect, it } from 'vitest'
import { cycleSex, getSelectedCharacter, getSelectedSex, getSelectedWeapon } from './selection'
import { PLAYER_ANIMATION_LIBRARY } from './characters'

describe('player selection', () => {
  beforeEach(() => {
    if (getSelectedSex() !== 'male') {
      cycleSex()
    }
  })

  it('uses the matching Casual model for either sex', () => {
    expect(getSelectedCharacter()).toMatchObject({
      modelPath: './assets/characters/player-male.glb',
      animationPath: PLAYER_ANIMATION_LIBRARY,
    })

    cycleSex()
    expect(getSelectedCharacter()).toMatchObject({
      modelPath: './assets/characters/player-female.glb',
      animationPath: PLAYER_ANIMATION_LIBRARY,
    })
  })

  it('starts unarmed before finding a weapon', () => {
    expect(getSelectedWeapon()).toMatchObject({ id: 'unarmed', name: 'Unarmed', kind: 'melee' })
  })
})
