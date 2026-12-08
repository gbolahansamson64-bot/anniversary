/**
 * Soft background music that starts after she unlocks the app.
 * Put your instrumental files in /public/audio/ and list them here (in the order they should play).
 * With one track it loops; with several it plays them in order and starts over.
 */
export const backgroundMusic = {
  tracks: ["/audio/love-story-instrumental.mp3"],
  volume: 0.28, // 0 (silent) to 1 (full). Keep it soft.
  fadeInSeconds: 4,
};