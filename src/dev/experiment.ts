import { selectModels, type Models, type Condition } from '@/hooks/ai/ml/network';

// Deliberately kept in memory for the lifetime of the development page.
export const selection: { models: Models; condition: Condition } = { models: {}, condition: 'rules' };
export const experiment = () => selectModels(selection.models, selection.condition);
