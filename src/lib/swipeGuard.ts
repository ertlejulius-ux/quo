// While the pages slide sideways, taps must not open anything. The pager reports when a swipe
// starts and ends; for a short moment after the end, presses are still ignored.
let swiping = false;
let quietUntil = 0;

export function swipeStarted() {
  swiping = true;
}

export function swipeEnded() {
  swiping = false;
  quietUntil = Date.now() + 250;
}

export function isSwiping() {
  return swiping || Date.now() < quietUntil;
}
