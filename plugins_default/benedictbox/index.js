//basic
import path from 'node:path';
import { CharClass, ItemType, itemIdOffsets } from '#constants';
import { BenedictBoxPlugin } from './shared.js';
//

//NOTE! this plugin is VIBECODED.
export const PluginMeta = {
    identifier: 'benedictbox',
    name: 'Benedict Box',
    author: 'onlypuppy7 (+Codex)',
    version: '1.1.0',
    descriptionShort: 'Adds a three-shot rocket launcher.',
    descriptionLong: 'Adds the Benedict Box, a rapid-fire rocket launcher with weaker splash damage and a small rocket boost.',
    legacyShellVersion: 689,
};

export class Plugin {
    constructor(plugins, thisDir) {
        BenedictBoxPlugin.registerClass();

        if (plugins.type === 'game') BenedictBoxPlugin.registerGameplay(plugins);

        plugins.on('client:pluginSourceInsertion', data => {
            data.pluginInsertion.files.push({
                filepath: path.join(thisDir, 'shared.js'),
                position: 'beforebefore'
            });
        });

        plugins.on('services:initTables', async data => {
            await data.ss.recs.insertItems(path.join(thisDir, 'items'));
        });
        plugins.on('services:saveEquipBeforeWrite', this.saveEquip.bind(this));
    };

    async saveEquip({ msg, userData, accs }) {
        const idx = CharClass.BenedictBox;
        const primary = userData.loadout.primaryId;
        const secondary = userData.loadout.secondaryId;

        //fill in any missing slots in older accounts before saving the new one
        for (let i = 0; i <= idx; i++) {
            primary[i] ??= itemIdOffsets[ItemType.Primary].base + itemIdOffsets[ItemType.Primary][i];
            secondary[i] ??= itemIdOffsets[ItemType.Secondary];
        };

        if (msg.benedictbox_primary_item_id === itemIdOffsets[ItemType.Primary].base + itemIdOffsets[ItemType.Primary][idx] ||
            (Number.isInteger(msg.benedictbox_primary_item_id) && await accs.doesPlayerOwnItem(userData, msg.benedictbox_primary_item_id, 'BenedictBox') === true)) {
            primary[idx] = msg.benedictbox_primary_item_id;
        };
        if (Number.isInteger(msg.benedictbox_secondary_item_id) && await accs.doesPlayerOwnItem(userData, msg.benedictbox_secondary_item_id, 'Cluck9mm') === true) {
            secondary[idx] = msg.benedictbox_secondary_item_id;
        };
    };
};
