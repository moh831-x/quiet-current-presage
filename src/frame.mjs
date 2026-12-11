// Browser camera pixels are accepted only within one issued capture lease.
// This module retains no frame bytes, camera identifiers or measurements.
export function validCameraFrame(frame) {
  const { width, height, timestampUs, bytes } = frame || {};
  return Number.isInteger(width) && width > 0 && width <= 1280
    && Number.isInteger(height) && height > 0 && height <= 720
    && Number.isSafeInteger(timestampUs) && timestampUs > 0
    && bytes instanceof Uint8Array && bytes.byteLength === width * height * 4;
}

export function permitsCamera({ ownPage, activeLease, permission, mainFrame, mediaType, mediaTypes }) {
  if (!ownPage || !activeLease || permission !== 'media' || mainFrame !== true) return false;
  return mediaTypes !== undefined ? Array.isArray(mediaTypes) && mediaTypes.length === 1
    && mediaTypes[0] === 'video' : mediaType === 'video';
}
