// A counter of the user's own changes (library, reading logs, new books).
// Screens that refresh when they come back into focus ask again only if it moved, or if their data is old.

let version = 0;

/** Call after the app changes data that other screens show. */
export function markDataChanged() {
  version += 1;
}

export function dataVersion() {
  return version;
}
