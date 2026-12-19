//plugin: legacyshellcore
(() => {
    var input, select, button, preview = new Audio();

    function stop() {
        preview.pause();
        preview.currentTime = 0;
        if (button) button.textContent = 'Preview';
    };

    function sync() {
        stop();
        select.value = Object.prototype.hasOwnProperty.call(legacyEditorSounds, input.value) ? input.value : '';
        button.disabled = !select.value;
    };

    function setup() {
        if (select) return;
        input = document.getElementById('bgMusic');
        select = document.createElement('select');
        select.setAttribute('aria-label', 'Choose BGM sound');
        select.style.maxWidth = '11em';
        select.add(new Option('Choose sound...', ''));
        for (var name of Object.keys(legacyEditorSounds).sort()) select.add(new Option(name, name));
        button = document.createElement('button');
        button.type = 'button';
        button.className = 'button';
        button.textContent = 'Preview';
        button.style.marginLeft = '0.3em';
        var row = document.createElement('div');
        row.style.marginTop = '0.35em';
        row.append(select, button);
        input.parentElement.insertAdjacentElement('afterend', row);
        select.addEventListener('change', () => {
            if (select.value) input.value = select.value;
            sync();
        });
        input.addEventListener('input', sync);
        button.addEventListener('click', () => {
            if (!preview.paused) return stop();
            var sources = legacyEditorSounds[input.value];
            if (!sources?.length) return;
            var source = sources[Math.floor(Math.random() * sources.length)];
            preview.src = /^(?:[a-z]+:|\/)/i.test(source) ? source : '/' + source;
            preview.play().then(() => { button.textContent = 'Stop'; }).catch(() => stop());
        });
        preview.addEventListener('ended', stop);
        new MutationObserver(() => {
            if (document.getElementById('mapSettings').style.display === 'none') stop();
        }).observe(document.getElementById('mapSettings'), { attributes: true, attributeFilter: ['style'] });
    };

    plugins.on('game:editorInitMapAfter', () => { setup(); sync(); });
    plugins.on('game:editorLoadMapAfter', () => { setup(); sync(); });
})();
