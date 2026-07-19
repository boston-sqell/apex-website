"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export type StageProgress = {
  activeScene: number;
  opacities: [number, number, number];
  progresses: [number, number, number];
  reducedMotion: boolean;
};

const SCENES = [
  { key: "port", video: "/scenes/hero-flythrough.mp4", poster: "/scenes/hero-poster.webp", image: "/scenes/scene-port.webp" },
  { key: "ocean", video: "/scenes/ocean-flythrough.mp4", poster: "/scenes/ocean-poster.webp", image: "/scenes/scene-ocean.webp" },
  { key: "arrive", video: "/scenes/arrival-flythrough.mp4", poster: "/scenes/arrival-poster.webp", image: "/scenes/scene-arrival.webp" },
] as const;

type Scene = (typeof SCENES)[number];

function isMobileScrub() {
  return window.matchMedia("(hover: none) and (pointer: coarse)").matches || window.innerWidth <= 860;
}

function primeVideo(video: HTMLVideoElement | null) {
  if (!video || !isMobileScrub()) return;
  try {
    const playback = video.play();
    playback?.then(() => video.pause()).catch(() => undefined);
  } catch {
    // The still remains visible if a browser declines media priming.
  }
}

function ScrubVideo({
  index,
  scene,
  register,
  scheduleSeek,
  userReady,
}: {
  index: number;
  scene: Scene;
  register: (index: number, video: HTMLVideoElement | null) => void;
  scheduleSeek: () => void;
  userReady: { current: boolean };
}) {
  const [source, setSource] = useState<string | null>(null);
  const [painted, setPainted] = useState(false);
  const setVideoRef = useCallback(
    (video: HTMLVideoElement | null) => register(index, video),
    [index, register],
  );

  useEffect(() => {
    const controller = new AbortController();
    let objectUrl = "";
    let disposed = false;

    setSource(null);
    setPainted(false);
    fetch(scene.video, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`Unable to load ${scene.video}`);
        return response.blob();
      })
      .then((blob) => {
        if (disposed) return;
        objectUrl = URL.createObjectURL(blob);
        setSource(objectUrl);
      })
      .catch((error: unknown) => {
        if (!disposed && !(error instanceof DOMException && error.name === "AbortError")) {
          setSource(null);
        }
      });

    return () => {
      disposed = true;
      controller.abort();
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [scene.video]);

  if (!source) return null;

  return (
    <video
      ref={setVideoRef}
      className={`scene__video${painted ? " is-painted" : ""}`}
      src={source}
      poster={scene.poster}
      muted
      playsInline
      preload="auto"
      onLoadedMetadata={scheduleSeek}
      onLoadedData={(event) => {
        if (userReady.current) primeVideo(event.currentTarget);
        scheduleSeek();
      }}
      onSeeked={() => {
        setPainted(true);
        scheduleSeek();
      }}
    />
  );
}

export default function VoyageStage({
  activeScene,
  opacities,
  progresses,
  reducedMotion,
}: StageProgress) {
  const videoRefs = useRef<(HTMLVideoElement | null)[]>([]);
  const targetRef = useRef({ opacities, progresses, reducedMotion });
  const rafRef = useRef(0);
  const scheduleSeekRef = useRef<() => void>(() => undefined);
  const userReadyRef = useRef(false);
  targetRef.current = { opacities, progresses, reducedMotion };

  const registerVideo = useCallback((index: number, video: HTMLVideoElement | null) => {
    videoRefs.current[index] = video;
    if (video) scheduleSeekRef.current();
  }, []);

  const scheduleSeek = useCallback(() => scheduleSeekRef.current(), []);

  useEffect(() => {
    if (reducedMotion) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
      scheduleSeekRef.current = () => undefined;
      return;
    }

    const tick = () => {
      rafRef.current = 0;
      if (document.hidden) return;

      const target = targetRef.current;
      const epsilon = isMobileScrub() ? 0.02 : 0.008;
      let settling = false;

      videoRefs.current.forEach((video, index) => {
        if (!video || target.opacities[index] < 0.02 || video.readyState < 1 || !Number.isFinite(video.duration)) return;
        if (video.seeking) {
          settling = true;
          return;
        }

        const duration = Math.max(0, video.duration - 0.05);
        const desired = Math.min(duration, Math.max(0, target.progresses[index] * video.duration));
        const difference = desired - video.currentTime;
        if (Math.abs(difference) > epsilon) {
          try {
            video.currentTime += difference * 0.24;
            settling = true;
          } catch {
            // The still remains painted until the browser accepts the next seek.
          }
        }
      });

      if (settling) rafRef.current = requestAnimationFrame(tick);
    };

    const schedule = () => {
      if (!rafRef.current && !document.hidden) rafRef.current = requestAnimationFrame(tick);
    };
    const handleVisibility = () => {
      if (document.hidden) {
        cancelAnimationFrame(rafRef.current);
        rafRef.current = 0;
      } else {
        schedule();
      }
    };

    scheduleSeekRef.current = schedule;
    document.addEventListener("visibilitychange", handleVisibility);
    schedule();

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
      scheduleSeekRef.current = () => undefined;
    };
  }, [reducedMotion]);

  useEffect(() => scheduleSeekRef.current(), [opacities, progresses, reducedMotion]);

  useEffect(() => {
    if (reducedMotion) return;
    const onFirstGesture = () => {
      if (userReadyRef.current) return;
      userReadyRef.current = true;
      videoRefs.current.forEach(primeVideo);
    };

    window.addEventListener("pointerdown", onFirstGesture, { once: true, passive: true });
    window.addEventListener("touchstart", onFirstGesture, { once: true, passive: true });
    return () => {
      window.removeEventListener("pointerdown", onFirstGesture);
      window.removeEventListener("touchstart", onFirstGesture);
    };
  }, [reducedMotion]);

  const mountedVideos = new Set<number>();
  if (!reducedMotion) {
    mountedVideos.add(activeScene);
    const visibleNeighbor = opacities
      .map((opacity, index) => ({ opacity, index }))
      .filter(({ index, opacity }) => index !== activeScene && opacity > 0.02)
      .sort((a, b) => b.opacity - a.opacity)[0]?.index;
    if (visibleNeighbor !== undefined) mountedVideos.add(visibleNeighbor);
    else if (activeScene < SCENES.length - 1) mountedVideos.add(activeScene + 1);
    else if (activeScene > 0) mountedVideos.add(activeScene - 1);
  }

  return (
    <div className="stage" aria-hidden="true">
      <div className="stage__sky" />
      {SCENES.map((scene, index) => {
        const shouldPaint = reducedMotion
          ? index === activeScene
          : opacities[index] > 0.001 || mountedVideos.has(index);
        const background = reducedMotion ? scene.image : scene.poster;

        return (
          <div
            key={scene.key}
            className={`scene scene--${scene.key}`}
            style={{
              backgroundImage: shouldPaint ? `url(${background})` : "none",
              opacity: opacities[index],
              transform: reducedMotion ? "none" : `scale(${1.035 + progresses[index] * 0.085})`,
            }}
          >
            {mountedVideos.has(index) && (
              <ScrubVideo
                index={index}
                scene={scene}
                register={registerVideo}
                scheduleSeek={scheduleSeek}
                userReady={userReadyRef}
              />
            )}
          </div>
        );
      })}
      <div className="stage__vignette" />
    </div>
  );
}
