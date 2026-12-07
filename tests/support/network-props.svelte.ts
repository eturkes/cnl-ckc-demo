// A props object a DOM suite can change after mount: `mount` reads a `$state` proxy reactively.

import type { NetworkTrace } from '../../src/network/index.ts';

export interface NetworkProps {
  trace: NetworkTrace | null;
  traceRequest: number;
}

export const reactiveProps = (initial: NetworkProps): NetworkProps => {
  const props = $state(initial);
  return props;
};
