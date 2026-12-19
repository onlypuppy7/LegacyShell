//plugin: legacyshellcore
if (isClient) plugins.on('game:loadSounds', data => {
    for (var name of ['castle', 'desert', 'farm', 'fields', 'night', 'shipyard', 'space']) {
        data.soundsList.push(['sound/ambiance/' + name + '.mp3', 'ambiance.' + name, { preload: false, html5: true }]);
    };
});
