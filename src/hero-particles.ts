export const heroParticles = {
  grid: {
    stackBelow: 940,
    widthFraction: .88,
    heightFraction: .60,
    pitchRange: [6, 8.6],
    letterWidth: .90,
    diameterRatio: .65,
    letterGap: .16,
    wordGap: .44,
    lineGap: .30,
    // [available width in CSS pixels, primary stroke in dots]
    strokes: [[1680, 5], [1190, 4], [520, 3], [0, 2]],
    resizeBlend: .15,
  },
  pointer: {
    radiusFraction: .10,
    radiusRange: [58, 150],
    displacement: 3.05, // grid intervals, limited in CSS pixels below
    displacementRange: [12, 24],
    stiffness: 156.25, // unit mass, seconds
    damping: 25,
    recovery: .72,
    sampleMs: 17,
    segments: 12,
    illumination: .38,
    radiusGrowth: .09,
  },
  entrance: {
    duration: 1.72,
    direction: [.58, .12],
    resolve: .24,
  },
} as const;

export function heroCursorRadius(width: number) {
  const {radiusFraction, radiusRange: [min, max]} = heroParticles.pointer;
  return Math.max(min, Math.min(max, width * radiusFraction));
}
