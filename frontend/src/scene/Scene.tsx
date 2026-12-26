import { useEffect, useRef } from "react";

import { Wordmark } from "../Wordmark";

/** The truck driving through the weather. Only a picture: the page works without it. */
export function Scene({ isHurrying }: { isHurrying: boolean }) {
  const container = useRef<HTMLDivElement>(null);
  const lettering = useRef<HTMLDivElement>(null);
  // Read by the running scene, which must not start anew when this changes.
  const hurry = useRef(isHurrying);

  useEffect(() => {
    hurry.current = isHurrying;
  }, [isHurrying]);

  useEffect(() => {
    let isUnmounted = false;
    let unmountScene = () => {};
    // Loaded after the form, so that it never keeps the driver waiting.
    import("./mountScene")
      .then(({ mountScene }) => {
        if (isUnmounted) return;
        unmountScene = mountScene(container.current!, lettering.current!, () => hurry.current);
      })
      .catch(() => {});
    return () => {
      isUnmounted = true;
      unmountScene();
    };
  }, []);

  return (
    <div ref={container} className="scene" aria-hidden="true">
      {/* Out of sight behind the trailer, until it glides from there to the results page. */}
      <div ref={lettering} className="lettering" hidden>
        <Wordmark />
      </div>
    </div>
  );
}
