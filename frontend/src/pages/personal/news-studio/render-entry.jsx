import React from 'react'
import { Composition, registerRoot } from 'remotion'
import { NEWS_FPS, NewsComposition, newsDimensions } from './NewsComposition'

function NewsRenderRoot() {
  return <Composition
    id="NewsStoryboard"
    component={NewsComposition}
    fps={NEWS_FPS}
    width={720}
    height={1280}
    durationInFrames={NEWS_FPS}
    defaultProps={{ scenes: [] }}
    calculateMetadata={({ props }) => ({
      ...newsDimensions(props.videoFormat),
      durationInFrames: props.durationSeconds * NEWS_FPS,
    })}
  />
}

registerRoot(NewsRenderRoot)
