import { useEffect, useRef } from "react";

/** The truck driving through the weather. Only a picture: the page works without it. */
export function Scene() {
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let isUnmounted = false;
    let unmountScene = () => {};
    // Loaded after the form, so that it never keeps the driver waiting.
    import("./mountScene")
      .then(({ mountScene }) => {
        if (!isUnmounted) unmountScene = mountScene(container.current!);
      })
      .catch(() => {});
    return () => {
      isUnmounted = true;
      unmountScene();
    };
  }, []);

  return <div ref={container} className="scene" aria-hidden="true" />;
}
