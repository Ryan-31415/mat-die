import type { AIFrame } from '@/ai/observation/world';
import type { OpponentForecast } from '@/ai/prediction/opponentForecast';
import { PLAYER_SIZE, type Player } from '@/types/game';
import { playerMoveSpeed } from '@/types/combatPhysics';
import { navigationGoal, support, type Point } from './navigation';

const arrivalMs = 300;

/** A descending opponent may land on our ledge before we can chase their
 * current height. A mean position in the air is not a destination. */
export function landingGoal(frame: AIFrame, player: Player, enemy: Player, original: Point, preferred: number,
  avoid: string | undefined, forecast: OpponentForecast, prediction: number) {
  if (!player.character || !enemy.character || !player.isGrounded || player.isShielding || player.isChargingSkill || player.isFlying ||
      player.rootDuration || player.isDashing || player.isEvading || player.isHacked ||
      Math.abs(player.knockbackVelocityX) > 1 || Math.abs(player.knockbackVelocityY) > 1 ||
      enemy.isGrounded || enemy.isFlying || enemy.isInvulnerable || enemy.isEvading ||
      enemy.velocityY + enemy.knockbackVelocityY <= 0 || player.y - enemy.y <= PLAYER_SIZE ||
      Math.abs(original.y - player.y) <= PLAYER_SIZE || !forecast.hasMotionEvidence ||
      forecast.horizonMs < arrivalMs || prediction <= 0.5) return;
  const primary = forecast.aimAt(arrivalMs);
  if (primary.phase !== 'ground' || !primary.platformId) return;
  const ledge = support(player, frame.world.platforms);
  if (ledge?.id !== primary.platformId || support(primary, frame.world.platforms) !== ledge) return;

  let mass = 0;
  for (const point of forecast.at(arrivalMs).points) {
    if (point.phase === 'ground' && point.platformId === ledge.id && Math.abs(point.x - primary.x) < 2 * PLAYER_SIZE)
      mass += point.weight;
  }
  if (mass * prediction <= 0.5) return;
  const goal = navigationGoal(player, primary, frame, preferred, avoid);
  if (Math.abs(goal.y - original.y) <= PLAYER_SIZE) return;
  // This is a reach filter for proposing a goal. The coupled plan still
  // checks the actual trajectory, exposure and legal attack geometry.
  const gap = Math.abs(player.x - primary.x);
  const finalGap = Math.abs(goal.x - primary.x);
  const travel = playerMoveSpeed(player, frame.world.now) * arrivalMs / 1000;
  const closes = Math.min(Math.max(0, gap - finalGap), travel);
  const canAttack = player.attackCooldownRemaining <= arrivalMs &&
    gap <= player.character.attackRange + PLAYER_SIZE / 2 + closes;
  if (!canAttack) {
    // During recovery only consider opening distance from an opponent who
    // can threaten this ledge. Unknown readiness is insufficient evidence.
    if (gap >= enemy.character.attackRange + PLAYER_SIZE / 2 || finalGap <= gap ||
        forecast.ability('attack').readyWithoutUseProbability[arrivalMs / 100] !== 1) return;
  }
  return { goal, mass, arrivalMs, canAttack };
}
