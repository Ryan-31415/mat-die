// Only the evaluation copies are transformed. Original worktrees/engine remain untouched.
export function instrument(path, raw, counts) {
  let source = raw.replaceAll('\r\n', '\n');
  const header = "import { stage5Enabled, stage5Emit } from '@/test/stage5/observer';\n";
  function replace(anchor, addition, expected = 1) {
    const found = source.split(anchor).length - 1;
    if (found !== expected) throw Error(`Observer anchor mismatch: ${path}: ${anchor.slice(0, 70)} (${found})`);
    source = source.replaceAll(anchor, addition); counts.push({ path, anchor, occurrences: found });
  }
  if (path === 'src/hooks/ai/controller.ts') {
    const select = 'let selected = ordinary.reduce((a, b) => a.score <= b.score ? a : b);';
    replace(select, select + '\n    const stage5OriginalSelection = selected;');
    const coil = '    if (coilId && selected.motion.trajectory) {';
    replace(coil, `    if (stage5Enabled() && id === 'scientist' && player.isChargingSkill) {
      stage5Emit('scientist-choice', { now, playerId: player.id, self: player, opponent,
        originalIndex: variants.indexOf(stage5OriginalSelection), selectedIndex: variants.indexOf(selected),
        choices: variants.map(v => ({ proposal: v.proposal, risk: v.motion.risk, score: v.score })) });
    }
${coil}`);
    return header + source;
  }
  if (path === 'src/hooks/ai/diagnostics.ts') {
    const guard = '  if (!metrics || before === after) return;';
    replace(guard, guard + "\n  if (stage5Enabled()) stage5Emit('health', { target, before, after, source });");
    return header + source;
  }
  if (path === 'src/hooks/useGameEngine.ts') {
    const hacker = "            if (character.id === 'hacker') projectile.isSwapMissile = inOwnPacketBlock;";
    replace(hacker, hacker + "\n            if (stage5Enabled() && character.id === 'hacker') stage5Emit('spawn', { now, projectile, player: updatedPlayer, actionId: diagnostics?.entityActionIds[projectile.id] });");
    const orb = '        projectile.y = updatedPlayer.y + PLAYER_SIZE / 2 - projectile.height / 2;';
    replace(orb, orb + "\n        if (stage5Enabled()) stage5Emit('spawn', { now, projectile, player: updatedPlayer, actionId: diagnostics?.entityActionIds[projectile.id], chargeDuration });");
    const overcharge = '            const selfDamageResult = applyDamage(updatedPlayer, selfDamage);';
    replace(overcharge, overcharge + "\n            if (stage5Enabled()) stage5Emit('overcharge', { now, playerId: player.id, chargeDuration, damage: selfDamageResult.dealt });");
    const world = '          if (contact.time >= Math.min(bodyBlockTime, swordTime)) break;';
    replace(world, world + "\n          if (stage5Enabled()) stage5Emit('contact', { now, projectile: proj, contact: contact.kind, targetId: contact.kind === 'vine' ? vine?.id : hitCoil?.id });");
    const sword = '        if (firstSword && swordTime < bodyTime) {';
    replace(sword, sword + "\n          if (stage5Enabled()) stage5Emit('contact', { now, projectile: proj, contact: 'sword', targetId: firstSword.id });");
    const shield = "                if (fromFront) {\n                  recordBlocked(diagnostics, currentTarget, proj.damage);";
    replace(shield, "                if (fromFront) {\n                  if (stage5Enabled()) stage5Emit('contact', { now, projectile: proj, contact: 'shield', targetId: currentTarget.id });\n                  recordBlocked(diagnostics, currentTarget, proj.damage);");
    const hit = "const damageRes = applyDamage(target, proj.damage, false, entityDamageSource(diagnostics, proj, 'direct'));";
    // Both bat and ordinary projectile contacts are real, not prospective hitIds.
    replace(hit, "if (stage5Enabled()) stage5Emit('contact', { now, projectile: proj, contact: 'enemy', targetId: target.id, targetIsClone: !!target.isClone });\n            " + hit, 1);
    const ordinaryHit = "const damageRes = applyDamage(currentTarget, finalDamage, false, entityDamageSource(diagnostics, proj, 'direct'));";
    replace(ordinaryHit, "if (stage5Enabled()) stage5Emit('contact', { now, projectile: proj, contact: 'enemy', targetId: currentTarget.id, targetIsClone: !!currentTarget.isClone });\n              " + ordinaryHit);
    const swap = '                currentTarget.y = tempY;';
    replace(swap, swap + `
                if (stage5Enabled()) stage5Emit('swap', { now, projectileId: proj.id, ownerId: proj.ownerId,
                  targetId: currentTarget.id, targetIsClone: !!currentTarget.isClone,
                  actionId: diagnostics?.entityActionIds[proj.id],
                  before: { attacker: { x: tempX, y: tempY }, victim: { x: attacker.x, y: attacker.y } },
                  after: { attacker: { x: attacker.x, y: attacker.y }, victim: { x: currentTarget.x, y: currentTarget.y } },
                  hazards: hazardZones, lightning: prev.lightningStrikes, mapId });`);
    return header + source;
  }
  return raw;
}
