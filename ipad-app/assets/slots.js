// Each profile's progress lies in the same storage, told apart by its slot: "orbit-save" in slot p2 is "orbit@p2-save".
// The empty slot is the progress from before there were profiles, under the game's own names.
// These belong to the iPad, not to a player: graphics, sound and the microphone.
const SHARED = new Set(['gfx', 'gfxlost', 'gfxwhy', 'mute', 'nosound', 'micok2'].map(k => 'orbit-' + k));
const slotKey = (slot, key) => slot && key.startsWith('orbit-') && !SHARED.has(key) ? `orbit@${slot}-${key.slice(6)}` : key;
function eraseSlots(slots) {
  for (const slot of slots) for (const key of Object.keys(localStorage))
    if (slot ? key.startsWith(`orbit@${slot}-`) : key.startsWith('orbit-') && !SHARED.has(key)) localStorage.removeItem(key);
}
