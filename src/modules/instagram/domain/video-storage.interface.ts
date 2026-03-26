export const VIDEO_STORAGE = Symbol('VIDEO_STORAGE');

export interface IVideoStorage {
  /**
   * Downloads a video from the given URL and saves it locally.
   * Returns the absolute local file path.
   */
  download(videoUrl: string, filename: string): Promise<string>;

  /**
   * Deletes a previously downloaded file.
   */
  delete(filename: string): Promise<void>;

  /**
   * Returns the public URL path to serve the file (e.g. /temp-reels/filename.mp4).
   */
  getPublicPath(filename: string): string;
}
