export async function isReady(checkConnection: () => Promise<void>): Promise<boolean> {
  try {
    await checkConnection();
    return true;
  } catch {
    return false;
  }
}
