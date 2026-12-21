// Keep the same walking speed on a phone and on a wide monitor.
const waterfront = document.querySelector('.waterfront');
const lane = waterfront.querySelector('.delivery-position');
const popo = lane.querySelector('.delivery-panda');
const motion = waterfront.querySelector('.motion');
const preference = 'youtube-dl-nas:guides:pause';

function pauseWalk(paused) {
  waterfront.classList.toggle('paused', paused);
  motion.title = paused ? 'Resume Popo' : 'Pause Popo';
  motion.setAttribute('aria-label', motion.title);
}

try {
  pauseWalk(localStorage.getItem(preference) === 'yes');
} catch {
  // The control still works if browser storage is disabled.
}

motion.addEventListener('click', () => {
  const paused = !waterfront.classList.contains('paused');
  pauseWalk(paused);
  try {
    localStorage.setItem(preference, paused ? 'yes' : 'no');
  } catch {
    // Only this page will remember the choice.
  }
});

// Reuse the delivery wave at each end. Animation events keep a paused
// walk, the greeting and the return trip in sync without a separate timer.
function walk() {
  lane.style.setProperty('--walk', Math.max(3.5, lane.clientWidth / 46) + 's');
  popo.dataset.state = 'walking';
  lane.classList.remove('greeting');
  lane.classList.add('is-moving');
}

lane.addEventListener('animationend', event => {
  if (event.animationName === 'cross-pier') {
    lane.classList.remove('is-moving', 'start');
    lane.classList.add('greeting');
    popo.dataset.state = 'delivered';
  } else if (event.animationName === 'courier-wave') {
    lane.classList.toggle('returning');
    walk();
  }
});

new IntersectionObserver(([entry]) => {
  waterfront.classList.toggle('offscreen', !entry.isIntersecting);
}).observe(waterfront);

lane.classList.add('start');
walk();
motion.hidden = false;
waterfront.classList.add('ready');
