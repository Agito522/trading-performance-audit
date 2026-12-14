import { dist } from './geometry'
import type { CircleDirection, Point } from './types'

/**
 * Screen coordinates grow downward. A positive turn around the center is clockwise
 * on the screen: top, then right, then bottom, then left.
 * A short or nearly straight stroke stays "undecided" so a tiny wiggle never nags.
 */
export function circleDirection(points: Point[], center: Point, minLength: number): CircleDirection {
  if (points.length < 3) return 'undecided'
  let turn = 0
  let length = 0
  for (let i = 1; i < points.length; i++) {
    const ax = points[i - 1].x - center.x
    const ay = points[i - 1].y - center.y
    const bx = points[i].x - center.x
    const by = points[i].y - center.y
    turn += ax * by - ay * bx
    length += dist(points[i - 1], points[i])
  }
  if (length < minLength) return 'undecided'
  if (Math.abs(turn) / length < 0.012) return 'undecided'
  return turn > 0 ? 'clockwise' : 'counterclockwise'
}

/** Counterclockwise is accepted. The only response is a gentle hint, never a failure. */
export function directionHint(direction: CircleDirection): 'none' | 'try-clockwise' {
  return direction === 'counterclockwise' ? 'try-clockwise' : 'none'
}
