.pragma library

// File names are untrusted. Drops control and direction-changing characters
// and replaces "<", so no text item can take a name for markup.
function clean(name) {
  return String(name)
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u2069\ufeff]/g, " ")
    .replace(/</g, "\u2039").replace(/>/g, "\u203a")
    .slice(0, 200)
}
