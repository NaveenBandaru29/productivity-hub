/** Small choices that belong to this browser, so they stay out of backups. */
export async function readFlag(key: string) {
  return window.localStorage.getItem(key);
}
export async function writeFlag(key: string, value: string) {
  window.localStorage.setItem(key, value);
}
