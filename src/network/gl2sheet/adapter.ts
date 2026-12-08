import { mount as mountGL } from '../gl2/adapter.ts';
import { labelComposite } from './composite.ts';

export { NETWORK_FONT } from '../gl2/adapter.ts';

export const mount = (container: HTMLElement, onSelect: (conceptId: string) => void) =>
  mountGL(container, onSelect, labelComposite);
