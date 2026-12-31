export type ManualPillar =
  'Acessibilidade' | 'Usabilidade' | 'Implementação' | 'Segurança' | 'Governança' | 'Interface';

export type ManualSurface = 'panel' | 'devtools';

export interface ManualControlEntry {
  id: string;
  surface: ManualSurface;
  section: string;
  label: string;
  shortcut?: string;
  pillar: ManualPillar;
  whatItDoes: string;
  objective: string;
  resultPresentation: string;
}

export interface ManualShortcutEntry {
  keys: string;
  surface: 'Painel Flutuante' | 'Extensão DevTools' | 'Global / Narrador';
  action: string;
}
