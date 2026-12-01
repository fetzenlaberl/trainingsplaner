import { Circle, Ellipse, Group, Line } from 'react-konva'
import { contrastTextColor, shadeColor } from '../items/colors'
import type { FigurePose, Kit } from '../model/types'
import { MeterText } from './MeterText'

// Player figures seen from the side (own drawings), in the style of the figure dummies.
// Units are meters, origin in the middle of the body, feet at about y = 1.05, facing right.

type P = [number, number]

interface Pose {
  neck: P
  hip: P
  /** Each arm: shoulder → elbow → hand (back arm first, drawn behind the body) */
  arms: [P, P, P][]
  /** Each leg: hip → knee → ankle, with the boot pointing along `toe` (back leg first) */
  legs: { points: [P, P, P]; toe: P }[]
  /** Gloves on the hands (goalkeeper) */
  gloves?: boolean
  /** Head center when the body is not upright (lying, diving); usually just above the neck */
  head?: P
  /** Turn of the head in degrees (the hair follows), for lying and diving bodies */
  tilt?: number
  /** Height of the ground below a jumping or diving body (for the shadow); usually below the feet */
  ground?: number
  /** Ball held in the hands (throw-in, catch, keeper throw) */
  ball?: P
}

const STAND: Pose = {
  neck: [0, -0.5],
  hip: [0, 0.22],
  arms: [
    [[-0.04, -0.42], [-0.08, -0.05], [-0.05, 0.25]],
    [[0.04, -0.42], [0.08, -0.05], [0.1, 0.25]],
  ],
  legs: [
    { points: [[-0.05, 0.25], [-0.07, 0.62], [-0.08, 1]], toe: [0.16, 0] },
    { points: [[0.05, 0.25], [0.07, 0.62], [0.08, 1]], toe: [0.16, 0] },
  ],
}

export const FIGURE_POSES: Record<FigurePose, Pose> = {
  stand: STAND,
  // Drawn separately (FrontFigure); this side pose is only a fallback.
  front: STAND,
  run: {
    neck: [0.14, -0.5],
    hip: [0, 0.2],
    arms: [
      [[0.08, -0.42], [-0.16, -0.18], [-0.3, 0.06]],
      [[0.12, -0.42], [0.3, -0.2], [0.42, -0.42]],
    ],
    legs: [
      { points: [[-0.02, 0.24], [-0.18, 0.58], [-0.5, 0.78]], toe: [0.06, 0.15] },
      { points: [[0.02, 0.24], [0.34, 0.5], [0.24, 0.92]], toe: [0.16, 0.02] },
    ],
  },
  // Strong forward lean, long stride, arms swinging high.
  sprint: {
    neck: [0.32, -0.42],
    hip: [0.02, 0.2],
    arms: [
      [[0.26, -0.36], [0.02, -0.16], [-0.14, 0.08]],
      [[0.3, -0.36], [0.52, -0.2], [0.64, -0.46]],
    ],
    legs: [
      { points: [[0, 0.24], [-0.26, 0.56], [-0.62, 0.66]], toe: [0.04, 0.16] },
      { points: [[0.04, 0.24], [0.44, 0.36], [0.4, 0.78]], toe: [0.16, 0.04] },
    ],
  },
  // Pass with the inside of the foot: standing leg next to the ball, foot turned out.
  pass: {
    neck: [0.02, -0.5],
    hip: [0, 0.2],
    arms: [
      [[-0.04, -0.42], [-0.26, -0.2], [-0.44, -0.04]],
      [[0.04, -0.42], [0.24, -0.22], [0.4, -0.08]],
    ],
    legs: [
      { points: [[-0.04, 0.24], [-0.04, 0.62], [-0.06, 1]], toe: [0.16, 0] },
      { points: [[0.04, 0.24], [0.22, 0.6], [0.34, 0.92]], toe: [0.05, 0.07] },
    ],
  },
  // Shot: upper body leaning back, kicking leg swinging through high, arms wide.
  shoot: {
    neck: [-0.14, -0.48],
    hip: [0, 0.2],
    arms: [
      [[-0.1, -0.4], [-0.38, -0.36], [-0.62, -0.52]],
      [[-0.06, -0.4], [0.18, -0.18], [0.42, -0.26]],
    ],
    legs: [
      { points: [[-0.04, 0.24], [-0.08, 0.62], [-0.12, 1]], toe: [0.16, 0] },
      { points: [[0.04, 0.24], [0.38, 0.3], [0.7, 0.16]], toe: [0.12, -0.1] },
    ],
  },
  keeper: {
    neck: [0, -0.5],
    hip: [0, 0.2],
    arms: [
      [[-0.06, -0.42], [-0.36, -0.58], [-0.48, -0.88]],
      [[0.06, -0.42], [0.36, -0.58], [0.48, -0.88]],
    ],
    legs: [
      { points: [[-0.06, 0.24], [-0.24, 0.6], [-0.34, 1]], toe: [-0.14, 0] },
      { points: [[0.06, 0.24], [0.24, 0.6], [0.34, 1]], toe: [0.14, 0] },
    ],
    gloves: true,
  },
  demand: {
    ...STAND,
    arms: [
      [[-0.04, -0.42], [-0.08, -0.05], [-0.05, 0.25]],
      [[0.04, -0.44], [0.14, -0.8], [0.18, -1.12]],
    ],
  },
  // Dribbling: slight forward lean, short steps, the front foot close to the ball, arms out for balance.
  dribble: {
    neck: [0.1, -0.48],
    hip: [0, 0.2],
    arms: [
      [[0.06, -0.4], [-0.16, -0.22], [-0.34, -0.12]],
      [[0.1, -0.4], [0.28, -0.2], [0.36, 0.02]],
    ],
    legs: [
      { points: [[-0.02, 0.24], [-0.08, 0.62], [-0.18, 0.98]], toe: [0.14, 0.02] },
      { points: [[0.02, 0.24], [0.24, 0.56], [0.3, 0.94]], toe: [0.16, 0] },
    ],
  },
  // Header: jumping, body arched back, head forward, arms up for the take-off.
  header: {
    neck: [0.06, -0.62],
    hip: [-0.04, 0.08],
    head: [0.17, -0.85],
    tilt: 18,
    ground: 1.12,
    arms: [
      [[0, -0.54], [-0.3, -0.62], [-0.5, -0.78]],
      [[0.04, -0.54], [0.3, -0.56], [0.44, -0.74]],
    ],
    legs: [
      { points: [[-0.06, 0.12], [-0.22, 0.46], [-0.46, 0.6]], toe: [0.04, 0.15] },
      { points: [[-0.02, 0.12], [0.14, 0.46], [-0.02, 0.76]], toe: [0.15, 0.04] },
    ],
  },
  // Sliding tackle: leaning far back, the front leg stretched along the ground, the back leg bent under.
  tackle: {
    neck: [-0.38, 0.18],
    hip: [-0.1, 0.78],
    head: [-0.49, -0.05],
    tilt: -25,
    ground: 1.04,
    arms: [
      [[-0.36, 0.24], [-0.56, 0.5], [-0.7, 0.86]],
      [[-0.34, 0.24], [-0.1, 0.06], [0.12, -0.1]],
    ],
    legs: [
      { points: [[-0.12, 0.8], [0.12, 0.9], [-0.18, 0.97]], toe: [0.06, 0.04] },
      { points: [[-0.06, 0.78], [0.32, 0.86], [0.72, 0.92]], toe: [0.12, -0.06] },
    ],
  },
  // Throw-in: both arms behind the head with the ball, feet on the ground.
  throwIn: {
    neck: [-0.06, -0.5],
    hip: [0, 0.22],
    ball: [-0.22, -1.14],
    arms: [
      [[-0.08, -0.42], [-0.34, -0.66], [-0.3, -1.02]],
      [[-0.04, -0.42], [0.16, -0.74], [-0.12, -1.04]],
    ],
    legs: [
      { points: [[-0.04, 0.25], [-0.1, 0.62], [-0.14, 1]], toe: [0.16, 0] },
      { points: [[0.04, 0.25], [0.12, 0.62], [0.16, 1]], toe: [0.16, 0] },
    ],
  },
  // Goalkeeper dives: body flat in the air, arms stretched out ahead, legs trailing.
  keeperDive: {
    neck: [0.32, -0.08],
    hip: [-0.3, 0.1],
    head: [0.56, -0.16],
    tilt: 75,
    ground: 1.05,
    gloves: true,
    arms: [
      [[0.28, -0.12], [0.56, -0.24], [0.84, -0.3]],
      [[0.3, -0.06], [0.6, -0.1], [0.88, -0.12]],
    ],
    legs: [
      { points: [[-0.32, 0.08], [-0.68, 0.02], [-1.02, 0.04]], toe: [-0.04, -0.14] },
      { points: [[-0.28, 0.14], [-0.62, 0.22], [-0.94, 0.3]], toe: [-0.02, -0.14] },
    ],
  },
  // Goalkeeper catches: knees slightly bent, the ball held in both hands in front of the chest.
  keeperCatch: {
    neck: [0.06, -0.46],
    hip: [0, 0.24],
    gloves: true,
    ball: [0.47, -0.34],
    arms: [
      [[0.02, -0.38], [0.2, -0.3], [0.38, -0.36]],
      [[0.06, -0.38], [0.26, -0.26], [0.42, -0.3]],
    ],
    legs: [
      { points: [[-0.04, 0.27], [-0.1, 0.62], [-0.12, 1]], toe: [0.16, 0] },
      { points: [[0.04, 0.27], [0.16, 0.62], [0.14, 1]], toe: [0.16, 0] },
    ],
  },
  // Goalkeeper throws the ball out overarm: ball high behind, the other arm pointing the way, stepping forward.
  keeperThrow: {
    neck: [0.04, -0.5],
    hip: [0, 0.2],
    gloves: true,
    ball: [-0.34, -1.08],
    arms: [
      [[0, -0.42], [-0.32, -0.6], [-0.32, -0.96]],
      [[0.06, -0.42], [0.3, -0.48], [0.54, -0.56]],
    ],
    legs: [
      { points: [[-0.02, 0.24], [-0.2, 0.6], [-0.4, 0.96]], toe: [0.12, 0.05] },
      { points: [[0.02, 0.24], [0.26, 0.58], [0.34, 0.98]], toe: [0.16, 0] },
    ],
  },
}

export const FIGURE_POSE_ORDER: FigurePose[] = [
  'stand',
  'front',
  'run',
  'sprint',
  'dribble',
  'pass',
  'shoot',
  'header',
  'tackle',
  'throwIn',
  'demand',
  'keeper',
  'keeperDive',
  'keeperCatch',
  'keeperThrow',
]

export const FIGURE_POSE_NAMES: Record<FigurePose, string> = {
  stand: 'stehend',
  front: 'von vorne',
  run: 'laufend',
  sprint: 'sprintend',
  pass: 'passend',
  shoot: 'schießend',
  keeper: 'Torwart',
  demand: 'Ball fordernd',
  dribble: 'dribbelnd',
  header: 'Kopfball',
  tackle: 'Grätsche',
  throwIn: 'Einwurf',
  keeperDive: 'Torwart hechtet',
  keeperCatch: 'Torwart fängt',
  keeperThrow: 'Torwart wirft ab',
}

/** Match officials seen from the side: the referee points with the arm, the assistant raises the flag. */
export type Official = 'referee' | 'assistant'

const OFFICIAL_POSES: Record<Official, Pose> = {
  referee: {
    ...STAND,
    arms: [
      [[-0.04, -0.42], [-0.08, -0.05], [-0.05, 0.25]],
      [[0.04, -0.42], [0.3, -0.47], [0.58, -0.5]],
    ],
  },
  assistant: {
    ...STAND,
    arms: [
      [[-0.04, -0.42], [-0.08, -0.05], [-0.05, 0.25]],
      [[0.04, -0.44], [0.12, -0.78], [0.14, -1.06]],
    ],
  },
}

const FLAG_RED = '#dc2626'
const FLAG_YELLOW = '#facc15'

/** Assistant's flag: short pole in the hand, red and yellow checks at the top, pointing forward. */
export function OfficialFlag({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  const w = 0.21 * scale
  const h = 0.15 * scale
  const top = y - 0.42 * scale
  return (
    <Group>
      <Line points={[x, y + 0.2 * scale, x, top]} stroke="#e5e7eb" strokeWidth={0.05 * scale} lineCap="round" />
      {[0, 1].map((col) =>
        [0, 1].map((row) => (
          <Line
            key={`${col}${row}`}
            points={[x + col * w, top + row * h, x + (col + 1) * w, top + row * h, x + (col + 1) * w, top + (row + 1) * h, x + col * w, top + (row + 1) * h]}
            closed
            fill={(col + row) % 2 === 0 ? FLAG_RED : FLAG_YELLOW}
          />
        )),
      )}
      <Line points={[x, top, x + 2 * w, top, x + 2 * w, top + 2 * h, x, top + 2 * h]} closed stroke={OUTLINE} strokeWidth={0.02 * scale} />
    </Group>
  )
}

const SKIN = '#c98e64'
const HAIR = '#3f2a1d'
const SHORTS = '#1f2937'
const BOOT = '#111827'
const GLOVE = '#f1f5f9'
const SHADOW = 'rgba(0,0,0,0.28)'
const OUTLINE = 'rgba(0,0,0,0.35)'

const flat = (points: P[]) => points.flatMap(([x, y]) => [x, y])

/** Sock and shorts colors: own kit colors, otherwise socks in a darker shirt color and dark shorts. */
function kitColors(color: string, kit: Kit | undefined): { sock: string; backSock: string; shorts: string } {
  if (kit?.socks) return { sock: kit.socks, backSock: shadeColor(kit.socks, -0.25), shorts: kit.shorts ?? SHORTS }
  return { sock: shadeColor(color, -0.15), backSock: shadeColor(color, -0.35), shorts: kit?.shorts ?? SHORTS }
}
const towards = (a: P, b: P, t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]

/**
 * A player figure in the given pose; `mirrored` faces it to the left.
 * The shirt (and socks) take the color, the number stays readable when mirrored.
 */
export function PlayerFigureShape({
  color,
  pose,
  label,
  mirrored,
  official,
  kit,
}: {
  color: string
  pose: FigurePose
  label: string
  mirrored: boolean
  /** Referee or assistant instead of a player (own pose; the assistant holds the flag) */
  official?: Official
  /** Own colors of shorts and socks (missing = dark shorts, socks in the shirt color) */
  kit?: Kit
}) {
  if (pose === 'front' && !official) return <FrontFigure color={color} label={label} kit={kit} />
  const p = official ? OFFICIAL_POSES[official] : (FIGURE_POSES[pose] ?? STAND)
  const dark = shadeColor(color, -0.35)
  const { sock, backSock, shorts } = kitColors(color, kit)
  const limb = { lineCap: 'round' as const, lineJoin: 'round' as const }
  const arm = ([shoulder, elbow, hand]: [P, P, P], key: number) => (
    <Group key={`arm-${key}`}>
      <Line points={flat([shoulder, elbow, hand])} stroke={SKIN} strokeWidth={0.11} {...limb} />
      {/* short sleeve */}
      <Line points={flat([shoulder, towards(shoulder, elbow, 0.55)])} stroke={key === 0 ? dark : color} strokeWidth={0.16} {...limb} />
      {p.gloves && <Circle x={hand[0]} y={hand[1]} radius={0.09} fill={GLOVE} stroke={OUTLINE} strokeWidth={0.02} />}
    </Group>
  )
  const leg = ({ points: [hip, knee, ankle], toe }: Pose['legs'][number], key: number) => (
    <Group key={`leg-${key}`}>
      <Line points={flat([hip, knee])} stroke={SKIN} strokeWidth={0.15} {...limb} />
      <Line points={flat([towards(knee, ankle, 0.15), ankle])} stroke={key === 0 ? backSock : sock} strokeWidth={0.14} {...limb} />
      <Line points={flat([ankle, [ankle[0] + toe[0], ankle[1] + toe[1]]])} stroke={BOOT} strokeWidth={0.12} {...limb} />
    </Group>
  )
  const [backArm, frontArm] = p.arms
  const [backLeg, frontLeg] = p.legs
  const chest = towards(p.neck, p.hip, 0.4)
  // Mirroring flips the drawing, but the number must not be shown backwards.
  const numberX = mirrored ? -chest[0] : chest[0]
  const feetY = p.ground ?? Math.max(...p.legs.map((l) => l.points[2][1])) + 0.06
  const head: P = p.head ?? [p.neck[0] + 0.03, p.neck[1] - 0.26]
  const tilt = p.tilt ?? 0
  // The hair sits on top of the head and turns with it.
  const rad = (tilt * Math.PI) / 180
  const hair: P = [head[0] - 0.05 * Math.cos(rad) + 0.1 * Math.sin(rad), head[1] - 0.05 * Math.sin(rad) - 0.1 * Math.cos(rad)]

  return (
    <Group>
      <Ellipse x={0.35} y={feetY} radiusX={0.7} radiusY={0.18} fill={SHADOW} rotation={-6} />
      <Group scaleX={mirrored ? -1 : 1}>
        {arm(backArm, 0)}
        {leg(backLeg, 0)}
        {/* shorts */}
        <Line points={flat([towards(p.neck, p.hip, 0.85), [p.hip[0], p.hip[1] + 0.1]])} stroke={shorts} strokeWidth={0.36} {...limb} />
        {leg(frontLeg, 1)}
        {/* shirt */}
        <Line points={flat([p.neck, towards(p.neck, p.hip, 0.88)])} stroke={OUTLINE} strokeWidth={0.46} {...limb} />
        <Line points={flat([p.neck, towards(p.neck, p.hip, 0.88)])} stroke={color} strokeWidth={0.42} {...limb} />
        <Line points={flat([[p.neck[0] + 0.1, p.neck[1] + 0.05], [p.hip[0] + 0.1, p.hip[1] - 0.12]])} stroke={dark} strokeWidth={0.1} opacity={0.5} {...limb} />
        {/* head with hair */}
        <Circle x={head[0]} y={head[1]} radius={0.2} fill={SKIN} stroke={OUTLINE} strokeWidth={0.03} />
        <Ellipse x={hair[0]} y={hair[1]} radiusX={0.19} radiusY={0.11} rotation={tilt} fill={HAIR} />
        {official === 'assistant' && <OfficialFlag x={frontArm[2][0]} y={frontArm[2][1]} />}
        {arm(frontArm, 1)}
        {p.ball && <Circle x={p.ball[0]} y={p.ball[1]} radius={0.12} fill="#ffffff" stroke="#111827" strokeWidth={0.03} />}
      </Group>
      {label && (
        <MeterText
          text={label}
          x={numberX - 0.4}
          y={chest[1] - 0.2}
          width={0.8}
          height={0.4}
          align="center"
          verticalAlign="middle"
          fontSize={0.3}
          fontStyle="bold"
          fill={contrastTextColor(color)}
          wrap="none"
        />
      )}
    </Group>
  )
}

/** Standing player seen from the front: both arms and legs, number on the chest. */
function FrontFigure({ color, label, kit }: { color: string; label: string; kit?: Kit }) {
  const dark = shadeColor(color, -0.35)
  const { sock, shorts } = kitColors(color, kit)
  const limb = { lineCap: 'round' as const, lineJoin: 'round' as const }
  const side = (s: 1 | -1) => (
    <Group key={s}>
      {/* arm with short sleeve */}
      <Line points={[s * 0.27, -0.4, s * 0.36, -0.08, s * 0.36, 0.24]} stroke={SKIN} strokeWidth={0.11} {...limb} />
      <Line points={[s * 0.25, -0.42, s * 0.32, -0.22]} stroke={color} strokeWidth={0.17} {...limb} />
      {/* leg: thigh, sock, boot pointing slightly outwards */}
      <Line points={[s * 0.12, 0.32, s * 0.13, 0.66]} stroke={SKIN} strokeWidth={0.15} {...limb} />
      <Line points={[s * 0.13, 0.68, s * 0.14, 0.98]} stroke={sock} strokeWidth={0.14} {...limb} />
      <Ellipse x={s * 0.17} y={1.02} radiusX={0.1} radiusY={0.06} fill={BOOT} />
    </Group>
  )
  return (
    <Group>
      <Ellipse x={0.12} y={1.07} radiusX={0.55} radiusY={0.14} fill={SHADOW} />
      {side(-1)}
      {side(1)}
      {/* shorts */}
      <Line points={[-0.24, 0.12, 0.24, 0.12, 0.26, 0.36, 0.02, 0.36, 0, 0.3, -0.02, 0.36, -0.26, 0.36]} closed fill={shorts} stroke={OUTLINE} strokeWidth={0.02} />
      {/* shirt */}
      <Line points={[-0.26, -0.46, 0.26, -0.46, 0.25, 0.16, -0.25, 0.16]} closed tension={0.08} fill={color} stroke={OUTLINE} strokeWidth={0.03} />
      <Line points={[0.16, -0.42, 0.18, 0.12]} stroke={dark} strokeWidth={0.08} opacity={0.35} {...limb} />
      <Line points={[-0.08, -0.46, 0, -0.38, 0.08, -0.46]} stroke={dark} strokeWidth={0.04} {...limb} />
      {/* neck and head with hair */}
      <Line points={[0, -0.5, 0, -0.56]} stroke={SKIN} strokeWidth={0.1} {...limb} />
      <Circle y={-0.76} radius={0.2} fill={SKIN} stroke={OUTLINE} strokeWidth={0.03} />
      <Ellipse y={-0.88} radiusX={0.2} radiusY={0.1} fill={HAIR} />
      {label && (
        <MeterText
          text={label}
          x={-0.4}
          y={-0.36}
          width={0.8}
          height={0.4}
          align="center"
          verticalAlign="middle"
          fontSize={0.3}
          fontStyle="bold"
          fill={contrastTextColor(color)}
          wrap="none"
        />
      )}
    </Group>
  )
}

/** Faces left when the item looks to the left on screen (screen angle between 90° and 270°). */
export function figureMirrored(screenRotation: number): boolean {
  return Math.cos((screenRotation * Math.PI) / 180) < -1e-6
}
