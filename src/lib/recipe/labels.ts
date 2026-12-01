import type { Difficulty, Visibility } from './types';

export const visibilityLabels: Record<Visibility, string> = {
  private: 'Privat',
  friends: 'Freunde',
  public: 'Öffentlich',
};

export const difficultyLabels: Record<Difficulty, string> = {
  easy: 'Einfach',
  medium: 'Mittel',
  hard: 'Anspruchsvoll',
};
