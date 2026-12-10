import { readFile, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { checkDemo } from '../src/demo-check.mjs';

if (process.argv.length !== 3) {
  console.error('Usage: npm run check-demo -- <local-recording-folder>');
  process.exitCode = 1;
} else {
  try {
    const directory = process.argv[2];
    const [summaryFile, videoFile] = await Promise.all([
      stat(join(directory, 'summary.json')), stat(join(directory, 'scene.webm'))
    ]);
    if (!summaryFile.isFile() || summaryFile.size > 16_384 || !videoFile.isFile()
      || videoFile.size > 40_000_000) throw new Error('invalid-size');
    const summaryBytes = await readFile(join(directory, 'summary.json'));
    if (summaryBytes.byteLength > 16_384) throw new Error('invalid-summary');
    const summary = JSON.parse(summaryBytes);
    const video = await readFile(join(directory, 'scene.webm'));
    const status = checkDemo(summary, video);
    console.log(JSON.stringify({ status, liveVideoReview: 'pending', publicSharingApproval: 'pending', submission: 'pending' }, null, 2));
    process.exitCode = status === 'integrity-passed-review-pending' ? 0 : 1;
  } catch {
    console.error('Recording folder could not be checked. No files were changed or uploaded.');
    process.exitCode = 1;
  }
}
