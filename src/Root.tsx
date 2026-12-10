import React from "react";
import { Composition } from "remotion";
import { FilmShort, FILM_FRAMES, FILM_W, FILM_H } from "./videos/space/Film";
import { FilmShort as Test5sShort, FILM_FRAMES as TEST5S_FRAMES, FILM_W as TEST5S_W, FILM_H as TEST5S_H } from "./videos/test5s/Film";

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="Film" component={FilmShort} durationInFrames={FILM_FRAMES} fps={30} width={FILM_W} height={FILM_H} />
    <Composition id="Test5s" component={Test5sShort} durationInFrames={TEST5S_FRAMES} fps={30} width={TEST5S_W} height={TEST5S_H} />
  </>
);
