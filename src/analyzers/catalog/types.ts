import { RuleCatalogEntry } from '../../types/audit';

export type RawRuleCatalogEntry = Omit<
  RuleCatalogEntry,
  | 'wcagUrl'
  | 'emagRecommendation'
  | 'affectedUsers'
  | 'assistiveTechnologies'
  | 'howItAffects'
  | 'confidence'
>;
