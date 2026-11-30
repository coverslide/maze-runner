import type { AnimationBinding } from '../entities/actions'

export type PlayerSex = 'male' | 'female'
export type PlayerClassId = 'adventurer' | 'warrior' | 'rogue' | 'mage' | 'worker' | 'astronaut' | 'archer' | 'soldier'
export type PlayerAction =
  | 'idle'
  | 'idleGun'
  | 'walk'
  | 'run'
  | 'runBack'
  | 'runLeft'
  | 'runRight'
  | 'jump'
  | 'attack'
  | 'shoot'
  | 'roll'
  | 'interact'
  | 'death'
  | 'hit'

export type PlayerAnimations = Record<PlayerAction, AnimationBinding>

/**
 * Every modular character ships the same action clips under different names
 * from older models. The player base class only asks for semantic actions, so
 * a model can swap any of these names without changing the game code.
 */
export const HUMANOID_ANIMATIONS: PlayerAnimations = {
  idle: { clips: ['Idle'], loop: true },
  idleGun: { clips: ['Idle'], loop: true },
  walk: { clips: ['Walk'], loop: true },
  run: { clips: ['Run'], loop: true },
  runBack: { clips: ['Run'], loop: true },
  runLeft: { clips: ['Run'], loop: true },
  runRight: { clips: ['Run'], loop: true },
  jump: { clips: ['Run'], loop: false, clampWhenFinished: true },
  attack: { clips: ['UAL2_Sword_Light_A'], loop: false, clampWhenFinished: true },
  shoot: { clips: ['UAL2_Bow_Shoot'], loop: false, clampWhenFinished: true },
  roll: { clips: ['Run'], loop: false, clampWhenFinished: true },
  interact: { clips: ['Idle'], loop: true },
  death: { clips: ['UAL1_Death01', 'UAL1_Death02'], loop: false, clampWhenFinished: true },
  hit: { clips: ['RecieveHit'], loop: false },
}

export interface PlayerCharacter {
  id: string
  sex: PlayerSex
  modelPath: string
  animationPath?: string
  animations: PlayerAnimations
}

export interface PlayerClass {
  id: PlayerClassId
  label: string
  weaponId: string
}

export const PLAYER_CLASSES: PlayerClass[] = [
  { id: 'adventurer', label: 'Adventurer', weaponId: 'sword' },
  { id: 'warrior', label: 'Warrior', weaponId: 'axe' },
  { id: 'rogue', label: 'Rogue', weaponId: 'dagger' },
  { id: 'mage', label: 'Mage', weaponId: 'staff' },
  { id: 'worker', label: 'Worker', weaponId: 'gun' },
  { id: 'astronaut', label: 'Astronaut', weaponId: 'shotgun' },
  { id: 'archer', label: 'Archer', weaponId: 'bow' },
  { id: 'soldier', label: 'Soldier', weaponId: 'smg' },
]

export const PLAYER_ANIMATION_LIBRARY = './assets/characters/player-animations.glb'

export function getPlayerCharacter(sex: PlayerSex, classId?: PlayerClassId): PlayerCharacter {
  const legacyWorkerModel = classId === 'worker'

  return {
    id: legacyWorkerModel ? `${sex}-worker` : sex,
    sex,
    modelPath: legacyWorkerModel
      ? `./assets/characters/${sex === 'male' ? 'men' : 'women'}/worker.gltf`
      : `./assets/characters/player-${sex}.glb`,
    ...(!legacyWorkerModel ? { animationPath: PLAYER_ANIMATION_LIBRARY } : {}),
    animations: HUMANOID_ANIMATIONS,
  }
}

export function getPlayerClass(classId: PlayerClassId): PlayerClass {
  return PLAYER_CLASSES.find((entry) => entry.id === classId) ?? PLAYER_CLASSES[0]
}
