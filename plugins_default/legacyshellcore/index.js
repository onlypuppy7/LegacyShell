//basic
import fs from 'node:fs';
import path from 'node:path';
//plugin: samplecommand
import { LegacyShellCorePlugin } from './shared.js';
import Comm from '#comm';
import { devlog } from '#constants';
//legacyshell: web server
import express from 'express';
import { collectSounds } from './sound-catalog.js';
//

export const PluginMeta = {
    identifier: "legacyshellcore",
    name: 'LegacyShellCore',
    author: 'onlypuppy7',
    version: '1.0.20',
    descriptionShort: 'Used in the public instance', //displayed when loading
    descriptionLong: 'Used in the public instance',
    legacyShellVersion: 269, //legacy shell version, can be found in /versionEnum.txt, or just on the homescreen
};

export var pluginInstance = null;

export class Plugin {
    constructor(plugins, thisDir) {
        this.plugins = plugins;
        this.thisDir = thisDir;

        pluginInstance = this;

        LegacyShellCorePlugin.registerListeners(this.plugins);
        this.plugins.on('client:pluginSourceInsertion', this.pluginSourceInsertion.bind(this));
        this.plugins.on('client:onStartServer', this.onStartServer.bind(this));
        this.plugins.on('client:replacementsBefore', this.replacementsBefore.bind(this));

        this.plugins.on('client:prepareBabylonBefore', this.prepareBabylonBefore.bind(this));
        this.plugins.on('game:prepareBabylonBefore', this.prepareBabylonBefore.bind(this));

        this.plugins.on('client:prepareBabylon', this.prepareBabylon.bind(this));
        this.plugins.on('game:prepareBabylon', this.prepareBabylon.bind(this));

        this.plugins.on('client:stampImageDirs', this.stampImageDirs.bind(this));
        this.plugins.on('services:initTables', this.initTables.bind(this));
        this.plugins.on('services:initTablesMaps', this.initTablesMaps.bind(this));

        this.plugins.on('services:eventsInit', this.eventsInit.bind(this));
        
        this.plugins.on('game:metaLoop', this.metaLoopHook.bind(this));
        this.plugins.on('game:clientPackSyncLoop', this.clientPackSyncLoopHook.bind(this));

        this.plugins.on('services:insertMaps', this.insertMaps.bind(this));
    };

    async onStartServer(data) {
        let app = data.app;

        app.use(express.static(path.join(this.thisDir, 'client')));
    };

    async replacementsBefore(data) { //housePromo.json gets baked into the bundle from core's copy, so ours has to go in there too (the static mount above isnt asked any more)
        var catalog = await collectSounds(data.code.sourceJs, this.insertion.files);
        data.code.mapEditorJs += '\nvar legacyEditorSounds = ' + JSON.stringify(catalog) + ';\n';
        var image = `https://${data.ss.config.client.this_url}/img/previewImage_LegacyShell.png`; //the share embed picture (discord etc), 1920x1018
        data.replacementsBefore.unshift({ pattern: /<meta property="og:image" content="[^"]*" \/>/, insertion: `<meta property="og:image" content="${image}" />
        <meta property="og:image:type" content="image/png" />
        <meta property="og:image:width" content="1920" />
        <meta property="og:image:height" content="1018" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:image" content="${image}" />` });
        for (var replacement of data.replacementsBefore) {
            if (replacement.pattern?.source !== "LEGACYSHELLHOUSEPROMO") continue;
            replacement.insertion = JSON.stringify(JSON.parse(fs.readFileSync(path.join(this.thisDir, 'client', 'housePromo.json'), 'utf8')));
        };
    };

    async eventsInit(data) {
        var events = data.events;
        events.push({
            name: '_legacyshellcore',
            start: "01-01",
            duration: "999w",
            data: {
                shop: {
                    perm: [ //items that are always in the shop
                    ], 
                    temp: [ //items that are only in the shop for the duration of the event; functionally the same as perm but is used to denote elsewhere that these items are temporary
                    ],
        
                    tier1pool: [ //one item from this list will be chosen if chance is met
                        "Promotional",
                        "Snek",
                        "Infernal",
                    ],
        
                    tier2pool: [ //one (tier2count) item from this list will always be chosen
                        "Pixel",
                        "Eggwalker",
                        "EggyCash",
                        "Clouds",
                        "Merc",
                        "League",
                    ],
                    tier2count: 3,
        
                    tier3pool: [ //five (tier3count) items from this list will always be chosen
                        "Mobile",
                        "eggyp",
                        "Meme",
                        "Food",
                        "Eggolorian",
                        "StPatricksDay",
                        "Kart",
                        "Sports2",
                        "Mayan",
                        "RaidLand",
                        "Rockstar",
                        "Music",
                        "Galeggsy",
                        "Summer",
                        "Pencil",
                        "Paintbrush",
                        "Drops",
                        "NukeZone",
                        "RotR",
                        "Memphis",
                        "Steampunk",
                        "Rainbow",
                        "Bugs",
                        "Funghi",
                        "Racer",
                        "Pencil2",
                        "Drops2",
                        "Drops3",
                        "Drops4",
                        "Drops5",
                        "Drops6",
                        "Drops7",
                        "Rotten",
                        "Wero",
                        "Sbros",
                    ],
                    tier3count: 8,
                }
            },
        });
    };

    pluginSourceInsertion(data) {
        this.insertion = data.pluginInsertion;
        data.pluginInsertion.files.push({
            insertBefore: '\nconsole.log("inserting before... (LegacyShellCore)");',
            filepath: path.join(this.thisDir, 'shared.js'),
            insertAfter: '\nconsole.log("inserting after... (LegacyShellCore)!");',
            position: 'before'
        });
        data.pluginInsertion.files.push({ //needs the whole core (settingsKeyNames, extern, ...) and LegacySettings to exist
            insertBefore: '\nconsole.log("inserting before... (LegacyShellCore settings)");',
            filepath: path.join(this.thisDir, 'settings.js'),
            insertAfter: '\nconsole.log("inserting after... (LegacyShellCore settings)!");',
            position: 'after'
        });
        data.pluginInsertion.files.push({
            filepath: path.join(this.thisDir, 'debug.js'),
            position: 'after'
        });
        data.pluginInsertion.files.push({
            insertBefore: '\nconsole.log("inserting before... (LegacyShellCore theme)");',
            filepath: path.join(this.thisDir, 'theme.js'),
            insertAfter: '\nconsole.log("inserting after... (LegacyShellCore theme)!");',
            position: 'after'
        });
        data.pluginInsertion.files.push({
            filepath: path.join(this.thisDir, 'soundpacks.js'),
            position: 'after'
        });
        data.pluginInsertion.files.push({ filepath: path.join(this.thisDir, 'ambiance.js'), position: 'after' });
        data.pluginInsertion.files.push({ filepath: path.join(this.thisDir, 'ambiance-editor.js'), position: 'editor' });
    };

    async stampImageDirs(data) {
        var stampImageDirs = data.stampImageDirs;

        stampImageDirs.push(
            path.join(this.thisDir, 'stamps')
        );
    };

    async prepareBabylonBefore(data) {
        var baseBabylons = data.baseBabylons;

        const babylonPath = path.join(this.thisDir, 'models');
        this.babylonFiles = []; //{ name, filepath }, models/XXX.babylon or models/XXX/anything.babylon (counts as XXX.babylon)

        for (const entry of fs.readdirSync(babylonPath, { withFileTypes: true })) {
            if (entry.isDirectory()) {
                for (const file of fs.readdirSync(path.join(babylonPath, entry.name))) {
                    if (file.endsWith(".babylon")) this.babylonFiles.push({ name: entry.name + ".babylon", filepath: path.join(babylonPath, entry.name, file) });
                };
            } else if (entry.name.endsWith(".babylon")) {
                this.babylonFiles.push({ name: entry.name, filepath: path.join(babylonPath, entry.name) });
            };
        };

        for (const { name } of this.babylonFiles) {
            if (!baseBabylons.includes(name)) {
                console.log('new model', name, 'from', PluginMeta.identifier);
                baseBabylons.push(name);
            };
        };
    };

    async prepareBabylon(data) {
        var extraBabylons = data.extraBabylons;

        // console.log('prepareBabylon', data.filename);
        for (const { name, filepath } of this.babylonFiles) {
            if (data.filename + ".babylon" === name) {
                console.log('found', filepath, 'from', PluginMeta.identifier);
                extraBabylons.push({
                    filepath,
                    overwrite: false,
                    location: PluginMeta.identifier,
                });
            };
        };
    };

    async initTables(data) { //async operation requires awaits to ensure proper order
        await data.ss.recs.insertItems(path.join(this.thisDir, 'items'));
    };

    async initTablesMaps(data) {
        await data.ss.recs.insertMaps(path.join(this.thisDir, 'maps')); //hopefully avoid the annoying startup crash
    };

    metaLoopHook(data) {
        var ctx = data.this;
        if (ctx.gameOptions.glitchyRoom1) {
            var output = new Comm.Out();
            output.packInt8U(Math.randomInt(0, 40));
            output.packInt8U(Math.randomInt(0, 18));
            output.packInt8U(Math.randomInt(0, 255));
            output.packInt8U(Math.randomInt(0, 255));
            output.packInt8U(Math.randomInt(0, 255));
            output.packInt8U(Math.randomInt(0, 255));
            output.packInt8U(Math.randomInt(0, 255));
            output.packInt8U(Math.randomInt(0, 255));
            output.packInt8U(Math.randomInt(0, 255));
            output.packInt8U(Math.randomInt(0, 255));
            output.packInt8U(Math.randomInt(0, 255));
            output.packInt8U(Math.randomInt(0, 255));
            ctx.sendToAll(output, "glitchedKek");
            ctx.notify("The room has been glitched!");
        };
    };

    clientPackSyncLoopHook(data) {
        var ctx = data.this;
        var state = data.state;
        var output = data.output;

        if (ctx.room.gameOptions.glitchyRoom2) {
            this.plugins.cancel = true;
            output.packInt8U(state.controlKeys);
            output.packInt8U(state.yaw);
            output.packInt8U(state.pitch);
        };
    };

    async insertMaps(data) { //better than modifying the maps directly
        var map = data.map;

        devlog('insertMaps', map.name);

        let hiroshimaMaps = [
            "Ruins",
            // "Shellville", //actually it sucks for hiroshima
            "Shipyard",
        ];

        if (hiroshimaMaps.includes(map.name)) {
            if (map.modes) {
                map.modes.Hiroshima = true;
            } else {
                map.modes = {
                    FFA: true,
                    Teams: true,
                    Hiroshima: true,
                };
            };
        };
    };
};
