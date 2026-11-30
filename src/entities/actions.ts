import type { AnimationOptions } from './AnimatedEntity'

export interface AnimationBinding extends AnimationOptions {
  /** Clip names to try, most specific first. */
  clips: string[]
}

/** Semantic actions shared by actors (players and enemies). */
export type ActorAction = 'idle' | 'walk' | 'run' | 'jump' | 'attack' | 'death' | 'hit'

export type ActionAnimations = Partial<Record<ActorAction, AnimationBinding>>
