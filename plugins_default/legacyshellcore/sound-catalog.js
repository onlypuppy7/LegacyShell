// Collect the sounds registered by the client and its enabled plugins for the map editor.
import fs from 'node:fs';
import vm from 'node:vm';
import { parse } from 'acorn';
import * as walk from 'acorn-walk';

export async function collectSounds(core, files) {
    var catalog = {};
    function add(name, sources) {
        if (typeof name !== 'string') return;
        sources = (Array.isArray(sources) ? sources : [sources]).filter(src => typeof src === 'string');
        if (sources.length) catalog[name] = sources;
    };
    async function run(source, node, method = false) {
        var list = [];
        var context = {
            soundsLoaded: false, isClient: true, isServer: false, devlog: () => {}, console,
            plugins: { emit: async () => {} },
            loadCue: (name, sources) => add(name, sources),
            loadSound: (src, name) => add(name, src),
            loadSoundsFromList: sounds => list.push(...sounds),
            data: { soundsList: list },
        };
        try {
            var text = source.slice(node.start, node.end);
            if (method) text = 'function' + text;
            var result = vm.runInNewContext('(' + text + ')(data)', context, { timeout: 1000 });
            if (result?.then) await result;
        } catch (error) {
            // Some listeners depend on the running game; keep any sounds they registered first.
        };
        for (var sound of list) if (Array.isArray(sound)) add(sound[1], sound[0]);
    };
    async function scan(source, isCore) {
        var tree;
        try { tree = parse(source, { ecmaVersion: 'latest', sourceType: 'module', allowReturnOutsideFunction: true }); }
        catch (error) { return; };
        var tasks = [];
        walk.simple(tree, {
            FunctionDeclaration(node) {
                if (isCore && node.id?.name === 'loadSounds') tasks.push([node, false]);
            },
            Property(node) {
                if (!isCore && node.key?.name === 'loadSounds' && ['FunctionExpression', 'ArrowFunctionExpression'].includes(node.value.type)) tasks.push([node.value, node.method]);
            },
            CallExpression(node) {
                if (isCore || node.callee.type !== 'MemberExpression' || node.callee.property.name !== 'on') return;
                if (node.arguments[0]?.value === 'game:loadSounds' && ['FunctionExpression', 'ArrowFunctionExpression'].includes(node.arguments[1]?.type)) tasks.push([node.arguments[1], false]);
            },
        });
        for (var [node, method] of tasks) await run(source, node, method);
    };
    await scan(core, true);
    var paths = new Set(files.filter(file => file.filepath && file.position !== 'editor').map(file => file.filepath));
    for (var filepath of paths) await scan(fs.readFileSync(filepath, 'utf8'), false);
    return catalog;
};
