// How copies are graded. Lengths count characters, spaces included.
// Change these numbers to change the game.
const SLOTS = [
  { name: 'Small', max: 50 },          // fish 1
  { name: 'Medium', max: 500 },        // fish 2
  { name: 'Large', max: Infinity }     // fish 3
];
const RARE_WINDOWS = [[450, 460], [580, 590]];   // a copy this long is Rare
const LEGENDARY_EXACT = [300, 450];              // a copy exactly this long is Legendary

function classify(length) {
  const slot = SLOTS.findIndex((s) => length <= s.max);
  const rarity = LEGENDARY_EXACT.includes(length) ? 'legendary'
    : RARE_WINDOWS.some(([low, high]) => length >= low && length <= high) ? 'rare'
    : 'common';
  return { slot, rarity };
}

if (typeof module !== 'undefined') module.exports = { classify };