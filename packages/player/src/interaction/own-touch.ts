/**
 * For an element whose finger moves are its own (`touch-action: none`): `@touchmove=${ownTouch}`. Chromium on a touch
 * screen (Android, ChromeOS, Windows) takes a swipe that ends fast for a scroll that goes on, also where nothing may
 * scroll, and spends the next tap on stopping it: no click comes. It starts no scroll with moves the page has taken.
 * Not where a tap is heard as a click: a tap that slips by a pixel gives none on iOS once its move is taken. What
 * `PickAndPlace` drags has its own listener, which takes the moves of a drag alone.
 */
export const ownTouch: AddEventListenerOptions & EventListenerObject = {
  handleEvent: (event: Event): void => {
    if (event.cancelable) event.preventDefault();
  },
  passive: false,
};
