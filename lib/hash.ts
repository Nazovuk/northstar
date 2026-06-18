export function generateSettingsHash(settings: any): string {
  if (!settings) return "empty";

  // Create a deterministic string by sorting keys
  const replacer = (key: string, value: any) =>
    value instanceof Object && !(value instanceof Array)
      ? Object.keys(value)
          .sort()
          .reduce((sorted: any, key) => {
            sorted[key] = value[key];
            return sorted;
          }, {})
      : value;

  const str = JSON.stringify(settings, replacer);

  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash) + str.charCodeAt(i);
    hash |= 0; // Convert to 32bit integer
  }

  // Convert to 8-character hex string
  return Math.abs(hash).toString(16).padStart(8, "0");
}
