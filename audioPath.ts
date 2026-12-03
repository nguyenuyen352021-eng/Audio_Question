/** Rebase saved iOS imports when an app update changes its sandbox container. */
export function playbackUri(
  audio: { uri: string; fileName: string },
  platform: string,
  documentsDirectory: string,
): string {
  if (platform !== 'ios') {
    return audio.uri;
  }

  // keepLocalCopy creates a UUID subdirectory. Preserve it for existing imports.
  const marker = '/Documents/';
  const index = audio.uri.lastIndexOf(marker);
  const relativePath =
    index >= 0
      ? audio.uri.slice(index + marker.length)
      : encodeURIComponent(audio.fileName);
  const baseUri = documentsDirectory.startsWith('file://')
    ? documentsDirectory
    : `file://${documentsDirectory
        .split('/')
        .map(encodeURIComponent)
        .join('/')}`;
  return `${baseUri.replace(/\/$/, '')}/${relativePath}`;
}
