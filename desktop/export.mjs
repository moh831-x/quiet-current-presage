import { mkdir, writeFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

export const videoDigest = bytes => createHash('sha256').update(bytes).digest('hex');

// A new private directory avoids overwriting either member of an existing export.
export async function writeRecordingBundle(directory, bytes, summary) {
  await mkdir(directory, { mode: 0o700 });
  try {
    const receipt = { ...summary, videoBytes: bytes.byteLength, videoSha256: videoDigest(bytes) };
    await writeFile(join(directory, 'scene.webm'), bytes, { mode: 0o600, flag: 'wx' });
    await writeFile(join(directory, 'summary.json'), `${JSON.stringify(receipt, null, 2)}\n`, { mode: 0o600, flag: 'wx' });
    return receipt;
  } catch (error) {
    // Only this call's newly created directory can be removed here.
    await rm(directory, { recursive: true, force: true });
    throw error;
  }
}
