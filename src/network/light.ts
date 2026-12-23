// g5 R2: what in the page lights a line of the drawing. A list item and a table row hand the reader's pointer and focus
// to one state; the controller decides whether the canvas draws that relation.

export interface Light {
  /** The relation under the pointer, or null once it leaves. */
  point(relation: string | null): void;
  /** The relation holding focus, or null once it leaves. */
  hold(relation: string | null): void;
}

/** The handlers of one relation's element. A touch only scrolls the list: it lights nothing. */
export const lighting = (relation: string, light: Light) => ({
  onpointerenter: (event: PointerEvent) => {
    if (event.pointerType !== 'touch') light.point(relation);
  },
  onpointerleave: () => {
    light.point(null);
  },
  onfocusin: () => {
    light.hold(relation);
  },
  onfocusout: () => {
    light.hold(null);
  },
});
