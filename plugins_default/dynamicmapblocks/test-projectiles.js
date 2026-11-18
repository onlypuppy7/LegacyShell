//node plugins_default/dynamicmapblocks/test-projectiles.js
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { test, after } from 'node:test';
import BABYLON from 'babylonjs';
import { misc, ss } from '#misc';
import ColliderConstructor from '#collider';
import { Bullet, Rocket, Grenade } from '#bullets';
import { plugins } from '#plugins';
import { DynamicMapBlocksPlugin } from './shared.js';
import { PlatformWorld } from './platforms.js';
import * as lagcomp from '../lagcompensation/lagcomp.js';

misc.instantiateSS(import.meta, [], true, true);
const engine = new BABYLON.NullEngine(), scene = new BABYLON.Scene(engine);
const house = await new Promise((resolve, reject) => BABYLON.SceneLoader.ImportMesh('', '',
    'data:' + fs.readFileSync(new URL('../burntblocksets/models/Sisyphus House.babylon', import.meta.url), 'utf8'), scene,
    loaded => resolve(loaded.find(mesh => mesh.name === 'sisyphus.house-blockout.mesh')), null, (_, message) => reject(Error(message))));
house.colliderType = 'mesh'; house.colliderMesh = house.getChildMeshes()[0]; house.setEnabled(false);
DynamicMapBlocksPlugin.install(plugins);
const collider = new ColliderConstructor(scene), map = { width: 24, height: 8, depth: 24, data: [] };
for (let x = 0; x < map.width; x++) map.data[x] = Array.from({ length: map.height }, () => Array.from({ length: map.depth }, () => ({})));
const sources = [null, house, { colliderType: 'full' }];
map.data[8][1][3] = { idx: 1, mesh: house };
collider.setParams(map, sources);
const recycle = shot => { shot.active = false; };
const room = { Collider: collider, map, players_by_id: [], gameOptions: { plugins: {} }, munitionsManager: {
    bulletPool: { recycle }, rocketPool: { recycle }, grenadePool: { recycle }, update() {},
} };
ss.room = room;
const hits = [];
const player = (id, x, z = 5) => ({ id, name: 'test' + id, team: 0, x, y: 1, z, playing: true,
    predicted: { x, y: 1, z }, Collider: collider, client: { room }, platformTime: 0,
    modifiers: { scale: 1, damageModifier: 1, bulletSpeedModifier: 1, grenadeTimerModifier: 1, grenadeBounceModifier: 1 },
    hit(damage) { hits.push({ id, damage }); },
});
function reset() {
    hits.length = 0; room.players_by_id.length = 0;
    DynamicMapBlocksPlugin.configure(collider, { width: 24, height: 8, depth: 24,
        data: { [house.name]: [{ x: 8, y: 1, z: 3 }] } }, sources);
}
function shoot(from, target, velocity = .5, Shot = Bullet, team = 0) {
    const shooter = player(0, from), victim = player(1, target);
    shooter.team = team;
    room.players_by_id = [shooter, victim];
    const shot = new Shot({ room });
    shot.fireThis(shooter, new BABYLON.Vector3(from, 1.32, 5), new BABYLON.Vector3(Math.sign(target - from) * 30, 0, 0),
        { velocity, damage: Shot === Rocket ? 130 : 20, range: 30, radius: 3 });
    for (let i = 0; i < 100 && shot.active; i++) shot.update(1);
    return victim;
}

test('bullets cannot hit the damage sphere protruding through either side of the real house wall', () => {
    for (const [from, target] of [[6, 8.351], [10, 7.749]]) {
        reset();
        assert.equal(!!collider.playerCollidesWithMap(player(1, target)), false, 'the movement box is clear of the wall');
        shoot(from, target);
        assert.equal(hits.filter(hit => hit.id === 1).length, 0, 'no damage through the wall');
    }
});
test('bullet and rocket steps stop at the wall before checking a player beyond it', () => {
    for (const Shot of [Bullet, Rocket]) for (const velocity of [.5, 1.5]) {
        reset(); shoot(6, 8.9, velocity, Shot);
        assert.equal(hits.filter(hit => hit.id === 1).length, 0);
    }
});
test('players beside the wall can still be shot from their own side', () => {
    reset(); shoot(10, 8.351);
    assert.ok(hits.some(hit => hit.id === 1 && hit.damage > 0));
});
test('the real house doorway still lets shots and blasts through', () => {
    reset();
    const shooter = player(0, 11, 8), victim = player(1, 11, 6);
    room.players_by_id = [victim];
    const bullet = new Bullet({ room });
    bullet.fireThis(shooter, new BABYLON.Vector3(11, 1.32, 8), new BABYLON.Vector3(0, 0, -30), { velocity: .5, damage: 20, range: 30 });
    for (let i = 0; i < 100 && bullet.active; i++) bullet.update(1);
    assert.ok(hits.some(hit => hit.id === 1 && hit.damage > 0));
    hits.length = 0;
    const grenade = new Grenade({ room });
    Object.assign(grenade, { player: shooter, x: 11, y: 1.5, z: 8, damage: 130, ttl: 0 });
    grenade.update(1);
    assert.ok(hits.some(hit => hit.id === 1 && hit.damage > 0));
});
test('grenade and rocket blasts are stopped by house walls far outside the anchor cell', () => {
    for (const Shot of [Grenade, Rocket]) for (const target of [8.351, 8.9]) {
        reset();
        const shooter = player(0, 7.5), victim = player(1, target);
        room.players_by_id = [victim];
        const shot = new Shot({ room });
        Object.assign(shot, { player: shooter, x: 7.5, y: 1.5, z: 5, damage: 130, radius: 3, ttl: 0 });
        if (Shot === Grenade) shot.update(1); else shot.explode();
        assert.equal(hits.length, 0);
        assert.equal(shot.active, false);
        assert.equal(collider.platformWorld.hits.length, 0, 'blast cover queries do not count as bullet impacts');
    }
});
test('blasts in the same room still apply the usual damage falloff', () => {
    reset();
    const shooter = player(0, 10), victim = player(1, 8.9);
    room.players_by_id = [victim];
    const grenade = new Grenade({ room });
    Object.assign(grenade, { player: shooter, x: 10, y: 1.5, z: 5, damage: 130, radius: 3, ttl: 0 });
    grenade.update(1);
    assert.equal(hits.length, 1);
    assert.ok(Math.abs(hits[0].damage - 65 / Math.pow(1.1 * .7, 2)) < 1e-7);
});
test('maps without plugin bodies keep the original player ray helper', () => {
    reset(); collider.platformWorld = new PlatformWorld();
    const target = player(1, 8.351), ray = new BABYLON.Ray(new BABYLON.Vector3(7.5, 1.32, 5), new BABYLON.Vector3(.5, 0, 0), 1);
    assert.ok(collider.rayCollidesWithPlayerHelper(ray, target));
});
test('shot and blast cover follow the shooter team, independently of grenade collision', () => {
    for (const team of [1, 2]) {
        reset(); collider.platformWorld.bodies[0].definition.motion.collideBullets = 'blue';
        shoot(6, 8.9, .5, Bullet, team);
        assert.equal(hits.some(hit => hit.id === 1), team === 2);
        hits.length = 0;
        const shooter = player(0, 7.5), victim = player(1, 8.9);
        shooter.team = team; room.players_by_id = [victim];
        const grenade = new Grenade({ room });
        Object.assign(grenade, { player: shooter, x: 7.5, y: 1.5, z: 5, damage: 130, ttl: 0 });
        grenade.update(1);
        assert.equal(hits.some(hit => hit.id === 1), team === 2);
    }
});
test('a moving triangle wall blocks at its current position and leaves the passage open when it moves away', () => {
    for (const time of [0, 1]) {
        reset(); collider.platformWorld = new PlatformWorld([{ id: 'door', position: { x: 8, y: 1.5, z: 5 },
            shapes: [{ type: 'mesh', positions: [0, -.5, -1, 0, .5, -1, 0, .5, 1, 0, -.5, 1], indices: [0, 1, 2, 0, 2, 3] }],
            motion: { type: 'path', points: [{}, { z: 4 }], duration: 4, loop: 'pingpong' } }]);
        collider.platformWorld.at(time, () => shoot(6, 8.251));
        assert.equal(hits.some(hit => hit.id === 1), time === 1);
    }
});
test('lag compensation keeps the historical wall check and restores the live predicted position', () => {
    reset();
    lagcomp.wrapShots(); lagcomp.install(room);
    const shooter = player(0, 6), victim = player(1, 8.351);
    room.players_by_id = [victim];
    for (let i = 0; i < 12; i++) room.munitionsManager.update(1);
    victim.x = 8.9; victim.predicted = { x: 8.9, y: 1, z: 5 };
    room.munitionsManager.update(1);
    const live = victim.predicted, bullet = new Bullet({ room });
    bullet.fireThis(shooter, new BABYLON.Vector3(6, 1.32, 5), new BABYLON.Vector3(30, 0, 0), { velocity: .5, damage: 20, range: 30 });
    bullet.lcRewind = 6;
    for (let i = 0; i < 100 && bullet.active; i++) bullet.update(1);
    assert.equal(hits.length, 0);
    assert.equal(victim.predicted, live);
    assert.equal(collider.lagcomp.proj, null);
});

after(() => { scene.dispose(); engine.dispose(); });
