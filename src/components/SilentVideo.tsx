/** The product film: silent, autoplays and loops, and cannot be paused, clicked or saved from the page. */
export function SilentVideo({ label, className = 'w-full aspect-video rounded-xl', src = '/landing-demo.mp4', poster = '/landing-demo-poster.jpg' }: { label: string; className?: string; src?: string; poster?: string }) {
  return (
    <video
      className={`${className} bg-[#12111A] pointer-events-none select-none`}
      src={src}
      poster={poster}
      autoPlay
      muted
      loop
      playsInline
      preload="auto"
      disablePictureInPicture
      disableRemotePlayback
      controlsList="nodownload noplaybackrate noremoteplayback"
      tabIndex={-1}
      onContextMenu={(e) => e.preventDefault()}
      aria-label={label}
    />
  );
}
