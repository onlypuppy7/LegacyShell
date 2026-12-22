//node plugins_default/benedictbox/test.js
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';
import BABYLON from 'babylonjs';
import UglifyJS from 'uglify-js';
import misc, { ss } from '#misc';
import { plugins as pm, PluginManager } from '#plugins';
import { CharClass, classes, ItemType, Slot } from '#constants';
import { CatalogConstructor } from '#catalog';
import { RPEGG } from '#guns';
import { Rocket } from '#bullets';
import Comm from '#comm';
import { MunitionsManagerConstructor } from '#munitionsManager';
import Player from '#player';
import RoomConstructor from '#rooms';
import { Plugin as Crackshot } from '../5_crackshot/index.js';
import { Plugin } from './index.js';
import { BenedictBox } from './shared.js';

const dir = fileURLToPath(new URL('.', import.meta.url));
new Crackshot(pm, fileURLToPath(new URL('../5_crackshot/', import.meta.url)));
const coreMethods = [
    [Player.prototype, 'fire'], [Player.prototype, 'pullTrigger'],
    [Player.prototype, 'hit'], [Player.prototype, 'resetStateBuffer'],
    [Rocket.prototype, 'fireThis'], [Rocket.prototype, 'explode'],
    [Rocket.prototype, 'collidesWithPlayer'], [Rocket.prototype, 'remove']
].map(([prototype, name]) => ({ prototype, name, method: prototype[name] }));
new Plugin(pm, dir);
for (const { prototype, name, method } of coreMethods) assert.equal(prototype[name], method);
await pm.emit('permissionsAfterSetup', {});
const item = (await import('./items/BenedictBox.js')).default.BenedictBox[0];
item.id = 500000;

const player = Object.assign(Object.create(Player.prototype), {
    id: 1, name: 'player', hp: 100, playing: true, shield: 0,
    x: 0, y: 1, z: 0, dx: 0, dy: 0, dz: 0,
    stateBuffer: [{}], stateIdx: 0, jumps: 0, corrected: { dy: 0 },
    modifiers: { scale: 1, damageModifier: 1, gravityModifier: 1 },
    gameOptions: {}, recoilCountdown: 0, rofCountdown: 0, shotsQueued: 0,
    shotSpread: 0, isAtReady: () => true
});

let shots = 0;
const gun = player.weapon = new BenedictBox(player, item.item_data.meshName);
gun.fire = () => shots++;
assert.equal(CharClass.BenedictBox, 5);
assert.equal(classes[5].weapon, BenedictBox);
assert.equal(gun.ammo.rounds, 3);
assert.equal(gun.ammo.store, 27);
assert.equal(gun.hasScope, false);
assert.ok(BenedictBox.velocity > RPEGG.velocity);
assert.ok(BenedictBox.damage <= RPEGG.damage / 4);
const catalog = new CatalogConstructor([item]);
assert.equal(catalog.get8BitItemId(item, CharClass.BenedictBox), 0);
assert.equal(catalog.findItemBy8BitItemId(ItemType.Primary, CharClass.BenedictBox, 0), item);
assert.ok(catalog.forClass[CharClass.BenedictBox].forWeaponSlot[Slot.Primary][0].instantiateNew(player) instanceof BenedictBox);
console.log('PASS class, catalog, ammo and balance');

player.fire();
assert.equal(shots, 1);
assert.equal(player.rofCountdown, 120);
player.rofCountdown = 115;
player.fire();
assert.equal(shots, 1);
player.rofCountdown = 113;
player.fire();
assert.equal(shots, 2);
player.rofCountdown = 100;
player.fire();
assert.equal(shots, 3);
assert.equal(gun.ammo.rounds, 0);
player.fire();
assert.equal(shots, 3);
gun.ammo.rounds = 3;
player.rofCountdown = 0;
player.fire();
player.rofCountdown = 89;
player.fire();
assert.equal(shots, 4);
player.rofCountdown = 1;
player.fire();
assert.equal(shots, 4);
player.rofCountdown = 0;
player.fire();
assert.equal(shots, 5);
player.rofCountdown = 110;
player.isAtReady = () => false;
player.fire();
assert.equal(player.rofCountdown, 110);
assert.equal(shots, 5);
console.log('PASS rapid fire, cooldown and blocked shot');

player.isAtReady = () => true;
player.weapon = new RPEGG(player);
player.weapon.fire = () => assert.fail('RPEGG cooldown bypassed');
player.rofCountdown = 100;
player.fire();
player.weapon = gun;
player.rofCountdown = 0;
gun.ammo.rounds = 1;
gun.ammo.store = 27;
player.canSwapOrReload = () => true;
player.client = { sendToMe() {}, sendToOthers() {}, sendToAll() {} };
player.reload();
assert.equal(player.roundsToReload, 2);
player.reloaded();
assert.equal(gun.ammo.rounds, 3);
assert.equal(gun.ammo.store, 25);
console.log('PASS partial reload and existing RPEGG cooldown');

misc.instantiateSS(import.meta, [], true, true);
const enemy = {
    id: 2, x: .5, y: 1, z: 0, modifiers: { scale: 1 },
    hit(damage) { this.damage = damage; }
};
const room = ss.room = { players_by_id: [player, enemy], Collider: {
    rayCollidesWithMap(origin, direction, callback) {
        if (callback.name !== 'bound projectileCollidesWithCell') return false;
        const point = origin.add(direction.scale((1 - origin.y) / direction.y));
        return { pick: { pickedPoint: point } };
    },
    projectileCollidesWithCell() {},
    rayCollidesWithPlayer() { return false; }
} };
room.munitionsManager = new MunitionsManagerConstructor({ room });
const pool = room.munitionsManager.rocketPool;
const launches = [];
player.client.sendToAll = output => launches.push(output);
gun.fireMunitions(new BABYLON.Vector3(0, 1.5, 0), new BABYLON.Vector3(0, -45, 0));
assert.equal(pool.numActive, 1);
for (let i = 0; i < 5; i++) room.munitionsManager.update(1);
assert.equal(pool.numActive, 0);
assert.equal(player.hp, 100);
assert.ok(player.dy > .1 && player.dy < .111);
assert.ok(player.jumping);
assert.ok(enemy.damage > 0);
assert.equal(launches.length, 1);
const launch = new Comm.In(launches[0].buffer);
assert.equal(launch.unPackInt8U(), Comm.Code.verticalMovement);
assert.equal(launch.unPackInt8U(), 1);
assert.equal(launch.unPackInt8U(), player.id);
assert.ok(launch.unPackInt8U() & 8);
assert.equal(launch.unPackInt8U(), 0);
assert.ok(Math.abs(launch.unPackFloat() - player.dy) < .004);
const velocity = player.dy;
gun.fireMunitions(new BABYLON.Vector3(0, 1.5, 0), new BABYLON.Vector3(0, -45, 0));
for (let i = 0; i < 5; i++) room.munitionsManager.update(1);
assert.equal(player.dy, velocity);
assert.equal(pool.numActive, 0);
assert.equal(launches.length, 1);
player.dy = 0;
player.y = 2;
gun.fireMunitions(new BABYLON.Vector3(0, 2.5, 0), new BABYLON.Vector3(0, -45, 0));
for (let i = 0; i < 8; i++) room.munitionsManager.update(1);
assert.equal(player.dy, 0);
assert.equal(pool.numActive, 0);
console.log('PASS actual rocket update, splash, boost, height cap and recycling');

//go through Gun.fire as the game room does, including the fire packet and rocket pool
delete gun.fire;
player.y = 1;
player.dy = 0;
player.yaw = 0;
player.pitch = Math.PI / 2;
player.modifiers.weaponSettleModifier = 1;
player.client.room = room;
let packets = 0;
player.client.sendToAll = () => packets++;
player.rofCountdown = 0;
gun.ammo.rounds = 3;
player.fire();
player.rofCountdown = 108;
player.fire();
player.rofCountdown = 105;
player.fire();
assert.equal(packets, 3);
assert.equal(pool.numActive, 3);
assert.equal(gun.ammo.rounds, 0);
for (let i = 0; i < 5; i++) room.munitionsManager.update(1);
assert.equal(pool.numActive, 0);
assert.equal(player.hp, 100);
console.log('PASS normal server firing path and three actual rockets');

assert.ok(player.syncVerticalMovement);
player.jumps = 1;
const roomSends = [];
room.sendToAll = output => roomSends.push(output);
room.clients_by_id = [];
room.syncVerticalMovement = RoomConstructor.prototype.syncVerticalMovement;
//simulate a plugin replacing the normal room-sync broadcast
const cancelSync = () => { pm.cancel = true; };
pm.on('game:clientSyncEnd', cancelSync);
await RoomConstructor.prototype.sync.call(room);
const boostSync = roomSends.shift();
const boostInput = new Comm.In(boostSync.buffer);
assert.equal(boostInput.unPackInt8U(), Comm.Code.verticalMovement);
assert.equal(boostInput.unPackInt8U(), 1);
assert.equal(boostInput.unPackInt8U(), player.id);
assert.equal(boostInput.unPackInt8U() & 1, 1);
assert.equal(boostInput.unPackInt8U(), 1);
player.jumping = false;
await RoomConstructor.prototype.sync.call(room);
const landSync = roomSends.shift();
assert.equal(player.syncVerticalMovement, false);
assert.equal(landSync.buffer[3] & 1, 0);
await RoomConstructor.prototype.sync.call(room);
assert.equal(roomSends.length, 0);
pm.listeners['game:clientSyncEnd'] = pm.listeners['game:clientSyncEnd'].filter(listener => listener !== cancelSync);
console.log('PASS boost and landing sync packets');

const service = new Plugin(new PluginManager('services'), dir);
const userData = { loadout: { primaryId: [200000, 300000, 250000, 350000], secondaryId: [150000, 150000, 150000, 150000] } };
await service.saveEquip({
    userData,
    msg: { benedictbox_primary_item_id: 500000, benedictbox_secondary_item_id: 150001 },
    accs: { doesPlayerOwnItem: async (user, id) => id === 150001 }
});
assert.deepEqual(userData.loadout.primaryId, [200000, 300000, 250000, 350000, 450000, 500000]);
assert.equal(userData.loadout.secondaryId[5], 150001);
await service.saveEquip({
    userData,
    msg: { benedictbox_primary_item_id: 350000, benedictbox_secondary_item_id: 999 },
    accs: { doesPlayerOwnItem: async () => 'ITEM_NOT_FOUND' }
});
assert.equal(userData.loadout.primaryId[5], 500000);
assert.equal(userData.loadout.secondaryId[5], 150001);
console.log('PASS loadout persisted for existing accounts and invalid items rejected');

//run the same source insertion order as prepare-modified, including Crackshot
const client = new PluginManager('client');
new Crackshot(client, fileURLToPath(new URL('../5_crackshot/', import.meta.url)));
new Plugin(client, dir);
const data = { pluginInsertion: { files: [] } };
await client.emit('pluginSourceInsertion', data);
const read = f => misc.prepareForClient(fs.readFileSync(f, 'utf8'));
const insertion = position => data.pluginInsertion.files.filter(f => f.position === position)
    .map(f => (f.insertBefore || '') + (f.filepath ? read(f.filepath) : '') + (f.insertAfter || '')).join('\n');
const shared = name => read(new URL('../../src/shell/' + name + '.js', import.meta.url));
const clientSource = fs.readFileSync(new URL('../../server-client/src/client-static/src/shellshock.min.js', import.meta.url), 'utf8');
const messageHandler = clientSource.slice(clientSource.indexOf('const LegacyShellOnMessage ='), clientSource.indexOf('// [LS] ######## Catalog'));
const rocketActor = clientSource.slice(clientSource.indexOf('// [LS] RocketActor CONSTRUCTOR'), clientSource.indexOf('// [LS] GunActor CONSTRUCTOR'));
const aiming = clientSource.slice(clientSource.indexOf('PlayerActor.prototype.scopeIn ='), clientSource.indexOf('PlayerActor.prototype.hit ='));
const equipActor = clientSource.slice(clientSource.indexOf('GunActor.prototype.equip ='), clientSource.indexOf('GunActor.prototype.dryFire ='));
const context = vm.createContext({ console, BABYLON, window: {}, location: { pathname: '/' }, devmode: false });
const source = [
    shared('isClientServer'),
    shared('plugins'),
    insertion('beforebefore'),
    insertion('before'),
    shared('constants'),
    'var loadObjectMeshesBabylons = []; plugins.emit("afterBullshit", {});',
    'var permissionSetup = plugins.emit("permissionsAfterSetup", {});',
    shared('comm'),
    shared('math'),
    'extendMath(Math);',
    shared('catalog'),
    'var catalog = new CatalogConstructor([]);',
    shared('player'),
    shared('bullets'),
    shared('guns'),
    rocketActor,
    'function GunActor() {}',
    'function PlayerActor(player) { this.player = player; }',
    aiming,
    equipActor,
    'function RPEGGActor(gun, meshName) { this.gun = gun; this.meshName = meshName; this.playerActor = gun.player.actor; } RPEGGActor.prototype.equip = function () {};',
    'var grenadePowerUp = 0, meId = 1; function updateAmmoUi() {}',
    'var players_by_id = [], me, prevCmd = [], minimumForCorrection = .05; function rebuildPlayerList() {}',
    messageHandler,
    insertion('after'),
    'plugins.emit("reachedEnd", {});'
].join('\n');
const minified = UglifyJS.minify(source);
assert.ifError(minified.error);
vm.runInContext(source, context);
await vm.runInContext('permissionSetup', context);
assert.equal(vm.runInContext('Comm.Code.verticalMovement', context), Comm.Code.verticalMovement);
assert.equal(vm.runInContext('CharClass.BenedictBox', context), 5);
assert.equal(vm.runInContext('catalog.forClass.length', context), 6);
assert.equal(vm.runInContext('classes[5].weapon === BenedictBox', context), true);
assert.equal(vm.runInContext(`
    var testPlayer = Object.assign(Object.create(Player.prototype), {
        id: 1, isAtReady: () => true, shield: 0, shotsQueued: 0,
        rofCountdown: 0, recoilCountdown: 0, stateIdx: 0, stateBuffer: [{}], shotSpread: 0,
        controlKeys: 0, actor: { fire() {}, scopeOut() {} }
    });
    testPlayer.weapon = new BenedictBox(testPlayer, "gun_rpegg");
    testPlayer.weapon.actor.fire = () => {};
    testPlayer.pullTrigger();
    testPlayer.rofCountdown = 110;
    testPlayer.pullTrigger();
    testPlayer.rofCountdown = 100;
    testPlayer.pullTrigger();
    testPlayer.weapon.ammo.rounds;
`, context), 0);
assert.equal(vm.runInContext(`
    var actor = new PlayerActor(testPlayer);
    actor.scopeIn();
    !!actor.scope;
`, context), false);
assert.equal(vm.runInContext(`
    testPlayer.weapon = new RPEGG(testPlayer, "gun_rpegg");
    actor.scopeIn();
    actor.scope;
`, context), true);
assert.equal(vm.runInContext(`
    testPlayer.weapon = new BenedictBox(testPlayer, "gun_rpegg");
    actor.setWeaponSkeleton = () => {};
    GunActor.prototype.equip.call({
        gun: testPlayer.weapon, playerActor: actor,
        gunMesh: { setEnabled() {} }, scene: { beginAnimation() {} }
    });
    actor.scope;
`, context), false);
console.log('PASS client bundle registration order, minification, burst clicks and scope');

//run the real browser sync handler against a late boost packet, including its movement replay
const syncResult = await vm.runInContext(`
    me = Object.assign(Object.create(Player.prototype), {
        id: 1, x: 0, y: 1, z: 0, dx: 0, dy: 0, dz: 0,
        yaw: 0, pitch: 0, stateIdx: 12, stateBuffer: [],
        hp: 100, playing: true, actor: {}, jumping: false, jumps: 0,
        controlKeys: 0, corrected: { dx: 0, dy: 0, dz: 0 }, corrections: 0,
        modifiers: { physicsSpeedModifier: 1, gravityModifier: 1, speedModifier: 1 },
        betweenRounds: () => false,
        collidesWithMap: pos => pos.y < 1
    });
    me.resetStateBuffer();
    for (let i = 0; i < stateBufferSize; i++) me.stateBuffer[i].delta = 1;
    players_by_id[1] = me;
    function syncPacket(id, idx, y, dy, flags, jumps) {
        const out = new Comm.Out();
        if (flags !== undefined) {
            out.packInt8U(Comm.Code.verticalMovement);
            out.packInt8U(1);
            out.packInt8U(id);
            out.packInt8U(flags);
            out.packInt8U(jumps);
        }
        out.packInt8U(Comm.Code.sync);
        out.packInt8U(id);
        out.packInt8U(idx);
        [0, y, 0, 0, dy, 0].forEach(value => out.packFloat(value));
        out.packInt8U(0);
        out.packInt8U(0);
        for (let i = 0; i < FramesBetweenSyncs; i++) {
            out.packInt8U(0);
            out.packRadU(0);
            out.packRad(0);
        }
        return LegacyShellOnMessage({ data: out.buffer });
    }
    (async () => {
        const launch = new Comm.Out();
        [Comm.Code.verticalMovement, 1, 1, 8 | 1, 1].forEach(value => launch.packInt8U(value));
        launch.packFloat(.11);
        await LegacyShellOnMessage({ data: launch.buffer });
        const initial = { y: me.y, dy: me.dy, jumping: me.jumping };
        //six ticks of replay after the first packet, while client still thinks it is grounded
        await syncPacket(1, 6, 1, .108, 1, 1);
        const first = { y: me.y, dy: me.dy, jumping: me.jumping };
        //next packet corrects a locally predicted jump, which the core would normally retain
        await syncPacket(1, 12, 1.65, .09, 1, 1);
        const second = { y: me.y, dy: me.dy, jumping: me.jumping };
        //a later sync on landing must end the boost even if the client thinks it is airborne
        await syncPacket(1, 12, 1, 0, 0, 0);
        const landed = { y: me.y, dy: me.dy, jumping: me.jumping };
        //remote players need vertical corrections too
        players_by_id[2] = { id: 2, stateBuffer: Array.from({ length: 256 }, () => ({})), y: 1, jumping: true, pingLevel: PingIndicators[0] };
        await syncPacket(2, 12, 1.7, .06, 1, 1);
        const remote = { y: players_by_id[2].y, dy: players_by_id[2].dy };
        return { initial, first, second, landed, remote, cleared: !me.pendingVerticalState };
    })()
`, context);
assert.ok(syncResult.first.y > 1.5 && syncResult.first.y < 1.7);
assert.equal(syncResult.initial.y, 1);
assert.equal(syncResult.initial.dy, .11);
assert.equal(syncResult.initial.jumping, true);
assert.ok(syncResult.first.dy > .08 && syncResult.first.dy < .1);
assert.equal(syncResult.first.jumping, true);
assert.ok(Math.abs(syncResult.second.y - 1.65) < .004);
assert.ok(Math.abs(syncResult.second.dy - .09) < .004);
assert.equal(syncResult.second.jumping, true);
assert.equal(syncResult.landed.y, 1);
assert.equal(syncResult.landed.dy, 0);
assert.equal(syncResult.landed.jumping, false);
assert.ok(Math.abs(syncResult.remote.y - 1.7) < .004);
assert.ok(Math.abs(syncResult.remote.dy - .06) < .004);
assert.equal(syncResult.cleared, true);
console.log('PASS real browser sync, boost replay, remote movement and landing');

assert.equal(vm.runInContext(`
    var munitionsManager = { rocketPool: { recycle() {} } };
    function addExplosion() {}
    function playSoundIndependent() {}
    me.y = 1;
    me.dy = 0;
    me.jumping = false;
    var lateRocket = Object.assign(Object.create(Rocket.prototype), {
        weaponClass: BenedictBox, player: me, active: true,
        range: -.1, dy: -.35, x: 0, y: 1, z: 0,
        actor: { remove() {} }
    });
    lateRocket.explode(new BABYLON.Vector3(0, 1, 0));
    me.dy;
`, context), 0);
assert.equal(vm.runInContext('me.jumping', context), false);
console.log('PASS delayed client rocket explosion cannot apply a second boost');

assert.equal(vm.runInContext(`
    var Collider = { rayCollidesWithMap() {}, projectileCollidesWithCell() {} };
    var ping = 126;
    for (const weapon of [RPEGG, BenedictBox]) {
        const projectile = Object.create(Rocket.prototype);
        projectile.actor = Object.assign(Object.create(RocketActor.prototype), {
            rocket: projectile,
            mesh: { position: new BABYLON.Vector3(), rotation: new BABYLON.Vector3(), lookAt() {} }
        });
        projectile.fireThis(me, new BABYLON.Vector3(0, 1, 0), new BABYLON.Vector3(0, -45, 0), weapon);
        if (projectile.actor.delayFrames !== 5 || 'bullet' in projectile.actor) throw Error('local rocket actor');
        projectile.fireThis({ id: 2 }, new BABYLON.Vector3(0, 1, 0), new BABYLON.Vector3(0, -45, 0), weapon);
        if (projectile.actor.delayFrames !== 2) throw Error('remote rocket actor');
    };
    true;
`, context), true);
console.log('PASS RPEGG and Benedict Box rocket actor fire without an alias');
