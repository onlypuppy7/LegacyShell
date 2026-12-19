//plugin: christmasevent
plugins.on('game:editorInitMapAfter', () => {
    document.getElementById('seasonalEffectsDisabled').checked = false;
});
plugins.on('game:editorLoadMapAfter', data => {
    var map = data.json ? JSON.parse(data.json) : null;
    document.getElementById('seasonalEffectsDisabled').checked = !!map?.extents?.seasonalEffectsDisabled;
});
