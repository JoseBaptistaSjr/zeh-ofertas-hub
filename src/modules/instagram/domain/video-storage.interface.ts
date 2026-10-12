export const VIDEO_STORAGE = Symbol('VIDEO_STORAGE');

export interface IVideoStorage {
  /** false quando o storage não está configurado neste ambiente (modo demo). */
  readonly isEnabled: boolean;

  /**
   * Downloads a video from the given URL, stores it locally, and returns
   * its full public URL (e.g. https://app.com/temp-reels/filename.mp4)
   * so Meta can fetch it directly.
   */
  downloadAndStore(videoUrl: string, filename: string): Promise<string>;

  /**
   * Deletes a previously stored file, given the public URL returned by
   * downloadAndStore (each storage derives its own key from it).
   * Silent if the file does not exist.
   */
  cleanup(publicUrl: string): Promise<void>;

  /**
   * Returns the public URL path to serve the file (e.g. /temp-reels/filename.mp4).
   */
  getPublicPath(filename: string): string;
}
