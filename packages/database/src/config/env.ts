function getEnv(key: string, defaultValue?: string): string {
  const value = process.env[key] ?? defaultValue;
  if (value === undefined) throw new Error(`${key} is not found!`);
  return value;
}

export const DATABASE_URL = getEnv("DATABASE_URL");
