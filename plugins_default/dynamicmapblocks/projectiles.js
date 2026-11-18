//plugin: dynamicmapblocks
import BABYLON from 'babylonjs';
import { isClient, iteratePlayers } from '#constants';

export const PlatformProjectiles = {
    install(collider) {
        if (collider.dmbProjectiles) return;
        collider.dmbProjectiles = true;
        var ray = collider.rayCollidesWithPlayer, helper = collider.rayCollidesWithPlayerHelper;
        collider.rayCollidesWithPlayer = function (origin, direction, shot) {
            var world = this.platformWorld;
            if (!world?.bodies.length || !shot) return ray.call(this, origin, direction, shot);
            var length = direction.length(), remaining = Math.min(length, Math.max(0, shot.range ?? length));
            if (!remaining) return false; //core checks players before removing a shot that reached its wall
            return world.as('bullets', () => ray.call(this, origin, direction.scale(remaining / length), shot), shot.player?.team);
        };
        collider.rayCollidesWithPlayerHelper = function (ray, player) {
            var point = helper.call(this, ray, player), world = this.platformWorld;
            if (!point || !world?.bodies.length) return point;
            point = point.clone();
            var blocked = (origin, direction) => world.ray(origin, direction).some(hit => hit.softness !== 'verysoft' && hit.t <= 1);
            if (blocked(ray.origin, point.subtract(ray.origin))) return false;
            var pos = player.predicted, scale = player.modifiers.scale || 1;
            var body = new BABYLON.Vector3(Math.clamp(point.x, pos.x - .25 * scale, pos.x + .25 * scale),
                Math.clamp(point.y, pos.y, pos.y + .6 * scale), Math.clamp(point.z, pos.z - .25 * scale, pos.z + .25 * scale));
            //the damage sphere sticks out past the movement box, sometimes through a thin wall
            return blocked(point, body.subtract(point)) ? false : point;
        };
    },
    blast(explosion, collider) {
        var world = collider?.platformWorld;
        if (isClient || !world?.bodies.length) return false;
        var origin = new BABYLON.Vector3(explosion.x, explosion.y, explosion.z);
        world.as('blasts', () => iteratePlayers(player => {
            var scale = player.id === explosion.player.id ? 1 : player.modifiers.scale;
            var direction = new BABYLON.Vector3(player.x, player.y + .5, player.z).subtract(origin), distance = direction.length();
            if (distance >= 2 + Math.max(1, scale)) return;
            if (collider.rayCollidesWithMap(origin, direction, collider.projectileCollidesWithCell.bind(collider))) return;
            //same damage and falloff as core, with the real surface deciding whether the blast gets there
            var modifier = explosion.player.modifiers.scale * (.5 / Math.min(scale, 5));
            var damage = explosion.damage * modifier / Math.pow(distance * .7, 2 / Math.max(scale / 10, 1));
            if (explosion.player.modifiers.damageModifier < 1) damage *= explosion.player.modifiers.damageModifier;
            player.hit(damage, explosion.player, explosion.x, explosion.y, undefined, explosion.damage);
        }), explosion.player.team);
        return true;
    },
    wrapRocket(Rocket) {
        var explode = Rocket.prototype.explode;
        if (explode.dmbCover) return;
        Rocket.prototype.explode = function (...args) {
            if (!PlatformProjectiles.blast(this, this.player?.Collider || this.scene?.room?.Collider)) return explode.apply(this, args);
            this.remove();
        };
        Rocket.prototype.explode.dmbCover = true;
    },
};
