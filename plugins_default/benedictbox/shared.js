import { CharClass, classes, isClient, item_classes, item_classes_strings, itemIdOffsets, itemIdOffsetsByName, itemIdOffsetsOLD, itemIdOffsetsByNameOLD, ItemType, Slot } from '#constants';
import { Gun } from '#guns';
import { Rocket } from '#bullets';
//

export function BenedictBox(player, meshName) {
    Gun.call(this, player, BenedictBox);
    this.ammo = {
        rounds: 3,
        capacity: 3,
        reload: 3,
        store: 27,
        storeMax: 27,
        pickup: 3
    };
    this.hasScope = false;
    this.longReloadTime = this.shortReloadTime = 170;
    if (player.actor) this.actor = new RPEGGActor(this, meshName);
};
(BenedictBox.prototype = Object.create(Gun.prototype)).constructor = Gun;
BenedictBox.weaponName = 'Benedict Box';
BenedictBox.standardMeshName = 'rpegg';
BenedictBox.rof = 120;
BenedictBox.recoil = 10;
BenedictBox.automatic = false;
BenedictBox.accuracy = 5;
BenedictBox.shotSpreadIncrement = 30;
BenedictBox.accuracySettleFactor = .9;
BenedictBox.damage = 30;
BenedictBox.radius = 2;
BenedictBox.totalDamage = 80;
BenedictBox.range = 45;
BenedictBox.velocity = .35;

BenedictBox.prototype.canAim = false;
BenedictBox.prototype.canFire = function () {
    //allow another click 6-30 ticks after the last shot, otherwise wait the full 120
    const countdown = this.player.rofCountdown;
    return Gun.prototype.canFire.call(this) || (this.ammo.rounds > 0 && countdown >= 90 && countdown <= 114);
};
BenedictBox.prototype.fireMunitions = function (pos, dir) {
    Rocket.fire(this.player, pos, dir, BenedictBox);
    if (this.actor) {
        for (let i = 0; i < 10; i++) {
            var dx = .04 * Math.random() - .02,
                dy = .04 * Math.random() - .02,
                dz = .04 * Math.random() - .02;
            addExplosionSprite(explosionSmokeManager, 10, pos.x, pos.y, pos.z, dx, dy, dz, .4, false);
        };
    };
};

export const BenedictBoxPlugin = {
    registerClass() {
        if (CharClass.BenedictBox !== undefined) return;
        const idx = CharClass.length++;
        CharClass.BenedictBox = idx;
        classes.push({ name: 'Benedict Box', weapon: BenedictBox });

        item_classes.BenedictBox = item_classes['Benedict Box Primary Weapons'] = BenedictBox;
        item_classes_strings.BenedictBox = item_classes_strings['Benedict Box Primary Weapons'] = 'BenedictBox';

        itemIdOffsetsByName.BenedictBox = 500e3;
        itemIdOffsets[ItemType.Primary][idx] = 500e3 - itemIdOffsetsByName.base;
        itemIdOffsetsByNameOLD.BenedictBox = 4400;
        itemIdOffsetsOLD[ItemType.Primary][idx] = 4400 - itemIdOffsetsByNameOLD.base;
    },

    registerGameplay(pluginManager) {
        pluginManager.on('game:rocketExplode', ({ rocket, impact }) => {
            if (rocket.weaponClass !== BenedictBox || !impact || rocket.dy >= -.15) return;
            const player = rocket.player;
            if (!player.playing || player.modifiers.noclip || player.climbing ||
                Math.hypot(impact.x - player.x, impact.z - player.z) >= 1.2 ||
                impact.y > player.y + .25 || player.y - impact.y >= .65) return;

            const height = 2 - Math.max(0, player.y - impact.y);
            const velocity = Math.sqrt(.006 * height);
            if (velocity > player.dy) player.applyVerticalImpulse(velocity);
        });

        pluginManager.on('game:explosionHit', data => {
            //dont scramble yourself when boosting off the floor
            if (data.explosion.weaponClass === BenedictBox && data.player === data.explosion.player) data.cancel = true;
        });
    },

    syncToServer({ loadout }) {
        const picked = playerAccount.pickedWeapons[CharClass.BenedictBox];
        loadout.benedictbox_primary_item_id = picked[Slot.Primary].id;
        loadout.benedictbox_secondary_item_id = picked[Slot.Secondary].id;
    },
};

if (isClient) {
    //this needs to happen synchronously before the catalog is made
    plugins.on('game:afterBullshit', BenedictBoxPlugin.registerClass.bind(BenedictBoxPlugin));
    plugins.on('game:syncToServer', BenedictBoxPlugin.syncToServer.bind(BenedictBoxPlugin));
};
