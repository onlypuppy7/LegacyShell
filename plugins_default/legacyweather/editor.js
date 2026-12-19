//plugin: legacyweather
(() => {
    var names = ['rain', 'storm', 'snow'];
    var original = {}, initial = {};
    var field = name => document.getElementById('weatherDefault' + name[0].toUpperCase() + name.slice(1));

    function load(map) {
        var settings = map?.extents || {};
        original = settings.defaultWeather && typeof settings.defaultWeather === 'object' ? JSON.parse(JSON.stringify(settings.defaultWeather)) : {};
        for (var name of names) {
            var value = original[name];
            field(name).value = value === undefined ? '' : typeof value === 'object' ? (value.intensity ?? 0.7) : Number(value);
            initial[name] = field(name).value;
        };
        var time = settings.defaultTime;
        field('time').value = typeof time === 'string' ? time : (time?.auto ? 'auto' : time?.preset || '');
        initial.time = field('time').value;
        initial.timeValue = time;
    };

    plugins.on('game:editorInitMapAfter', () => load(null));
    plugins.on('game:editorLoadMapAfter', data => load(data.json ? JSON.parse(data.json) : null));
    plugins.on('game:editorSaveMap', data => {
        var weather = JSON.parse(JSON.stringify(original));
        for (var name of names) {
            var value = field(name).value;
            if (value === initial[name]) continue;
            if (value === '') delete weather[name];
            else weather[name] = Math.max(0, Math.min(1, Number(value)));
        };
        if (Object.keys(weather).length) data.minMap.extents.defaultWeather = weather;
        else delete data.minMap.extents.defaultWeather;
        var time = field('time').value;
        if (time === initial.time && initial.timeValue !== undefined) data.minMap.extents.defaultTime = initial.timeValue;
        else if (time) data.minMap.extents.defaultTime = time;
        else delete data.minMap.extents.defaultTime;
    });
})();
