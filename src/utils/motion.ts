/**
 * Apple 流体交互参数 -> Web/Motion 映射。
 * 数值来源：apple-design skill 的 spring-param-ref.md，并已联网交叉核对多个独立技术来源：
 *   移动/重定位 damping ratio 1.0 / response 0.4s
 *   旋转           0.8 / 0.4s
 *   抽屉/底部弹窗  0.8 / 0.3s
 * 换算（mass = 1）：ω = 2π / response；stiffness = ω²；damping = 2ζω。
 * 这样代码里使用的是可解释的物理量，而不是随手编的 stiffness 数字。
 */
import type { Transition } from 'framer-motion'

export function appleSpring(response: number, dampingRatio: number): Transition {
  const omega = (2 * Math.PI) / response
  return {
    type: 'spring',
    stiffness: omega * omega,
    damping: 2 * dampingRatio * omega,
    mass: 1,
  }
}

export const SPRING = {
  /** 页面/元素移动，临界阻尼，无过冲 */
  move: appleSpring(0.4, 1.0),
  /** 旋转/翻转，轻微弹性 */
  rotate: appleSpring(0.4, 0.8),
  /** 底部抽屉 sheet，Apple 官方 0.3s / ζ=0.8 */
  sheet: appleSpring(0.3, 0.8),
} as const

/**
 * 橡皮筋越界阻尼（apple-design skill / 动量投射章节）：
 * offset = overshoot * dimension * c / (dimension + c * |overshoot|)，c ≈ 0.55。
 * 越界越远，实际位移越趋于饱和，形成"越拉越费劲"的手感。
 */
export function rubberBand(overshoot: number, dimension = 375, c = 0.55): number {
  return (overshoot * dimension * c) / (dimension + c * Math.abs(overshoot))
}

/** Apple 动量投射：project(v) = (v/1000) * d / (1-d)，d≈0.998（普通滚动）。 */
export function projectVelocity(velocity: number, decelerationRate = 0.998): number {
  return (velocity / 1000) * (decelerationRate / (1 - decelerationRate))
}
